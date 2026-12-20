# -*- coding: utf-8 -*-
"""AgentBackend contract, backend selection and the run request/result DTOs.

The LiteLLM-specific wrapper lives in
:mod:`analysis_service.infrastructure.agent_runtime.litellm_agent_backend` (it depends on the
infrastructure ``LLMToolAdapter``); this module keeps only the backend-neutral
contract so ``src/application`` stays free of infrastructure imports.

AgentBackend 契约、后端选择逻辑，以及运行请求/结果 DTO。
LiteLLM 专属封装位于 analysis_service.infrastructure.agent_runtime.litellm_agent_backend（依赖基础设施 LLMToolAdapter）；
本模块仅保留后端中立的契约，使 analysis_service.application 不引入基础设施依赖。
"""

from __future__ import annotations

import threading
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

from analysis_service.application.agent.stock_scope import StockScope


AGENT_BACKEND_ERROR_CODES = frozenset(
    {
        "command_not_found",
        "login_required",
        "capability_unsupported",
        "unsupported_agent_arch",
        "approval_required",
        "timeout",
        "cancelled",
        "protocol_error",
        "output_too_large",
        "resource_limit_exceeded",
        "tool_roundtrip_failed",
        "resource_cleanup_failed",
        "invalid_timeout",
        "unknown_backend_error",
    }
)
AGENT_BACKEND_IDS = frozenset({"auto", "litellm", "codex_app_server"})


class AgentBackendConfigError(ValueError):
    """Structured Agent backend selection error."""

    def __init__(self, code: str, message: str) -> None:
        """构造结构化后端选择错误：保存错误码并委托 ValueError 设置消息。"""
        super().__init__(message)
        self.code = code


def resolve_agent_backend_id(config: Any) -> str:
    """Resolve Chat backend; ``auto`` deliberately remains LiteLLM."""
    requested = str(getattr(config, "agent_backend", "auto") or "auto").strip().lower()
    if requested not in AGENT_BACKEND_IDS:
        raise AgentBackendConfigError(
            "capability_unsupported",
            f"Unsupported AGENT_BACKEND: {requested}",
        )
    return "litellm" if requested == "auto" else requested


@dataclass(frozen=True)
class AgentRunRequest:
    """单次 Agent 运行请求：系统提示、历史消息、用户消息、会话、股票作用域、步数与墙钟上限等。"""

    system_prompt: str
    history_messages: List[Dict[str, Any]]
    user_message: str
    session_id: str
    stock_scope: Optional[StockScope]
    max_steps: int
    max_wall_clock_seconds: Optional[float]
    progress_callback: Optional[Callable[[Dict[str, Any]], None]] = None
    cancel_event: Optional[threading.Event] = None


@dataclass
class AgentRunResult:
    """Agent 运行结果：成功标志、最终答案、工具调用日志、模型/后端、用量、诊断与错误等。"""

    success: bool = False
    final_answer: str = ""
    tool_calls_log: List[Dict[str, Any]] = field(default_factory=list)
    model: str = ""
    backend: str = ""
    usage: Optional[Dict[str, Any]] = None
    diagnostics: Dict[str, Any] = field(default_factory=dict)
    error_code: Optional[str] = None
    error_message: Optional[str] = None
    messages: List[Dict[str, Any]] = field(default_factory=list)
    total_steps: int = 0


class AgentBackend(ABC):
    """One execution backend for Agent Chat."""

    backend_id: str
    runtime_owns_loop: bool

    @abstractmethod
    def run(self, request: AgentRunRequest) -> AgentRunResult:
        """Run one Agent turn and return the normalized result."""
