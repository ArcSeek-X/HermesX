# -*- coding: utf-8 -*-
"""行情用例的装配。

用例只依赖取数端口，具体实现绑定到 ``data_provider`` 的适配器；``api`` 只通过
依赖注入拿到装配好的 :class:`~analysis_service.application.quote.QuoteService`，不接触数据源包。
"""

from __future__ import annotations

import logging
from typing import Any, Callable, Optional, Tuple

from analysis_service.application.quote import QuoteService
from analysis_service.application.quote.stock_service import StockService
from analysis_service.application.quote.stock_metric_service import StockMetricService
from analysis_service.infrastructure.providers.kline_provider import DataProviderQuoteProvider
from analysis_service.infrastructure.providers.realtime_provider import DataProviderRealtimeQuoteProvider

logger = logging.getLogger(__name__)


def build_quote_service() -> QuoteService:
    """装配行情用例。

    用例无状态、不持有数据库句柄，按请求装配即可；各数据源的选源与缓存状态在
    ``data_provider`` 的 Manager 单例里，不随用例重建而失效。
    """
    return QuoteService(provider=DataProviderQuoteProvider())


def build_stock_service() -> StockService:
    """装配股票数据服务。

    历史 K 线复用行情用例 :class:`~analysis_service.application.quote.QuoteService`（与
    ``QuoteProviderPort`` 共享取数链路），实时行情走
    :class:`~analysis_service.application.quote.ports.RealtimeQuotePort`；端点只通过本装配拿到
    依赖，不直接构造或接触数据源包。
    """
    return StockService(
        quote_service=QuoteService(provider=DataProviderQuoteProvider()),
        realtime_port=DataProviderRealtimeQuoteProvider(),
    )


def build_stock_metric_service() -> StockMetricService:
    """装配股票度量视图服务：在线快照 / 离线因子端口在此绑定具体实现。

    在线快照为「东财 clist 优先 + stock-sdk（腾讯行情）兜底」：东财按源 IP 限流或
    被服务端静默断连时整批拿不到数据，此时切到与东财不同链路的 stock-sdk 全市场
    批量，把「三个市场整页空白」降级为「部分列缺失」；两源都失败时仍返回 None，
    由用例按既有降级语义处理。
    """
    from data_provider.market.eastmoney_source import fetch_eastmoney_clist_snapshot
    from data_provider.market.stocksdk_source import fetch_stocksdk_metric_snapshot
    from analysis_service.bootstrap.database import get_database_manager
    from analysis_service.infrastructure.persistence.repositories.stock_metric_repo import StockMetricRepository

    return StockMetricService(
        snapshot_port=_metric_snapshot_with_fallback(
            fetch_eastmoney_clist_snapshot, fetch_stocksdk_metric_snapshot
        ),
        factors_port=StockMetricRepository(get_database_manager()),
    )


def _metric_snapshot_with_fallback(
    primary: Callable[..., Optional[Tuple[Any, str]]],
    fallback: Callable[..., Optional[Tuple[Any, str]]],
) -> Callable[..., Optional[Tuple[Any, str]]]:
    """把两个同构快照端口串成「主源优先、无数据才切备源」的端口。"""

    def _snapshot(market: str, *, force_refresh: bool = False) -> Optional[Tuple[Any, str]]:
        snapshot = primary(market, force_refresh=force_refresh)
        if snapshot is not None:
            return snapshot
        logger.info("[stock_metric] 东财快照不可用，市场 %s 切换到 stock-sdk 兜底", market)
        return fallback(market, force_refresh=force_refresh)

    return _snapshot


def configure_stock_repository() -> None:
    """装配日线仓储端口工厂（decision / quote 等跨域用例的缺省实现）。

    注册 ``StockRepository`` **类本身**（可调用工厂）而非 eager 实例：用例侧默认
    经 ``get_stock_repository(db_manager)`` 现建仓储，以适配
    ``DatabaseManager.reset_instance()`` 重建后的生命周期（与 PP-1/PP-4/PP-5 同型）。
    进程启动时调用一次（API lifespan / CLI 入口），setter 幂等。
    """
    from analysis_service.application.backtest.ports import set_stock_repository_factory
    from analysis_service.infrastructure.persistence.repositories.stock_repository import StockRepository

    set_stock_repository_factory(StockRepository)


def configure_name_to_code_resolver() -> None:
    """装配名称→代码解析用例的 code-search 在线 fallback 端口。

    复用既有 :class:`~analysis_service.infrastructure.providers.kline_provider.DataProviderQuoteProvider`
    的 ``search_codes``，不新建平行适配器；解析用例只按端口协议调用，不直接依赖
    ``data_provider``。进程启动时调用一次（API lifespan / CLI 入口），setter 幂等；
    未装配时优雅降级为仅本地映射 + 拼音 + 模糊匹配（与原 code-search 失败降级一致）。
    """
    from analysis_service.application.quote.name_to_code_resolver import set_code_search_port

    set_code_search_port(DataProviderQuoteProvider())


def configure_intraday_timeline_bridge() -> None:
    """装配单票分时服务的 stock-sdk 桥接端口（当前为取数主路径）。

    东财 push2his 直连在部分网络会被直接断连，故分时改为「桥接优先 + 直连回退」；
    本装配绑定唯一 ``data_provider`` 依赖，使其不再直接耦合数据源包。进程启动时调用
    一次（API lifespan / CLI 入口），setter 幂等；未装配时优雅降级为仅直连。
    """
    from analysis_service.application.quote.intraday_timeline_service import set_timeline_bridge_port
    from analysis_service.infrastructure.providers.stocksdk_timeline_provider import (
        DataProviderStocksdkTimelineBridge,
    )

    set_timeline_bridge_port(DataProviderStocksdkTimelineBridge())


def configure_market_snapshot() -> None:
    """装配尾盘选股 / 榜单选股用例的全市场快照取数端口。

    回退链编排（东财直连→腾讯→akshare）与日志在用例层，本装配只绑定三源
    实现（``data_provider`` 适配器）。进程启动时调用一次（API lifespan / CLI 入口），
    setter 幂等；未装配时快照优雅降级为 ``None``（用例报“数据源暂不可用”，与迁移前
    三源全部失败的语义一致）。
    """
    from analysis_service.application.analysis.eod_picker_service import set_market_snapshot_port
    from analysis_service.infrastructure.providers.market_snapshot_provider import (
        DataProviderMarketSnapshotSource,
    )

    set_market_snapshot_port(DataProviderMarketSnapshotSource())
