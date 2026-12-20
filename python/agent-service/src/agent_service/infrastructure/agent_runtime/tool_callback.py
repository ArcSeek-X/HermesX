"""Client for the business host's pre-authorized reverse tool callback."""

import json
import math
from contextlib import nullcontext
from dataclasses import asdict
from urllib.parse import urlsplit

import httpx

from agent_service.contracts.agent import ToolCall
from agent_service.contracts.completion import CONTRACT_VERSION
from agent_service.contracts.tool_callback import (
    MAX_CALLBACK_BODY_BYTES,
    ToolCallbackRequest,
    ToolCallbackResult,
    valid_tool_name,
)


class RemoteToolCallbackClient:
    """Execute LLM tool calls against an explicitly configured host URL.

    The caller supplies the already-authorized request ID and original ToolCall;
    the URL and service credential cannot be selected through tool arguments.
    """

    def __init__(self, analysis_url: str, token: str, *, timeout: float = 35, client=None):
        url = urlsplit(analysis_url)
        if (
            url.scheme not in {"http", "https"} or not url.hostname
            or url.username is not None or url.password is not None or url.query or url.fragment
            or not token.strip() or not math.isfinite(timeout) or timeout <= 0
        ):
            raise ValueError("Explicit analysis service URL, token and positive timeout are required")
        self._base_url = analysis_url.rstrip("/")
        self._token = token
        self._timeout = timeout
        self._client = client

    def execute_tool_call(self, request_id: str, tool_call: ToolCall) -> ToolCallbackResult:
        request = ToolCallbackRequest(request_id, tool_call.id, tool_call.arguments)
        return self.execute(tool_call.name, request)

    def execute(self, name: str, request: ToolCallbackRequest) -> ToolCallbackResult:
        """Return structured failures per call, without automatic retries."""
        if not valid_tool_name(name):
            return ToolCallbackResult.failure(request, name, "invalid_tool_name", "Invalid tool name.")
        try:
            body = json.dumps(asdict(request), allow_nan=False, ensure_ascii=False).encode("utf-8")
            if len(body) > MAX_CALLBACK_BODY_BYTES:
                raise ValueError("Tool callback body too large")
        except (ValueError, TypeError, RecursionError):
            return ToolCallbackResult.failure(request, name, "invalid_arguments", "Invalid callback arguments.")

        try:
            connection = (
                nullcontext(self._client) if self._client is not None
                else httpx.Client(trust_env=False)
            )
            with connection as client:
                response = client.post(
                    f"{self._base_url}/internal/agent/tools/{name}/execute",
                    content=body,
                    headers={"Authorization": f"Bearer {self._token}", "Content-Type": "application/json"},
                    timeout=self._timeout,
                    follow_redirects=False,
                )
        except httpx.TimeoutException:
            return ToolCallbackResult.failure(request, name, "timeout", "Tool callback timed out.", retriable=True)
        except httpx.HTTPError:
            return ToolCallbackResult.failure(
                request, name, "service_unavailable", "Tool callback host is unavailable.", retriable=True,
            )

        if response.status_code == 401:
            return ToolCallbackResult.failure(request, name, "unauthorized", "Tool callback authentication failed.")
        try:
            if len(response.content) > MAX_CALLBACK_BODY_BYTES:
                raise ValueError("Callback response too large")
            payload = response.json()
            if not isinstance(payload, dict) or payload.get("contract_version") != CONTRACT_VERSION:
                raise ValueError("Callback response contract mismatch")
            result = ToolCallbackResult(**payload)
            if (
                result.request_id != request.request_id or result.tool_call_id != request.tool_call_id
                or result.tool_name != name or result.contract_version != CONTRACT_VERSION
                or not isinstance(result.ok, bool) or not isinstance(result.result_text, str)
                or not isinstance(result.audit, dict) or not isinstance(result.diagnostics, dict)
                or (result.ok and (result.error is not None or response.status_code != 200))
                or (not result.ok and (
                    not isinstance(result.error, dict) or not isinstance(result.error.get("code"), str)
                    or not isinstance(result.error.get("retriable"), bool)
                ))
            ):
                raise ValueError("Callback response contract mismatch")
        except (TypeError, ValueError, RecursionError):
            return ToolCallbackResult.failure(request, name, "invalid_response", "Invalid tool callback response.")
        return result
