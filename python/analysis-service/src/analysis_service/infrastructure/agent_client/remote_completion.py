"""Remote implementation of the shared model completion port."""

from contextlib import nullcontext
from dataclasses import asdict
from typing import Optional
from uuid import uuid4
import time

import httpx

from agent_service import AllModelsFailedError
from agent_service.contracts import (
    CONTRACT_VERSION, CompletionRequest, CompletionResult, GenerationCapabilities, GenerationError, GenerationErrorCode,
    GenerationResult, LLMResponse, TextGenerationRequest, TextValidationResult, ToolCall,
    VisionRequest, VisionResult,
)


class RemoteAgentLLMClient:
    """Delegate model completion to a separately configured AI service."""

    def __init__(self, base_url: str, token: str, *, timeout: float = 120, client=None):
        if not base_url.strip() or not token.strip() or timeout <= 0:
            raise ValueError("Agent service URL, token and positive timeout are required")
        self._base_url = base_url.rstrip("/")
        self._token = token
        self._timeout = timeout
        self._client = client

    def _request(self, method: str, path: str, *, timeout: Optional[float] = None, **kwargs) -> dict:
        try:
            connection = nullcontext(self._client) if self._client is not None else httpx.Client()
            with connection as client:
                response = client.request(
                    method, f"{self._base_url}{path}",
                    headers={"Authorization": f"Bearer {self._token}"},
                    timeout=timeout if timeout is not None else self._timeout,
                    **kwargs,
                )
        except httpx.TimeoutException as exc:
            raise self._error(GenerationErrorCode.TIMEOUT) from exc
        except httpx.HTTPError as exc:
            raise self._error(GenerationErrorCode.SERVICE_UNAVAILABLE) from exc
        try:
            payload = response.json()
            if not isinstance(payload, dict):
                raise ValueError("Unexpected service response")
        except ValueError as exc:
            raise self._error(GenerationErrorCode.INVALID_JSON) from exc
        if response.status_code >= 400:
            detail = payload.get("detail")
            error_code = detail.get("error_code") if isinstance(detail, dict) else None
            try:
                code = GenerationErrorCode(error_code)
            except ValueError:
                code = GenerationErrorCode.UNKNOWN_BACKEND_ERROR
            raise self._error(
                code, status_code=response.status_code, remote_error_code=error_code,
                remote_stage=detail.get("stage") if isinstance(detail, dict) else None,
            )
        if payload.get("contract_version") != CONTRACT_VERSION:
            raise self._error(GenerationErrorCode.CAPABILITY_UNSUPPORTED)
        return payload

    @staticmethod
    def _error(code: GenerationErrorCode, **details) -> GenerationError:
        return GenerationError(code, "remote_completion", False, False, "agent-service", details=details)

    def capabilities(self) -> dict:
        payload = self._request("GET", "/api/v1/generation/capabilities")
        if payload.get("completion") is not True:
            raise self._error(GenerationErrorCode.CAPABILITY_UNSUPPORTED)
        return payload

    def list_models(self) -> list[dict]:
        payload = self._request("GET", "/api/v1/agent/models")
        models = payload.get("models")
        if not isinstance(models, list) or not all(isinstance(item, dict) for item in models):
            raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED)
        return models

    @property
    def is_available(self) -> bool:
        return self.capabilities().get("available") is True

    @property
    def primary_provider(self) -> str:
        return str(self.capabilities().get("primary_provider") or "")

    def call_completion(
        self, messages, *, tools=None, provider=None, temperature=None, max_tokens=None, timeout=None,
    ) -> LLMResponse:
        request = CompletionRequest(
            request_id=uuid4().hex, messages=messages, tools=tools, provider=provider,
            temperature=temperature, max_tokens=max_tokens, timeout=timeout if timeout is not None else self._timeout,
        )
        payload = self._request(
            "POST", "/api/v1/generation/completion", json=asdict(request), timeout=request.timeout,
        )
        if payload.get("request_id") != request.request_id:
            raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED)
        try:
            payload["tool_calls"] = [ToolCall(**item) for item in payload["tool_calls"]]
            return CompletionResult(**payload).to_response()
        except (TypeError, KeyError, ValueError) as exc:
            raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED) from exc

    def text_configuration(self) -> dict:
        payload = self._request("GET", "/api/v1/generation/text/configuration")
        if not isinstance(payload.get("available"), bool):
            raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED)
        if payload.get("error") is not None:
            payload["error"] = self._decode_generation_error(payload["error"])
        return payload

    def _decode_generation_error(self, payload: dict) -> GenerationError:
        try:
            return GenerationError(
                error_code=GenerationErrorCode(payload["error_code"]), stage=payload["stage"],
                retryable=payload["retryable"], fallbackable=payload["fallbackable"],
                backend=payload["backend"], provider=payload["provider"], details=payload["details"],
            )
        except (TypeError, KeyError, ValueError) as exc:
            raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED) from exc

    def generation_backend(self, backend_id: str, default_system_prompt: str):
        return RemoteTextGenerationBackend(self, backend_id, default_system_prompt)

    def generate_text(
        self, prompt, generation_config, *, system_prompt, stream=False,
        stream_progress_callback=None, response_validator=None, audit_context=None, backend_id=None,
    ) -> GenerationResult:
        allowed_parameters = {"max_tokens", "max_output_tokens", "temperature", "timeout"}
        if generation_config.keys() - allowed_parameters:
            raise self._error(GenerationErrorCode.CAPABILITY_UNSUPPORTED)
        request = TextGenerationRequest(
            request_id=uuid4().hex, prompt=prompt, system_prompt=system_prompt,
            generation_config=generation_config, stream=stream,
            validate_response=response_validator is not None, audit_context=audit_context, backend_id=backend_id,
        )
        path = f"/api/v1/generation/text/{request.request_id}"
        terminal = False

        def check_response(payload):
            if payload.get("request_id") != request.request_id:
                raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED)
            return payload.get("type")

        try:
            started = self._request("POST", "/api/v1/generation/text", json=asdict(request))
            if check_response(started) != "started":
                raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED)
            # The deadline spans the configured backend and model fallback chain.
            deadline = time.monotonic() + 7200
            while time.monotonic() < deadline:
                event = self._request("GET", f"{path}/events")
                event_type = check_response(event)
                if event_type == "pending":
                    continue
                if event_type == "progress":
                    if stream_progress_callback is not None:
                        stream_progress_callback(event["chars"])
                    continue
                if event_type == "candidate":
                    if response_validator is None:
                        raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED)
                    accepted = True
                    try:
                        response_validator(event["text"])
                    except Exception:
                        accepted = False
                    validation = TextValidationResult(event["candidate_id"], accepted)
                    reply = self._request("POST", f"{path}/validation", json=asdict(validation))
                    if check_response(reply) != "validated":
                        raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED)
                    continue
                if event_type == "result":
                    terminal = True
                    return GenerationResult(**event["result"])
                if event_type == "all_models_failed":
                    terminal = True
                    raise AllModelsFailedError(
                        "All remote LLM models failed", last_response_text=event["last_response_text"],
                        last_model=event["last_model"], last_usage=event["last_usage"],
                    )
                if event_type == "error":
                    terminal = True
                    raise self._decode_generation_error(event["error"])
                raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED)
            raise self._error(GenerationErrorCode.TIMEOUT)
        except (KeyError, TypeError, ValueError) as exc:
            raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED) from exc
        finally:
            if not terminal:
                try:
                    self._request("DELETE", path, timeout=min(self._timeout, 5))
                except GenerationError:
                    pass

    def generate_vision(self, request: VisionRequest) -> VisionResult:
        if self.capabilities().get("vision") is not True:
            raise self._error(GenerationErrorCode.CAPABILITY_UNSUPPORTED)
        payload = self._request(
            "POST", "/api/v1/generation/vision", json=asdict(request), timeout=request.timeout,
        )
        if payload.get("request_id") != request.request_id:
            raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED)
        try:
            return VisionResult(**payload)
        except (TypeError, ValueError) as exc:
            raise self._error(GenerationErrorCode.SCHEMA_VALIDATION_FAILED) from exc

    def call_text(self, messages, *, provider=None, temperature=None, max_tokens=None, timeout=None) -> LLMResponse:
        return self.call_completion(
            messages, provider=provider, temperature=temperature, max_tokens=max_tokens, timeout=timeout,
        )

    def call_with_tools(self, messages, tools, provider=None, timeout=None) -> LLMResponse:
        return self.call_completion(messages, tools=tools, provider=provider, timeout=timeout)


class RemoteTextGenerationBackend:
    """Explicit backend invocation for callers such as the generation smoke test."""

    def __init__(self, client, backend_id, default_system_prompt):
        self.client = client
        self.backend_id = backend_id
        self.default_system_prompt = default_system_prompt
        is_litellm = backend_id == "litellm"
        self.capabilities = GenerationCapabilities(
            supports_json=True, supports_tools=is_litellm, supports_stream=is_litellm,
            supports_vision=False, supports_health_check=False, supports_smoke_test=not is_litellm,
        )

    def generate(self, prompt, generation_config, *, system_prompt=None, **kwargs):
        return self.client.generate_text(
            prompt, generation_config, system_prompt=system_prompt or self.default_system_prompt,
            backend_id=self.backend_id, **kwargs,
        )
