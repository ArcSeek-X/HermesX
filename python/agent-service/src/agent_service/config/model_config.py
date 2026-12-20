"""Shared LLM model and channel environment configuration."""

import logging
import os
from dataclasses import dataclass
from typing import Any, Callable, Dict, List, Optional

from agent_service.config.channel_config import (
    parse_litellm_yaml, parse_llm_channels_with_issues,
    channels_to_model_list, legacy_keys_to_model_list,
)
from agent_service.config.llm_channels import (
    ANSPIRE_LLM_BASE_URL_DEFAULT, ANSPIRE_LLM_MODEL_DEFAULT,
    get_configured_llm_models, normalize_agent_litellm_model,
    parse_env_bool, resolve_unified_llm_temperature,
)

from agent_service.domain.generation.backend_identity import AUTO_AGENT_BACKEND_ID, LITELLM_BACKEND_ID
from agent_service.domain.generation.local_cli_policy import (
    DEFAULT_GENERATION_BACKEND_MAX_CONCURRENCY, DEFAULT_LOCAL_CLI_BACKEND_MAX_CONCURRENCY,
    DEFAULT_LOCAL_CLI_MAX_OUTPUT_BYTES, DEFAULT_LOCAL_CLI_TIMEOUT_SECONDS,
    MAX_GENERATION_BACKEND_MAX_CONCURRENCY, MAX_LOCAL_CLI_BACKEND_MAX_CONCURRENCY,
    MAX_LOCAL_CLI_OUTPUT_BYTES, MAX_LOCAL_CLI_TIMEOUT_SECONDS,
)

logger = logging.getLogger(__name__)

PROMPT_CACHE_DIAGNOSTICS_LEVELS = {"off", "basic", "debug"}


def parse_prompt_cache_diagnostics_level(value: Optional[str]) -> str:
    """Parse prompt-cache diagnostics level with a conservative fallback."""
    normalized = (value or "off").strip().lower()
    if normalized in PROMPT_CACHE_DIAGNOSTICS_LEVELS:
        return normalized
    logger.warning(
        "Invalid LLM_PROMPT_CACHE_DIAGNOSTICS_LEVEL=%r; falling back to off",
        value,
    )
    return "off"


@dataclass(repr=False)
class LLMModelConfig:
    """Runtime model settings and credentials owned by the AI service."""
    gemini_api_keys: List[str]
    anthropic_api_keys: List[str]
    deepseek_api_keys: List[str]
    openai_api_keys: List[str]
    openai_base_url: Optional[str]
    anspire_api_keys: List[str]
    openai_model: str
    litellm_config_path: Optional[str]
    litellm_fallback_models: List[str]
    litellm_model: str
    llm_blocked_hermes_routes: List[str]
    llm_blocks_legacy_fallback: bool
    llm_channel_config_issues: List[Dict[str, str]]
    llm_channel_names: List[str]
    llm_channels: List[Dict[str, Any]]
    llm_model_list: List[Dict[str, Any]]
    llm_models_source: str
    agent_litellm_model: str
    llm_temperature: float
    gemini_model: str
    anthropic_model: str
    openai_vision_model: Optional[str]
    vision_model: str
    generation_backend: str
    generation_fallback_backend: str
    agent_generation_backend: str
    llm_prompt_cache_hints_enabled: bool
    llm_prompt_cache_diagnostics_level: str
    generation_backend_timeout_seconds: int = DEFAULT_LOCAL_CLI_TIMEOUT_SECONDS
    generation_backend_max_output_bytes: int = DEFAULT_LOCAL_CLI_MAX_OUTPUT_BYTES
    generation_backend_max_concurrency: int = DEFAULT_GENERATION_BACKEND_MAX_CONCURRENCY
    local_cli_backend_max_concurrency: int = DEFAULT_LOCAL_CLI_BACKEND_MAX_CONCURRENCY
    opencode_cli_model: str = ""


def _bounded_env_int(name: str, default: int, maximum: int) -> int:
    raw = os.getenv(name, "").strip()
    try:
        return min(max(int(raw or default), 1), maximum)
    except ValueError:
        logger.warning("Invalid %s; falling back to %s", name, default)
        return default


