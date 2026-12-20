"""Public entry point for the embedded AI runtime.

Only symbols explicitly exported here or in ``agent_service.contracts`` are
part of the host-facing API. Runtime modules load on demand so importing
transport contracts does not initialize provider SDKs.
"""

from agent_service.contracts import (
    AgentLLMPort,
    GenerationBackend,
    GenerationCapabilities,
    GenerationError,
    GenerationErrorCode,
    GenerationResult,
    LLMResponse,
    ToolCall,
)

__all__ = [
    "AgentLLMPort",
    "GenerationBackend",
    "GenerationCapabilities",
    "GenerationError",
    "GenerationErrorCode",
    "GenerationResult",
    "LLMResponse",
    "ToolCall",
    # litellm_route_resolution
    "resolve_agent_litellm_route",
    # mcp_bridge
    "MCPClientError",
    "register_mcp_tools",
    # mcp
    "MCPServerConfig",
    "MCPClient",
    # model_catalog
    "list_agent_model_deployments",
    # provider_trace
    "PROVIDER_TRACE_RETENTION_LIMIT",
    "TRACE_MODEL_KEY",
    "TRACE_PROVIDER_KEY",
    "TraceDiagnostics",
    "persist_provider_trace_turns",
    "resolved_provider_namespace",
    "set_default_db_factory",
    "strip_trace_metadata",
    "trace_model_matches",
    # runner
    "RunLoopResult",
    "execute_tools",
    "run_agent_loop",
    # tool_execution
    "ToolAccessContext",
    "ToolExecutionCancelled",
    "ToolExecutionDeadlineExceeded",
    "ToolExecutionError",
    "bind_tool_execution_context",
    "build_tool_audit",
    "build_tool_cache_key",
    "check_tool_execution",
    "execute_runner_tool_call",
    "redact_diagnostic_value",
    "redact_external_tool_result",
    "reset_tool_execution_context",
    "serialize_tool_result",
    # tool_registry
    "ToolDefinition",
    "ToolParameter",
    "ToolPolicy",
    "ToolRegistry",
    "tool",
    # catalog
    "normalize_backend_id",
    "resolve_generation_backend_id",
    "resolve_generation_fallback_backend_id",
    # litellm_ports
    "LiteLLMRuntimePort",
    # runtime_ports
    "GenerationRuntimePort",
    # vision
    "complete_vision",
    "get_vision_api_keys",
    "resolve_vision_model",
    # litellm_header_bridge
    "completion_headers",
    # runtime
    "SkillManager",
    "coerce_skill_bool",
    "coerce_skill_int",
    "coerce_skill_string_list",
    "infer_skill_description",
    "load_skills_from_directory",
    "parse_skill_frontmatter",
    # channel_config
    "channels_to_model_list",
    "legacy_keys_to_model_list",
    "parse_litellm_yaml",
    "parse_llm_channels",
    "parse_llm_channels_with_issues",
    # llm_channels
    "ANSPIRE_LLM_BASE_URL_DEFAULT",
    "ANSPIRE_LLM_MODEL_DEFAULT",
    "SUPPORTED_LLM_CHANNEL_PROTOCOLS",
    "canonicalize_llm_channel_protocol",
    "channel_allows_empty_api_key",
    "extra_litellm_params",
    "get_api_keys_for_model",
    "get_configured_llm_models",
    "get_effective_agent_models_to_try",
    "get_effective_agent_primary_model",
    "get_litellm_provider",
    "matches_exact_route",
    "matches_route_set",
    "normalize_agent_litellm_model",
    "normalize_llm_channel_model",
    "parse_env_bool",
    "resolve_llm_channel_protocol",
    "resolve_unified_llm_temperature",
    "uses_direct_env_provider",
    # model_config
    "PROMPT_CACHE_DIAGNOSTICS_LEVELS",
    "load_llm_model_config",
    "parse_prompt_cache_diagnostics_level",
    # validation
    "LLMDiagnostic",
    "validate_numeric_range",
    "split_csv",
    "anspire_legacy_llm_enabled",
    "has_model_not_found_signal",
    "has_model_access_denied_signal",
    "has_request_blocked_signal",
    "has_transport_blocked_signal",
    "has_provider_prefix_mismatch_signal",
    "validate_llm_channel_map",
    "collect_llm_channel_models_from_map",
    "collect_hermes_channel_models_from_map",
    "collect_non_hermes_channel_models_from_map",
    "uses_litellm_yaml",
    "collect_yaml_models_from_map",
    "has_runtime_source_for_model",
    "validate_llm_runtime_selection",
    "validate_llm_channel_definition",
    "validate_llm_channel_connection",
    # url_security
    "canonical_ipv4_numeric_host",
    "is_noncanonical_ipv4_numeric_host",
    "normalize_hostname_for_security",
    "is_valid_llm_base_url",
    "is_safe_base_url",
    "build_llm_models_url",
    # backend_identity
    "AUTO_AGENT_BACKEND_ID",
    "CODEX_CLI_BACKEND_ID",
    "GENERATION_ONLY_BACKEND_IDS",
    "LITELLM_BACKEND_ID",
    "LOCAL_CLI_GENERATION_BACKEND_IDS",
    "OPENCODE_CLI_BACKEND_ID",
    "SUPPORTED_AGENT_GENERATION_BACKENDS",
    "SUPPORTED_AGENT_UI_BACKENDS",
    "SUPPORTED_GENERATION_BACKENDS",
    # diagnostics
    "redact_diagnostic_text",
    # hermes_rules
    "HERMES_DEFAULT_BASE_URL",
    "HERMES_DEFAULT_MODEL",
    "HERMES_DEFAULT_PROTOCOL",
    "HermesConfigIssue",
    "build_hermes_redaction_values",
    "canonicalize_hermes_base_url",
    "canonicalize_hermes_model_ref",
    "hermes_model_info",
    "is_masked_secret_placeholder",
    "is_reserved_hermes_name",
    "parse_hermes_channel",
    "route_deployment_origins",
    "route_has_hermes",
    "route_identity_candidates",
    # image
    "ALLOWED_MIME",
    "MAX_SIZE_BYTES",
    "VISION_API_TIMEOUT",
    "verify_image_magic_bytes",
    # local_cli_policy
    "DEFAULT_GENERATION_BACKEND_MAX_CONCURRENCY",
    "DEFAULT_LOCAL_CLI_BACKEND_MAX_CONCURRENCY",
    "DEFAULT_LOCAL_CLI_MAX_OUTPUT_BYTES",
    "DEFAULT_LOCAL_CLI_TIMEOUT_SECONDS",
    "MAX_GENERATION_BACKEND_MAX_CONCURRENCY",
    "MAX_LOCAL_CLI_BACKEND_MAX_CONCURRENCY",
    "MAX_LOCAL_CLI_OUTPUT_BYTES",
    "MAX_LOCAL_CLI_TIMEOUT_SECONDS",
    "effective_local_cli_concurrency",
    # response_content
    "strip_leading_think_wrapper",
    # llm_adapter
    "LLMToolAdapter",
    # adapters
    "GenerationBackendFactoryAdapter",
    "GenerationRuntimeAdapter",
    "ProviderCacheAdapter",
    "GenerationUsageAdapter",
    # backend_fallback
    "generate_with_backend_fallback",
    # text_runtime
    "TextGenerationRuntime",
    # litellm_completion
    "AllModelsFailedError",
    "LiteLLMCompletionExecutor",
    # litellm_router
    "dispatch_litellm_completion",
    "get_hermes_config_error",
    "get_mixed_hermes_route_error",
    "initialize_litellm_router",
    "sanitize_hermes_exception_text",
    # litellm_runtime
    "LiteLLMRuntimeAdapter",
    # probe
    "LLMProbeAdapter",
    # token_counter
    "estimate_text_tokens",
    # usage
    "configure_usage_path_resolver",
    "should_persist_usage_telemetry",
    # vision_litellm
    "LitellmVisionAdapter",
]


