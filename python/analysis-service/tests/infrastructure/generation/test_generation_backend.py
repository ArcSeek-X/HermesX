# -*- coding: utf-8 -*-
"""Host integration tests for generation-only backends on the Agent adapter."""

from types import SimpleNamespace
from unittest.mock import patch

import pytest

from tests.support.stubs.litellm_stub import ensure_litellm_stub

ensure_litellm_stub()

from agent_service.domain.generation.backend_identity import (  # noqa: E402
    GENERATION_ONLY_BACKEND_IDS,
    LOCAL_CLI_GENERATION_BACKEND_IDS,
)


def _config(**overrides):
    defaults = {
        "generation_backend": "litellm",
        "generation_fallback_backend": "litellm",
        "agent_generation_backend": "auto",
    }
    defaults.update(overrides)
    return SimpleNamespace(**defaults)


@pytest.mark.parametrize("agent_backend", sorted(GENERATION_ONLY_BACKEND_IDS))
def test_llm_tool_adapter_local_agent_backend_is_not_silent_litellm_fallback(
    agent_backend: str,
) -> None:
    from agent_service.infrastructure.agent_runtime.llm_adapter import LLMToolAdapter

    with patch("agent_service.infrastructure.agent_runtime.llm_adapter.litellm.register_model", create=True):
        adapter = LLMToolAdapter(_config(agent_generation_backend=agent_backend))

    assert adapter.is_available is False
    response = adapter.call_completion([])
    assert response.provider == "error"
    assert "unsupported_tool_calling" in (response.content or "")
    assert agent_backend in (response.content or "")


@pytest.mark.parametrize("generation_backend", sorted(LOCAL_CLI_GENERATION_BACKEND_IDS))
def test_agent_auto_with_local_generation_backend_returns_unsupported_when_litellm_missing(
    generation_backend: str,
) -> None:
    from agent_service.infrastructure.agent_runtime.llm_adapter import LLMToolAdapter

    config = _config(
        generation_backend=generation_backend,
        agent_generation_backend="auto",
        litellm_model="",
        agent_litellm_model="",
        litellm_fallback_models=[],
        llm_model_list=[],
    )

    with patch("agent_service.infrastructure.agent_runtime.llm_adapter.litellm.register_model", create=True):
        adapter = LLMToolAdapter(config)

    assert adapter.is_available is False
    response = adapter.call_completion([], tools=[{"type": "function"}])
    assert response.provider == "error"
    assert "unsupported_tool_calling" in (response.content or "")
    assert generation_backend in (response.content or "")