def load_llm_model_config(parse_yaml: Callable = parse_litellm_yaml) -> LLMModelConfig:
    """Compile environment variables into the shared runtime model configuration."""
    # === LiteLLM multi-key parsing ===
    # GEMINI_API_KEYS (comma-separated) > GEMINI_API_KEY (single)
    _gemini_keys_raw = os.getenv('GEMINI_API_KEYS', '')
    gemini_api_keys = [k.strip() for k in _gemini_keys_raw.split(',') if k.strip()]
    _single_gemini = os.getenv('GEMINI_API_KEY', '').strip()
    if not gemini_api_keys and _single_gemini:
        gemini_api_keys = [_single_gemini]

    # ANTHROPIC_API_KEYS > ANTHROPIC_API_KEY
    _anthropic_keys_raw = os.getenv('ANTHROPIC_API_KEYS', '')
    anthropic_api_keys = [k.strip() for k in _anthropic_keys_raw.split(',') if k.strip()]
    _single_anthropic = os.getenv('ANTHROPIC_API_KEY', '').strip()
    if not anthropic_api_keys and _single_anthropic:
        anthropic_api_keys = [_single_anthropic]

    # OPENAI_API_KEYS > AIHUBMIX_KEY > OPENAI_API_KEY
    _aihubmix = os.getenv('AIHUBMIX_KEY', '').strip()
    _openai_keys_raw = os.getenv('OPENAI_API_KEYS', '')
    openai_api_keys = [k.strip() for k in _openai_keys_raw.split(',') if k.strip()]
    if not openai_api_keys:
        _single_openai = os.getenv('OPENAI_API_KEY', '').strip()
        _fallback_key = _aihubmix or _single_openai
        if _fallback_key:
            openai_api_keys = [_fallback_key]
    openai_base_url = os.getenv('OPENAI_BASE_URL') or (
        'https://aihubmix.com/v1' if _aihubmix else None
    )

    # DEEPSEEK_API_KEYS > DEEPSEEK_API_KEY (independent from OpenAI-compatible layer)
    _deepseek_keys_raw = os.getenv('DEEPSEEK_API_KEYS', '')
    deepseek_api_keys = [k.strip() for k in _deepseek_keys_raw.split(',') if k.strip()]
    if not deepseek_api_keys:
        _single_deepseek = os.getenv('DEEPSEEK_API_KEY', '').strip()
        if _single_deepseek:
            deepseek_api_keys = [_single_deepseek]

    # Anspire Open shares the same key as Anspire Search and exposes an
    # OpenAI-compatible LLM gateway.  When no other OpenAI-compatible key is
    # configured, use ANSPIRE_API_KEYS as the legacy openai-compatible
    # provider so "one key" setups work without LLM_CHANNELS.
    anspire_keys_str = os.getenv('ANSPIRE_API_KEYS', '')
    anspire_api_keys = [k.strip() for k in anspire_keys_str.split(',') if k.strip()]
    anspire_llm_enabled = parse_env_bool(os.getenv('ANSPIRE_LLM_ENABLED'), default=True)
    anspire_llm_base_url = (
        os.getenv('ANSPIRE_LLM_BASE_URL') or ANSPIRE_LLM_BASE_URL_DEFAULT
    ).strip()
    _anspire_llm_model_env = os.getenv('ANSPIRE_LLM_MODEL', '').strip()
    anspire_channel_disabled = False
    for _raw_channel in os.getenv('LLM_CHANNELS', '').split(','):
        if _raw_channel.strip().lower() != "anspire":
            continue
        _channel_enabled_raw = os.getenv('LLM_ANSPIRE_ENABLED')
        if _channel_enabled_raw is not None and _channel_enabled_raw.strip():
            anspire_channel_disabled = not parse_env_bool(_channel_enabled_raw, default=True)
        else:
            anspire_channel_disabled = not anspire_llm_enabled
        break
    using_anspire_llm_legacy = bool(
        anspire_llm_enabled
        and not anspire_channel_disabled
        and anspire_api_keys
        and not openai_api_keys
    )
    if using_anspire_llm_legacy:
        openai_api_keys = list(anspire_api_keys)
        openai_base_url = anspire_llm_base_url

    # LITELLM_MODEL / LITELLM_FALLBACK_MODELS explicit values are recorded
    # before YAML/channels are parsed, but legacy inference is delayed until
    # the higher-priority sources and Hermes blocking issues are known.
    litellm_model_explicit = os.getenv('LITELLM_MODEL', '').strip()
    litellm_model = litellm_model_explicit
    inferred_legacy_deepseek_model = False
    _openai_model_env = os.getenv('OPENAI_MODEL', '').strip()
    if using_anspire_llm_legacy:
        _openai_model_name = _anspire_llm_model_env or _openai_model_env or ANSPIRE_LLM_MODEL_DEFAULT
    else:
        _openai_model_name = _openai_model_env or 'gpt-5.5'

    # LITELLM_FALLBACK_MODELS: comma-separated list of fallback models
    _fallback_str = os.getenv('LITELLM_FALLBACK_MODELS', '')
    litellm_fallback_models_explicit = bool(_fallback_str.strip())
    if _fallback_str.strip():
        litellm_fallback_models = [m.strip() for m in _fallback_str.split(',') if m.strip()]
    else:
        litellm_fallback_models = []

    # === LLM Channels + YAML config ===
    litellm_config_path = os.getenv('LITELLM_CONFIG', '').strip() or None
    llm_models_source = "legacy_env"
    llm_channels: List[Dict[str, Any]] = []
    llm_channel_names: List[str] = []
    llm_channel_config_issues: List[Dict[str, str]] = []
    llm_blocks_legacy_fallback = False
    llm_blocked_hermes_routes: List[str] = []
    llm_model_list: List[Dict[str, Any]] = []

    # Priority 1: LITELLM_CONFIG (standard LiteLLM YAML config file)
    if litellm_config_path:
        llm_model_list = parse_yaml(litellm_config_path)
        if llm_model_list:
            llm_models_source = "litellm_config"

    # Priority 2: LLM_CHANNELS (env var based channel config)
    if not llm_model_list:
        _channels_str = os.getenv('LLM_CHANNELS', '').strip()
        if _channels_str:
            llm_channel_names = [
                ch.strip().lower()
                for ch in _channels_str.split(',')
                if ch.strip()
            ]
            (
                llm_channels,
                hermes_issues,
                llm_blocks_legacy_fallback,
                llm_blocked_hermes_routes,
            ) = parse_llm_channels_with_issues(_channels_str)
            llm_channel_config_issues = [issue.as_dict() for issue in hermes_issues]
            llm_model_list = channels_to_model_list(llm_channels)
            if llm_model_list:
                llm_models_source = "llm_channels"

    route_models = get_configured_llm_models(llm_model_list)
    if route_models:
        if not litellm_model:
            litellm_model = route_models[0]
        if not litellm_fallback_models and not litellm_fallback_models_explicit and litellm_model:
            _seen = {litellm_model}
            litellm_fallback_models = [
                model for model in route_models
                if model not in _seen and not _seen.add(model)  # type: ignore[func-returns-value]
            ]

    # Priority 3: Legacy env vars → auto-build model_list (backward compatible).
    # This is skipped when an explicit invalid Hermes channel blocks legacy fallback.
    if not llm_model_list and not llm_blocks_legacy_fallback:
        llm_model_list = legacy_keys_to_model_list(
            gemini_api_keys, anthropic_api_keys, openai_api_keys,
            openai_base_url,
            deepseek_api_keys,
        )
        if llm_model_list:
            llm_models_source = "legacy_env"

        if not litellm_model:
            _gemini_model_name = os.getenv('GEMINI_MODEL', 'gemini-3.1-pro-preview').strip()
            _anthropic_model_name = os.getenv('ANTHROPIC_MODEL', 'claude-sonnet-4-6').strip()
            if gemini_api_keys:
                litellm_model = f'gemini/{_gemini_model_name}'
            elif anthropic_api_keys:
                litellm_model = f'anthropic/{_anthropic_model_name}'
            elif deepseek_api_keys:
                litellm_model = 'deepseek/deepseek-chat'
                inferred_legacy_deepseek_model = True
            elif openai_api_keys:
                # For openai-compatible models, add prefix only if not already prefixed
                if '/' not in _openai_model_name:
                    litellm_model = f'openai/{_openai_model_name}'
                else:
                    litellm_model = _openai_model_name

        if not litellm_fallback_models and not litellm_fallback_models_explicit:
            # Backward compat: use gemini_model_fallback when primary is gemini
            _gemini_fallback = os.getenv('GEMINI_MODEL_FALLBACK', 'gemini-3-flash-preview').strip()
            if litellm_model.startswith('gemini/') and _gemini_fallback:
                _fb = f'gemini/{_gemini_fallback}' if '/' not in _gemini_fallback else _gemini_fallback
                litellm_fallback_models = [_fb]

    if (
        inferred_legacy_deepseek_model
        and llm_models_source == "legacy_env"
        and litellm_model == 'deepseek/deepseek-chat'
    ):
        logger.warning(
            "Deprecation warning:\n"
            "deepseek-chat will be deprecated on 2026-07-24,\n"
            "please migrate to deepseek-v4-flash."
        )

    agent_litellm_model = normalize_agent_litellm_model(
        os.getenv('AGENT_LITELLM_MODEL', ''),
        configured_models=set(get_configured_llm_models(llm_model_list)),
    )
    llm_temperature = resolve_unified_llm_temperature(litellm_model)
    generation_backend = (
        os.getenv('GENERATION_BACKEND', LITELLM_BACKEND_ID).strip().lower()
        or LITELLM_BACKEND_ID
    )
    _generation_fallback_raw = os.getenv('GENERATION_FALLBACK_BACKEND')
    if _generation_fallback_raw is None:
        generation_fallback_backend = LITELLM_BACKEND_ID
    else:
        generation_fallback_backend = _generation_fallback_raw.strip().lower()
    agent_generation_backend = (
        os.getenv('AGENT_GENERATION_BACKEND', AUTO_AGENT_BACKEND_ID).strip().lower()
        or AUTO_AGENT_BACKEND_ID
    )
    return LLMModelConfig(
        generation_backend=generation_backend,
        generation_fallback_backend=generation_fallback_backend,
        agent_generation_backend=agent_generation_backend,
        llm_prompt_cache_hints_enabled=parse_env_bool(os.getenv("LLM_PROMPT_CACHE_HINTS_ENABLED"), default=False),
        llm_prompt_cache_diagnostics_level=parse_prompt_cache_diagnostics_level(os.getenv("LLM_PROMPT_CACHE_DIAGNOSTICS_LEVEL")),
        gemini_api_keys=gemini_api_keys,
        anthropic_api_keys=anthropic_api_keys,
        deepseek_api_keys=deepseek_api_keys,
        openai_api_keys=openai_api_keys,
        openai_base_url=openai_base_url,
        anspire_api_keys=anspire_api_keys,
        openai_model=_openai_model_name,
        litellm_config_path=litellm_config_path,
        litellm_fallback_models=litellm_fallback_models,
        litellm_model=litellm_model,
        llm_blocked_hermes_routes=llm_blocked_hermes_routes,
        llm_blocks_legacy_fallback=llm_blocks_legacy_fallback,
        llm_channel_config_issues=llm_channel_config_issues,
        llm_channel_names=llm_channel_names,
        llm_channels=llm_channels,
        llm_model_list=llm_model_list,
        llm_models_source=llm_models_source,
        agent_litellm_model=agent_litellm_model,
        llm_temperature=llm_temperature,
        gemini_model=os.getenv('GEMINI_MODEL', 'gemini-3.1-pro-preview'),
        anthropic_model=os.getenv('ANTHROPIC_MODEL', 'claude-sonnet-4-6'),
        openai_vision_model=os.getenv('OPENAI_VISION_MODEL') or None,
        vision_model=os.getenv('VISION_MODEL') or os.getenv('OPENAI_VISION_MODEL') or "",
        generation_backend_timeout_seconds=_bounded_env_int(
            'GENERATION_BACKEND_TIMEOUT_SECONDS', DEFAULT_LOCAL_CLI_TIMEOUT_SECONDS, MAX_LOCAL_CLI_TIMEOUT_SECONDS,
        ),
        generation_backend_max_output_bytes=_bounded_env_int(
            'GENERATION_BACKEND_MAX_OUTPUT_BYTES', DEFAULT_LOCAL_CLI_MAX_OUTPUT_BYTES, MAX_LOCAL_CLI_OUTPUT_BYTES,
        ),
        generation_backend_max_concurrency=_bounded_env_int(
            'GENERATION_BACKEND_MAX_CONCURRENCY', DEFAULT_GENERATION_BACKEND_MAX_CONCURRENCY,
            MAX_GENERATION_BACKEND_MAX_CONCURRENCY,
        ),
        local_cli_backend_max_concurrency=_bounded_env_int(
            'LOCAL_CLI_BACKEND_MAX_CONCURRENCY', DEFAULT_LOCAL_CLI_BACKEND_MAX_CONCURRENCY,
            MAX_LOCAL_CLI_BACKEND_MAX_CONCURRENCY,
        ),
        opencode_cli_model=os.getenv('OPENCODE_CLI_MODEL', '').strip(),
    )
