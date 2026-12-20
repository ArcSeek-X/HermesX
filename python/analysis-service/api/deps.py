# -*- coding: utf-8 -*-
"""
@file: deps.py
@description: API 依赖注入统一出口：以 FastAPI Depends 可消费的函数形式转出配置、
    服务与用例；数据库会话句柄的装配在 analysis_service.bootstrap.database，本模块只做转出，
    无状态用例按请求装配，应用生命周期级服务缓存在 request.app.state。
@author: Lensgcx (GaoCangxiong)

===================================
API 依赖注入模块
===================================

职责：
1. 作为 API 依赖项的统一出口：数据库会话、配置、服务与用例
2. 会话/数据库句柄的装配在 ``analysis_service.bootstrap.database``，本模块只转出

使用场景：端点通过 ``Depends(get_xxx_service)`` 声明依赖；测试可用
``app.dependency_overrides[get_db] = ...`` 替换，因此转出的函数对象必须稳定。
"""

from fastapi import Request

from analysis_service.application.agent import AgentConversationService
from analysis_service.application.history import HistoryQueryService
from analysis_service.application.market import LimitPoolService, SectorService
from analysis_service.application.quote import QuoteService
from analysis_service.application.recent_search import RecentSearchService
from analysis_service.application.usage import UsageService
from analysis_service.application.watchlist import WatchlistService
from analysis_service.bootstrap.agent import build_agent_conversation_service
from analysis_service.bootstrap.backtest import build_backtest_service
from analysis_service.bootstrap.database import get_db, get_database_manager  # noqa: F401（对外转出）
from analysis_service.bootstrap.history import build_history_query_service
from analysis_service.bootstrap.market import build_limit_pool_service, build_sector_service
from analysis_service.bootstrap.quote import build_quote_service, build_stock_metric_service
from analysis_service.bootstrap.recent_search import build_recent_search_service
from analysis_service.application.quote.stock_metric_service import StockMetricService
from analysis_service.bootstrap.usage import build_usage_service
from analysis_service.bootstrap.watchlist import build_watchlist_service
from analysis_service.config import get_config, Config
from analysis_service.application.backtest.service import BacktestService
from analysis_service.application.runtime.system_config_service import SystemConfigService
from analysis_service.application.runtime.runtime_scheduler import RuntimeSchedulerService

# ``get_db`` / ``get_database_manager`` 从 ``analysis_service.bootstrap.database`` 原样导出（不做
# 包装），保证 ``Depends(...)`` 与 ``dependency_overrides[...]`` 拿到的是同一个函数对象。
# 若改为包装函数，测试里的 override 键将不再匹配，数据库替换会静默失效。


def get_config_dep() -> Config:
    """获取全局配置单例，作为端点的配置依赖。

    Args:
        无参数。

    Returns:
        Config: 进程级配置单例；字段由环境变量与 .env 决定，调用方不应修改。

    Side Effects:
        无；返回的是共享对象，修改其字段会影响全局运行配置。
    """
    return get_config()


def get_system_config_service(request: Request) -> SystemConfigService:
    """Get app-lifecycle shared SystemConfigService instance.

    The service is created lazily on first use and cached on ``app.state`` so
    configuration reload listeners and scheduled jobs share one coordinator.

    获取应用生命周期级的系统配置服务；首次访问时惰性创建并挂到 ``app.state``，
    保证配置变更监听与定时任务共用同一个实例。

    Args:
        request: 当前请求对象，用其 ``app.state`` 作为进程内共享容器。

    Returns:
        SystemConfigService: 与当前应用实例绑定的共享服务；同一应用内始终返回同一对象。

    Side Effects:
        首次调用时写入 ``request.app.state.system_config_service``。
    """
    service = getattr(request.app.state, "system_config_service", None)
    if service is None:
        service = SystemConfigService()
        request.app.state.system_config_service = service
    return service


def get_runtime_scheduler_service(request: Request) -> RuntimeSchedulerService:
    """Get app-lifecycle shared RuntimeSchedulerService instance.

    The scheduler must stay a singleton per app: duplicating it would register
    the same cron/interval jobs twice and double-trigger analysis tasks.

    获取应用生命周期级的运行时调度服务；同一应用内必须单例，否则会重复注册
    定时任务并导致分析任务被触发多次。

    Args:
        request: 当前请求对象，用其 ``app.state`` 作为进程内共享容器。

    Returns:
        RuntimeSchedulerService: 与当前应用实例绑定的共享调度服务。

    Side Effects:
        首次调用时写入 ``request.app.state.runtime_scheduler_service``。
    """
    service = getattr(request.app.state, "runtime_scheduler_service", None)
    if service is None:
        from analysis_service.bootstrap.api_lifecycle import (
            _resolve_cli_config_reloader,
            _resolve_cli_task_runner,
        )

        service = RuntimeSchedulerService(
            task_runner_provider=_resolve_cli_task_runner,
            config_reloader=_resolve_cli_config_reloader,
        )
        request.app.state.runtime_scheduler_service = service
    return service


