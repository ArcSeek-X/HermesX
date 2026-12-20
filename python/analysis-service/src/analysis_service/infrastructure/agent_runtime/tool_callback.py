"""In-process authorization and idempotency for reverse Agent tool callbacks."""

from __future__ import annotations

import hashlib
import json
import math
import threading
import time
from copy import deepcopy
from dataclasses import asdict, dataclass, field, replace
from typing import Iterable, Optional

from agent_service.contracts import (
    MAX_CALLBACK_BODY_BYTES,
    ToolCallbackRequest,
    ToolCallbackResult,
    valid_callback_id,
    valid_tool_name,
)
from analysis_service.application.agent.tools.execution import ToolAccessContext, redact_diagnostic_value
from analysis_service.application.agent.tools.registry import ToolRegistry
from analysis_service.infrastructure.agent_runtime.tool_surface import ToolSurface


@dataclass
class _Invocation:
    fingerprint: bytes
    response: Optional[tuple[int, ToolCallbackResult]] = None


@dataclass
class _Authorization:
    surface: ToolSurface
    allowed_tools: frozenset[str]
    context: ToolAccessContext
    expires_at: float
    calls: dict[str, _Invocation] = field(default_factory=dict)


class ToolCallbackAuthorizations:
    """Host-only request grants. IDs must be unique for each logical request.

    Completed responses and in-flight reservations are bounded by request/call
    limits. Grants are process-local and expire, so callers must share the host
    instance and finish or revoke each request after orchestration completes.
    """

    def __init__(self, *, max_requests: int = 64, max_calls_per_request: int = 32):
        if max_requests <= 0 or max_calls_per_request <= 0:
            raise ValueError("Callback capacity must be positive")
        self._max_requests = max_requests
        self._max_calls = max_calls_per_request
        self._grants: dict[str, _Authorization] = {}
        self._lock = threading.Lock()

    def register(
        self,
        request_id: str,
        *,
        registry: ToolRegistry,
        allowed_tools: Iterable[str],
        context: ToolAccessContext,
        ttl_seconds: float = 300,
    ) -> None:
        """Authorize exact tool names and a snapshot of the host's access scope."""
        if not valid_callback_id(request_id):
            raise ValueError("Invalid callback request identifier")
        if not math.isfinite(ttl_seconds) or not 0 < ttl_seconds <= 300:
            raise ValueError("Callback lifetime must be between 0 and 300 seconds")
        if context.timeout_seconds is not None and (
            not math.isfinite(context.timeout_seconds) or context.timeout_seconds <= 0
        ):
            raise ValueError("Tool timeout must be positive and finite")
        if context.deadline is not None and not math.isfinite(context.deadline):
            raise ValueError("Tool deadline must be finite")

        names = frozenset(allowed_tools)
        authorized_registry = ToolRegistry()
        for name in names:
            definition = registry.resolve(name) if valid_tool_name(name) else None
            if definition is None:
                raise ValueError("Unknown tool in callback authorization")
            authorized_registry.register(definition)

        now = time.monotonic()
        expires_at = now + ttl_seconds
        if context.deadline is not None:
            expires_at = min(expires_at, context.deadline)
        scoped_context = replace(
            context,
            stock_scope=deepcopy(context.stock_scope),
            time_range=deepcopy(context.time_range),
            data_sources=deepcopy(context.data_sources),
            audit_context=deepcopy(context.audit_context),
            cancel_event=context.cancel_event if context.cancel_event is not None else threading.Event(),
            timeout_seconds=min(context.timeout_seconds or 30, 30),
            max_result_bytes=min(max(context.max_result_bytes if context.max_result_bytes is not None else 16384, 0), 16384),
            redact_result=True,
        )
        with self._lock:
            self._purge_expired(now)
            if request_id in self._grants:
                raise ValueError("Callback request already registered")
            if len(self._grants) >= self._max_requests:
                raise RuntimeError("Callback authorization capacity reached")
            self._grants[request_id] = _Authorization(
                ToolSurface(authorized_registry), names, scoped_context, expires_at,
            )

    def revoke(self, request_id: str) -> None:
        """Disable new calls and cooperatively cancel existing executions."""
        with self._lock:
            grant = self._grants.get(request_id)
            if grant is not None:
                grant.context.cancel_event.set()
                if not any(call.response is None for call in grant.calls.values()):
                    del self._grants[request_id]

    def _purge_expired(self, now: float) -> None:
        # Keep in-flight reservations even after expiration until execution returns.
        for request_id, grant in list(self._grants.items()):
            if grant.expires_at <= now and not any(call.response is None for call in grant.calls.values()):
                del self._grants[request_id]

    @staticmethod
    def _failure(
        request: ToolCallbackRequest, name: str, status: int, code: str, message: str, *, retriable: bool = False,
    ) -> tuple[int, ToolCallbackResult]:
        return status, ToolCallbackResult.failure(request, name, code, message, retriable=retriable)

    def execute(self, name: str, request: ToolCallbackRequest) -> tuple[int, ToolCallbackResult]:
        """Reserve an idempotency key before running a tool outside the grant lock."""
        if not valid_tool_name(name):
            return self._failure(request, name, 400, "invalid_tool_name", "Invalid tool name.")
        try:
            encoded = json.dumps(
                [name, request.arguments], sort_keys=True, separators=(",", ":"), allow_nan=False,
            ).encode("utf-8")
            if len(encoded) > MAX_CALLBACK_BODY_BYTES:
                raise ValueError("Tool arguments too large")
        except (ValueError, TypeError, RecursionError):
            return self._failure(request, name, 422, "invalid_arguments", "Invalid callback arguments.")
        fingerprint = hashlib.sha256(encoded).digest()

        with self._lock:
            grant = self._grants.get(request.request_id)
            if grant is None:
                return self._failure(request, name, 404, "unknown_request", "Callback request is not authorized.")
            now = time.monotonic()
            if grant.expires_at <= now:
                return self._failure(request, name, 410, "request_expired", "Callback request has expired.")
            if grant.context.cancel_event.is_set():
                return self._failure(request, name, 410, "cancelled", "Callback request was cancelled.")
            call = grant.calls.get(request.tool_call_id)
            if call is not None:
                if call.fingerprint != fingerprint:
                    return self._failure(request, name, 409, "idempotency_conflict", "Tool call ID is already bound.")
                if call.response is None:
                    return self._failure(
                        request, name, 409, "call_in_progress", "Tool call is still running.", retriable=True,
                    )
                return deepcopy(call.response)
            if len(grant.calls) >= self._max_calls:
                return self._failure(request, name, 429, "call_limit_exceeded", "Callback call limit reached.")
            call = _Invocation(fingerprint)
            grant.calls[request.tool_call_id] = call

        try:
            if name not in grant.allowed_tools:
                response = self._failure(request, name, 403, "tool_not_allowed", "Tool is not authorized.")
            else:
                context = replace(
                    grant.context,
                    deadline=min(grant.expires_at, now + grant.context.timeout_seconds),
                    audit_context={
                        **grant.context.audit_context,
                        "request_id": request.request_id,
                        "tool_call_id": request.tool_call_id,
                    },
                )
                payload = grant.surface.execute_tool(name, request.arguments, context)
                if payload["error"] is not None:
                    # ToolSurface errors can include an invalid argument name or value.
                    error = payload["error"]
                    error["message"] = redact_diagnostic_value(error["message"])
                    text = payload["result_text"]
                    payload["result_text"] = redact_diagnostic_value(text, limit=len(text))
                    details = redact_diagnostic_value(error["details"], limit=16384)
                    try:
                        error["details"] = json.loads(details)
                    except ValueError:
                        error["details"] = {}
                result = ToolCallbackResult(request.request_id, request.tool_call_id, **payload)
                if len(json.dumps(asdict(result), allow_nan=False).encode("utf-8")) > MAX_CALLBACK_BODY_BYTES:
                    response = self._failure(request, name, 200, "result_too_large", "Callback result exceeds its limit.")
                else:
                    response = (200, result)
        except Exception:
            # The reservation stays bound even if serialization or the transport fails.
            response = self._failure(request, name, 500, "callback_failed", "Tool callback failed.")

        with self._lock:
            if grant.context.cancel_event.is_set():
                response = self._failure(request, name, 410, "cancelled", "Callback request was cancelled.")
            elif grant.expires_at <= time.monotonic():
                response = self._failure(request, name, 410, "request_expired", "Callback request has expired.")
            call.response = response
        return deepcopy(response)
