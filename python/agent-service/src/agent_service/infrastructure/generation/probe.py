"""Provider model discovery and completion probes."""

import logging
from typing import Any, Dict

import requests

from agent_service.infrastructure.generation.errors import call_litellm_with_param_recovery
from agent_service.infrastructure.generation.hermes import open_hermes_no_proxy_client

logger = logging.getLogger(__name__)


class LLMProbeAdapter:
    """``ConfigProbePort`` 实现：LLM 渠道探测与运行态配置读取原语。"""

    def fetch_models_snapshot(
        self,
        *,
        url: str,
        headers: Dict[str, str],
        timeout_seconds: float,
        trust_env: bool,
    ) -> Any:
        """拉取可用模型快照。"""
        if not trust_env:
            session = requests.Session()
            session.trust_env = False
            try:
                return session.get(
                    url,
                    headers=headers,
                    timeout=timeout_seconds,
                    allow_redirects=False,
                )
            finally:
                session.close()
        return requests.get(
            url,
            headers=headers,
            timeout=timeout_seconds,
            allow_redirects=False,
        )

    def open_no_proxy_client(
        self,
        *,
        api_key: str,
        base_url: str,
        timeout_seconds: float,
    ) -> Any:
        """创建绕过代理的 HTTP 客户端。"""
        return open_hermes_no_proxy_client(
            api_key=api_key,
            base_url=base_url,
            timeout=timeout_seconds,
        )

    def completion_with_recovery(
        self,
        *,
        model: str,
        call_kwargs: Dict[str, Any],
        log_label: str,
    ) -> Any:
        """带故障恢复的模型调用。"""
        import litellm

        return call_litellm_with_param_recovery(
            lambda kwargs: litellm.completion(**kwargs),
            model=model,
            call_kwargs=call_kwargs,
            logger=logger,
            log_label=log_label,
        )

    def litellm_completion(self, **kwargs: Any) -> Any:
        """执行 LiteLLM 生成调用。"""
        import litellm

        return litellm.completion(**kwargs)

    def register_fallback_pricing(self, resolved_model: str, config_model_list: Any) -> None:
        """注册回退定价信息。"""
        from agent_service.infrastructure.agent_runtime.llm_adapter import (
            register_fallback_model_pricing,
            resolve_fallback_litellm_wire_models,
        )

        # Register fallback pricing for OpenAI-compatible models to prevent cost calculation errors
        register_fallback_model_pricing(
            resolve_fallback_litellm_wire_models(resolved_model, config_model_list)
        )

