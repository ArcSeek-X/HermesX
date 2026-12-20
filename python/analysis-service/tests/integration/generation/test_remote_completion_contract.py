"""Exercise the real HTTP contract and client in an isolated ASGI application."""

import asyncio
import base64
import importlib.util

import httpx
import pytest
from fastapi.testclient import TestClient

from agent_service.contracts import GenerationError, GenerationErrorCode, LLMResponse, ToolCall
from agent_service.contracts import VisionRequest, VisionResult
from analysis_service.infrastructure.agent_client import RemoteAgentLLMClient
from tests.support.paths import get_repo_root


class ModelAdapter:
    is_available = True
    primary_provider = "test"

    def call_completion(self, messages, **kwargs):
        return LLMResponse(content=messages[-1]["content"], provider="test", model="test/model",
                           tool_calls=[ToolCall("call1", "lookup", {})], usage={"total_tokens": 2})


def test_remote_port_calls_the_independent_asgi_service(monkeypatch):
    path = get_repo_root() / "python/agent-service/api/app.py"
    spec = importlib.util.spec_from_file_location("standalone_agent_api", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    vision_text = '[{"code":"600519","name":"贵州茅台","confidence":"high"}]'

    def vision_handler(request):
        return VisionResult(request.request_id, vision_text, "test/model")

    deployments = [{"deployment_id": "remote:1", "model": "test/model", "provider": "test", "source": "llm_channels"}]
    with TestClient(module.create_app(
        ModelAdapter(), "test-token", vision_handler=vision_handler,
        model_catalog=lambda: deployments,
    )) as http_client:
        from analysis_service.bootstrap.agent import build_agent_llm_adapter

        monkeypatch.setenv("AGENT_SERVICE_MODE", "remote")
        monkeypatch.setenv("AGENT_SERVICE_URL", "http://testserver")
        monkeypatch.setenv("AGENT_SERVICE_TOKEN", "test-token")
        monkeypatch.setattr(
            "analysis_service.infrastructure.agent_client.RemoteAgentLLMClient",
            lambda url, token: RemoteAgentLLMClient(url, token, client=http_client),
        )
        client = build_agent_llm_adapter()
        assert client.is_available
        assert client.primary_provider == "test"
        from api.v1.endpoints.agent import get_agent_models

        monkeypatch.setattr("api.v1.endpoints.agent.get_config", lambda: pytest.fail("local model configuration accessed"))
        models = asyncio.run(get_agent_models())
        assert models.models[0].deployment_id == "remote:1"
        response = client.call_completion([{"role": "user", "content": "hello"}])
        assert response.content == "hello"
        assert response.tool_calls == [ToolCall("call1", "lookup", {})]
        assert response.usage == {"total_tokens": 2}
        assert response.raw is None
        image = base64.b64encode(b"\x89PNG\r\n\x1a\n" + bytes(16)).decode()
        vision = client.generate_vision(VisionRequest("image-1", "describe", "image/png", image))
        assert vision.text == vision_text and vision.model == "test/model"

        from analysis_service.application.analysis.image_stock_extractor import extract_stock_codes_from_image
        from analysis_service.application.analysis import vision_ports
        from analysis_service.bootstrap.analysis import configure_vision_completion_port

        monkeypatch.setattr(vision_ports, "_vision_generation_port", None)
        monkeypatch.setattr(vision_ports, "_vision_completion_port", vision_ports.get_vision_completion_port())
        configure_vision_completion_port()
        monkeypatch.setattr("analysis_service.application.analysis.image_stock_extractor.get_config", lambda: pytest.fail("local credentials accessed"))
        items, raw = extract_stock_codes_from_image(base64.b64decode(image), "image/png")
        assert items == [("600519", "贵州茅台", "high")]
        assert raw == vision_text


def test_remote_failure_is_explicit_and_not_retried():
    attempts = []

    def fail(request):
        attempts.append(request)
        raise httpx.ConnectError("unavailable", request=request)

    with httpx.Client(transport=httpx.MockTransport(fail)) as http_client:
        client = RemoteAgentLLMClient("http://testserver", "test-token", client=http_client)
        with pytest.raises(GenerationError) as error:
            client.call_text([{"role": "user", "content": "hello"}])
        assert error.value.error_code == GenerationErrorCode.SERVICE_UNAVAILABLE
        assert not error.value.fallbackable
        assert len(attempts) == 1


class FakeTextRuntime:
    """Minimal AI service text runtime that answers from the injected prompt."""

    def __init__(self):
        self.requests = []

    def configuration(self):
        return {
            "backend_id": "litellm", "fallback_backend_id": None, "model": "test/model",
            "temperature": 0.7, "available": True, "error": None,
        }

    def generate(self, request, *, progress=None, validator=None):
        from agent_service.contracts import GenerationResult

        self.requests.append(request)
        if validator is not None:
            validator('{"ok": true}')
        return GenerationResult(text='{"ok": true}', model="test/model", provider="test",
                                backend="litellm", usage={"total_tokens": 4})


def test_analyzer_uses_the_remote_service_and_never_falls_back_locally(monkeypatch):
    from analysis_service.application.analysis import analyzer as analyzer_module

    path = get_repo_root() / "python/agent-service/api/app.py"
    spec = importlib.util.spec_from_file_location("standalone_agent_api", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    runtime = FakeTextRuntime()

    with TestClient(module.create_app(
        ModelAdapter(), "test-token", text_runtime=runtime,
    )) as http_client:
        client = RemoteAgentLLMClient("http://testserver", "test-token", client=http_client)
        monkeypatch.setattr(analyzer_module, "_remote_generation_factory", lambda: client)
        monkeypatch.setattr(
            analyzer_module, "_get_analyzer_llm_port",
            lambda: pytest.fail("local LLM runtime was initialized"),
        )
        analyzer = analyzer_module.GeminiAnalyzer()
        assert analyzer.is_available()

        text, model, usage = analyzer._call_litellm(
            "prompt", {"max_tokens": 16}, system_prompt="system",
            response_validator=lambda candidate: None,
        )

    assert (text, model) == ('{"ok": true}', "test/model")
    assert usage["total_tokens"] == 4
    assert runtime.requests[0].prompt == "prompt"
    assert runtime.requests[0].system_prompt == "system"
    assert runtime.requests[0].backend_id == "litellm"


def test_remote_generation_failure_raises_instead_of_using_local_models(monkeypatch):
    from agent_service.contracts import GenerationError, GenerationErrorCode
    from analysis_service.application.analysis import analyzer as analyzer_module

    class Unavailable:
        def text_configuration(self):
            return {"backend_id": "litellm", "available": False, "error": GenerationError(
                GenerationErrorCode.BACKEND_NOT_CONFIGURED, "configuration", False, False, "agent-service",
            )}

        def generation_backend(self, backend_id, system_prompt):
            raise AssertionError("no backend should be created for an unavailable service")

    monkeypatch.setattr(analyzer_module, "_remote_generation_factory", Unavailable)
    monkeypatch.setattr(
        analyzer_module, "_get_analyzer_llm_port",
        lambda: pytest.fail("local LLM runtime was initialized"),
    )
    analyzer = analyzer_module.GeminiAnalyzer()
    assert not analyzer.is_available()
    with pytest.raises(GenerationError) as error:
        analyzer._call_litellm("prompt", {"max_tokens": 8})
    assert error.value.error_code == GenerationErrorCode.BACKEND_NOT_CONFIGURED


def test_invalid_remote_service_configuration_degrades_without_local_fallback(monkeypatch):
    from agent_service.contracts import GenerationError, GenerationErrorCode
    from analysis_service.application.analysis import analyzer as analyzer_module

    def broken_factory():
        raise ValueError("AGENT_SERVICE_URL is required for remote mode")

    monkeypatch.setattr(analyzer_module, "_remote_generation_factory", broken_factory)
    monkeypatch.setattr(
        analyzer_module, "_get_analyzer_llm_port",
        lambda: pytest.fail("local LLM runtime was initialized"),
    )
    analyzer = analyzer_module.GeminiAnalyzer()
    assert not analyzer.is_available()
    error = analyzer.get_generation_backend_config_error()
    assert isinstance(error, GenerationError)
    assert error.error_code == GenerationErrorCode.CAPABILITY_UNSUPPORTED
    assert error.details["reason"] == "invalid_service_configuration"
