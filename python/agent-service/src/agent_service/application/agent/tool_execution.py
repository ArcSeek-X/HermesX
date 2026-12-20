# -*- coding: utf-8 -*-
"""Shared agent-tool execution helpers.

This module is intentionally runtime-neutral.  It contains the existing
runner semantics that later Tool Surface / AgentBackend adapters can reuse
without importing the full ReAct loop.

Tool execution, credential redaction, cooperative cancellation and auditing.
"""

from __future__ import annotations

import contextvars
import json
import logging
import re
import threading
import time
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, Optional

from agent_service.application.agent.tool_registry import ToolRegistry

logger = logging.getLogger(__name__)

_SUMMARY_LIMIT = 500
_TOKEN_PATTERN = re.compile(
    r"(?i)\b(?:sk|pk|ghp|gho|github_pat|xox[baprs]?|bearer)[-_a-z0-9]{12,}\b"
)
_AUTH_PATTERN = re.compile(
    r"(?i)\b((?:proxy[-_]?authorization|authorization)\s*[:=]\s*)"
    r"[^\s,;\"']+(?:\s+[^\s,;\"']+)?"
)
_URL_CREDENTIAL_PATTERN = re.compile(r"([a-z][a-z0-9+.-]*://)([^/\s:@]+):([^/\s@]+)@", re.IGNORECASE)
_HEADER_SECRET_PATTERN = re.compile(r"(?i)\b(api[-_]?key|token|secret|cookie|set-cookie)\b\s*[:=]\s*[^\s,;]+")
_QUOTED_SECRET_FIELD_PATTERN = re.compile(
    r"(?i)([\"']?(?:authorization|proxy-authorization|api[-_]?key|x-api-key|token|access[-_]?token|"
    r"refresh[-_]?token|secret|client[-_]?secret|password|passwd|cookie|set-cookie)[\"']?\s*[:=]\s*)([\"']).*?(\2)"
)
_HOME_PATH_PATTERN = re.compile(r"(/Users/[^/\s]+|/home/[^/\s]+)(/[^\s,;]*)?")
_SECRET_KEY_NAMES = {
    "authorization",
    "proxy_authorization",
    "api_key",
    "apikey",
    "x_api_key",
    "token",
    "access_token",
    "refresh_token",
    "secret",
    "client_secret",
    "password",
    "passwd",
    "cookie",
    "set_cookie",
}
_SECRET_KEY_MARKERS = ("api_key", "apikey", "token", "secret", "password", "passwd", "cookie")


@dataclass
class ToolAccessContext:
    """Execution context for Tool Surface calls."""

    backend: Optional[str] = None
    session_id: Optional[str] = None
    timeout_seconds: Optional[float] = None
    deadline: Optional[float] = None
    cancel_event: Optional[threading.Event] = None
    max_result_bytes: Optional[int] = None
    redact_result: bool = False
    audit_context: Dict[str, Any] = field(default_factory=dict)


class ToolExecutionError(Exception):
    """A handler failure with a machine-readable error code."""

    def __init__(self, code: str, message: str, *, retriable: bool = False):
        super().__init__(message)
        self.code = code
        self.retriable = retriable

    def to_dict(self) -> dict:
        return {"error": str(self), "code": self.code, "retriable": self.retriable}


class ToolExecutionCancelled(Exception):
    """Raised at a cooperative checkpoint after the caller cancels a tool."""


class ToolExecutionDeadlineExceeded(Exception):
    """Raised at a cooperative checkpoint after the tool deadline expires."""


_ACTIVE_TOOL_CONTEXT: contextvars.ContextVar[Optional[ToolAccessContext]] = contextvars.ContextVar(
    "active_tool_access_context",
    default=None,
)


def bind_tool_execution_context(context: ToolAccessContext) -> contextvars.Token:
    """Bind one Tool Surface execution context for runtime-neutral handlers."""
    return _ACTIVE_TOOL_CONTEXT.set(context)


def reset_tool_execution_context(token: contextvars.Token) -> None:
    """Restore the previous Tool Surface execution context."""
    _ACTIVE_TOOL_CONTEXT.reset(token)


