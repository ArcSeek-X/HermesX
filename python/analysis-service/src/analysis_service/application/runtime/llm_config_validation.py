"""Bind shared LLM validation to the host YAML path resolver."""

from agent_service import (
    LLMDiagnostic as _LLMDiagnostic,
    validate_numeric_range as _validate_numeric_range,
    split_csv as _split_csv,
    anspire_legacy_llm_enabled as _anspire_legacy_llm_enabled,
    has_model_not_found_signal as _has_model_not_found_signal,
    has_model_access_denied_signal as _has_model_access_denied_signal,
    has_request_blocked_signal as _has_request_blocked_signal,
    has_transport_blocked_signal as _has_transport_blocked_signal,
    has_provider_prefix_mismatch_signal as _has_provider_prefix_mismatch_signal,
    validate_llm_channel_map,
    collect_llm_channel_models_from_map as _collect_llm_channel_models_from_map,
    collect_hermes_channel_models_from_map as _collect_hermes_channel_models_from_map,
    collect_non_hermes_channel_models_from_map as _collect_non_hermes_channel_models_from_map,
    uses_litellm_yaml,
    collect_yaml_models_from_map,
    has_runtime_source_for_model as _has_runtime_source_for_model,
    validate_llm_runtime_selection,
    validate_llm_channel_definition as _validate_llm_channel_definition,
    validate_llm_channel_connection as _validate_llm_channel_connection,
)
from analysis_service.config import Config


def _collect_yaml_models_from_map(*args, **kwargs):
    return collect_yaml_models_from_map(*args, yaml_parser=Config.parse_litellm_yaml, **kwargs)


def _uses_litellm_yaml(*args, **kwargs):
    return uses_litellm_yaml(*args, yaml_parser=Config.parse_litellm_yaml, **kwargs)


def _validate_llm_channel_map(*args, **kwargs):
    return validate_llm_channel_map(*args, yaml_parser=Config.parse_litellm_yaml, **kwargs)


def _validate_llm_runtime_selection(*args, **kwargs):
    return validate_llm_runtime_selection(*args, yaml_parser=Config.parse_litellm_yaml, **kwargs)