def get_watchlist_service() -> WatchlistService:
    """获取按当前数据库单例装配的自选股用例。

    用例无状态，按请求装配即可；不在 ``app.state`` 缓存，避免
    ``DatabaseManager.reset_instance()`` 后仍持有旧管理器。

    Args:
        无参数。

    Returns:
        WatchlistService: 使用当前数据库句柄的用例实例。

    Side Effects:
        每次调用新建用例对象；不产生持久状态。
    """
    return build_watchlist_service()


def get_recent_search_service() -> RecentSearchService:
    """获取按当前数据库单例装配的个股最近搜索用例。

    与自选股用例一致按请求装配、不缓存，避免 ``DatabaseManager.reset_instance()``
    后仍持有旧管理器。

    Args:
        无参数。

    Returns:
        RecentSearchService: 使用当前数据库句柄的用例实例。

    Side Effects:
        每次调用新建用例对象；不产生持久状态。
    """
    return build_recent_search_service()


def get_usage_service() -> UsageService:
    """获取按当前数据库单例装配的 LLM 用量用例。

    与自选股用例一致：无状态、按请求装配，不缓存到 ``app.state``。

    Args:
        无参数。

    Returns:
        UsageService: 使用当前数据库句柄的用量查询用例。

    Side Effects:
        每次调用新建用例对象；不产生持久状态。
    """
    return build_usage_service()


def get_history_query_service() -> HistoryQueryService:
    """获取按当前数据库单例装配的分析历史用例。

    与自选股/用量用例一致：无状态、按请求装配，不缓存到 ``app.state``。

    Args:
        无参数。

    Returns:
        HistoryQueryService: 使用当前数据库句柄的历史查询用例。

    Side Effects:
        每次调用新建用例对象；不产生持久状态。
    """
    return build_history_query_service()


def get_limit_pool_service() -> LimitPoolService:
    """获取涨跌停榜单用例。

    用例无状态、不持有数据库句柄，按请求装配即可；选源与缓存状态在
    ``data_provider`` 的 Manager 单例里，不受重建影响。

    Args:
        无参数。

    Returns:
        LimitPoolService: 涨跌停榜单用例实例。

    Side Effects:
        无；数据源缓存由 ``data_provider`` 单例自行维护。
    """
    return build_limit_pool_service()


def get_sector_service() -> SectorService:
    """获取板块与市场快照用例（行业树、市场概览、板块资金流）。

    用例无状态、不持有数据库句柄，按请求装配即可；多来源优先级与各来源缓存
    在 ``data_provider/sector/``，可在用例层直接复用，无需端点参与选源。

    Args:
        无参数。

    Returns:
        SectorService: 板块与市场快照用例实例。

    Side Effects:
        无；跨请求复用的远程数据缓存由数据源层维护。
    """
    return build_sector_service()


def get_quote_service() -> QuoteService:
    """获取行情用例（K 线 / 代码搜索 / 基础信息）。

    用例无状态、不持有数据库句柄，按请求装配即可；可选数据源与缓存状态在
    ``data_provider`` 的各自 Manager 单例里，不受重建影响。端点持有短 TTL
    响应缓存（K 线 60s / 信息 30s / 搜索 300s），不在用例里重建。

    Args:
        无参数。

    Returns:
        QuoteService: 行情查询用例实例。

    Side Effects:
        无；缓存位于数据源 Manager 与端点层，用例本身不缓存。
    """
    return build_quote_service()


def get_stock_metric_service() -> StockMetricService:
    """获取股票度量视图服务（含可选离线因子仓储）。"""
    return build_stock_metric_service()


def get_backtest_service() -> BacktestService:
    """获取按当前数据库单例装配的回测服务。

    与其他用例一致：按请求装配，不缓存到 ``app.state``，避免
    ``DatabaseManager.reset_instance()`` 后仍持有旧管理器。

    Args:
        无参数。

    Returns:
        BacktestService: 使用当前数据库句柄的回测服务。

    Side Effects:
        每次调用新建服务对象；不产生持久状态。
    """
    return build_backtest_service()


def get_agent_conversation_service() -> AgentConversationService:
    """获取按当前数据库单例装配的 Agent 会话用例。

    与其他用例一致：按请求装配，不缓存到 ``app.state``，避免
    ``DatabaseManager.reset_instance()`` 后仍持有旧管理器。

    Args:
        无参数。

    Returns:
        AgentConversationService: 使用当前数据库句柄的会话用例。

    Side Effects:
        每次调用新建用例对象；不产生持久状态。
    """
    return build_agent_conversation_service()
