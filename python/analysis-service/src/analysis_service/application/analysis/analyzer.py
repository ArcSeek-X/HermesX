# -*- coding: utf-8 -*-
"""
===================================
A股自选股智能分析系统 - AI分析层
===================================

职责：
1. 封装 LLM 调用逻辑（通过 LiteLLM 统一调用 Gemini/Anthropic/OpenAI 等）
2. 结合技术面和消息面生成分析报告
3. 解析 LLM 响应为结构化 AnalysisResult
"""

import json
import logging
import math
import re
import time
from dataclasses import dataclass
from typing import Optional, Dict, Any, List, Tuple, Callable

from json_repair import repair_json

from analysis_service.application.agent.skills.defaults import CORE_TRADING_SKILL_POLICY_ZH
from analysis_service.config import (
    Config,
    get_config,
    resolve_news_window_days,
)
from agent_service import AllModelsFailedError as _AllModelsFailedError
from agent_service import (
    LOCAL_CLI_GENERATION_BACKEND_IDS,
    LITELLM_BACKEND_ID,
    LiteLLMCompletionExecutor,
    dispatch_litellm_completion,
    generate_with_backend_fallback,
    get_hermes_config_error,
    get_mixed_hermes_route_error,
    initialize_litellm_router,
    redact_diagnostic_text,
    resolve_generation_backend_id,
    resolve_generation_fallback_backend_id,
    sanitize_hermes_exception_text,
)
from agent_service.contracts import (
    GenerationBackend,
    GenerationError,
    GenerationErrorCode,
)
from analysis_service.data.stock_mapping import STOCK_NAME_MAP
from analysis_service.domain.shared.report_language import (
    get_signal_level,
    get_no_data_text,
    get_placeholder_text,
    get_unknown_text,
    get_chip_unavailable_text,
    infer_decision_type_from_advice,
    is_chip_placeholder_value,
    localize_confidence_level,
    localize_operation_advice,
    localize_trend_prediction,
    normalize_report_language,
)
from analysis_service.domain.analysis.chip_rules import (
    build_chip_structure as _build_chip_structure_from_data,
    has_meaningful_chip_data as _has_meaningful_chip_data,
    safe_float as _safe_float,
)
from analysis_service.domain.analysis.prompt_sanitizer import (
    sanitize_trend_analysis_for_prompt as _sanitize_trend_analysis_for_prompt,
)
from analysis_service.domain.decision.action import build_action_fields
from analysis_service.domain.decision.scale import (
    CANONICAL_DECISION_SCALE_PROMPT_ZH,
    score_band_metadata,
)
from analysis_service.domain.decision.stability_rules import (
    as_dict_for_decision_guard as _as_dict_for_decision_guard,
    capital_flow_bias_with_status as _capital_flow_bias_with_status,
    first_list_value as _first_list_value,
    first_numeric_value as _first_numeric_value,
    is_significant_structural_risk as _is_significant_structural_risk,
)
from analysis_service.application.analysis.report_schema import AnalysisReportSchema
from analysis_service.domain.market.context import detect_market, get_market_role, get_market_guidelines
from analysis_service.application.market.daily_market_context import format_daily_market_context_prompt_section
from analysis_service.application.reporting.market_phase_prompt import format_market_phase_prompt_section
from analysis_service.application.reporting.market_structure_prompt import format_market_structure_prompt_section

from analysis_service.domain.analysis.result import AnalysisResult
from analysis_service.application.analysis.result_policy import (
    _localized_text,
    _normalize_risk_warning_values,
    check_content_integrity,
    apply_placeholder_fill,
    _is_value_placeholder,
    _mark_chip_structure_unavailable,
    normalize_chip_structure_availability,
    fill_chip_structure_if_needed,
    fill_price_position_if_needed,
    stabilize_decision_with_structure,
    _has_structural_risk_alert,
    _sync_stability_dashboard_fields,
    _capital_flow_status_for_stability,
    _set_decision_stability_unavailable,
    _record_decision_score_calibration,
    _bound_hold_watch_sentiment_score,
    _apply_hold_watch_dashboard,
    _downgrade_buy_without_capital_flow,
    _downgrade_to_structural_hold,
    _set_structural_hold_wording,
    populate_decision_action_fields,
)
from analysis_service.application.reporting.analysis_prompt import (
    AnalysisPromptBuilder,
    SYSTEM_PROMPT,
    LEGACY_DEFAULT_SYSTEM_PROMPT,
    TEXT_SYSTEM_PROMPT,
    _today_has_realtime_overlay,
    _today_looks_complete_daily_bar,
    _phase_aware_quote_labels,
    _should_hide_regular_session_ohlc,
)
from analysis_service.application.analysis.response_parser import AnalysisResponseParser

logger = logging.getLogger(__name__)

# --- Analyzer LLM 运行时端口 seam（§4.3 拆分 A2；T5f 同型）---
# analyzer 与 ports 同在 application/analysis 包（A3 直搬后），但仍保持 analyzer 不
# 模块级 import ports：seam 仅持有运行时绑定的端口对象，bootstrap 装配时才引用两侧类型
# （延续 S2d 断环惯例，避免包内用例件与分析器构造期的潜在导入环）。
_analyzer_llm_port = None
_remote_generation_factory = None
_INVALID_REMOTE_CONFIG = object()


def set_remote_generation_factory(factory) -> None:
    """Bind the transport selector at bootstrap."""
    global _remote_generation_factory
    _remote_generation_factory = factory


def set_analyzer_llm_port(port) -> None:
    """装配 Analyzer LLM 运行时端口（bootstrap 调用；幂等：仅非 None 覆盖，T5d 同型）。"""
    global _analyzer_llm_port
    if port is not None:
        _analyzer_llm_port = port


