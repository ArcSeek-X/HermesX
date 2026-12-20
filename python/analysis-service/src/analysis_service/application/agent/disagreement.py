# -*- coding: utf-8 -*-
"""
Low-sensitivity disagreement summary for multi-agent decision synthesis.

This module intentionally exposes pure functions only.  The orchestrator owns
when to compute the summary; DecisionAgent owns how to present it to the LLM.

多智能体决策合成用的低敏感度分歧摘要。本模块仅暴露纯函数，由编排器决定何时计算、
DecisionAgent 决定如何向 LLM 呈现。将意见按多空/中性分桶，结合风险覆盖与降级结果分类冲突类型。
"""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any, Dict, List

from analysis_service.application.agent.protocols import AgentContext, is_valid_strategy_signal
from analysis_service.application.agent.risk_override import build_risk_override_plan

_BULLISH_SIGNALS = {"strong_buy", "buy"}
_BEARISH_SIGNALS = {"strong_sell", "sell"}
_RISK_AGENT_NAMES = {"risk"}
_SUMMARY_STAGE_LIMIT = 8


def build_agent_disagreement_summary(
    ctx: AgentContext,
    *,
    risk_override_enabled: bool = True,
) -> Dict[str, Any]:
    """Build a structured, low-sensitivity summary of prior agent disagreement.

    Per docs/multi-strategy-contract.md §"Disagreement": ctx.opinions is
    already partitioned by the orchestrator, so invalid skill opinions
    never appear here. Invalid counts come from ctx.meta["invalid_opinions"]
    (Diagnostics), not from re-filtering.
    """
    buckets = {
        "bullish_agents": [],
        "bearish_agents": [],
        "neutral_agents": [],
    }

    valid_count = 0
    for opinion in ctx.opinions:
        if not is_valid_strategy_signal(opinion.signal):
            continue
        valid_count += 1
        signal = _effective_signal(opinion.agent_name, opinion.signal)
        agent_summary = _summarize_opinion(opinion.agent_name, signal, opinion.confidence)
        if signal in _BULLISH_SIGNALS:
            buckets["bullish_agents"].append(agent_summary)
        elif signal in _BEARISH_SIGNALS:
            buckets["bearish_agents"].append(agent_summary)
        else:
            buckets["neutral_agents"].append(agent_summary)

    risk_override_plan = build_risk_override_plan(
        ctx,
        override_enabled=risk_override_enabled,
    )
    degraded_result = _build_degraded_result(ctx)
    conflict_type = _classify_conflict_type(
        buckets["bullish_agents"],
        buckets["bearish_agents"],
        buckets["neutral_agents"],
        risk_override_plan.override_enabled and risk_override_plan.override_trigger_present,
        degraded_result,
    )

    invalid_bucket = ctx.meta.get("invalid_opinions") or []
    if not isinstance(invalid_bucket, list):
        invalid_bucket = []

    result = {
        **buckets,
        "conflict_type": conflict_type,
        "decision_path_hint": _decision_path_hint(conflict_type),
        "risk_override_present": risk_override_plan.override_enabled
        and risk_override_plan.override_trigger_present,
        "risk_control": risk_override_plan.to_low_sensitivity_dict(),
        "degraded_result": degraded_result,
        "valid_opinion_count": valid_count,
    }

    if invalid_bucket:
        result["diagnostics"] = {
            "invalid_opinions": [
                {
                    "agent_name": str(item.get("agent_name") or "unknown"),
                    "reason": str(item.get("reason") or "unrecognized_signal"),
                }
                for item in invalid_bucket
                if isinstance(item, dict)
            ],
            "invalid_count": len(invalid_bucket),
        }

    return result


def _summarize_opinion(agent_name: str, signal: Any, confidence: Any) -> Dict[str, Any]:
    """Keep only low-sensitivity opinion metadata for downstream synthesis."""
    return {
        "agent_name": str(agent_name or "unknown"),
        "signal": _normalize_signal(signal),
        "confidence": _safe_confidence(confidence),
    }


def _normalize_signal(signal: Any) -> str:
    """归一化策略信号：经 normalize_strategy_signal 规范化，非法信号回退 hold。"""
    from analysis_service.application.agent.protocols import normalize_strategy_signal
    canonical, invalid, _ = normalize_strategy_signal(signal)
    return "hold" if invalid else canonical