def check_tool_execution() -> None:
    """Stop at a safe handler boundary when cancellation or deadline is reached."""
    context = _ACTIVE_TOOL_CONTEXT.get()
    if context is None:
        return
    if context.cancel_event is not None and context.cancel_event.is_set():
        raise ToolExecutionCancelled("Tool execution was cancelled")
    if context.deadline is not None and time.monotonic() >= context.deadline:
        raise ToolExecutionDeadlineExceeded("Tool execution deadline was exceeded")


def serialize_tool_result(result: Any) -> str:
    """Serialize a tool result to a JSON string consumable by an LLM."""
    if result is None:
        return json.dumps({"result": None})
    if isinstance(result, str):
        return result
    if isinstance(result, (dict, list)):
        try:
            return json.dumps(result, ensure_ascii=False, default=str)
        except (TypeError, ValueError):
            return str(result)
    if hasattr(result, "__dict__"):
        try:
            d = {k: v for k, v in result.__dict__.items() if not k.startswith("_")}
            return json.dumps(d, ensure_ascii=False, default=str)
        except (TypeError, ValueError):
            return str(result)
    return str(result)


def build_tool_cache_key(tool_name: str, arguments: Dict[str, Any]) -> Optional[str]:
    """Build a stable cache key for an already normalized tool call."""
    if not isinstance(arguments, dict):
        return None
    try:
        payload = json.dumps(arguments, ensure_ascii=False, sort_keys=True, default=str)
    except (TypeError, ValueError):
        return None
    return f"{tool_name}:{payload}"


def _is_non_retriable_tool_result(result: Any) -> bool:
    """Return True when a tool result explicitly tells the agent not to retry."""
    return (
        isinstance(result, dict)
        and bool(result.get("error"))
        and result.get("retriable") is False
    )


def _normalize_secret_key(key: Any) -> str:
    """将键名归一为小写、仅保留字母数字、以 _ 连接的字符串，用于密钥名比对。"""
    return re.sub(r"[^a-z0-9]+", "_", str(key).strip().lower()).strip("_")


def _is_secret_key(key: Any) -> bool:
    """判断某键名是否为敏感密钥：归一后命中 _SECRET_KEY_NAMES 或包含任一 _SECRET_KEY_MARKERS 子串即为真。"""
    normalized = _normalize_secret_key(key)
    if not normalized:
        return False
    if normalized in _SECRET_KEY_NAMES:
        return True
    return any(marker in normalized for marker in _SECRET_KEY_MARKERS)


def _redact_structured_secrets(value: Any, *, _depth: int = 0) -> Any:
    """递归脱敏结构化数据：dict 中敏感键名置 [REDACTED]、其余递归；list/tuple 逐元素递归；超过递归深度上限返回占位符。"""
    if _depth > 12:
        return "<redacted_depth_limit>"
    if isinstance(value, dict):
        redacted: Dict[Any, Any] = {}
        for key, item in value.items():
            if _is_secret_key(key):
                redacted[key] = "[REDACTED]"
            else:
                redacted[key] = _redact_structured_secrets(item, _depth=_depth + 1)
        return redacted
    if isinstance(value, list):
        return [_redact_structured_secrets(item, _depth=_depth + 1) for item in value]
    if isinstance(value, tuple):
        return [_redact_structured_secrets(item, _depth=_depth + 1) for item in value]
    return value


def _redact_json_string_if_possible(text: str) -> str:
    """若文本是 JSON 对象/数组，解析后递归脱敏再序列化返回；非 JSON 或解析失败则原样返回。"""
    stripped = text.strip()
    if not stripped or stripped[0] not in "[{":
        return text
    try:
        parsed = json.loads(text)
    except (TypeError, ValueError, json.JSONDecodeError):
        return text
    try:
        return json.dumps(_redact_structured_secrets(parsed), ensure_ascii=False, default=str)
    except (TypeError, ValueError):
        return text


def redact_external_tool_result(result: Any) -> str:
    """Serialize and redact a ToolSurface result before external roundtrip."""
    if isinstance(result, (dict, list, tuple)):
        try:
            text = json.dumps(_redact_structured_secrets(result), ensure_ascii=False, default=str)
        except (TypeError, ValueError):
            text = serialize_tool_result(result)
    elif isinstance(result, str):
        text = _redact_json_string_if_possible(result)
    else:
        text = serialize_tool_result(result)
    return redact_diagnostic_value(text, limit=max(len(text), 1))