def _get_analyzer_llm_port():
    """取 Analyzer LLM 端口；未装配即 fail-fast（API/CLI 启动链路必经 bootstrap 装配，
    触发此处说明装配缺失而非运行期降级）。"""
    if _analyzer_llm_port is None:  # pragma: no cover - 正常启动链路由 bootstrap 装配
        raise RuntimeError("AnalyzerLLMPort 未装配：请经 configure_analyzer_runtime() 完成 bootstrap 装配。")
    return _analyzer_llm_port


# --- 生成链路运行时端口 seam（R2-A3；AnalyzerLLMPort 同型）---
# 调用点分散在 stream / non-stream / audit 三条路径，且测试大量直接构造 Analyzer，
# 因此采用模块级 seam + 未装配 fail-fast，而非构造注入（R2 §5.5 拍板）。
_generation_backend_factory_port = None
_generation_runtime_port = None
_generation_usage_port = None
_provider_cache_port = None


def set_generation_backend_factory_port(port) -> None:
    """装配生成后端工厂端口（bootstrap 调用；幂等：仅非 None 覆盖）。"""
    global _generation_backend_factory_port
    if port is not None:
        _generation_backend_factory_port = port


def set_generation_runtime_port(port) -> None:
    """装配生成运行时端口（bootstrap 调用；幂等）。"""
    global _generation_runtime_port
    if port is not None:
        _generation_runtime_port = port


def set_generation_usage_port(port) -> None:
    """装配用量遥测端口（bootstrap 调用；幂等）。"""
    global _generation_usage_port
    if port is not None:
        _generation_usage_port = port


def set_provider_cache_port(port) -> None:
    """装配 provider prompt-cache 端口（bootstrap 调用；幂等）。"""
    global _provider_cache_port
    if port is not None:
        _provider_cache_port = port


def _get_generation_backend_factory_port():
    """返回当前已装配的生成后端工厂端口。"""
    if _generation_backend_factory_port is None:  # pragma: no cover
        raise RuntimeError(
            "GenerationBackendFactoryPort 未装配：请经 configure_generation_runtime() 完成 bootstrap 装配。"
        )
    return _generation_backend_factory_port


def _get_generation_runtime_port():
    """返回当前已装配的生成运行时端口。"""
    if _generation_runtime_port is None:  # pragma: no cover
        raise RuntimeError(
            "GenerationRuntimePort 未装配：请经 configure_generation_runtime() 完成 bootstrap 装配。"
        )
    return _generation_runtime_port


def _get_generation_usage_port():
    """返回当前已装配的生成用量端口。"""
    if _generation_usage_port is None:  # pragma: no cover
        raise RuntimeError(
            "GenerationUsagePort 未装配：请经 configure_generation_runtime() 完成 bootstrap 装配。"
        )
    return _generation_usage_port


def _get_provider_cache_port():
    """返回当前已装配的供应商缓存端口。"""
    if _provider_cache_port is None:  # pragma: no cover
        raise RuntimeError(
            "ProviderCachePort 未装配：请经 configure_generation_runtime() 完成 bootstrap 装配。"
        )
    return _provider_cache_port


def call_litellm_with_param_recovery(
    call: Callable[[dict], Any],
    *,
    model: str,
    call_kwargs: dict,
    model_list: Optional[list] = None,
    cache_recovery: bool = True,
    logger: Any = None,
    log_label: str = "[LiteLLM]",
) -> Any:
    """生成参数恢复重试的模块级转发（R2-A3）。

    保留本名字是因为 ``tests/test_market_analyzer_generate_text.py`` 有 4 处
    ``patch("analysis_service.application.analysis.analyzer.call_litellm_with_param_recovery")``
    锚点；转发到 ``GenerationRuntimePort.completion_with_recovery`` 后 patch 语义
    不变。测试 re-point 后（R2-A4 同期）本函数删除。
    """
    return _get_generation_runtime_port().completion_with_recovery(
        call,
        model=model,
        call_kwargs=call_kwargs,
        model_list=model_list,
        cache_recovery=cache_recovery,
        logger=logger,
        log_label=log_label,
    )


def _legacy_market_group(stock_code: Any) -> str:
    """返回遗留配置中的市场分组。"""
    code = str(stock_code or "").strip()
    if not code or code.lower() == "unknown":
        return "unknown"
    market = detect_market(code)
    return market if market in {"cn", "hk", "us"} else "unknown"


def _legacy_audit_marker_specs(
    context: Dict[str, Any],
    *,
    code: str,
    stock_name: str,
    report_language: str,
    news_context: Optional[str],
    analysis_context_pack_summary: Optional[str],
) -> List[Dict[str, Any]]:
    """返回遗留审计标记规格。"""
    markers: List[Dict[str, Any]] = []

    def add(marker_name: str, value: Any) -> None:
        """追加一条审核结果项。"""
        if value is None:
            return
        text = str(value).strip()
        if not text:
            return
        markers.append(
            {
                "marker_name": marker_name,
                "message_role": "user",
                "text": text,
            }
        )

    add("stock_code", code)
    add("stock_name", stock_name)
    add("analysis_date", context.get("date"))
    add("market_phase", "## Market Phase Context" if report_language in ("en", "ko") else "## 市场阶段上下文")
    add("daily_market_context", "## Daily Market Context" if report_language in ("en", "ko") else "## 大盘环境摘要")
    add("market_structure_context", "## Market Structure Context" if report_language in ("en", "ko") else "## 市场结构上下文")
    add("analysis_context_pack", analysis_context_pack_summary)
    add("quote", "## 📈 技术面数据")
    add("news_context", "## 📰 舆情情报" if news_context else None)
    return markers


from analysis_service.utils.data_processing import normalize_report_signal_attribution


# ---------- chip_structure fallback (Issue #589) ----------


# W5.1：风险短语判定/数值归一/资金流方向、趋势 Prompt 清洗、筹码健康度等纯规则
# 已分别下沉到 analysis_service.domain.decision.stability_rules、analysis_service.domain.analysis.prompt_sanitizer
# 与 analysis_service.domain.analysis.chip_rules；本文件只保留编排与字段回写。