def _effective_signal(agent_name: str, signal: Any) -> str:
    """计算有效信号：风险 Agent 的看多信号强制降为 hold，其余返回归一化信号。"""
    normalized = _normalize_signal(signal)
    if _is_risk_agent(agent_name) and normalized in _BULLISH_SIGNALS:
        return "hold"
    return normalized


def _is_risk_agent(agent_name: str) -> bool:
    """判断是否为风险 Agent（agent_name 归一后属于 _RISK_AGENT_NAMES，即 'risk'）。"""
    return str(agent_name or "").strip().lower() in _RISK_AGENT_NAMES


def _safe_confidence(confidence: Any) -> float:
    """安全化为 0–1 的置信度浮点：解析失败或越界则截断并保留两位小数。"""
    try:
        value = float(confidence)
    except (TypeError, ValueError):
        value = 0.0
    return round(max(0.0, min(1.0, value)), 2)


def _build_degraded_result(ctx: AgentContext) -> Dict[str, Any]:
    """从 ctx.meta 的 degraded_stages 收集失败阶段，标记是否存在及是否含非关键阶段。"""
    stages = list(_iter_degraded_stages(ctx))
    has_non_critical = any(stage.get("non_critical") is True for stage in stages)
    return {
        "present": bool(stages),
        "non_critical_stage_present": has_non_critical,
        "stages": stages[:_SUMMARY_STAGE_LIMIT],
    }


def _iter_degraded_stages(ctx: AgentContext) -> Iterable[Dict[str, Any]]:
    """惰性产出降级阶段（stage 失败），按 (stage_name, status) 去重，最多取前 _SUMMARY_STAGE_LIMIT 条。"""
    source = ctx.meta.get("degraded_stages")
    if not isinstance(source, list):
        return

    seen = set()
    for item in source:
        if not isinstance(item, dict):
            continue
        stage_name = str(item.get("stage_name") or "").strip()
        status = str(item.get("status") or "").strip().lower()
        if not stage_name or status != "failed":
            continue
        dedupe_key = (stage_name, status)
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)
        yield {
            "stage_name": stage_name,
            "status": status,
            "non_critical": item.get("non_critical") is True,
        }


def _classify_conflict_type(
    bullish_agents: List[Dict[str, Any]],
    bearish_agents: List[Dict[str, Any]],
    neutral_agents: List[Dict[str, Any]],
    risk_override_present: bool,
    degraded_result: Dict[str, Any],
) -> str:
    """据多空/中性桶、风险覆盖与降级结果分类冲突类型（如 risk_override、mixed_directional_signals 等）。"""
    if risk_override_present:
        return "risk_override"
    if bullish_agents and bearish_agents:
        return "mixed_directional_signals"
    if degraded_result.get("present"):
        if bullish_agents and not bearish_agents:
            return "partial_bullish_with_degraded_inputs"
        if bearish_agents and not bullish_agents:
            return "partial_bearish_with_degraded_inputs"
        return "degraded_only"
    if bullish_agents and not bearish_agents:
        return "aligned_bullish" if not neutral_agents else "bullish_with_neutral"
    if bearish_agents and not bullish_agents:
        return "aligned_bearish" if not neutral_agents else "bearish_with_neutral"
    if neutral_agents:
        return "aligned_neutral"
    return "insufficient_opinions"


def _decision_path_hint(conflict_type: str) -> str:
    """按冲突类型返回决策路径提示串（用于指导最终信号生成）。"""
    hints = {
        "risk_override": "prioritize_risk_controls_and_cap_buy_signal",
        "mixed_directional_signals": "explain_cross_agent_conflict_before_final_signal",
        "degraded_only": "state_data_limitations_before_recommendation",
        "partial_bullish_with_degraded_inputs": "state_degraded_inputs_before_any_bullish_lean",
        "partial_bearish_with_degraded_inputs": "state_degraded_inputs_before_any_bearish_lean",
        "aligned_bullish": "use_bullish_consensus_with_price_and_risk_checks",
        "bullish_with_neutral": "lean_bullish_but_require_confirmation",
        "aligned_bearish": "use_bearish_consensus_and_preserve_downside_controls",
        "bearish_with_neutral": "lean_defensive_and_require_recovery_confirmation",
        "aligned_neutral": "prefer_hold_watchlist_or_range_plan",
        "insufficient_opinions": "prefer_conservative_hold_due_to_limited_agent_input",
    }
    return hints.get(conflict_type, "prefer_conservative_hold_due_to_mixed_inputs")


__all__ = ["build_agent_disagreement_summary"]