def execute_runner_tool_call(
    *,
    tool_call: Any,
    tool_registry: ToolRegistry,
    non_retriable_tool_results: Optional[Dict[str, str]] = None,
    cache_key_builder: Callable = build_tool_cache_key,
    guard: Optional[Callable] = None,
) -> tuple[Any, str, bool, float, bool, Optional[Dict[str, Any]]]:
    """Execute a single tool call using the legacy runner semantics."""
    t0 = time.time()
    tool_def = tool_registry.resolve_provider_name(tool_call.name)
    tool_name = tool_def.name if tool_def is not None else tool_call.name
    cache_key = cache_key_builder(tool_name, tool_call.arguments)
    guard_result = guard(tool_registry, tool_name, tool_call.arguments) if guard else None
    if guard_result is not None:
        dur = round(time.time() - t0, 2)
        result_str = serialize_tool_result(guard_result)
        if cache_key and non_retriable_tool_results is not None:
            non_retriable_tool_results[cache_key] = result_str
        logger.warning("Tool '%s' blocked by execution guard", tool_call.name)
        return tool_call, result_str, False, dur, False, guard_result

    if cache_key and non_retriable_tool_results is not None and cache_key in non_retriable_tool_results:
        dur = round(time.time() - t0, 2)
        logger.info(
            "Tool '%s' skipped via non-retriable cache for arguments=%s",
            tool_call.name,
            tool_call.arguments,
        )
        return tool_call, non_retriable_tool_results[cache_key], False, dur, True, None

    try:
        res = tool_registry.execute(tool_name, **tool_call.arguments)
        res_str = serialize_tool_result(res)
        ok = True
        if cache_key and non_retriable_tool_results is not None and _is_non_retriable_tool_result(res):
            non_retriable_tool_results[cache_key] = res_str
    except ToolExecutionError as e:
        res_str = serialize_tool_result(e.to_dict())
        ok = False
        if cache_key and non_retriable_tool_results is not None and not e.retriable:
            non_retriable_tool_results[cache_key] = res_str
        logger.warning("Tool '%s' failed: %s", tool_name, e.code)
    except Exception as e:
        res_str = json.dumps({"error": str(e)})
        ok = False
        logger.warning("Tool '%s' failed: %s", tool_call.name, e)
    dur = round(time.time() - t0, 2)
    return tool_call, res_str, ok, dur, False, None


def redact_diagnostic_value(value: Any, *, limit: int = _SUMMARY_LIMIT) -> str:
    """Return a redacted and truncated diagnostic preview."""
    try:
        if isinstance(value, str):
            text = _redact_json_string_if_possible(value)
        else:
            text = json.dumps(_redact_structured_secrets(value), ensure_ascii=False, default=str)
    except Exception:
        try:
            text = str(value)
        except Exception:
            text = "<unserializable>"

    text = _AUTH_PATTERN.sub(r"\1[REDACTED]", text)
    text = _URL_CREDENTIAL_PATTERN.sub(r"\1[REDACTED]@", text)
    text = _QUOTED_SECRET_FIELD_PATTERN.sub(lambda m: f"{m.group(1)}{m.group(2)}[REDACTED]{m.group(3)}", text)
    text = _HEADER_SECRET_PATTERN.sub(lambda m: f"{m.group(1)}=[REDACTED]", text)
    text = _TOKEN_PATTERN.sub("[REDACTED_TOKEN]", text)
    text = _HOME_PATH_PATTERN.sub(lambda m: f"{m.group(1).rsplit('/', 1)[0] if '/' in m.group(1) else m.group(1)}/[REDACTED_PATH]", text)
    if len(text) > limit:
        return f"{text[:limit]}...<truncated {len(text) - limit} chars>"
    return text


def build_tool_audit(
    *,
    tool_name: str,
    arguments: Any,
    result: Any = None,
    error_code: Optional[str] = None,
    duration: float = 0.0,
    context: Optional[ToolAccessContext] = None,
) -> Dict[str, Any]:
    """Build a redacted Tool Surface audit record."""
    ctx = context or ToolAccessContext()
    payload = {
        "tool_name": tool_name,
        "arguments_summary": redact_diagnostic_value(arguments),
        "duration": round(duration, 4),
        "result_summary": redact_diagnostic_value(result),
        "error_code": error_code,
        "backend": ctx.backend,
        "session_id": ctx.session_id,
    }
    if ctx.audit_context:
        payload["audit_context"] = redact_diagnostic_value(ctx.audit_context)
    return payload
