# -*- coding: utf-8 -*-
"""
Shared runner — extracted LLM + tool execution loop.

Provides ``run_agent_loop``, the single authoritative implementation of the
ReAct execute-loop that was previously inlined inside ``AgentExecutor._run_loop``.
All current and future agents should delegate to this runner instead of
re-implementing the loop themselves.

Design goals:
- Keep the same observable behaviour as the original ``_run_loop``
- Accept pluggable callbacks for progress, message history, and result handling
- Remain stateless — all mutable state lives in the caller
"""

from __future__ import annotations

import json
import logging
import re
import threading
from functools import partial
from typing import Any, Callable, Dict, List, Optional

from agent_service.contracts import AgentLLMPort
from agent_service import RunLoopResult, run_agent_loop as run_loop, execute_tools
from analysis_service.application.agent.dashboard_payload import sanitize_agent_dashboard_payload
from analysis_service.application.agent.tools.registry import ToolRegistry
from analysis_service.application.agent.tools.execution import (
    _build_tool_cache_key,
    _guard_tool_stock_scope,
    _is_stock_scoped_tool,
    _normalize_guard_stock_code,
    _normalize_tool_stock_code,
    execute_runner_tool_call,
    serialize_tool_result,
)
from analysis_service.application.agent.stock_scope import StockScope
from analysis_service.utils.data_processing import normalize_report_signal_attribution

logger = logging.getLogger(__name__)

# --- UsageTelemetryPort seam (D-01, mirrors A2 MarketDataPort) ---
_usage_telemetry_port = None  # type: ignore[assignment]


def set_usage_telemetry_port(port) -> None:
    """装配 UsageTelemetryPort（幂等、允许置 None 回退）。"""
    global _usage_telemetry_port
    _usage_telemetry_port = port


def _should_persist_usage_telemetry(usage) -> bool:
    """Return whether usage should be persisted; degrade to skip when unwired."""
    port = _usage_telemetry_port
    if port is None:
        logger.debug("UsageTelemetryPort not configured; skipping usage telemetry persist.")
        return False
    return port.should_persist(usage)


__all__ = [
    "RunLoopResult",
    "parse_dashboard_json",
    "run_agent_loop",
    "serialize_tool_result",
    "try_parse_json",
    "_build_tool_cache_key",
    "_guard_tool_stock_scope",
    "_is_stock_scoped_tool",
    "_normalize_guard_stock_code",
    "_normalize_tool_stock_code",
]

# Tool name → friendly label for progress messages
_THINKING_TOOL_LABELS: Dict[str, str] = {
    "get_realtime_quote": "行情获取",
    "get_daily_history": "K线数据获取",
    "analyze_trend": "技术指标分析",
    "get_chip_distribution": "筹码分布分析",
    "search_stock_news": "新闻搜索",
    "search_comprehensive_intel": "综合情报搜索",
    "get_market_indices": "市场概览获取",
    "get_sector_rankings": "行业板块分析",
    "get_analysis_context": "历史分析上下文",
    "get_stock_info": "基本信息获取",
    "analyze_pattern": "K线形态识别",
    "get_volume_analysis": "量能分析",
    "calculate_ma": "均线计算",
    "get_skill_backtest_summary": "技能回测概览",
    "get_strategy_backtest_summary": "策略回测概览",
    "get_stock_backtest_summary": "个股回测数据",
}


# ============================================================
# RunLoopResult — the output of one run_agent_loop invocation
# ============================================================

# ============================================================
# Helpers
# ============================================================

def parse_dashboard_json(content: str) -> Optional[Dict[str, Any]]:
    """Extract and parse a Decision Dashboard JSON from agent text.

    Tries multiple strategies:
    1. Markdown code blocks (```json ... ```)
    2. Raw JSON parse
    3. ``json_repair`` library
    4. Brace-delimited substring
    """
    if not content:
        return None

    from json_repair import repair_json

    # Strategy 1: markdown code blocks
    json_blocks = re.findall(r"```(?:json)?\s*\n?(.*?)\n?```", content, re.DOTALL)
    if json_blocks:
        for block in json_blocks:
            parsed = _try_parse_json(block)
            if parsed is not None:
                return _finalize_dashboard_payload(parsed)
            parsed = _try_repair_json(block, repair_json)
            if parsed is not None:
                return _finalize_dashboard_payload(parsed)

    # Strategy 2: raw parse
    parsed = _try_parse_json(content)
    if parsed is not None:
        return _finalize_dashboard_payload(parsed)

    # Strategy 3: json_repair on full content
    parsed = _try_repair_json(content, repair_json)
    if parsed is not None:
        return _finalize_dashboard_payload(parsed)

    # Strategy 4: brace-delimited
    brace_start = content.find("{")
    brace_end = content.rfind("}")
    if brace_start >= 0 and brace_end > brace_start:
        candidate = content[brace_start : brace_end + 1]
        parsed = _try_parse_json(candidate)
        if parsed is not None:
            return _finalize_dashboard_payload(parsed)
        parsed = _try_repair_json(candidate, repair_json)
        if parsed is not None:
            return _finalize_dashboard_payload(parsed)

    logger.warning("Failed to parse dashboard JSON from agent response")
    return None


