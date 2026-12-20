# -*- coding: utf-8 -*-
"""Generation backend factory.

按 backend_id 创建对应的生成后端（LiteLLM 或本地 CLI），并注入所需的可调用对象与配置。
"""

from __future__ import annotations

from typing import Any, Optional

from agent_service.domain.generation.backend_identity import (
    LOCAL_CLI_GENERATION_BACKEND_IDS,
    LITELLM_BACKEND_ID,
)
from agent_service.contracts import GenerationBackend, GenerationError, GenerationErrorCode
from agent_service.infrastructure.generation.litellm_backend import LiteLLMCallable, LiteLLMGenerationBackend
from agent_service.infrastructure.generation.local_cli_backend import LocalCliGenerationBackend


def create_generation_backend(
    backend_id: str,
    *,
    config: Any,
    litellm_completion_callable: Optional[LiteLLMCallable] = None,
) -> GenerationBackend:
    """Create the configured generation backend."""

    normalized = (backend_id or "").strip().lower()
    if normalized == LITELLM_BACKEND_ID:
        if litellm_completion_callable is None:
            raise GenerationError(
                error_code=GenerationErrorCode.BACKEND_NOT_CONFIGURED,
                stage="configuration",
                retryable=False,
                fallbackable=False,
                backend=LITELLM_BACKEND_ID,
                provider=LITELLM_BACKEND_ID,
                details={"reason": "missing_litellm_completion_callable"},
            )
        return LiteLLMGenerationBackend(litellm_completion_callable)
    if normalized in LOCAL_CLI_GENERATION_BACKEND_IDS:
        return LocalCliGenerationBackend(config, preset_id=normalized)

    raise GenerationError(
        error_code=GenerationErrorCode.BACKEND_NOT_CONFIGURED,
        stage="configuration",
        retryable=False,
        fallbackable=False,
        backend=normalized or "unknown",
        provider=normalized or "unknown",
        details={"reason": "unknown_backend", "requested_backend": normalized},
    )
