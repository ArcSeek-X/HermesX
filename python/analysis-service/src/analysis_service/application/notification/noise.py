# -*- coding: utf-8 -*-
"""In-process notification noise-control helpers.

The state in this module is intentionally process-local. It provides a small
runtime guard for duplicate/cooldown/quiet-hour suppression without adding
persistent storage, file locks, or cross-worker coordination.
"""

from __future__ import annotations

import hashlib
import logging
import threading
import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Dict, Optional, Tuple

try:  # pragma: no cover - Python <3.9 fallback is not expected in CI.
    from zoneinfo import ZoneInfo
except Exception:  # pragma: no cover
    ZoneInfo = None  # type: ignore

# W4.1：等级词表与免打扰/时区校验等**纯规则**已下沉领域层，本模块只保留
# 进程内 dedup / cooldown 状态机与门控编排（application → domain 为合法同向依赖）。
from analysis_service.domain.notification.noise_rules import (
    NOTIFICATION_SEVERITY_RANK,
    is_time_in_quiet_hours,
    normalize_notification_severity,
    parse_notification_quiet_hours,
)

logger = logging.getLogger(__name__)

_INFLIGHT_RESERVATION_SECONDS = 300


@dataclass(frozen=True)
class NotificationNoiseDecision:
    """Decision returned by the notification noise-control gate."""

    should_send: bool
    reason_code: str = "allowed"
    message: str = ""
    route_type: str = "default"
    severity: str = "info"
    dedup_key: Optional[str] = None
    cooldown_key: Optional[str] = None
    dedup_ttl_seconds: int = 0
    cooldown_seconds: int = 0
    evaluated_at: Optional[datetime] = None
    dedup_reserved: bool = False
    cooldown_reserved: bool = False
    reservation_token: Optional[str] = None


_dedup_expires_at: Dict[str, float] = {}
_cooldown_expires_at: Dict[str, float] = {}
_dedup_inflight_until: Dict[str, Tuple[float, str]] = {}
_cooldown_inflight_until: Dict[str, Tuple[float, str]] = {}
_state_lock = threading.Lock()


def reset_notification_noise_state() -> None:
    """Clear process-local notification noise state. Intended for tests."""
    with _state_lock:
        _dedup_expires_at.clear()
        _cooldown_expires_at.clear()
        _dedup_inflight_until.clear()
        _cooldown_inflight_until.clear()


def _resolve_now(timezone_name: Optional[str], now: Optional[datetime]) -> datetime:
    """按指定时区解析当前时间（可注入 now 便于测试）。"""
    raw_timezone = str(timezone_name or "").strip()
    if raw_timezone:
        if ZoneInfo is None:
            raise ValueError("zoneinfo is unavailable")
        tz = ZoneInfo(raw_timezone)
        if now is None:
            return datetime.now(tz)
        if now.tzinfo is None:
            return now.replace(tzinfo=tz)
        return now.astimezone(tz)

    if now is None:
        return datetime.now().astimezone()
    if now.tzinfo is not None:
        return now.astimezone()
    return now


def _timestamp(now: datetime) -> float:
    """将 datetime 转换为 Unix 时间戳。"""
    return now.timestamp()


def _cleanup_expired(now_ts: float) -> None:
    """清理已过期的噪声抑制状态条目。"""
    expired_dedup = [key for key, expires_at in _dedup_expires_at.items() if expires_at <= now_ts]
    for key in expired_dedup:
        _dedup_expires_at.pop(key, None)

    expired_cooldown = [key for key, expires_at in _cooldown_expires_at.items() if expires_at <= now_ts]
    for key in expired_cooldown:
        _cooldown_expires_at.pop(key, None)

    expired_dedup_inflight = [
        key
        for key, (expires_at, _token) in _dedup_inflight_until.items()
        if expires_at <= now_ts
    ]
    for key in expired_dedup_inflight:
        _dedup_inflight_until.pop(key, None)

    expired_cooldown_inflight = [
        key
        for key, (expires_at, _token) in _cooldown_inflight_until.items()
        if expires_at <= now_ts
    ]
    for key in expired_cooldown_inflight:
        _cooldown_inflight_until.pop(key, None)


def _stable_content_hash(content: str) -> str:
    """计算消息内容的稳定哈希。"""
    return hashlib.sha256((content or "").encode("utf-8")).hexdigest()


def _state_key(prefix: str, route_type: str, severity: str, key: str) -> str:
    """按前缀/路由类型/级别/业务键构造状态键。"""
    return f"{prefix}:{route_type}:{severity}:{key}"


