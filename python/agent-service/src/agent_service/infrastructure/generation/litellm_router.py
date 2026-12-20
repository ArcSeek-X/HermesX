"""Router configuration, safe completion dispatch and diagnostic redaction."""
from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

from agent_service.application.generation.catalog import resolve_generation_backend_id
from agent_service.application.generation.litellm_ports import LiteLLMRuntimePort
from agent_service.application.generation.runtime_ports import GenerationRuntimePort
from agent_service.config.llm_channels import extra_litellm_params, get_api_keys_for_model
from agent_service.contracts import GenerationError, GenerationErrorCode
from agent_service.domain.generation.backend_identity import (
    LOCAL_CLI_GENERATION_BACKEND_IDS,
    LITELLM_BACKEND_ID,
)
from agent_service.domain.generation.diagnostics import redact_diagnostic_text
from agent_service.domain.generation.hermes_rules import (
    HERMES_CHANNEL_NAME,
    build_hermes_redaction_values,
    canonicalize_hermes_model_ref,
    filter_non_hermes_deployments,
    hermes_blocked_route_candidates,
    is_masked_secret_placeholder,
    route_deployment_origins,
    route_has_hermes,
    sanitize_hermes_error_text,
)

logger = logging.getLogger(__name__)


@dataclass
class LiteLLMRouterState:
    router: Any = None
    legacy_model_list: List[Dict[str, Any]] = field(default_factory=list)
    available: bool = False


def has_channel_config(config: Any) -> bool:
    """Check if multi-channel config (channels / YAML / legacy model_list) is active."""
    return bool(config.llm_model_list) and not all(
        e.get('model_name', '').startswith('__legacy_') for e in config.llm_model_list
    )


def _legacy_router_provider_alias(model: str) -> str:
    """legacy Router 别名：按 provider 前缀归组（§4.3 A2 F1 型提模块级，原
    GeminiAnalyzer 静态方法；调用点均在类内，收口为裸调用）。"""
    provider = model.split("/", 1)[0] if "/" in model else "openai"
    return f"__legacy_{provider}__"


