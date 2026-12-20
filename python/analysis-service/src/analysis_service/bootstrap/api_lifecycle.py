# -*- coding: utf-8 -*-
"""FastAPI application lifespan shared by ``server.py`` and ``main.py --serve``.

The lifespan owns process-level resources only: the runtime scheduler, the
shared system-config service and best-effort cache warmups. It is attached to
the ASGI app by ``api.app.create_app``; importing that module must not start any
of these resources.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager, suppress
from typing import TYPE_CHECKING, Any, Dict

from starlette.concurrency import run_in_threadpool

from analysis_service.application.runtime.runtime_scheduler import (
    CLI_SCHEDULER_OWNER_ENV,
    RUNTIME_SCHEDULER_ARGS_ENV,
    RUNTIME_SCHEDULER_FORCE_ENABLED_ENV,
    RUNTIME_SCHEDULER_RUN_IMMEDIATELY_ENV,
    RUNTIME_SCHEDULER_SUPPRESS_START_ENV,
    RuntimeSchedulerService,
)
from analysis_service.application.quote.stock_index_remote_service import (
    refresh_remote_stock_index_cache,
    settings_from_config,
)
from analysis_service.application.runtime.system_config_service import SystemConfigService
from analysis_service.bootstrap.history import configure_history_loader
from analysis_service.bootstrap.runtime import configure_task_service
from analysis_service.bootstrap.alphasift import configure_alphasift_runtime
from analysis_service.bootstrap.system_config import configure_system_config_runtime
from analysis_service.bootstrap.analyzer import configure_analyzer_runtime
from analysis_service.bootstrap.generation import configure_generation_runtime
from analysis_service.bootstrap.intelligence import (
    configure_intelligence_repository,
    configure_news_source,
    configure_search,
)
from analysis_service.bootstrap.market import configure_market_hotspot, configure_market_review
from analysis_service.bootstrap.decision import (
    configure_decision_repositories,
    configure_signal_scanner,
)
from analysis_service.bootstrap.quote import (
    configure_intraday_timeline_bridge,
    configure_market_snapshot,
    configure_name_to_code_resolver,
    configure_stock_repository,
)
from analysis_service.bootstrap.portfolio import (
    configure_portfolio_repository,
    configure_portfolio_risk_belong_boards,
    configure_portfolio_service_realtime,
)
from analysis_service.bootstrap.notification import (
    configure_image_render_port,
    configure_notification_send_port,
)
from analysis_service.bootstrap.analysis import (
    configure_analysis_pipeline_persistence,
    configure_stock_data_port,
    configure_vision_completion_port,
)
from analysis_service.bootstrap.agent import (
    configure_agent_conversation,
    configure_agent_memory,
    configure_market_data,
    configure_provider_trace,
    configure_usage_telemetry,
    configure_tools_db,
)

if TYPE_CHECKING:  # pragma: no cover - typing only, keeps bootstrap framework-free
    from fastapi import FastAPI

logger = logging.getLogger(__name__)

# Entrypoint-registered seams; see ``register_cli_scheduler_seams``.
_CLI_TASK_RUNNER: list[Any] = [None]
_CLI_CONFIG_RELOADER: list[Any] = [None]

_TRUTHY_VALUES = frozenset({"1", "true", "yes", "on"})


def _env_truthy(name: str) -> bool:
    """将环境变量值解析为布尔值。"""
    return os.getenv(name, "").strip().lower() in _TRUTHY_VALUES


def _load_runtime_scheduler_args() -> Dict[str, Any]:
    """加载运行时调度器启动参数。"""
    raw_value = os.getenv(RUNTIME_SCHEDULER_ARGS_ENV)
    if not raw_value:
        return {}
    try:
        parsed = json.loads(raw_value)
    except json.JSONDecodeError:
        logger.warning("Invalid %s payload; runtime scheduler uses default args", RUNTIME_SCHEDULER_ARGS_ENV)
        return {}
    if not isinstance(parsed, dict):
        logger.warning("%s payload is not an object; runtime scheduler uses default args", RUNTIME_SCHEDULER_ARGS_ENV)
        return {}
    return parsed


def _resolve_cli_scheduler_seams():
    """Return the CLI analysis seams already registered in this process.

    The runner lives in the ``main.py`` entrypoint, above the package. Importing
    it here would pull in the whole data-provider stack, so the entrypoint
    registers its seams instead and this module only reads them. A stripped image
    without the entrypoint yields no runner and the scheduler reports the failure.
    """
    return (
        _CLI_TASK_RUNNER[0],
        _CLI_CONFIG_RELOADER[0],
    )


def _resolve_cli_config_reloader():
    """Reload the runtime config for scheduled runs, refreshing ``.env`` first.

    Matches the entrypoint's reload semantics (re-read `.env` without clobbering
    process overrides, then reset the config singleton). Falls back to a plain
    singleton reset when the CLI entrypoint is unavailable.
    """
    reloader = _CLI_CONFIG_RELOADER[0]
    if reloader is not None:
        return reloader()
    try:
        import main as cli_entrypoint
    except ImportError:
        cli_entrypoint = None
    candidate = getattr(cli_entrypoint, "_reload_runtime_config", None) if cli_entrypoint else None
    if callable(candidate):
        return candidate()
    from analysis_service.config import Config, get_config

    Config.reset_instance()
    return get_config()


def _resolve_cli_task_runner():
    """Resolve the CLI analysis runner on demand for scheduled runs.

    ``main.py`` registers its seams at startup; for processes that never import
    the entrypoint (for example ``uvicorn server:app``) this falls back to a lazy
    import so scheduling still works. The import happens only when a scheduled
    run actually fires, so it never touches the data-provider stack at startup.
    """
    runner = _CLI_TASK_RUNNER[0]
    if runner is not None:
        return runner
    try:
        import main as cli_entrypoint
    except ImportError:
        logger.warning("CLI entrypoint unavailable; scheduled analysis cannot run")
        return None
    return getattr(cli_entrypoint, "run_scheduled_analysis", None)


def register_cli_scheduler_seams(task_runner=None, config_reloader=None) -> None:
    """Register the entrypoint's analysis runner for in-process scheduling."""
    _CLI_TASK_RUNNER[0] = task_runner
    _CLI_CONFIG_RELOADER[0] = config_reloader