def _finalize_dashboard_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Sanitize reserved fields before running normal dashboard normalization."""
    sanitized = sanitize_agent_dashboard_payload(payload)
    normalize_report_signal_attribution(sanitized)
    return sanitized


def try_parse_json(text: str) -> Optional[Dict[str, Any]]:
    """Best-effort JSON dict extraction from LLM text.

    Handles:
    1. Direct JSON parse
    2. Markdown code fences (```json ... ```)
    3. Brace-delimited substring
    4. ``json_repair`` fallback for slightly malformed JSON

    This is the shared utility that all agent ``post_process`` methods
    should use instead of duplicating the same logic.
    """
    if not text:
        return None

    candidates: List[str] = []
    cleaned = text.strip()
    if cleaned:
        candidates.append(cleaned)

    if cleaned.startswith("```"):
        unfenced = re.sub(r'^```(?:json)?\s*', '', cleaned)
        unfenced = re.sub(r'\s*```$', '', unfenced)
        if unfenced:
            candidates.append(unfenced.strip())

    fenced_blocks = re.findall(r"```(?:json)?\s*\n?(.*?)\n?```", text, re.DOTALL)
    for block in fenced_blocks:
        block = block.strip()
        if block:
            candidates.append(block)

    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        snippet = text[start:end + 1].strip()
        if snippet:
            candidates.append(snippet)

    seen: set[str] = set()
    unique_candidates: List[str] = []
    for candidate in candidates:
        if candidate not in seen:
            seen.add(candidate)
            unique_candidates.append(candidate)

    for candidate in unique_candidates:
        try:
            obj = json.loads(candidate)
            if isinstance(obj, dict):
                return obj
        except (json.JSONDecodeError, ValueError):
            continue

    try:
        from json_repair import repair_json
    except Exception:
        repair_json = None

    if repair_json is not None:
        for candidate in unique_candidates:
            repaired = _try_repair_json(candidate, repair_json)
            if repaired is not None:
                return repaired

    return None


# Keep private alias used internally by parse_dashboard_json
_try_parse_json = try_parse_json


def _try_repair_json(text: str, repair_fn: Callable) -> Optional[Dict[str, Any]]:
    """尝试修复并解析非标准 JSON 文本。"""
    try:
        repaired = repair_fn(text)
        obj = json.loads(repaired)
        return obj if isinstance(obj, dict) else None
    except Exception:
        return None


def _stock_guard_log_fields(result: dict) -> dict:
    return {
        "expected_stock_code": result.get("expected_stock_code"),
        "requested_stock_code": result.get("requested_stock_code"),
        "allowed_stock_codes": result.get("allowed_stock_codes", []),
    }


def _persist_usage(usage, model: str) -> None:
    if _should_persist_usage_telemetry(usage):
        _usage_telemetry_port.persist(usage, model, call_type="agent")


def run_agent_loop(
    *,
    messages: List[Dict[str, Any]],
    tool_registry: ToolRegistry,
    llm_adapter: AgentLLMPort,
    max_steps: int = 10,
    progress_callback: Optional[Callable[[Dict[str, Any]], None]] = None,
    thinking_labels: Optional[Dict[str, str]] = None,
    max_wall_clock_seconds: Optional[float] = None,
    tool_call_timeout_seconds: Optional[float] = None,
    stock_scope: Optional[StockScope] = None,
    emit_stage_events: bool = True,
    cancel_event: Optional[threading.Event] = None,
) -> RunLoopResult:
    """Run the shared loop with the stock scope policy and telemetry adapter."""
    return run_loop(
        messages=messages, tool_registry=tool_registry, llm_adapter=llm_adapter,
        max_steps=max_steps, progress_callback=progress_callback,
        thinking_labels=thinking_labels or _THINKING_TOOL_LABELS,
        max_wall_clock_seconds=max_wall_clock_seconds,
        tool_call_timeout_seconds=tool_call_timeout_seconds,
        execute_tool=partial(execute_runner_tool_call, stock_scope=stock_scope),
        guard_log_fields=_stock_guard_log_fields, usage_sink=_persist_usage,
        emit_stage_events=emit_stage_events, cancel_event=cancel_event,
    )


def _execute_tools(
    tool_calls, tool_registry: ToolRegistry, step: int,
    progress_callback: Optional[Callable], tool_calls_log: List[Dict[str, Any]],
    non_retriable_tool_results: Optional[Dict[str, str]] = None,
    tool_wait_timeout_seconds: Optional[float] = None,
    stock_scope: Optional[StockScope] = None,
) -> List[Dict[str, Any]]:
    """Execute a parallel tool batch with the stock scope policy."""
    return execute_tools(
        tool_calls, tool_registry, step, progress_callback, tool_calls_log,
        non_retriable_tool_results, tool_wait_timeout_seconds,
        execute_tool=partial(execute_runner_tool_call, stock_scope=stock_scope),
        guard_log_fields=_stock_guard_log_fields,
    )
