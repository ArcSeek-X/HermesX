# -*- coding: utf-8 -*-
"""Stock-specific tool execution policy, backed by the reusable agent runtime."""

from __future__ import annotations

from dataclasses import dataclass
from functools import partial
from typing import Any, Dict, Iterable, List, Optional

from agent_service import (
    ToolAccessContext as BaseToolAccessContext,
    ToolExecutionCancelled,
    ToolExecutionDeadlineExceeded,
    bind_tool_execution_context,
    build_tool_audit,
    build_tool_cache_key,
    check_tool_execution,
    execute_runner_tool_call as execute_tool_call,
    redact_diagnostic_value,
    redact_external_tool_result,
    reset_tool_execution_context,
    serialize_tool_result,
)
from analysis_service.application.agent.tools.registry import ToolRegistry

__all__ = [
    "ToolAccessContext", "ToolExecutionCancelled", "ToolExecutionDeadlineExceeded",
    "bind_tool_execution_context", "build_tool_audit", "check_tool_execution",
    "execute_runner_tool_call", "redact_diagnostic_value", "redact_external_tool_result",
    "reset_tool_execution_context", "serialize_tool_result",
]


@dataclass
class ToolAccessContext(BaseToolAccessContext):
    """Tool Surface access parameters for stock analysis."""

    stock_scope: Any = None
    market: Optional[str] = None
    time_range: Optional[dict] = None
    data_sources: Optional[List[str]] = None


def _normalize_tool_stock_code(value: Any) -> Any:
    """Canonicalize stock code arguments so equivalent HK variants share one cache key."""
    if not isinstance(value, str):
        return value

    text = value.strip().upper()
    if not text:
        return text

    if text.endswith(".HK"):
        base = text[:-3]
        if base.isdigit() and 1 <= len(base) <= 5:
            return f"HK{base.zfill(5)}"

    if text.startswith("HK"):
        base = text[2:]
        if base.isdigit() and 1 <= len(base) <= 5:
            return f"HK{base.zfill(5)}"

    if text.isdigit() and len(text) == 5:
        return f"HK{text}"

    try:
        from analysis_service.domain.market.stock_codes import canonical_stock_code, normalize_stock_code

        return canonical_stock_code(normalize_stock_code(text))
    except Exception:
        return text


def _build_tool_cache_key(tool_name: str, arguments: Dict[str, Any]) -> Optional[str]:
    """Build a stable cache key with canonical stock-code arguments."""
    if not isinstance(arguments, dict):
        return None
    normalized_args = dict(arguments)
    if "stock_code" in normalized_args:
        normalized_args["stock_code"] = _normalize_tool_stock_code(normalized_args["stock_code"])
    return build_tool_cache_key(tool_name, normalized_args)


def _is_stock_scoped_tool(tool_registry: ToolRegistry, tool_name: str) -> bool:
    """判断某工具是否为「股票作用域工具」：从注册表解析工具定义，若存在名为 stock_code 的参数即为真。"""
    tool_def = tool_registry.resolve(tool_name)
    if tool_def is None:
        return False
    return any(param.name == "stock_code" for param in tool_def.parameters)


def _normalize_guard_stock_code(value: Any) -> str:
    """守卫用的股票代码归一化：None 返回空串；整型浮点转整，借助 _normalize_tool_stock_code 统一格式，结果非字符串则转字符串。"""
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    raw = value if isinstance(value, str) else str(value)
    normalized = _normalize_tool_stock_code(raw)
    return normalized if isinstance(normalized, str) else str(normalized)


def _iter_allowed_stock_codes(stock_scope: Any) -> Iterable[Any]:
    """从 stock_scope 取允许的股票代码集合（缺省为空集合）。"""
    return getattr(stock_scope, "allowed_stock_codes", set()) or set()


def _guard_tool_stock_scope(
    tool_registry: ToolRegistry,
    tool_name: str,
    arguments: Dict[str, Any],
    stock_scope: Any,
) -> Optional[Dict[str, Any]]:
    """股票作用域守卫：当工具受 stock_code 约束且请求代码不在期望/允许集合内时，返回 stock_scope_violation 错误（不可重试）；否则返回 None 放行。"""
    if stock_scope is None or not isinstance(arguments, dict):
        return None
    if not _is_stock_scoped_tool(tool_registry, tool_name):
        return None
    if "stock_code" not in arguments:
        return None

    requested = _normalize_guard_stock_code(arguments.get("stock_code"))
    expected = _normalize_guard_stock_code(getattr(stock_scope, "expected_stock_code", ""))
    allowed = {
        normalized
        for code in _iter_allowed_stock_codes(stock_scope)
        for normalized in [_normalize_guard_stock_code(code)]
        if normalized
    }
    if requested and (requested == expected or requested in allowed):
        return None

    return {
        "error": "stock_scope_violation",
        "expected_stock_code": expected,
        "requested_stock_code": requested,
        "allowed_stock_codes": sorted(allowed),
        "retriable": False,
    }


def execute_runner_tool_call(
    *,
    tool_call: Any,
    tool_registry: ToolRegistry,
    stock_scope: Any = None,
    non_retriable_tool_results: Optional[Dict[str, str]] = None,
) -> tuple[Any, str, bool, float, bool, Optional[Dict[str, Any]]]:
    """Execute with the stock scope guard and canonical stock cache keys."""
    return execute_tool_call(
        tool_call=tool_call,
        tool_registry=tool_registry,
        non_retriable_tool_results=non_retriable_tool_results,
        cache_key_builder=_build_tool_cache_key,
        guard=partial(_guard_tool_stock_scope, stock_scope=stock_scope),
    )