def _build_keys(
    *,
    content: str,
    route_type: str,
    severity: str,
    dedup_key: Optional[str],
    cooldown_key: Optional[str],
) -> Tuple[str, str]:
    """为噪声判定构造一组候选状态键。"""
    dedup_part = str(dedup_key).strip() if dedup_key else _stable_content_hash(content)
    cooldown_part = str(cooldown_key).strip() if cooldown_key else "default"
    return (
        _state_key("dedup", route_type, severity, dedup_part),
        _state_key("cooldown", route_type, severity, cooldown_part),
    )


def evaluate_notification_noise(
    config: object,
    *,
    content: str,
    route_type: Optional[str],
    severity: Optional[str] = None,
    dedup_key: Optional[str] = None,
    cooldown_key: Optional[str] = None,
    now: Optional[datetime] = None,
) -> NotificationNoiseDecision:
    """Evaluate whether static notification channels should be sent.

    This function is fail-open: invalid runtime state or unexpected exceptions
    produce an allow decision and a warning log rather than blocking notification.
    """
    try:
        return _evaluate_notification_noise(
            config,
            content=content,
            route_type=route_type,
            severity=severity,
            dedup_key=dedup_key,
            cooldown_key=cooldown_key,
            now=now,
        )
    except Exception as exc:  # pragma: no cover - defensive behavior is tested via monkeypatch.
        logger.warning("通知降噪判断失败，将继续发送静态通知渠道: %s", exc)
        return NotificationNoiseDecision(
            should_send=True,
            reason_code="noise_check_failed_open",
            message="Noise-control check failed open.",
            route_type=str(route_type or "default").strip().lower() or "default",
            severity=normalize_notification_severity(route_type, severity),
        )


def _evaluate_notification_noise(
    config: object,
    *,
    content: str,
    route_type: Optional[str],
    severity: Optional[str],
    dedup_key: Optional[str],
    cooldown_key: Optional[str],
    now: Optional[datetime],
) -> NotificationNoiseDecision:
    """评估通知是否应被噪声抑制，返回判定结果。"""
    route = str(route_type or "default").strip().lower() or "default"
    resolved_severity = normalize_notification_severity(route, severity)
    dedup_ttl = max(0, int(getattr(config, "notification_dedup_ttl_seconds", 0) or 0))
    cooldown = max(0, int(getattr(config, "notification_cooldown_seconds", 0) or 0))
    quiet_hours_raw = getattr(config, "notification_quiet_hours", "") or ""
    timezone_name = getattr(config, "notification_timezone", "") or ""
    min_severity_raw = str(getattr(config, "notification_min_severity", "") or "").strip().lower()

    effective_now = _resolve_now(timezone_name, now)
    now_ts = _timestamp(effective_now)
    decision_base = {
        "route_type": route,
        "severity": resolved_severity,
        "dedup_ttl_seconds": dedup_ttl,
        "cooldown_seconds": cooldown,
        "evaluated_at": effective_now,
    }

    if min_severity_raw:
        if min_severity_raw not in NOTIFICATION_SEVERITY_RANK:
            logger.warning("NOTIFICATION_MIN_SEVERITY=%s 无效，将忽略最低级别过滤", min_severity_raw)
        elif NOTIFICATION_SEVERITY_RANK[resolved_severity] < NOTIFICATION_SEVERITY_RANK[min_severity_raw]:
            return NotificationNoiseDecision(
                should_send=False,
                reason_code="min_severity",
                message=(
                    f"通知级别 {resolved_severity} 低于最低级别 {min_severity_raw}，"
                    "已跳过静态通知渠道。"
                ),
                **decision_base,
            )

    quiet_hours = parse_notification_quiet_hours(quiet_hours_raw)
    if quiet_hours and is_time_in_quiet_hours(effective_now, quiet_hours):
        return NotificationNoiseDecision(
            should_send=False,
            reason_code="quiet_hours",
            message=f"当前时间处于静默时段 {quiet_hours_raw}，已跳过静态通知渠道。",
            **decision_base,
        )

    dedup_state_key, cooldown_state_key = _build_keys(
        content=content,
        route_type=route,
        severity=resolved_severity,
        dedup_key=dedup_key,
        cooldown_key=cooldown_key,
    )
    with _state_lock:
        _cleanup_expired(now_ts)
        if dedup_ttl > 0 and _dedup_expires_at.get(dedup_state_key, 0) > now_ts:
            return NotificationNoiseDecision(
                should_send=False,
                reason_code="dedup",
                message="通知内容在去重 TTL 内已发送，已跳过静态通知渠道。",
                dedup_key=dedup_state_key,
                cooldown_key=cooldown_state_key,
                **decision_base,
            )
        dedup_inflight = _dedup_inflight_until.get(dedup_state_key)
        if dedup_ttl > 0 and dedup_inflight and dedup_inflight[0] > now_ts:
            return NotificationNoiseDecision(
                should_send=False,
                reason_code="dedup_inflight",
                message="同一通知正在发送中，已跳过静态通知渠道。",
                dedup_key=dedup_state_key,
                cooldown_key=cooldown_state_key,
                **decision_base,
            )
        if cooldown > 0 and _cooldown_expires_at.get(cooldown_state_key, 0) > now_ts:
            return NotificationNoiseDecision(
                should_send=False,
                reason_code="cooldown",
                message="通知冷却时间尚未结束，已跳过静态通知渠道。",
                dedup_key=dedup_state_key,
                cooldown_key=cooldown_state_key,
                **decision_base,
            )
        cooldown_inflight = _cooldown_inflight_until.get(cooldown_state_key)
        if cooldown > 0 and cooldown_inflight and cooldown_inflight[0] > now_ts:
            return NotificationNoiseDecision(
                should_send=False,
                reason_code="cooldown_inflight",
                message="同一通知正在发送中，已跳过静态通知渠道。",
                dedup_key=dedup_state_key,
                cooldown_key=cooldown_state_key,
                **decision_base,
            )

        reservation_until = now_ts + _INFLIGHT_RESERVATION_SECONDS
        dedup_reserved = dedup_ttl > 0
        cooldown_reserved = cooldown > 0
        reservation_token = uuid.uuid4().hex if dedup_reserved or cooldown_reserved else None
        if dedup_reserved:
            _dedup_inflight_until[dedup_state_key] = (reservation_until, reservation_token)
        if cooldown_reserved:
            _cooldown_inflight_until[cooldown_state_key] = (reservation_until, reservation_token)

    return NotificationNoiseDecision(
        should_send=True,
        dedup_key=dedup_state_key,
        cooldown_key=cooldown_state_key,
        dedup_reserved=dedup_reserved,
        cooldown_reserved=cooldown_reserved,
        reservation_token=reservation_token,
        **decision_base,
    )


