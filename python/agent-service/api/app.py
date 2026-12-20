"""Authenticated HTTP transport for the standalone AI completion runtime."""

import base64
import binascii
import hmac
import threading
import time
from collections import OrderedDict, deque
from contextlib import contextmanager
from dataclasses import asdict
from uuid import uuid4
from typing import Callable, Optional

from fastapi import Depends, FastAPI, Header, HTTPException

from agent_service import AllModelsFailedError
from agent_service.contracts import AgentLLMPort, GenerationError, GenerationErrorCode
from agent_service.contracts.text import TextGenerationRequest, TextValidationResult
from agent_service.contracts.completion import CONTRACT_VERSION, CompletionRequest, CompletionResult
from agent_service.contracts import VisionRequest, VisionResult
from agent_service import ALLOWED_MIME, MAX_SIZE_BYTES, verify_image_magic_bytes


REQUEST_RETENTION_SECONDS = 900
MAX_REQUEST_HISTORY = 4096
MAX_COMPLETION_TIMEOUT_SECONDS = 300


POLL_SECONDS = 5
VALIDATION_SECONDS = 60
SESSION_RETENTION_SECONDS = 60
MAX_TEXT_SESSIONS = 32


class SessionClosed(BaseException):
    """Abort a request without triggering provider fallback on cancellation."""


def wire_error(error: GenerationError) -> dict:
    return {
        "error_code": error.error_code.value,
        "stage": error.stage,
        "backend": error.backend,
        "provider": error.provider,
        "retryable": error.retryable,
        "fallbackable": error.fallbackable,
        "details": {
            key: error.details[key]
            for key in ("field", "reason", "code")
            if key in error.details and isinstance(error.details[key], str)
        },
    }


class TextSession:
    """One worker, one event consumer and at most one pending validation."""

    def __init__(self):
        self.condition = threading.Condition()
        self.events = deque()
        self.closed = False
        self.finished_at = None
        self.candidate_id = None
        self.accepted = None
        self.last_contact = time.monotonic()

    def _check_open(self):
        if self.closed or time.monotonic() - self.last_contact > VALIDATION_SECONDS:
            raise SessionClosed()

    def progress(self, chars: int):
        with self.condition:
            self._check_open()
            event = {"type": "progress", "chars": chars}
            if self.events and self.events[-1]["type"] == "progress":
                self.events[-1] = event
            else:
                self.events.append(event)
            self.condition.notify_all()

    def validate(self, text: str):
        with self.condition:
            self._check_open()
            self.candidate_id = uuid4().hex
            self.accepted = None
            self.events.append({"type": "candidate", "candidate_id": self.candidate_id, "text": text})
            self.condition.notify_all()
            received = self.condition.wait_for(
                lambda: self.closed or self.accepted is not None, timeout=VALIDATION_SECONDS,
            )
            if not received or self.closed:
                raise SessionClosed()
            accepted = self.accepted
            self.candidate_id = None
            self.accepted = None
            if not accepted:
                raise ValueError("Caller rejected response candidate")

    def submit_validation(self, candidate_id: str, accepted: bool):
        with self.condition:
            if self.closed or self.candidate_id != candidate_id or self.accepted is not None:
                raise HTTPException(status_code=409, detail={"error_code": "invalid_candidate"})
            self.last_contact = time.monotonic()
            self.accepted = accepted
            self.condition.notify_all()

    def next_event(self) -> dict:
        with self.condition:
            self.last_contact = time.monotonic()
            self.condition.wait_for(lambda: self.events or self.closed, timeout=POLL_SECONDS)
            if self.events:
                return self.events.popleft()
            if self.closed:
                raise HTTPException(status_code=410, detail={"error_code": "service_unavailable"})
            return {"type": "pending"}

    def cancel(self):
        with self.condition:
            self.closed = True
            self.events.clear()
            self.condition.notify_all()

    def run(self, runtime, request):
        try:
            result = runtime.generate(
                request,
                progress=self.progress if request.stream else None,
                validator=self.validate if request.validate_response else None,
            )
            event = {"type": "result", "result": asdict(result)}
            # Native SDK objects are never part of the wire response.
            event["result"]["raw"] = None
        except AllModelsFailedError as exc:
            event = {
                "type": "all_models_failed", "last_response_text": exc.last_response_text,
                "last_model": exc.last_model, "last_usage": exc.last_usage,
            }
        except GenerationError as exc:
            event = {"type": "error", "error": wire_error(exc)}
        except SessionClosed:
            event = {"type": "error", "error": wire_error(GenerationError(
                GenerationErrorCode.TIMEOUT, "validation", False, False, "agent-service",
            ))}
        except Exception:
            event = {"type": "error", "error": wire_error(GenerationError(
                GenerationErrorCode.UNKNOWN_BACKEND_ERROR, "generation", False, False, "agent-service",
            ))}
        with self.condition:
            self.finished_at = time.monotonic()
            if not self.closed:
                self.events.append(event)
            self.condition.notify_all()