# dict 归一/列表取值/数值解析/资金流方向纯规则已下沉 analysis_service.domain.decision.stability_rules（W5.1）


class GeminiAnalyzer:
    """
    Gemini AI 分析器

    职责：
    1. 调用 Google Gemini API 进行股票分析
    2. 结合预先搜索的新闻和技术面数据生成分析报告
    3. 解析 AI 返回的 JSON 格式结果

    使用方式：
        analyzer = GeminiAnalyzer()
        result = analyzer.analyze(context, news_context)
    """

    # ========================================
    # 系统提示词 - 决策仪表盘 v2.0
    # ========================================
    # 输出格式升级：从简单信号升级为决策仪表盘
    # 核心模块：核心结论 + 数据透视 + 舆情情报 + 作战计划
    # ========================================

    LEGACY_DEFAULT_SYSTEM_PROMPT = LEGACY_DEFAULT_SYSTEM_PROMPT

    SYSTEM_PROMPT = SYSTEM_PROMPT

    TEXT_SYSTEM_PROMPT = TEXT_SYSTEM_PROMPT

    def __init__(
        self,
        api_key: Optional[str] = None,
        *,
        config: Optional[Config] = None,
        skills: Optional[List[str]] = None,
        skill_instructions: Optional[str] = None,
        default_skill_policy: Optional[str] = None,
        use_legacy_default_prompt: Optional[bool] = None,
    ):
        """Initialize LLM Analyzer via LiteLLM.

        Args:
            api_key: Ignored (kept for backward compatibility). Keys are loaded from config.
        """
        self._config_override = config
        self._requested_skills = list(skills) if skills is not None else None
        self._skill_instructions_override = skill_instructions
        self._default_skill_policy_override = default_skill_policy
        self._use_legacy_default_prompt_override = use_legacy_default_prompt
        self._resolved_prompt_state: Optional[Dict[str, Any]] = None
        self._router = None
        self._legacy_router_model_list: List[Dict[str, Any]] = []
        self._litellm_available = False
        self._remote_generation = None
        self._remote_config = None
        self._init_litellm()
        if not self._litellm_available and self._remote_generation is None:
            try:
                backend_id, _fallback_backend_id = self._resolve_generation_backend_config()
            except GenerationError:
                backend_id = ""
            if backend_id in LOCAL_CLI_GENERATION_BACKEND_IDS:
                logger.info(
                    "Analyzer generation backend: %s configured; LiteLLM API keys are not "
                    "required for stock analysis generation",
                    backend_id,
                )
            else:
                logger.warning("No LLM configured (LITELLM_MODEL / API keys), AI analysis will be unavailable")

    def _get_runtime_config(self) -> Config:
        """Return the runtime config, honoring injected overrides for tests/pipeline."""
        return getattr(self, "_config_override", None) or get_config()

    def _get_skill_prompt_sections(self) -> tuple[str, str, bool]:
        """Resolve skill instructions + default baseline + prompt mode."""
        skill_instructions = getattr(self, "_skill_instructions_override", None)
        default_skill_policy = getattr(self, "_default_skill_policy_override", None)
        use_legacy_default_prompt = getattr(self, "_use_legacy_default_prompt_override", None)

        if skill_instructions is not None and default_skill_policy is not None:
            return (
                skill_instructions,
                default_skill_policy,
                bool(use_legacy_default_prompt) if use_legacy_default_prompt is not None else False,
            )

        resolved_state = getattr(self, "_resolved_prompt_state", None)
        if resolved_state is None:
            from analysis_service.application.agent.factory import resolve_skill_prompt_state

            prompt_state = resolve_skill_prompt_state(
                self._get_runtime_config(),
                skills=getattr(self, "_requested_skills", None),
            )
            resolved_state = {
                "skill_instructions": prompt_state.skill_instructions,
                "default_skill_policy": prompt_state.default_skill_policy,
                "use_legacy_default_prompt": bool(getattr(prompt_state, "use_legacy_default_prompt", False)),
            }
            self._resolved_prompt_state = resolved_state

        return (
            skill_instructions if skill_instructions is not None else resolved_state.get("skill_instructions", ""),
            default_skill_policy if default_skill_policy is not None else resolved_state.get("default_skill_policy", ""),
            (
                use_legacy_default_prompt
                if use_legacy_default_prompt is not None
                else bool(resolved_state.get("use_legacy_default_prompt", False))
            ),
        )

    def _get_analysis_system_prompt(self, report_language: str, stock_code: str = "") -> str:
        """Build the analyzer system prompt with output-language guidance."""
        lang = normalize_report_language(report_language)
        market_role = get_market_role(stock_code, lang)
        market_guidelines = get_market_guidelines(stock_code, lang)
        skill_instructions, default_skill_policy, use_legacy_default_prompt = self._get_skill_prompt_sections()
        if use_legacy_default_prompt:
            base_prompt = self.LEGACY_DEFAULT_SYSTEM_PROMPT.replace(
                "{market_placeholder}", market_role
            ).replace(
                "{guidelines_placeholder}", market_guidelines
            )
        else:
            skills_section = ""
            if skill_instructions:
                skills_section = f"## 激活的交易技能\n\n{skill_instructions}\n"
            default_skill_policy_section = ""
            if default_skill_policy:
                default_skill_policy_section = f"{default_skill_policy}\n"
            base_prompt = (
                self.SYSTEM_PROMPT.replace("{market_placeholder}", market_role)
                .replace("{guidelines_placeholder}", market_guidelines)
                .replace("{default_skill_policy_section}", default_skill_policy_section)
                .replace("{skills_section}", skills_section)
            )
        if lang == "en":
            return base_prompt + """

## Output Language (highest priority)

- Keep all JSON keys unchanged.
- `decision_type` must remain `buy|hold|sell`.
- All human-readable JSON values must be written in English.
- Use the common English company name when you are confident; otherwise keep the original listed company name instead of inventing one.
- This includes `stock_name`, `trend_prediction`, `operation_advice`, `confidence_level`, nested dashboard text, checklist items, and all narrative summaries.
"""
        if lang == "ko":
            return base_prompt + """

## Output Language (highest priority)

- Keep all JSON keys unchanged.
- `decision_type` must remain `buy|hold|sell`.
- All human-readable JSON values must be written in Korean (한국어).
- Use the common Korean or original listed company name when confident; do not invent one.
- This includes `stock_name`, `trend_prediction`, `operation_advice`, `confidence_level`, nested dashboard text, checklist items, and all narrative summaries.
"""
        return base_prompt + """

## 输出语言（最高优先级）

- 所有 JSON 键名保持不变。
- `decision_type` 必须保持为 `buy|hold|sell`。
- 所有面向用户的人类可读文本值必须使用中文。
"""

    def _init_litellm(self) -> None:
        """Initialize the configured transport before touching local credentials."""
        if _remote_generation_factory is not None:
            try:
                remote_client = _remote_generation_factory()
            except (GenerationError, ValueError) as exc:
                remote_client = _INVALID_REMOTE_CONFIG
                self._remote_config = {
                    "available": False,
                    "error": exc if isinstance(exc, GenerationError) else GenerationError(
                        GenerationErrorCode.CAPABILITY_UNSUPPORTED, "configuration", False, False,
                        "agent-service", details={"reason": "invalid_service_configuration"},
                    ),
                }
            if remote_client is _INVALID_REMOTE_CONFIG:
                self._remote_mode = True
                self._remote_generation = None
                self._router = None
                self._legacy_router_model_list = []
                self._litellm_available = False
                logger.warning("Remote generation service is unavailable: %s", self._remote_config["error"])
                return
            if remote_client is not None:
                self._remote_mode = True
                self._remote_generation = remote_client
                self._router = None
                self._legacy_router_model_list = []
                self._litellm_available = False
                try:
                    self._remote_config = remote_client.text_configuration()
                except GenerationError as exc:
                    # A transient outage must not fail analyzer construction; the
                    # error is surfaced through availability and the next call.
                    self._remote_config = {"available": False, "error": exc}
                if self._remote_config.get("error") is not None:
                    logger.warning("Remote generation backend is not available: %s", self._remote_config["error"])
                return
        state = initialize_litellm_router(self._get_runtime_config(), _get_analyzer_llm_port())
        self._router = state.router
        self._legacy_router_model_list = state.legacy_model_list
        self._litellm_available = state.available

    def _is_remote_mode(self) -> bool:
        """Whether the AI service, rather than embedded local credentials, is selected."""
        return getattr(self, "_remote_mode", False)

    def is_available(self) -> bool:
        """Check whether the configured generation backend is available."""
        if self._is_remote_mode():
            return (getattr(self, "_remote_config", None) or {}).get("error") is None
        backend_error = self.get_generation_backend_config_error()
        if backend_error is not None:
            return self._can_use_generation_fallback(backend_error)
        backend_id, _fallback_backend_id = self._resolve_generation_backend_config()
        if backend_id in LOCAL_CLI_GENERATION_BACKEND_IDS:
            return True
        return self._litellm_runtime_available()

    def _litellm_runtime_available(self) -> bool:
        """判断 LiteLLM 运行时是否可用。"""
        return self._router is not None or self._litellm_available

    def _can_use_generation_fallback(self, backend_error: GenerationError) -> bool:
        """判断是否可启用生成后端回退。"""
        if not backend_error.fallbackable:
            return False
        try:
            _backend_id, fallback_backend_id = self._resolve_generation_backend_config()
        except GenerationError:
            return False
        return (
            fallback_backend_id == LITELLM_BACKEND_ID
            and self._litellm_runtime_available()
        )

    def _resolve_generation_backend_config(self) -> Tuple[str, Optional[str]]:
        """Resolve and validate generation backend ids."""
        config = self._get_runtime_config()
        backend_id = resolve_generation_backend_id(config)
        fallback_backend_id = resolve_generation_fallback_backend_id(config)
        return backend_id, fallback_backend_id

    def get_generation_backend_config_error(self) -> Optional[GenerationError]:
        """Return a structured backend config error, if the backend cannot run."""
        if self._is_remote_mode():
            return (getattr(self, "_remote_config", None) or {}).get("error")
        try:
            backend_id, _fallback_backend_id = self._resolve_generation_backend_config()
            config = self._get_runtime_config()
            hermes_error = get_hermes_config_error(config)
            if hermes_error is not None:
                return hermes_error
            for model in [getattr(config, "litellm_model", "")] + list(getattr(config, "litellm_fallback_models", []) or []):
                mixed_error = get_mixed_hermes_route_error(config, model)
                if mixed_error is not None:
                    return mixed_error
            if backend_id in LOCAL_CLI_GENERATION_BACKEND_IDS:
                backend = self.get_generation_backend(backend_id)
                get_config_error = getattr(backend, "get_config_error", None)
                if callable(get_config_error):
                    return get_config_error()
        except GenerationError as exc:
            return exc
        return None

    def _dispatch_litellm_completion(
        self,
        model: str,
        call_kwargs: Dict[str, Any],
        *,
        config: Config,
        use_channel_router: bool,
        router_model_names: set[str],
    ) -> Any:
        return dispatch_litellm_completion(
            model,
            call_kwargs,
            config=config,
            use_channel_router=use_channel_router,
            router_model_names=router_model_names,
            router=self._router,
            port=_get_analyzer_llm_port(),
            runtime_port=_get_generation_runtime_port(),
        )

    def get_generation_backend(self, backend_id: Optional[str] = None) -> GenerationBackend:
        """Return the configured generation backend."""
        if self._is_remote_mode():
            if self._remote_generation is None:
                raise self._remote_config["error"]
            resolved_backend_id = backend_id or self._remote_config.get("backend_id") or LITELLM_BACKEND_ID
            return self._remote_generation.generation_backend(resolved_backend_id, self.TEXT_SYSTEM_PROMPT)
        config = self._get_runtime_config()
        resolved_backend_id = backend_id or self._resolve_generation_backend_config()[0]
        return _get_generation_backend_factory_port().create(
            resolved_backend_id,
            config=config,
            litellm_completion_callable=self._call_litellm_impl,
        )

    def _call_litellm(
        self,
        prompt: str,
        generation_config: dict,
        *,
        system_prompt: Optional[str] = None,
        stream: bool = False,
        stream_progress_callback: Optional[Callable[[int], None]] = None,
        response_validator: Optional[Callable[[str], None]] = None,
        audit_context: Optional[Dict[str, Any]] = None,
    ) -> Tuple[str, str, Dict[str, Any]]:
        """Compatibility wrapper around the configured generation backend."""
        preflight_error = self.get_generation_backend_config_error()
        if preflight_error is not None:
            if self._is_remote_mode() or not self._can_use_generation_fallback(preflight_error):
                raise preflight_error
        if self._is_remote_mode():
            # The AI service owns the model and backend fallback chain, so a
            # failure is surfaced instead of retrying with local credentials.
            backend_id = self._remote_config.get("backend_id") or LITELLM_BACKEND_ID
            result = self.get_generation_backend(backend_id).generate(
                prompt, generation_config, system_prompt=system_prompt, stream=stream,
                stream_progress_callback=stream_progress_callback,
                response_validator=response_validator, audit_context=audit_context,
            )
            return result.text, result.model, result.usage
        backend_id, fallback_backend_id = self._resolve_generation_backend_config()
        result = generate_with_backend_fallback(
            self.get_generation_backend, backend_id, fallback_backend_id, prompt, generation_config,
            system_prompt=system_prompt, stream=stream, stream_progress_callback=stream_progress_callback,
            response_validator=response_validator, audit_context=audit_context,
        )
        return result.text, result.model, result.usage

    def _call_litellm_impl(
        self,
        prompt: str,
        generation_config: dict,
        *,
        system_prompt: Optional[str] = None,
        stream: bool = False,
        stream_progress_callback: Optional[Callable[[int], None]] = None,
        response_validator: Optional[Callable[[str], None]] = None,
        audit_context: Optional[Dict[str, Any]] = None,
    ) -> Tuple[str, str, Dict[str, Any]]:
        """Run shared LiteLLM generation using host configuration and telemetry ports."""
        executor = LiteLLMCompletionExecutor(
            config=self._get_runtime_config(),
            router=self._router,
            legacy_router_model_list=getattr(self, "_legacy_router_model_list", None) or [],
            llm_port=_get_analyzer_llm_port(),
            runtime_port=_get_generation_runtime_port(),
            usage_port=_get_generation_usage_port(),
            cache_port=_get_provider_cache_port(),
        )
        return executor.execute(
            prompt,
            generation_config,
            system_prompt=system_prompt or self.TEXT_SYSTEM_PROMPT,
            call_type="analysis",
            stream=stream,
            stream_progress_callback=stream_progress_callback,
            response_validator=response_validator,
            audit_context=audit_context,
            dispatch=self._dispatch_litellm_completion,
            completion_with_recovery=call_litellm_with_param_recovery,
        )

    def generate_text(
        self,
        prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.7,
    ) -> Optional[str]:
        """Public entry point for free-form text generation.

        External callers (e.g. MarketAnalyzer) must use this method instead of
        calling _call_litellm() directly or accessing private attributes such as
        _litellm_available, _router, _model, _use_openai, or _use_anthropic.

        Args:
            prompt:      Text prompt to send to the LLM.
            max_tokens:  Maximum tokens in the response (default 2048).
            temperature: Sampling temperature (default 0.7).

        Returns:
            Response text, or None if the LLM call fails (error is logged).
        """
        try:
            result = self._call_litellm(
                prompt,
                generation_config={"max_tokens": max_tokens, "temperature": temperature},
            )
            if isinstance(result, tuple):
                text, model_used, usage = result
                usage_port = _get_generation_usage_port()
                if usage_port.should_persist(usage):
                    usage_port.persist(usage, model_used, call_type="market_review")
                return text
            return result
        except GenerationError:
            raise
        except Exception as exc:
            logger.error("[generate_text] LLM call failed: %s", exc)
            return None

    def analyze(
        self,
        context: Dict[str, Any],
        news_context: Optional[str] = None,
        progress_callback: Optional[Callable[[int, str], None]] = None,
        stream_progress_callback: Optional[Callable[[int], None]] = None,
        analysis_context_pack_summary: Optional[str] = None,
    ) -> AnalysisResult:
        """
        分析单只股票

        流程：
        1. 格式化输入数据（技术面 + 新闻）
        2. 调用 Gemini API（带重试和模型切换）
        3. 解析 JSON 响应
        4. 返回结构化结果

        Args:
            context: 从 storage.get_analysis_context() 获取的上下文数据
            news_context: 预先搜索的新闻内容（可选）

        Returns:
            AnalysisResult 对象
        """
        def _emit_progress(progress: int, message: str) -> None:
            """上报分析进度事件。"""
            if progress_callback is None:
                return
            try:
                progress_callback(progress, message)
            except Exception as exc:
                logger.debug("[analyzer] progress callback skipped: %s", exc)

        code = context.get('code', 'Unknown')
        config = self._get_runtime_config()
        report_language = normalize_report_language(getattr(config, "report_language", "zh"))
        system_prompt = self._get_analysis_system_prompt(report_language, stock_code=code)
        skill_instructions, default_skill_policy, use_legacy_default_prompt = self._get_skill_prompt_sections()

        # 请求前增加延时（防止连续请求触发限流）
        request_delay = config.gemini_request_delay
        if request_delay > 0:
            logger.debug(f"[LLM] 请求前等待 {request_delay:.1f} 秒...")
            _emit_progress(65, f"{code}：LLM 请求前等待 {request_delay:.1f} 秒")
            time.sleep(request_delay)

        # 优先从上下文获取股票名称（由 main.py 传入）
        name = context.get('stock_name')
        if not name or name.startswith('股票'):
            # 备选：从 realtime 中获取
            if 'realtime' in context and context['realtime'].get('name'):
                name = context['realtime']['name']
            else:
                # 最后从映射表获取
                name = STOCK_NAME_MAP.get(code, f'股票{code}')

        backend_error = self.get_generation_backend_config_error()
        if backend_error is not None and not self._can_use_generation_fallback(backend_error):
            details = backend_error.details or {}
            field = str(details.get("field") or "GENERATION_BACKEND")
            requested_backend = str(details.get("requested_backend") or backend_error.backend)
            reason = str(details.get("reason") or backend_error.error_code.value)
            if report_language == "en":
                summary = (
                    "AI analysis is unavailable because the generation backend "
                    f"cannot start: {backend_error.error_code.value}."
                )
                risk_warning = (
                    f"Check {field}={requested_backend} ({reason}) or set a valid "
                    "backend/fallback before retrying."
                )
            elif report_language == "ko":
                summary = (
                    "생성 백엔드를 시작할 수 없어 AI 분석을 사용할 수 없습니다: "
                    f"{backend_error.error_code.value}."
                )
                risk_warning = (
                    f"{field}={requested_backend} ({reason})를 확인하거나 유효한 "
                    "백엔드/폴백을 설정한 뒤 다시 시도하세요."
                )
            else:
                summary = (
                    "AI 分析功能不可用：生成后端无法启动，"
                    f"{backend_error.error_code.value}。"
                )
                risk_warning = (
                    f"请检查 {field}={requested_backend}（{reason}），"
                    "或配置有效后端/回退后重试。"
                )
            return AnalysisResult(
                code=code,
                name=name,
                sentiment_score=50,
                trend_prediction=localize_trend_prediction('震荡', report_language),
                operation_advice=localize_operation_advice('持有', report_language),
                confidence_level=localize_confidence_level('低', report_language),
                analysis_summary=summary,
                risk_warning=risk_warning,
                success=False,
                error_message=(
                    f"{backend_error.error_code.value}: {field}={requested_backend}"
                ),
                model_used=None,
                report_language=report_language,
            )

        # 如果模型不可用，返回默认结果
        if not self.is_available():
            return AnalysisResult(
                code=code,
                name=name,
                sentiment_score=50,
                trend_prediction=localize_trend_prediction('震荡', report_language),
                operation_advice=localize_operation_advice('持有', report_language),
                confidence_level=localize_confidence_level('低', report_language),
                analysis_summary=_localized_text(
                    report_language,
                    en='AI analysis is unavailable because no API key is configured.',
                    zh='AI 分析功能未启用（未配置 API Key）',
                    ko='API 키가 설정되지 않아 AI 분석을 사용할 수 없습니다.',
                ),
                risk_warning=_localized_text(
                    report_language,
                    en='Configure an LLM API key (GEMINI_API_KEY/ANTHROPIC_API_KEY/OPENAI_API_KEY) and retry.',
                    zh='请配置 LLM API Key（GEMINI_API_KEY/ANTHROPIC_API_KEY/OPENAI_API_KEY）后重试',
                    ko='LLM API 키(GEMINI_API_KEY/ANTHROPIC_API_KEY/OPENAI_API_KEY)를 설정한 뒤 다시 시도하세요.',
                ),
                success=False,
                error_message=_localized_text(
                    report_language,
                    en='LLM API key is not configured',
                    zh='LLM API Key 未配置',
                    ko='LLM API 키가 설정되지 않았습니다',
                ),
                model_used=None,
                report_language=report_language,
            )

        try:
            # 格式化输入（包含技术面数据和新闻）
            prompt = self._format_prompt(
                context,
                name,
                news_context,
                report_language=report_language,
                analysis_context_pack_summary=analysis_context_pack_summary,
            )
            legacy_audit_context = {
                "language": report_language,
                "market_group": _legacy_market_group(code),
                "analysis_mode": "stock_analysis",
                "legacy_prompt_mode": "legacy_default" if use_legacy_default_prompt else "skill_aware",
                "skill_config": {
                    "skill_instructions": skill_instructions,
                    "default_skill_policy": default_skill_policy,
                    "use_legacy_default_prompt": use_legacy_default_prompt,
                },
                "transport": "litellm",
                "dynamic_markers": _legacy_audit_marker_specs(
                    context,
                    code=code,
                    stock_name=name,
                    report_language=report_language,
                    news_context=news_context,
                    analysis_context_pack_summary=analysis_context_pack_summary,
                ),
            }

            config = self._get_runtime_config()
            backend_id, _fallback_backend_id = self._resolve_generation_backend_config()
            model_name = config.litellm_model or "unknown"
            if backend_id in LOCAL_CLI_GENERATION_BACKEND_IDS:
                model_name = backend_id
                legacy_audit_context["transport"] = backend_id
            logger.info(f"========== AI 分析 {name}({code}) ==========")
            logger.info(f"[LLM配置] 模型: {model_name}")
            logger.info(f"[LLM配置] Prompt 长度: {len(prompt)} 字符")
            logger.info(f"[LLM配置] 是否包含新闻: {'是' if news_context else '否'}")

            # 本地 CLI backend 是进程执行能力，不记录完整 prompt。
            if backend_id in LOCAL_CLI_GENERATION_BACKEND_IDS:
                prompt_preview = redact_diagnostic_text(prompt, limit=500)
            else:
                prompt_preview = prompt[:500] + "..." if len(prompt) > 500 else prompt
            logger.info(f"[LLM Prompt 预览]\n{prompt_preview}")
            if backend_id not in LOCAL_CLI_GENERATION_BACKEND_IDS:
                logger.debug(f"=== 完整 Prompt ({len(prompt)}字符) ===\n{prompt}\n=== End Prompt ===")

            # 设置生成配置
            generation_config = {
                "temperature": config.llm_temperature,
                "max_output_tokens": 8192,
            }

            logger.info(f"[LLM调用] 开始调用 {model_name}...")
            _emit_progress(68, f"{name}：LLM 已接收请求，等待响应")

            # 使用 litellm 调用（支持完整性校验重试）
            current_prompt = prompt
            retry_count = 0
            max_retries = config.report_integrity_retry if config.report_integrity_enabled else 0

            while True:
                start_time = time.time()
                try:
                    response_text, model_used, llm_usage = self._call_litellm(
                        current_prompt,
                        generation_config,
                        system_prompt=system_prompt,
                        stream=True,
                        stream_progress_callback=stream_progress_callback,
                        response_validator=self._validate_json_response,
                        audit_context=legacy_audit_context,
                    )
                except _AllModelsFailedError as exc:
                    if exc.last_response_text is not None:
                        logger.warning(
                            "[LLM JSON] %s(%s): all models returned invalid JSON, using text fallback",
                            name,
                            code,
                        )
                        response_text = exc.last_response_text
                        model_used = exc.last_model
                        llm_usage = exc.last_usage
                    else:
                        raise
                elapsed = time.time() - start_time

                # 记录响应信息
                logger.info(
                    f"[LLM返回] {model_name} 响应成功, 耗时 {elapsed:.2f}s, 响应长度 {len(response_text)} 字符"
                )
                if backend_id in LOCAL_CLI_GENERATION_BACKEND_IDS:
                    response_preview = redact_diagnostic_text(response_text, limit=300)
                else:
                    response_preview = response_text[:300] + "..." if len(response_text) > 300 else response_text
                logger.info(f"[LLM返回 预览]\n{response_preview}")
                if backend_id not in LOCAL_CLI_GENERATION_BACKEND_IDS:
                    logger.debug(
                        f"=== {model_name} 完整响应 ({len(response_text)}字符) ===\n{response_text}\n=== End Response ==="
                    )
                # Keep parser/retry progress monotonic so task progress/message never "goes backward".
                parse_progress = min(99, 93 + retry_count * 2)
                _emit_progress(parse_progress, f"{name}：LLM 返回完成，正在解析 JSON")

                # 解析响应
                result = self._parse_response(response_text, code, name)
                result.raw_response = response_text
                result.search_performed = bool(news_context)
                result.market_snapshot = self._build_market_snapshot(context)
                result.model_used = model_used
                result.report_language = report_language
                normalize_chip_structure_availability(result, context.get("chip"))

                # 内容完整性校验（可选）
                if not config.report_integrity_enabled:
                    break
                require_phase_decision = isinstance(context.get("market_phase_context"), dict)
                pass_integrity, missing_fields = self._check_content_integrity(
                    result,
                    require_phase_decision=require_phase_decision,
                )
                if pass_integrity:
                    break
                if retry_count < max_retries:
                    current_prompt = self._build_integrity_retry_prompt(
                        prompt,
                        response_text,
                        missing_fields,
                        report_language=report_language,
                    )
                    retry_count += 1
                    logger.info(
                        "[LLM完整性] 必填字段缺失 %s，第 %d 次补全重试",
                        missing_fields,
                        retry_count,
                    )
                    retry_progress = min(99, 92 + retry_count * 2)
                    _emit_progress(
                        retry_progress,
                        f"{name}：报告字段不完整，正在补全重试（{retry_count}/{max_retries}）",
                    )
                else:
                    self._apply_placeholder_fill(result, missing_fields)
                    logger.warning(
                        "[LLM完整性] 必填字段缺失 %s，已占位补全，不阻塞流程",
                        missing_fields,
                    )
                    break

            usage_port = _get_generation_usage_port()
            if usage_port.should_persist(llm_usage):
                usage_port.persist(llm_usage, model_used, call_type="analysis", stock_code=code)

            logger.info(f"[LLM解析] {name}({code}) 分析完成: {result.trend_prediction}, 评分 {result.sentiment_score}")

            return result

        except Exception as e:
            safe_error = sanitize_hermes_exception_text(e, config=self._get_runtime_config())
            logger.error("AI 分析 %s(%s) 失败: %s", name, code, safe_error)
            return AnalysisResult(
                code=code,
                name=name,
                sentiment_score=50,
                trend_prediction=localize_trend_prediction('震荡', report_language),
                operation_advice=localize_operation_advice('持有', report_language),
                confidence_level=localize_confidence_level('低', report_language),
                analysis_summary=_localized_text(
                    report_language,
                    en=f'Analysis failed: {safe_error[:100]}',
                    zh=f'分析过程出错: {safe_error[:100]}',
                    ko=f'분석 중 오류가 발생했습니다: {safe_error[:100]}',
                ),
                risk_warning=_localized_text(
                    report_language,
                    en='Analysis failed. Please retry later or review manually.',
                    zh='分析失败，请稍后重试或手动分析',
                    ko='분석에 실패했습니다. 잠시 후 다시 시도하거나 수동으로 검토하세요.',
                ),
                success=False,
                error_message=safe_error,
                model_used=None,
                report_language=report_language,
            )

    def _format_prompt(
        self,
        context: Dict[str, Any],
        name: str,
        news_context: Optional[str] = None,
        report_language: str = "zh",
        analysis_context_pack_summary: Optional[str] = None,
    ) -> str:
        """格式化最终提交给模型的提示词。"""
        return AnalysisPromptBuilder(self._get_runtime_config, self._get_skill_prompt_sections).format_prompt(context=context, name=name, news_context=news_context, report_language=report_language, analysis_context_pack_summary=analysis_context_pack_summary)

    _format_volume = staticmethod(AnalysisPromptBuilder.format_volume)

    _format_amount = staticmethod(AnalysisPromptBuilder.format_amount)

    _format_percent = staticmethod(AnalysisPromptBuilder.format_percent)

    _format_price = staticmethod(AnalysisPromptBuilder.format_price)

    def _build_market_snapshot(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """构建大盘快照信息块。"""
        return AnalysisPromptBuilder(self._get_runtime_config, self._get_skill_prompt_sections).build_market_snapshot(context=context)

    def _check_content_integrity(
        self,
        result: AnalysisResult,
        *,
        require_phase_decision: bool = False,
    ) -> Tuple[bool, List[str]]:
        """Delegate to module-level check_content_integrity."""
        return check_content_integrity(result, require_phase_decision=require_phase_decision)

    def _build_integrity_complement_prompt(self, missing_fields: List[str], report_language: str = "zh") -> str:
        """构建完整性补充提示词。"""
        return AnalysisPromptBuilder(self._get_runtime_config, self._get_skill_prompt_sections).build_integrity_complement_prompt(missing_fields=missing_fields, report_language=report_language)

    def _build_integrity_retry_prompt(
        self,
        base_prompt: str,
        previous_response: str,
        missing_fields: List[str],
        report_language: str = "zh",
    ) -> str:
        """构建完整性重试提示词。"""
        return AnalysisPromptBuilder(self._get_runtime_config, self._get_skill_prompt_sections).build_integrity_retry_prompt(base_prompt=base_prompt, previous_response=previous_response, missing_fields=missing_fields, report_language=report_language)

    def _apply_placeholder_fill(self, result: AnalysisResult, missing_fields: List[str]) -> None:
        """Delegate to module-level apply_placeholder_fill."""
        apply_placeholder_fill(result, missing_fields)

    def _extract_analysis_json_object(self, response_text: str) -> Tuple[str, Dict[str, Any]]:
        """从模型输出中提取分析结果 JSON 对象。"""
        return AnalysisResponseParser(self._get_runtime_config, self._resolve_generation_backend_config).extract_analysis_json_object(response_text=response_text)

    def _load_analysis_json_candidate(self, json_str: str) -> Dict[str, Any]:
        """加载并校验候选分析 JSON。"""
        return AnalysisResponseParser(self._get_runtime_config, self._resolve_generation_backend_config).load_analysis_json_candidate(json_str=json_str)

    _contains_embedded_json_object = staticmethod(AnalysisResponseParser.contains_embedded_json_object)

    def _validate_analysis_minimal_contract(self, data: Dict[str, Any]) -> None:
        """校验分析结果是否满足最小字段契约。"""
        return AnalysisResponseParser(self._get_runtime_config, self._resolve_generation_backend_config).validate_analysis_minimal_contract(data=data)

    def _generation_validation_error(
        self,
        error_code: GenerationErrorCode,
        *,
        reason: str,
        message: str,
    ) -> GenerationError:
        """构造生成结果校验错误。"""
        return AnalysisResponseParser(self._get_runtime_config, self._resolve_generation_backend_config).generation_validation_error(error_code=error_code, reason=reason, message=message)

    def _parse_response(
        self,
        response_text: str,
        code: str,
        name: str
    ) -> AnalysisResult:
        """解析模型响应为结构化结果。"""
        return AnalysisResponseParser(self._get_runtime_config, self._resolve_generation_backend_config).parse_response(response_text=response_text, code=code, name=name)

    def _fix_json_string(self, json_str: str) -> str:
        """修复常见的 JSON 字符串格式问题。"""
        return AnalysisResponseParser(self._get_runtime_config, self._resolve_generation_backend_config).fix_json_string(json_str=json_str)

    def _validate_json_response(self, text: str) -> None:
        """校验 JSON 响应的结构合法性。"""
        return AnalysisResponseParser(self._get_runtime_config, self._resolve_generation_backend_config).validate_json_response(text=text)

    def _parse_text_response(
        self,
        response_text: str,
        code: str,
        name: str
    ) -> AnalysisResult:
        """解析纯文本形式的模型响应。"""
        return AnalysisResponseParser(self._get_runtime_config, self._resolve_generation_backend_config).parse_text_response(response_text=response_text, code=code, name=name)

    def batch_analyze(
        self,
        contexts: List[Dict[str, Any]],
        delay_between: float = 2.0
    ) -> List[AnalysisResult]:
        """
        批量分析多只股票

        注意：为避免 API 速率限制，每次分析之间会有延迟

        Args:
            contexts: 上下文数据列表
            delay_between: 每次分析之间的延迟（秒）

        Returns:
            AnalysisResult 列表
        """
        results = []

        for i, context in enumerate(contexts):
            if i > 0:
                logger.debug(f"等待 {delay_between} 秒后继续...")
                time.sleep(delay_between)

            result = self.analyze(context)
            results.append(result)

        return results


# 便捷函数
def get_analyzer() -> GeminiAnalyzer:
    """获取 LLM 分析器实例"""
    return GeminiAnalyzer()


if __name__ == "__main__":
    # 测试代码
    logging.basicConfig(level=logging.DEBUG)

    # 模拟上下文数据
    test_context = {
        'code': '600519',
        'date': '2026-01-09',
        'today': {
            'open': 1800.0,
            'high': 1850.0,
            'low': 1780.0,
            'close': 1820.0,
            'volume': 10000000,
            'amount': 18200000000,
            'pct_chg': 1.5,
            'ma5': 1810.0,
            'ma10': 1800.0,
            'ma20': 1790.0,
            'volume_ratio': 1.2,
        },
        'ma_status': '多头排列 📈',
        'volume_change_ratio': 1.3,
        'price_change_ratio': 1.5,
    }

    analyzer = GeminiAnalyzer()

    if analyzer.is_available():
        print("=== AI 分析测试 ===")
        result = analyzer.analyze(test_context)
        print(f"分析结果: {result.to_dict()}")
    else:
        print("Gemini API 未配置，跳过测试")
