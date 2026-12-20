"""SDK implementation for LiteLLM Router, direct and Hermes no-proxy calls."""
from __future__ import annotations

import importlib
import logging
import threading
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any, Callable, Dict, Iterator, List, Optional

import litellm

logger = logging.getLogger(__name__)


class LiteLLMRuntimeAdapter:
    """``LiteLLMRuntimePort`` 的 litellm SDK 实现（无状态，可幂等多次装配）。"""

    def build_router(self, *, model_list: List[Dict[str, Any]]) -> Optional[Any]:
        """构造 litellm Router；签名不兼容（TypeError）时返回 None（原兜底分支）。"""
        if not model_list:
            return None
        try:
            return litellm.Router(
                model_list=model_list,
                routing_strategy="simple-shuffle",
                num_retries=2,
            )
        except TypeError:
            logger.debug("Analyzer LLM: Router constructor signature not compatible; fallback to direct mode")
            return None

    def completion_direct(self, **kwargs: Any) -> Any:
        """裸 ``litellm.completion`` 直调（调用时刻解析属性，保持 patch 语义）。"""
        return litellm.completion(**kwargs)

    def completion_no_proxy(
        self,
        *,
        api_key: str,
        base_url: str,
        timeout: float,
        call_kwargs: Dict[str, Any],
    ) -> Any:
        """Hermes 无代理客户端成对调用（contextmanager 开/还原与补全不可拆）。"""
        from agent_service.infrastructure.generation.hermes import open_hermes_no_proxy_client

        hermes_kwargs = dict(call_kwargs)
        with open_hermes_no_proxy_client(api_key=api_key, base_url=base_url, timeout=timeout) as client:
            hermes_kwargs["client"] = client
            return litellm.completion(**hermes_kwargs)

    def register_fallback_pricing(self, models: List[str]) -> None:
        """fallback wire 模型零价注册（源模块函数，调用时刻惰性解析）。"""
        from agent_service.infrastructure.agent_runtime.llm_adapter import register_fallback_model_pricing

        register_fallback_model_pricing(models)