def _release_reserved_locked(decision: NotificationNoiseDecision) -> None:
    """在持锁状态下释放已预占的抑制名额。"""
    if decision.dedup_reserved and decision.dedup_key:
        dedup_inflight = _dedup_inflight_until.get(decision.dedup_key)
        if dedup_inflight and dedup_inflight[1] == decision.reservation_token:
            _dedup_inflight_until.pop(decision.dedup_key, None)
    if decision.cooldown_reserved and decision.cooldown_key:
        cooldown_inflight = _cooldown_inflight_until.get(decision.cooldown_key)
        if cooldown_inflight and cooldown_inflight[1] == decision.reservation_token:
            _cooldown_inflight_until.pop(decision.cooldown_key, None)


def release_notification_noise(decision: NotificationNoiseDecision) -> None:
    """Release in-flight reservation without recording dedup/cooldown state."""
    if not decision.should_send:
        return

    try:
        with _state_lock:
            _release_reserved_locked(decision)
    except Exception as exc:  # pragma: no cover - defensive branch.
        logger.warning("通知降噪发送中状态释放失败，忽略该错误: %s", exc)


def record_notification_noise(decision: NotificationNoiseDecision, now: Optional[datetime] = None) -> None:
    """Record dedup/cooldown state after a static notification send succeeds."""
    if not decision.should_send or decision.evaluated_at is None:
        return

    try:
        record_at = now
        if record_at is None:
            record_at = datetime.now(decision.evaluated_at.tzinfo)
        now_ts = _timestamp(record_at)
        with _state_lock:
            _cleanup_expired(now_ts)
            _release_reserved_locked(decision)
            if decision.dedup_ttl_seconds > 0 and decision.dedup_key:
                _dedup_expires_at[decision.dedup_key] = now_ts + decision.dedup_ttl_seconds
            if decision.cooldown_seconds > 0 and decision.cooldown_key:
                _cooldown_expires_at[decision.cooldown_key] = now_ts + decision.cooldown_seconds
    except Exception as exc:  # pragma: no cover - defensive branch.
        logger.warning("通知降噪状态记录失败，忽略该错误: %s", exc)