async def _refresh_stock_index_cache_in_background(reason: str) -> None:
    """后台刷新股票索引缓存。"""
    try:
        from analysis_service.config import get_config

        settings = settings_from_config(get_config())
        result = await run_in_threadpool(refresh_remote_stock_index_cache, settings)
        if result.refreshed:
            logger.info("[stock-index] background refresh completed (%s): %s", reason, result.cache_path)
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - index refresh must stay best-effort.
        logger.warning("[stock-index] background refresh failed (%s): %s", reason, exc)


def schedule_stock_index_background_refresh(app: "FastAPI", reason: str) -> None:
    """Refresh the stock autocomplete index without blocking the caller."""
    task = getattr(app.state, "stock_index_refresh_task", None)
    if task is not None and not task.done():
        return

    app.state.stock_index_refresh_task = asyncio.create_task(
        _refresh_stock_index_cache_in_background(reason)
    )


async def _warm_market_cards_cache_in_background() -> None:
    """Warm the /market/index card cache so the first page hit is not cold."""
    try:
        from data_provider.sector.market_cards_source import warm_market_cards_cache

        await run_in_threadpool(warm_market_cards_cache)
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - warmup must stay best-effort.
        logger.warning("[market-cards] background warmup failed: %s", exc)


def _schedule_market_cards_warmup(app: "FastAPI") -> None:
    """Schedule startup warmup of the aggregated market card cache."""
    task = getattr(app.state, "market_cards_warmup_task", None)
    if task is not None and not task.done():
        return

    app.state.market_cards_warmup_task = asyncio.create_task(
        _warm_market_cards_cache_in_background()
    )