def build_legacy_router_model_list(
    model: str,
    model_list: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """Build legacy-router candidates from configured legacy llm_model_list entries."""
    if not model:
        return []
    target_model = model
    target_legacy_alias = _legacy_router_provider_alias(model)
    legacy_entries: List[Dict[str, Any]] = []
    for entry in model_list or []:
        if not isinstance(entry, dict):
            continue
        model_name = str(entry.get("model_name") or "").strip()
        if model_name != target_legacy_alias:
            continue

        params = entry.get("litellm_params")
        if not isinstance(params, dict):
            continue

        api_key = str(params.get("api_key") or "").strip()
        if not api_key or len(api_key) < 8:
            continue

        deployed_params = dict(params)
        deployed_params["model"] = target_model
        deployed_params["api_key"] = api_key
        legacy_entries.append({
            "model_name": target_model,
            "litellm_params": deployed_params,
        })

    return legacy_entries


def get_hermes_config_error(config: Any) -> Optional[GenerationError]:
    """返回 Hermes 配置错误信息。"""
    issues = list(getattr(config, "llm_channel_config_issues", []) or [])
    if not getattr(config, "llm_blocks_legacy_fallback", False) or not issues:
        return None
    blocked_routes = set(getattr(config, "llm_blocked_hermes_routes", []) or [])
    selected_models = [
        ("LITELLM_MODEL", getattr(config, "litellm_model", "") or ""),
        *[
            ("LITELLM_FALLBACK_MODELS", fallback_model)
            for fallback_model in list(getattr(config, "litellm_fallback_models", []) or [])
        ],
    ]
    selected_blocked_route = ""
    selected_field = ""
    for field_name, model in selected_models:
        raw_model = str(model or "").strip()
        if not raw_model:
            continue
        candidates = hermes_blocked_route_candidates(raw_model)
        candidates.add(raw_model)
        try:
            candidates.add(canonicalize_hermes_model_ref(raw_model).route_model)
        except (TypeError, ValueError) as exc:
            logger.debug("Failed to canonicalize selected Hermes route candidate %r: %s", raw_model, exc)
        matched = candidates & blocked_routes
        if matched:
            selected_blocked_route = sorted(matched)[0]
            selected_field = field_name
            break
    if blocked_routes and not selected_blocked_route and getattr(config, "llm_model_list", None):
        return None
    first = issues[0]
    code = (
        "explicit_hermes_route_invalid"
        if selected_blocked_route
        else first.get("code", "invalid_hermes_channel")
    )
    return GenerationError(
        error_code=GenerationErrorCode.UNSAFE_CONFIG,
        stage="configuration",
        retryable=False,
        fallbackable=False,
        backend=LITELLM_BACKEND_ID,
        provider=HERMES_CHANNEL_NAME,
        details={
            "field": selected_field or first.get("field", "LLM_HERMES_API_KEY"),
            "code": code,
            "reason": code,
            "message": first.get("message", "Hermes channel configuration is invalid"),
            "issues": issues,
            "route_name": selected_blocked_route or None,
        },
    )


def get_mixed_hermes_route_error(config: Any, model: str) -> Optional[GenerationError]:
    """返回混用 Hermes 路由的配置错误。"""
    if not model:
        return None
    origins = route_deployment_origins(getattr(config, "llm_model_list", []) or [], model)
    if not origins.is_mixed:
        return None
    return GenerationError(
        error_code=GenerationErrorCode.UNSAFE_CONFIG,
        stage="configuration",
        retryable=False,
        fallbackable=False,
        backend=LITELLM_BACKEND_ID,
        provider=HERMES_CHANNEL_NAME,
        details={
            "field": "LLM_CHANNELS",
            "code": "mixed_hermes_route_unsupported",
            "reason": "router_deployment_no_proxy_unavailable",
            "route_name": model,
        },
    )


def hermes_redaction_values_for_model(config: Any, model: str = "") -> set[str]:
    """收集 Hermes 异常文本需脱敏的值。"""
    redactions: set[str] = set()
    deployments = list(getattr(config, "llm_model_list", []) or [])
    selected_deployments = deployments
    if model:
        origins = route_deployment_origins(deployments, model)
        selected_deployments = list(origins.hermes_deployments or [])
        if not selected_deployments and not origins.has_hermes:
            return redactions
    for deployment in selected_deployments:
        if not isinstance(deployment, dict):
            continue
        if not route_has_hermes([deployment], str(deployment.get("model_name") or "")):
            continue
        params = deployment.get("litellm_params") or {}
        if isinstance(params, dict):
            redactions.update(build_hermes_redaction_values(params.get("api_key")))
    return redactions


def sanitize_hermes_exception_text(
    exc: Any,
    *,
    config: Any,
    model: str = "",
) -> str:
    """清洗 Hermes 异常文本中的敏感信息。"""
    redactions = hermes_redaction_values_for_model(config, model)
    if not redactions:
        return str(exc)
    return sanitize_hermes_error_text(exc, redaction_values=redactions)


def litellm_redaction_values_for_model(config: Any, model: str = "") -> set[str]:
    """收集 LiteLLM 异常文本需脱敏的值。"""
    redactions = hermes_redaction_values_for_model(config, model)
    try:
        redactions.update(build_hermes_redaction_values(*get_api_keys_for_model(model, config)))
    except Exception:
        pass
    origins = route_deployment_origins(getattr(config, "llm_model_list", []) or [], model)
    for deployment in (*origins.hermes_deployments, *origins.non_hermes_deployments):
        params = deployment.get("litellm_params") if isinstance(deployment, dict) else None
        if isinstance(params, dict):
            redactions.update(build_hermes_redaction_values(params.get("api_key")))
    return redactions


def sanitize_litellm_exception_text(
    exc: Any,
    *,
    config: Any,
    model: str = "",
) -> str:
    """清洗 LiteLLM 异常文本中的敏感信息。"""
    redactions = litellm_redaction_values_for_model(config, model)
    sanitized = sanitize_hermes_error_text(exc, redaction_values=redactions)
    return redact_diagnostic_text(sanitized, limit=500)


def initialize_litellm_router(config: Any, port: LiteLLMRuntimePort) -> LiteLLMRouterState:
    """Initialize litellm Router from channels / YAML / legacy keys."""
    state = LiteLLMRouterState()
    if get_hermes_config_error(config) is not None:
        logger.error("Analyzer LLM: Hermes channel configuration blocks legacy fallback")
        return state
    litellm_model = config.litellm_model
    if not litellm_model:
        backend_id = ""
        try:
            backend_id = resolve_generation_backend_id(config)
        except GenerationError:
            pass
        if backend_id in LOCAL_CLI_GENERATION_BACKEND_IDS:
            logger.info(
                "Analyzer LiteLLM: LITELLM_MODEL not configured; using %s generation backend",
                backend_id,
            )
        else:
            logger.warning("Analyzer LLM: LITELLM_MODEL not configured")
        return state

    state.available = True

    # --- Channel / YAML path: build Router from pre-built model_list ---
    if has_channel_config(config):
        model_list = config.llm_model_list
        if get_mixed_hermes_route_error(config, litellm_model) is not None:
            state.available = False
            logger.error("Analyzer LLM: mixed Hermes/non-Hermes route requires deployment-level no-proxy support")
            return state
        router_model_list = model_list
        if route_has_hermes(model_list, litellm_model):
            # Hermes-only routes are dispatched directly with a request-scoped
            # no-proxy OpenAI client. Keeping them out of Router prevents the
            # default proxy-aware transport from seeing the Hermes bearer key.
            router_model_list = filter_non_hermes_deployments(model_list)
            if not router_model_list:
                state.available = True
                logger.info("Analyzer LLM: Hermes-only route will use direct no-proxy completion")
                return state
        # Router 构造/签名不兼容兜底收纳 AnalyzerLLMPort.build_router（§4.3 A2）；
        # 保留 try/else 形态：else 分支的初始化 info 日志仅在构造成功时打印。
        try:
            state.router = port.build_router(
                model_list=router_model_list,
            )
        except TypeError:  # pragma: no cover - 适配器内部已兜底，兼容外部 patch 形态
            state.router = None
        else:
            unique_models = list(dict.fromkeys(
                e['litellm_params']['model'] for e in model_list
            ))
            logger.info(
                f"Analyzer LLM: Router initialized from channels/YAML — "
                f"{len(router_model_list)} deployment(s), models: {unique_models}"
            )
            return state

    # --- Legacy path: build Router for multi-key, or use single key ---
    keys = get_api_keys_for_model(litellm_model, config)
    legacy_model_list = build_legacy_router_model_list(
        litellm_model,
        config.llm_model_list,
    )
    if len(legacy_model_list) <= 1 and keys:
        extra_params = extra_litellm_params(litellm_model, config)
        configured_model_list = [
            {
                "model_name": litellm_model,
                "litellm_params": {
                    "model": litellm_model,
                    "api_key": k,
                    **extra_params,
                },
            }
            for k in keys
        ]
        if not legacy_model_list:
            legacy_model_list = configured_model_list
        elif len(legacy_model_list) < len(configured_model_list):
            legacy_model_list = configured_model_list

    if len(legacy_model_list) > 1:
        state.legacy_model_list = legacy_model_list
        # 同上：legacy 路径 Router 构造经端口，else 仅构造成功时打 info。
        try:
            state.router = port.build_router(
                model_list=legacy_model_list,
            )
        except TypeError:  # pragma: no cover - 适配器内部已兜底，兼容外部 patch 形态
            state.router = None
        else:
            logger.info(
                f"Analyzer LLM: Legacy Router initialized with {len(legacy_model_list)} keys "
                f"for {litellm_model}"
            )
            return state

    if keys:
        logger.info(f"Analyzer LLM: litellm initialized (model={litellm_model})")
    else:
        logger.info(
            f"Analyzer LLM: litellm initialized (model={litellm_model}, "
            f"API key from environment)"
        )
    return state


def dispatch_litellm_completion(
    model: str,
    call_kwargs: Dict[str, Any],
    *,
    config: Any,
    use_channel_router: bool,
    router_model_names: set[str],
    router: Any,
    port: LiteLLMRuntimePort,
    runtime_port: GenerationRuntimePort,
) -> Any:
    """Dispatch a completion through Router, Hermes no-proxy or direct fallback."""
    origins = route_deployment_origins(config.llm_model_list, model)
    if origins.is_mixed:
        raise RuntimeError("Hermes/non-Hermes mixed generation route is not supported without deployment-level no-proxy client support")
    if origins.is_hermes_only:
        deployment = origins.hermes_deployments[0]
        params = dict(deployment.get("litellm_params") or {})
        api_key = str(params.get("api_key") or "").strip()
        base_url = str(params.get("api_base") or "").strip()
        if is_masked_secret_placeholder(api_key):
            raise RuntimeError("Hermes API key is a masked placeholder and cannot be used for generation")
        timeout = float(call_kwargs.get("timeout") or 30.0)
        hermes_kwargs = dict(call_kwargs)
        hermes_kwargs["model"] = str(params.get("model") or model)
        hermes_kwargs["stream"] = False
        hermes_kwargs.pop("api_key", None)
        hermes_kwargs.pop("api_base", None)
        return port.completion_no_proxy(
            api_key=api_key,
            base_url=base_url,
            timeout=timeout,
            call_kwargs=hermes_kwargs,
        )

    wire_models = runtime_port.resolve_fallback_wire_models(
        model, config.llm_model_list
    )
    port.register_fallback_pricing(wire_models)
    effective_kwargs = dict(call_kwargs)
    if use_channel_router and router and model in router_model_names:
        return router.completion(**effective_kwargs)
    if router and model == config.litellm_model and not use_channel_router:
        return router.completion(**effective_kwargs)

    keys = get_api_keys_for_model(model, config)
    if keys:
        effective_kwargs["api_key"] = keys[0]
    effective_kwargs.update(extra_litellm_params(model, config))
    return port.completion_direct(**effective_kwargs)