def __getattr__(name: str):
    """Resolve exported capabilities at access time, preserving host injection seams."""
    if name == "resolve_agent_litellm_route":
        from agent_service.application.agent import litellm_route_resolution

        return getattr(litellm_route_resolution, name)
    if name in {"MCPClientError", "register_mcp_tools"}:
        from agent_service.application.agent import mcp_bridge

        return getattr(mcp_bridge, name)
    if name == "MCPServerConfig":
        from agent_service.config.mcp import MCPServerConfig

        return MCPServerConfig
    if name == "MCPClient":
        from agent_service.infrastructure.mcp import MCPClient

        return MCPClient
    if name == "list_agent_model_deployments":
        from agent_service.application.agent import model_catalog

        return getattr(model_catalog, name)
    if name in {
        "PROVIDER_TRACE_RETENTION_LIMIT",
        "TRACE_MODEL_KEY",
        "TRACE_PROVIDER_KEY",
        "TraceDiagnostics",
        "persist_provider_trace_turns",
        "resolved_provider_namespace",
        "set_default_db_factory",
        "strip_trace_metadata",
        "trace_model_matches",
    }:
        from agent_service.application.agent import provider_trace

        return getattr(provider_trace, name)
    if name in {"RunLoopResult", "execute_tools", "run_agent_loop"}:
        from agent_service.application.agent import runner

        return getattr(runner, name)
    if name in {
        "ToolAccessContext",
        "ToolExecutionCancelled",
        "ToolExecutionDeadlineExceeded",
        "ToolExecutionError",
        "bind_tool_execution_context",
        "build_tool_audit",
        "build_tool_cache_key",
        "check_tool_execution",
        "execute_runner_tool_call",
        "redact_diagnostic_value",
        "redact_external_tool_result",
        "reset_tool_execution_context",
        "serialize_tool_result",
    }:
        from agent_service.application.agent import tool_execution

        return getattr(tool_execution, name)
    if name in {"ToolDefinition", "ToolParameter", "ToolPolicy", "ToolRegistry", "tool"}:
        from agent_service.application.agent import tool_registry

        return getattr(tool_registry, name)
    if name in {
        "normalize_backend_id",
        "resolve_generation_backend_id",
        "resolve_generation_fallback_backend_id",
    }:
        from agent_service.application.generation import catalog

        return getattr(catalog, name)
    if name == "LiteLLMRuntimePort":
        from agent_service.application.generation import litellm_ports

        return getattr(litellm_ports, name)
    if name == "GenerationRuntimePort":
        from agent_service.application.generation import runtime_ports

        return getattr(runtime_ports, name)
    if name in {"complete_vision", "get_vision_api_keys", "resolve_vision_model"}:
        from agent_service.application.generation import vision

        return getattr(vision, name)
    if name == "completion_headers":
        from agent_service.application.generation import litellm_header_bridge

        return litellm_header_bridge.completion_headers
    if name in {
        "SkillManager",
        "coerce_skill_bool",
        "coerce_skill_int",
        "coerce_skill_string_list",
        "infer_skill_description",
        "load_skills_from_directory",
        "parse_skill_frontmatter",
    }:
        from agent_service.application.skills import runtime

        return getattr(runtime, name)
    if name in {
        "channels_to_model_list",
        "legacy_keys_to_model_list",
        "parse_litellm_yaml",
        "parse_llm_channels",
        "parse_llm_channels_with_issues",
    }:
        from agent_service.config import channel_config

        return getattr(channel_config, name)
    if name in {
        "ANSPIRE_LLM_BASE_URL_DEFAULT",
        "ANSPIRE_LLM_MODEL_DEFAULT",
        "SUPPORTED_LLM_CHANNEL_PROTOCOLS",
        "canonicalize_llm_channel_protocol",
        "channel_allows_empty_api_key",
        "extra_litellm_params",
        "get_api_keys_for_model",
        "get_configured_llm_models",
        "get_effective_agent_models_to_try",
        "get_effective_agent_primary_model",
        "get_litellm_provider",
        "matches_exact_route",
        "matches_route_set",
        "normalize_agent_litellm_model",
        "normalize_llm_channel_model",
        "parse_env_bool",
        "resolve_llm_channel_protocol",
        "resolve_unified_llm_temperature",
        "uses_direct_env_provider",
    }:
        from agent_service.config import llm_channels

        return getattr(llm_channels, name)
    if name in {
        "PROMPT_CACHE_DIAGNOSTICS_LEVELS",
        "load_llm_model_config",
        "parse_prompt_cache_diagnostics_level",
    }:
        from agent_service.config import model_config

        return getattr(model_config, name)
    if name in {
        "LLMDiagnostic",
        "validate_numeric_range",
        "split_csv",
        "anspire_legacy_llm_enabled",
        "has_model_not_found_signal",
        "has_model_access_denied_signal",
        "has_request_blocked_signal",
        "has_transport_blocked_signal",
        "has_provider_prefix_mismatch_signal",
        "validate_llm_channel_map",
        "collect_llm_channel_models_from_map",
        "collect_hermes_channel_models_from_map",
        "collect_non_hermes_channel_models_from_map",
        "uses_litellm_yaml",
        "collect_yaml_models_from_map",
        "has_runtime_source_for_model",
        "validate_llm_runtime_selection",
        "validate_llm_channel_definition",
        "validate_llm_channel_connection",
    }:
        from agent_service.config import validation

        return getattr(validation, name)
    if name in {
        "canonical_ipv4_numeric_host",
        "is_noncanonical_ipv4_numeric_host",
        "normalize_hostname_for_security",
        "is_valid_llm_base_url",
        "is_safe_base_url",
        "build_llm_models_url",
    }:
        from agent_service.domain.generation import url_security

        return getattr(url_security, name)
    if name in {
        "AUTO_AGENT_BACKEND_ID",
        "CODEX_CLI_BACKEND_ID",
        "GENERATION_ONLY_BACKEND_IDS",
        "LITELLM_BACKEND_ID",
        "LOCAL_CLI_GENERATION_BACKEND_IDS",
        "OPENCODE_CLI_BACKEND_ID",
        "SUPPORTED_AGENT_GENERATION_BACKENDS",
        "SUPPORTED_AGENT_UI_BACKENDS",
        "SUPPORTED_GENERATION_BACKENDS",
    }:
        from agent_service.domain.generation import backend_identity

        return getattr(backend_identity, name)
    if name == "redact_diagnostic_text":
        from agent_service.domain.generation import diagnostics

        return getattr(diagnostics, name)
    if name in {
        "HERMES_DEFAULT_BASE_URL",
        "HERMES_DEFAULT_MODEL",
        "HERMES_DEFAULT_PROTOCOL",
        "HermesConfigIssue",
        "build_hermes_redaction_values",
        "canonicalize_hermes_base_url",
        "canonicalize_hermes_model_ref",
        "hermes_model_info",
        "is_masked_secret_placeholder",
        "is_reserved_hermes_name",
        "parse_hermes_channel",
        "route_deployment_origins",
        "route_has_hermes",
        "route_identity_candidates",
    }:
        from agent_service.domain.generation import hermes_rules

        return getattr(hermes_rules, name)
    if name in {
        "ALLOWED_MIME",
        "MAX_SIZE_BYTES",
        "VISION_API_TIMEOUT",
        "verify_image_magic_bytes",
    }:
        from agent_service.domain.generation import image

        return getattr(image, name)
    if name in {
        "DEFAULT_GENERATION_BACKEND_MAX_CONCURRENCY",
        "DEFAULT_LOCAL_CLI_BACKEND_MAX_CONCURRENCY",
        "DEFAULT_LOCAL_CLI_MAX_OUTPUT_BYTES",
        "DEFAULT_LOCAL_CLI_TIMEOUT_SECONDS",
        "MAX_GENERATION_BACKEND_MAX_CONCURRENCY",
        "MAX_LOCAL_CLI_BACKEND_MAX_CONCURRENCY",
        "MAX_LOCAL_CLI_OUTPUT_BYTES",
        "MAX_LOCAL_CLI_TIMEOUT_SECONDS",
        "effective_local_cli_concurrency",
    }:
        from agent_service.domain.generation import local_cli_policy

        return getattr(local_cli_policy, name)
    if name == "strip_leading_think_wrapper":
        from agent_service.domain.generation import response_content

        return getattr(response_content, name)
    if name == "LLMToolAdapter":
        # Resolve through the import system so callers that replace this module
        # in ``sys.modules`` still control adapter construction.
        from importlib import import_module

        return getattr(import_module("agent_service.infrastructure.agent_runtime.llm_adapter"), name)
    if name in {
        "GenerationBackendFactoryAdapter",
        "GenerationRuntimeAdapter",
        "ProviderCacheAdapter",
    }:
        from agent_service.infrastructure.generation import adapters

        return getattr(adapters, name)
    if name == "GenerationUsageAdapter":
        from agent_service.infrastructure.generation.adapters.port_usage import GenerationUsageAdapter

        return GenerationUsageAdapter
    if name == "generate_with_backend_fallback":
        from agent_service.infrastructure.generation.backend_fallback import generate_with_backend_fallback

        return generate_with_backend_fallback
    if name == "TextGenerationRuntime":
        from agent_service.infrastructure.generation.text_runtime import TextGenerationRuntime

        return TextGenerationRuntime
    if name in {"AllModelsFailedError", "LiteLLMCompletionExecutor"}:
        from agent_service.infrastructure.generation import litellm_completion

        return getattr(litellm_completion, name)
    if name in {
        "dispatch_litellm_completion",
        "get_hermes_config_error",
        "get_mixed_hermes_route_error",
        "initialize_litellm_router",
        "sanitize_hermes_exception_text",
    }:
        from agent_service.infrastructure.generation import litellm_router

        return getattr(litellm_router, name)
    if name == "LiteLLMRuntimeAdapter":
        from agent_service.infrastructure.generation import litellm_runtime

        return getattr(litellm_runtime, name)
    if name == "LLMProbeAdapter":
        from agent_service.infrastructure.generation import probe

        return getattr(probe, name)
    if name == "estimate_text_tokens":
        from agent_service.infrastructure.generation import token_counter

        return getattr(token_counter, name)
    if name in {"configure_usage_path_resolver", "should_persist_usage_telemetry"}:
        from agent_service.infrastructure.generation import usage

        return getattr(usage, name)
    if name == "LitellmVisionAdapter":
        from agent_service.infrastructure.generation import vision_litellm

        return getattr(vision_litellm, name)
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