def create_app(
    adapter: AgentLLMPort, service_token: str, *,
    vision_handler: Optional[Callable[[VisionRequest], VisionResult]] = None,
    model_catalog: Optional[Callable[[], list[dict]]] = None,
    text_runtime=None,
) -> FastAPI:
    """Create an isolated model service with one explicitly configured adapter."""
    if not service_token or not service_token.strip():
        raise ValueError("AGENT_SERVICE_TOKEN must be configured")
    app = FastAPI(title="HermesX Agent Service", version=CONTRACT_VERSION)
    lock = threading.Lock()
    active_requests: set[str] = set()
    completed_requests: OrderedDict[str, float] = OrderedDict()
    text_sessions: dict[str, TextSession] = {}

    def get_session(request_id: str) -> TextSession:
        with lock:
            session = text_sessions.get(request_id)
        if session is None:
            raise HTTPException(status_code=404, detail={"error_code": "service_unavailable"})
        return session

    def envelope(request_id: str, **payload) -> dict:
        return {"contract_version": CONTRACT_VERSION, "request_id": request_id, **payload}

    def authenticate(authorization: Optional[str] = Header(default=None)) -> None:
        expected = f"Bearer {service_token}".encode()
        if not hmac.compare_digest((authorization or "").encode(), expected):
            raise HTTPException(status_code=401, detail={"error_code": "unauthorized"})

    @contextmanager
    def reserve_request(request_id: str):
        if not request_id.strip() or len(request_id) > 128:
            raise HTTPException(status_code=422, detail={"error_code": "invalid_request_id"})
        with lock:
            cutoff = time.monotonic() - REQUEST_RETENTION_SECONDS
            while completed_requests and next(iter(completed_requests.values())) < cutoff:
                completed_requests.popitem(last=False)
            if request_id in active_requests or request_id in completed_requests:
                raise HTTPException(status_code=409, detail={"error_code": "duplicate_request"})
            if len(active_requests) + len(completed_requests) >= MAX_REQUEST_HISTORY:
                raise HTTPException(status_code=503, detail={"error_code": "request_capacity_exceeded"})
            active_requests.add(request_id)
        try:
            yield
        finally:
            with lock:
                active_requests.remove(request_id)
                completed_requests[request_id] = time.monotonic()


    @app.get("/healthz")
    def health() -> dict:
        return {"status": "ok", "contract_version": CONTRACT_VERSION}

    @app.get("/api/v1/generation/capabilities", dependencies=[Depends(authenticate)])
    def capabilities() -> dict:
        return {
            "contract_version": CONTRACT_VERSION,
            "completion": True,
            "tools": True,
            "stream": False,
            "text_generation": text_runtime is not None,
            "text_progress": text_runtime is not None,
            "text_validation": text_runtime is not None,
            "vision": vision_handler is not None,
            "model_catalog": model_catalog is not None,
            "available": adapter.is_available,
            "primary_provider": adapter.primary_provider,
        }

    @app.get("/api/v1/agent/models", dependencies=[Depends(authenticate)])
    def models() -> dict:
        if model_catalog is None:
            raise HTTPException(status_code=503, detail={"error_code": "capability_unsupported"})
        return {"contract_version": CONTRACT_VERSION, "models": model_catalog()}

    @app.post("/api/v1/generation/completion", dependencies=[Depends(authenticate)])
    def complete(request: CompletionRequest) -> CompletionResult:
        if not request.messages:
            raise HTTPException(status_code=422, detail={"error_code": "empty_messages"})
        timeout = request.timeout if request.timeout is not None else MAX_COMPLETION_TIMEOUT_SECONDS
        if not 0 < timeout <= MAX_COMPLETION_TIMEOUT_SECONDS:
            raise HTTPException(status_code=422, detail={"error_code": "invalid_timeout"})
        if not adapter.is_available:
            raise HTTPException(status_code=503, detail={"error_code": "backend_not_configured"})
        with reserve_request(request.request_id):
            try:
                response = adapter.call_completion(
                    request.messages, tools=request.tools, provider=request.provider,
                    temperature=request.temperature, max_tokens=request.max_tokens, timeout=timeout,
                )
                if response.provider == "error":
                    raise HTTPException(status_code=502, detail={"error_code": "unknown_backend_error"})
                return CompletionResult.from_response(request.request_id, response)
            except GenerationError as exc:
                raise HTTPException(
                    status_code=502,
                    detail={"error_code": exc.error_code.value, "stage": exc.stage, "retryable": exc.retryable},
                ) from exc
            except HTTPException:
                raise
            except Exception as exc:
                raise HTTPException(status_code=502, detail={"error_code": "unknown_backend_error"}) from exc

    @app.get("/api/v1/generation/text/configuration", dependencies=[Depends(authenticate)])
    def text_configuration() -> dict:
        if text_runtime is None:
            raise HTTPException(status_code=503, detail={"error_code": "capability_unsupported"})
        payload = text_runtime.configuration()
        if payload["error"] is not None:
            payload["error"] = wire_error(payload["error"])
        return {"contract_version": CONTRACT_VERSION, **payload}

    @app.post("/api/v1/generation/text", dependencies=[Depends(authenticate)])
    def start_text(request: TextGenerationRequest) -> dict:
        if text_runtime is None:
            raise HTTPException(status_code=503, detail={"error_code": "capability_unsupported"})
        if not request.prompt or not request.system_prompt:
            raise HTTPException(status_code=422, detail={"error_code": "empty_messages"})
        allowed_parameters = {"max_tokens", "max_output_tokens", "temperature", "timeout"}
        if request.generation_config.keys() - allowed_parameters:
            raise HTTPException(status_code=422, detail={"error_code": "invalid_generation_parameters"})
        timeout = request.generation_config.get("timeout")
        if timeout is not None and (
            not isinstance(timeout, (int, float)) or isinstance(timeout, bool) or not 0 < timeout <= MAX_COMPLETION_TIMEOUT_SECONDS
        ):
            raise HTTPException(status_code=422, detail={"error_code": "invalid_timeout"})
        for name in ("max_tokens", "max_output_tokens"):
            value = request.generation_config.get(name)
            if value is not None and (type(value) is not int or value <= 0):
                raise HTTPException(status_code=422, detail={"error_code": "invalid_generation_parameters"})
        temperature = request.generation_config.get("temperature")
        if temperature is not None and (
            type(temperature) not in (int, float) or not 0 <= temperature <= 2
        ):
            raise HTTPException(status_code=422, detail={"error_code": "invalid_generation_parameters"})
        with lock:
            cutoff = time.monotonic() - SESSION_RETENTION_SECONDS
            for key, session in list(text_sessions.items()):
                if session.finished_at is not None and (session.closed or session.finished_at < cutoff):
                    text_sessions.pop(key)
            if len(text_sessions) >= MAX_TEXT_SESSIONS:
                raise HTTPException(status_code=503, detail={"error_code": "request_capacity_exceeded"})
        reservation = reserve_request(request.request_id)
        reservation.__enter__()
        session = TextSession()

        def run():
            try:
                session.run(text_runtime, request)
            finally:
                reservation.__exit__(None, None, None)
                with lock:
                    if session.closed:
                        text_sessions.pop(request.request_id, None)

        try:
            with lock:
                if len(text_sessions) >= MAX_TEXT_SESSIONS:
                    raise HTTPException(status_code=503, detail={"error_code": "request_capacity_exceeded"})
                text_sessions[request.request_id] = session
            threading.Thread(target=run, daemon=True).start()
        except BaseException:
            with lock:
                text_sessions.pop(request.request_id, None)
            reservation.__exit__(None, None, None)
            raise
        return envelope(request.request_id, type="started")

    @app.get("/api/v1/generation/text/{request_id}/events", dependencies=[Depends(authenticate)])
    def text_event(request_id: str) -> dict:
        session = get_session(request_id)
        event = session.next_event()
        if event["type"] in {"result", "error", "all_models_failed"}:
            with lock:
                text_sessions.pop(request_id, None)
        return envelope(request_id, **event)

    @app.post("/api/v1/generation/text/{request_id}/validation", dependencies=[Depends(authenticate)])
    def text_validation(request_id: str, result: TextValidationResult) -> dict:
        get_session(request_id).submit_validation(result.candidate_id, result.accepted)
        return envelope(request_id, type="validated")

    @app.delete("/api/v1/generation/text/{request_id}", dependencies=[Depends(authenticate)])
    def cancel_text(request_id: str) -> dict:
        session = get_session(request_id)
        session.cancel()
        with lock:
            if session.finished_at is not None:
                text_sessions.pop(request_id, None)
        return envelope(request_id, type="cancelled")

    @app.post("/api/v1/generation/vision", dependencies=[Depends(authenticate)])
    def vision(request: VisionRequest) -> VisionResult:
        if vision_handler is None:
            raise HTTPException(status_code=503, detail={"error_code": "capability_unsupported"})
        if not request.prompt.strip() or request.mime_type not in ALLOWED_MIME:
            raise HTTPException(status_code=422, detail={"error_code": "invalid_image_request"})
        if not 0 < request.timeout <= MAX_COMPLETION_TIMEOUT_SECONDS or request.max_tokens <= 0:
            raise HTTPException(status_code=422, detail={"error_code": "invalid_generation_parameters"})
        if len(request.image_b64) > 4 * ((MAX_SIZE_BYTES + 2) // 3):
            raise HTTPException(status_code=413, detail={"error_code": "image_too_large"})
        try:
            image = base64.b64decode(request.image_b64, validate=True)
            if len(image) > MAX_SIZE_BYTES:
                raise HTTPException(status_code=413, detail={"error_code": "image_too_large"})
            verify_image_magic_bytes(image, request.mime_type)
        except (ValueError, binascii.Error) as exc:
            raise HTTPException(status_code=422, detail={"error_code": "invalid_image"}) from exc
        with reserve_request(request.request_id):
            try:
                return vision_handler(request)
            except GenerationError as exc:
                raise HTTPException(status_code=502, detail={"error_code": exc.error_code.value}) from exc
            except Exception as exc:
                raise HTTPException(status_code=502, detail={"error_code": "unknown_backend_error"}) from exc

    return app
