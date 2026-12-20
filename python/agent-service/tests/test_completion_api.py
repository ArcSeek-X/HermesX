"""Contract tests for the independent model service, without external providers."""

import base64

from fastapi.testclient import TestClient

from agent_service import LLMResponse, ToolCall, ToolDefinition, ToolRegistry, run_agent_loop
from agent_service.contracts import CONTRACT_VERSION
from agent_service.contracts.vision import VisionResult
from api.app import create_app


class ModelAdapter:
    is_available = True
    primary_provider = "test"

    def __init__(self):
        self.calls = []

    def call_completion(self, messages, **kwargs):
        self.calls.append((messages, kwargs))
        return LLMResponse(
            content="done", provider="test", model="test/model", raw=object(),
            tool_calls=[ToolCall("call1", "lookup", {"key": "value"})], usage={"total_tokens": 3},
        )


def test_completion_requires_authentication_and_rejects_duplicate_requests():
    adapter = ModelAdapter()
    client = TestClient(create_app(adapter, "test-token"))
    endpoint = "/api/v1/generation/completion"
    headers = {"Authorization": "Bearer test-token"}
    request = {"request_id": "req-1", "messages": [{"role": "user", "content": "test"}]}
    assert client.post(endpoint, json=request).status_code == 401
    assert not adapter.calls
    capabilities = client.get("/api/v1/generation/capabilities", headers=headers).json()
    assert capabilities["contract_version"] == CONTRACT_VERSION
    assert capabilities["completion"] and not capabilities["stream"]
    response = client.post(endpoint, json=request, headers=headers)
    assert response.status_code == 200
    payload = response.json()
    assert payload["request_id"] == "req-1"
    assert payload["tool_calls"][0]["name"] == "lookup"
    assert payload["usage"] == {"total_tokens": 3}
    assert "raw" not in payload
    assert client.post(endpoint, json=request, headers=headers).status_code == 409
    assert len(adapter.calls) == 1


def test_vision_validates_image_bytes_before_calling_the_model():
    calls = []

    def handler(request):
        calls.append(request)
        return VisionResult(request.request_id, "description", "test/model")

    client = TestClient(create_app(ModelAdapter(), "test-token", vision_handler=handler))
    headers = {"Authorization": "Bearer test-token"}
    endpoint = "/api/v1/generation/vision"
    request = {"request_id": "image-1", "prompt": "describe", "mime_type": "image/png", "image_b64": "invalid"}
    assert client.post(endpoint, json=request, headers=headers).status_code == 422
    assert not calls
    request["image_b64"] = base64.b64encode(b"\x89PNG\r\n\x1a\n" + bytes(16)).decode()
    result = client.post(endpoint, json=request, headers=headers)
    assert result.status_code == 200
    assert result.json()["text"] == "description"
    assert client.post(endpoint, json=request, headers=headers).status_code == 409
    assert len(calls) == 1


def test_generic_loop_executes_an_injected_tool_and_returns_final_answer():
    registry = ToolRegistry()
    registry.register(ToolDefinition("lookup", "Return a value", [], lambda: "answer"))

    class LoopModel:
        def call_with_tools(self, messages, tools, timeout=None):
            if messages[-1]["role"] == "tool":
                assert messages[-1]["content"] == "answer"
                return LLMResponse(content="done", provider="test", model="test/model")
            return LLMResponse(tool_calls=[ToolCall("call1", "lookup", {})], provider="test")

    result = run_agent_loop(messages=[{"role": "user", "content": "lookup"}],
                            tool_registry=registry, llm_adapter=LoopModel())
    assert result.success and result.content == "done"
    assert result.total_steps == 2
    assert result.tool_calls_log[0]["success"]