@asynccontextmanager
async def app_lifespan(app: "FastAPI"):
    """Initialize and release shared services for the app lifecycle."""
    runtime_owns_schedule = not _env_truthy(CLI_SCHEDULER_OWNER_ENV)
    runtime_force_enabled = _env_truthy(RUNTIME_SCHEDULER_FORCE_ENABLED_ENV)
    runtime_suppress_start = _env_truthy(RUNTIME_SCHEDULER_SUPPRESS_START_ENV)
    runtime_run_immediately_override = os.getenv(RUNTIME_SCHEDULER_RUN_IMMEDIATELY_ENV)
    if runtime_suppress_start or not runtime_owns_schedule:
        runtime_run_immediately = False
    elif runtime_run_immediately_override is None:
        from analysis_service.config import get_config

        runtime_run_immediately = bool(getattr(get_config(), "schedule_run_immediately", False))
    else:
        runtime_run_immediately = runtime_run_immediately_override.strip().lower() in _TRUTHY_VALUES
    runtime_scheduler_args = _load_runtime_scheduler_args()
    os.environ.pop(RUNTIME_SCHEDULER_FORCE_ENABLED_ENV, None)
    os.environ.pop(RUNTIME_SCHEDULER_RUN_IMMEDIATELY_ENV, None)
    os.environ.pop(RUNTIME_SCHEDULER_SUPPRESS_START_ENV, None)
    os.environ.pop(RUNTIME_SCHEDULER_ARGS_ENV, None)
    scheduler_runner, scheduler_reloader = _resolve_cli_scheduler_seams()
    runtime_scheduler_service = RuntimeSchedulerService(
        owns_schedule=runtime_owns_schedule,
        force_enabled=runtime_force_enabled,
        run_immediately_in_background=True,
        schedule_args_overrides=runtime_scheduler_args,
        task_runner=scheduler_runner,
        config_reloader=scheduler_reloader or _resolve_cli_config_reloader,
        task_runner_provider=_resolve_cli_task_runner,
    )
    app.state.runtime_scheduler_service = runtime_scheduler_service
    if not runtime_suppress_start:
        app.state.runtime_scheduler_service.reconcile_from_config(
            run_immediately=runtime_run_immediately,
        )
    app.state.system_config_service = SystemConfigService(
        runtime_scheduler=app.state.runtime_scheduler_service,
    )
    configure_history_loader()
    configure_task_service()
    configure_market_hotspot()
    configure_market_review()
    configure_signal_scanner()
    configure_decision_repositories()
    configure_name_to_code_resolver()
    configure_intraday_timeline_bridge()
    configure_market_snapshot()
    configure_stock_repository()
    configure_news_source()
    configure_intelligence_repository()
    configure_search()
    configure_alphasift_runtime()
    configure_system_config_runtime()
    configure_analyzer_runtime()
    configure_generation_runtime()
    configure_portfolio_repository()
    configure_portfolio_risk_belong_boards()
    configure_portfolio_service_realtime()
    configure_notification_send_port()
    configure_image_render_port()
    configure_stock_data_port()
    # W4.2：与取数端口同批装配个股分析持久化端口（幂等，主流程必需能力）。
    configure_analysis_pipeline_persistence()
    # W5.5：装配图片识别（Vision）LLM 调用端口（幂等，未装配时识别接口显式报错）。
    configure_vision_completion_port()
    configure_market_data()
    configure_usage_telemetry()
    configure_agent_memory()
    configure_provider_trace()
    configure_tools_db()
    configure_agent_conversation()
    schedule_stock_index_background_refresh(app, "startup")
    _schedule_market_cards_warmup(app)
    try:
        yield
    finally:
        refresh_task = getattr(app.state, "stock_index_refresh_task", None)
        if refresh_task is not None and not refresh_task.done():
            refresh_task.cancel()
            with suppress(asyncio.CancelledError):
                await refresh_task
        warmup_task = getattr(app.state, "market_cards_warmup_task", None)
        if warmup_task is not None and not warmup_task.done():
            warmup_task.cancel()
            with suppress(asyncio.CancelledError):
                await warmup_task
        if hasattr(app.state, "system_config_service"):
            delattr(app.state, "system_config_service")
        runtime_scheduler = getattr(app.state, "runtime_scheduler_service", None)
        if runtime_scheduler is not None:
            runtime_scheduler.stop()
            delattr(app.state, "runtime_scheduler_service")
