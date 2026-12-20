# -*- coding: utf-8 -*-
"""
@file: portfolio.py
@description: 投资组合端点：账户、交易、资金流水、公司行动的增删改查，持仓与账户快照、券商 CSV 导入、汇率刷新及组合风险；由 api.v1.router 挂到 /api/v1/portfolio，业务规则在组合应用服务层。
@author: Lensgcx (GaoCangxiong)

Portfolio endpoints (P0 core account + snapshot workflow).

Covers account CRUD, event ledgers, snapshot valuation, broker
CSV import, FX refresh and portfolio risk blocks.
"""

from __future__ import annotations

import logging
from datetime import date
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import JSONResponse

from api.v1.errors import api_error
from api.v1.schemas.analysis import DuplicateTaskErrorResponse, TaskAccepted
from api.v1.schemas.common import ErrorResponse
from api.v1.schemas.portfolio import (
    PortfolioAccountCreateRequest,
    PortfolioAccountItem,
    PortfolioAccountListResponse,
    PortfolioAccountUpdateRequest,
    PortfolioCashLedgerListResponse,
    PortfolioCashLedgerCreateRequest,
    PortfolioCorporateActionListResponse,
    PortfolioCorporateActionCreateRequest,
    PortfolioDeleteResponse,
    PortfolioEventCreatedResponse,
    PortfolioFxRefreshResponse,
    PortfolioImportBrokerListResponse,
    PortfolioImportCommitResponse,
    PortfolioImportParseResponse,
    PortfolioImportTradeItem,
    PortfolioPositionAnalysisRequest,
    PortfolioRiskResponse,
    PortfolioSnapshotResponse,
    PortfolioTradeListResponse,
    PortfolioTradeCreateRequest,
)
from analysis_service.application.runtime.task_queue import get_task_queue
from analysis_service.application.portfolio.portfolio_import_service import PortfolioImportService
from analysis_service.application.portfolio.portfolio_risk_service import PortfolioRiskService
from analysis_service.application.portfolio.portfolio_service import (
    PortfolioBusyError,
    PortfolioConflictError,
    PortfolioOversellError,
    PortfolioService,
)

# 模块级日志器，记录组合服务异常与堆栈。
logger = logging.getLogger(__name__)

# 本模块的 APIRouter；由 api.v1.router 挂到 /api/v1/portfolio。
router = APIRouter()


def _bad_request(exc: Exception) -> HTTPException:
    """构造请求参数错误响应。

    Args:
        exc: 服务层校验异常。

    Returns:
        HTTPException: 400 错误对象。
    """
    return api_error(400, "validation_error", str(exc))


def _internal_error(message: str, exc: Exception) -> HTTPException:
    """构造内部错误响应（堆栈只进日志）。

    Args:
        message: 日志上下文。
        exc: 原始异常。

    Returns:
        HTTPException: 500 错误对象。

    Side Effects:
        写一条 ERROR 级日志。
    """
    logger.error(f"{message}: {exc}", exc_info=True)
    return api_error(500, "internal_error", f"{message}: {str(exc)}")


def _conflict_error(*, error: str, message: str) -> HTTPException:
    """构造资源冲突响应。

    Args:
        error: 机器可识别错误码。
        message: 面向用户的说明。

    Returns:
        HTTPException: 409 错误对象。
    """
    return api_error(409, error, message)


def _serialize_import_record(item: dict) -> PortfolioImportTradeItem:
    """把服务层导入记录序列化为响应模型。

    Args:
        item: 服务层解析出的单条导入记录。

    Returns:
        PortfolioImportTradeItem: 含去重哈希的预览条目。
    """
    payload = dict(item)
    trade_date = payload.get("trade_date")
    if isinstance(trade_date, date):
        payload["trade_date"] = trade_date.isoformat()
    else:
        payload["trade_date"] = str(trade_date)
    return PortfolioImportTradeItem(**payload)


@router.post(
    "/accounts",
    response_model=PortfolioAccountItem,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Create portfolio account",
)
def create_account(request: PortfolioAccountCreateRequest) -> PortfolioAccountItem:
    """创建组合账户。

    Args:
        request: 账户创建请求体。

    Returns:
        PortfolioAccountItem: 新建账户详情。

    Raises:
        HTTPException: 参数错误 400、名称冲突 409。

    Side Effects:
        写入账户记录。
    """
    service = PortfolioService()
    try:
        row = service.create_account(
            name=request.name,
            broker=request.broker,
            market=request.market,
            base_currency=request.base_currency,
            owner_id=request.owner_id,
        )
        return PortfolioAccountItem(**row)
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Create account failed", exc)


@router.get(
    "/accounts",
    response_model=PortfolioAccountListResponse,
    responses={500: {"model": ErrorResponse}},
    summary="List portfolio accounts",
)
def list_accounts(
    include_inactive: bool = Query(False, description="Whether to include inactive accounts"),
) -> PortfolioAccountListResponse:
    """列出组合账户。

    Args:
        include_inactive: 是否包含已停用账户，默认 False。

    Returns:
        PortfolioAccountListResponse: 账户列表。
    """
    service = PortfolioService()
    try:
        rows = service.list_accounts(include_inactive=include_inactive)
        return PortfolioAccountListResponse(accounts=[PortfolioAccountItem(**item) for item in rows])
    except Exception as exc:
        raise _internal_error("List accounts failed", exc)


@router.put(
    "/accounts/{account_id}",
    response_model=PortfolioAccountItem,
    responses={400: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Update portfolio account",
)
def update_account(account_id: int, request: PortfolioAccountUpdateRequest) -> PortfolioAccountItem:
    """更新组合账户。

    Args:
        account_id: 账户主键，来自路径参数。
        request: 更新请求体，未提供的字段保持不变。

    Returns:
        PortfolioAccountItem: 更新后的账户。

    Raises:
        HTTPException: 不存在 404、参数错误 400。

    Side Effects:
        修改账户记录。
    """
    service = PortfolioService()
    try:
        updated = service.update_account(
            account_id,
            name=request.name,
            broker=request.broker,
            market=request.market,
            base_currency=request.base_currency,
            owner_id=request.owner_id,
            is_active=request.is_active,
        )
        if updated is None:
            raise api_error(404, "not_found", f"Account not found: {account_id}")
        return PortfolioAccountItem(**updated)
    except HTTPException:
        raise
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Update account failed", exc)


@router.delete(
    "/accounts/{account_id}",
    responses={404: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Deactivate portfolio account",
)
def delete_account(account_id: int):
    """删除组合账户。

    Args:
        account_id: 账户主键，来自路径参数。

    Returns:
        删除结果与快照更新状态。

    Raises:
        HTTPException: 不存在 404。

    Side Effects:
        删除账户记录；关联事件由服务层按规则处理。
    """
    service = PortfolioService()
    try:
        ok = service.deactivate_account(account_id)
        if not ok:
            raise api_error(404, "not_found", f"Account not found: {account_id}")
        return {"deleted": 1}
    except HTTPException:
        raise
    except Exception as exc:
        raise _internal_error("Deactivate account failed", exc)


@router.post(
    "/trades",
    response_model=PortfolioEventCreatedResponse,
    responses={400: {"model": ErrorResponse}, 409: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Record trade event",
)
def create_trade(request: PortfolioTradeCreateRequest) -> PortfolioEventCreatedResponse:
    """新增交易记录。

    Args:
        request: 交易创建请求体。

    Returns:
        PortfolioEventCreatedResponse: 新记录 ID。

    Raises:
        HTTPException: 卖出数量超持仓等业务错误。

    Side Effects:
        写入交易并使持仓快照失效。
    """
    service = PortfolioService()
    try:
        data = service.record_trade(
            account_id=request.account_id,
            symbol=request.symbol,
            trade_date=request.trade_date,
            side=request.side,
            quantity=request.quantity,
            price=request.price,
            fee=request.fee,
            tax=request.tax,
            market=request.market,
            currency=request.currency,
            trade_uid=request.trade_uid,
            note=request.note,
        )
        return PortfolioEventCreatedResponse(**data)
    except PortfolioBusyError as exc:
        raise _conflict_error(error="portfolio_busy", message=str(exc))
    except PortfolioOversellError as exc:
        raise _conflict_error(error="portfolio_oversell", message=str(exc))
    except PortfolioConflictError as exc:
        raise _conflict_error(error="conflict", message=str(exc))
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Create trade failed", exc)


@router.get(
    "/trades",
    response_model=PortfolioTradeListResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="List trade events",
)
def list_trades(
    account_id: Optional[int] = Query(None, description="Optional account id"),
    date_from: Optional[date] = Query(None, description="Trade date from"),
    date_to: Optional[date] = Query(None, description="Trade date to"),
    symbol: Optional[str] = Query(None, description="Optional stock symbol filter"),
    side: Optional[str] = Query(None, description="Optional side filter: buy/sell"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
) -> PortfolioTradeListResponse:
    """分页查询交易记录。

    Args:
        account_id: 账户过滤；为空表示跨账户。
        date_from / date_to: 成交日期区间。
        symbol: 股票代码过滤。
        side: 买卖方向过滤。
        page / page_size: 分页参数。

    Returns:
        PortfolioTradeListResponse: 当前页交易与总数。
    """
    service = PortfolioService()
    try:
        data = service.list_trade_events(
            account_id=account_id,
            date_from=date_from,
            date_to=date_to,
            symbol=symbol,
            side=side,
            page=page,
            page_size=page_size,
        )
        return PortfolioTradeListResponse(**data)
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("List trade events failed", exc)


@router.delete(
    "/trades/{trade_id}",
    response_model=PortfolioDeleteResponse,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Delete trade event",
)
def delete_trade(trade_id: int) -> PortfolioDeleteResponse:
    """删除交易记录。

    Args:
        trade_id: 交易主键，来自路径参数。

    Returns:
        PortfolioDeleteResponse: 实际删除条数。

    Side Effects:
        删除交易并使持仓快照失效。
    """
    service = PortfolioService()
    try:
        ok = service.delete_trade_event(trade_id)
        if not ok:
            raise api_error(404, "not_found", f"Trade not found: {trade_id}")
        return PortfolioDeleteResponse(deleted=1)
    except PortfolioBusyError as exc:
        raise _conflict_error(error="portfolio_busy", message=str(exc))
    except HTTPException:
        raise
    except Exception as exc:
        raise _internal_error("Delete trade event failed", exc)


@router.post(
    "/cash-ledger",
    response_model=PortfolioEventCreatedResponse,
    responses={400: {"model": ErrorResponse}, 409: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Record cash event",
)
def create_cash_ledger(request: PortfolioCashLedgerCreateRequest) -> PortfolioEventCreatedResponse:
    """新增现金流水（入金/出金）。

    Args:
        request: 资金流水创建请求体。

    Returns:
        PortfolioEventCreatedResponse: 新记录 ID。

    Side Effects:
        写入流水并影响账户现金余额。
    """
    service = PortfolioService()
    try:
        data = service.record_cash_ledger(
            account_id=request.account_id,
            event_date=request.event_date,
            direction=request.direction,
            amount=request.amount,
            currency=request.currency,
            note=request.note,
        )
        return PortfolioEventCreatedResponse(**data)
    except PortfolioBusyError as exc:
        raise _conflict_error(error="portfolio_busy", message=str(exc))
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Create cash ledger event failed", exc)


@router.get(
    "/cash-ledger",
    response_model=PortfolioCashLedgerListResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="List cash ledger events",
)
def list_cash_ledger(
    account_id: Optional[int] = Query(None, description="Optional account id"),
    date_from: Optional[date] = Query(None, description="Cash event date from"),
    date_to: Optional[date] = Query(None, description="Cash event date to"),
    direction: Optional[str] = Query(None, description="Optional direction filter: in/out"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
) -> PortfolioCashLedgerListResponse:
    """分页查询现金流水。

    Args:
        account_id: 账户过滤。
        date_from / date_to: 发生日期区间。
        direction: 资金方向过滤。
        page / page_size: 分页参数。

    Returns:
        PortfolioCashLedgerListResponse: 当前页流水与总数。
    """
    service = PortfolioService()
    try:
        data = service.list_cash_ledger_events(
            account_id=account_id,
            date_from=date_from,
            date_to=date_to,
            direction=direction,
            page=page,
            page_size=page_size,
        )
        return PortfolioCashLedgerListResponse(**data)
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("List cash ledger events failed", exc)


@router.delete(
    "/cash-ledger/{entry_id}",
    response_model=PortfolioDeleteResponse,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Delete cash ledger event",
)
def delete_cash_ledger(entry_id: int) -> PortfolioDeleteResponse:
    """删除现金流水。

    Args:
        entry_id: 流水主键，来自路径参数。

    Returns:
        PortfolioDeleteResponse: 实际删除条数。

    Side Effects:
        删除流水并影响账户现金余额。
    """
    service = PortfolioService()
    try:
        ok = service.delete_cash_ledger_event(entry_id)
        if not ok:
            raise api_error(404, "not_found", f"Cash ledger entry not found: {entry_id}")
        return PortfolioDeleteResponse(deleted=1)
    except PortfolioBusyError as exc:
        raise _conflict_error(error="portfolio_busy", message=str(exc))
    except HTTPException:
        raise
    except Exception as exc:
        raise _internal_error("Delete cash ledger event failed", exc)


@router.post(
    "/corporate-actions",
    response_model=PortfolioEventCreatedResponse,
    responses={400: {"model": ErrorResponse}, 409: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Record corporate action event",
)
def create_corporate_action(request: PortfolioCorporateActionCreateRequest) -> PortfolioEventCreatedResponse:
    """新增公司行动记录（分红/拆合股）。

    Args:
        request: 公司行动创建请求体。

    Returns:
        PortfolioEventCreatedResponse: 新记录 ID。

    Side Effects:
        写入公司行动并触发持仓成本重算。
    """
    service = PortfolioService()
    try:
        data = service.record_corporate_action(
            account_id=request.account_id,
            symbol=request.symbol,
            effective_date=request.effective_date,
            action_type=request.action_type,
            market=request.market,
            currency=request.currency,
            cash_dividend_per_share=request.cash_dividend_per_share,
            split_ratio=request.split_ratio,
            note=request.note,
        )
        return PortfolioEventCreatedResponse(**data)
    except PortfolioBusyError as exc:
        raise _conflict_error(error="portfolio_busy", message=str(exc))
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Create corporate action event failed", exc)


@router.get(
    "/corporate-actions",
    response_model=PortfolioCorporateActionListResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="List corporate action events",
)
def list_corporate_actions(
    account_id: Optional[int] = Query(None, description="Optional account id"),
    date_from: Optional[date] = Query(None, description="Corporate action effective date from"),
    date_to: Optional[date] = Query(None, description="Corporate action effective date to"),
    symbol: Optional[str] = Query(None, description="Optional stock symbol filter"),
    action_type: Optional[str] = Query(None, description="Optional action type filter"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
) -> PortfolioCorporateActionListResponse:
    """分页查询公司行动。

    Args:
        account_id: 账户过滤。
        date_from / date_to: 生效日期区间。
        symbol: 股票代码过滤。
        action_type: 行动类型过滤。
        page / page_size: 分页参数。

    Returns:
        PortfolioCorporateActionListResponse: 当前页记录与总数。
    """
    service = PortfolioService()
    try:
        data = service.list_corporate_action_events(
            account_id=account_id,
            date_from=date_from,
            date_to=date_to,
            symbol=symbol,
            action_type=action_type,
            page=page,
            page_size=page_size,
        )
        return PortfolioCorporateActionListResponse(**data)
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("List corporate action events failed", exc)


@router.delete(
    "/corporate-actions/{action_id}",
    response_model=PortfolioDeleteResponse,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Delete corporate action event",
)
def delete_corporate_action(action_id: int) -> PortfolioDeleteResponse:
    """删除公司行动。

    Args:
        action_id: 公司行动主键，来自路径参数。

    Returns:
        PortfolioDeleteResponse: 实际删除条数。

    Side Effects:
        删除记录并触发持仓成本重算。
    """
    service = PortfolioService()
    try:
        ok = service.delete_corporate_action_event(action_id)
        if not ok:
            raise api_error(404, "not_found", f"Corporate action not found: {action_id}")
        return PortfolioDeleteResponse(deleted=1)
    except PortfolioBusyError as exc:
        raise _conflict_error(error="portfolio_busy", message=str(exc))
    except HTTPException:
        raise
    except Exception as exc:
        raise _internal_error("Delete corporate action event failed", exc)


@router.get(
    "/snapshot",
    response_model=PortfolioSnapshotResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Get portfolio snapshot",
)
def get_snapshot(
    account_id: Optional[int] = Query(None, description="Optional account id, default returns all accounts"),
    as_of: Optional[date] = Query(None, description="Snapshot date, default today"),
    cost_method: str = Query("fifo", description="Cost method: fifo or avg"),
    include_realtime: bool = Query(
        True,
        description="Whether today's snapshot should try realtime quotes before historical close fallback",
    ),
) -> PortfolioSnapshotResponse:
    """获取组合持仓快照。

    按账户聚合，跨境持仓按汇率折算到基准货币；估值口径由 cost_method 决定。

    Args:
        account_id: 指定账户；为空表示跨账户汇总。
        as_of: 快照基准日；为空表示当前。
        cost_method: 持仓成本计算方法。
        include_realtime: 是否拉取实时价格；关闭时使用缓存价。

    Returns:
        PortfolioSnapshotResponse: 组合总览与逐账户快照。

    Side Effects:
        include_realtime=True 时可能刷新行情与汇率缓存。
    """
    service = PortfolioService()
    try:
        data = service.get_portfolio_snapshot(
            account_id=account_id,
            as_of=as_of,
            cost_method=cost_method,
            include_realtime=include_realtime,
        )
        return PortfolioSnapshotResponse(**data)
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Get snapshot failed", exc)


@router.post(
    "/positions/{symbol}/analysis",
    status_code=202,
    response_model=TaskAccepted,
    responses={400: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 409: {"model": DuplicateTaskErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Submit manual analysis for a held portfolio position",
)
def analyze_position(symbol: str, request: PortfolioPositionAnalysisRequest) -> TaskAccepted | JSONResponse:
    """分析单只持仓。

    先解析持仓上下文（账户、代码、市场），再提交异步分析任务；多账户持有同一标的且未指定账户时要求明确选择。

    Args:
        symbol: 股票代码，来自路径参数。
        request: 持仓分析请求体。

    Returns:
        TaskAccepted | JSONResponse: 任务 ID 与状态，或已有任务的复用结果。

    Raises:
        HTTPException: 持仓不存在或无法唯一定位时返回 4xx。

    Side Effects:
        提交后台分析任务。
    """
    service = PortfolioService()
    try:
        context = _resolve_position_analysis_context(service, symbol=symbol, account_id=request.account_id)
    except HTTPException:
        raise
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Resolve portfolio position failed", exc)

    queue = get_task_queue()
    accepted, duplicates = queue.submit_tasks_batch(
        [context["symbol"]],
        stock_name=None,
        original_query=context["symbol"],
        selection_source="manual",
        query_source="portfolio",
        portfolio_context=context,
        report_type="detailed",
        analysis_phase=request.analysis_phase,
        force_refresh=bool(request.force),
        notify=True,
    )
    if duplicates:
        dup = duplicates[0]
        error_response = DuplicateTaskErrorResponse(
            error="duplicate_task",
            message=str(dup),
            stock_code=dup.stock_code,
            existing_task_id=dup.existing_task_id,
        )
        return JSONResponse(status_code=409, content=error_response.model_dump())
    task = accepted[0]
    response = TaskAccepted(
        task_id=task.task_id,
        trace_id=task.trace_id or task.task_id,
        status="pending",
        message=f"分析任务已加入队列: {task.stock_code}",
        analysis_phase=task.analysis_phase,
    )
    return response


def _resolve_position_analysis_context(
    service: PortfolioService,
    *,
    symbol: str,
    account_id: Optional[int],
) -> dict:
    """解析持仓分析所需上下文。

    把路径中的 symbol 与请求中的 account_id 归一化为分析任务所需的账户、代码与市场信息。

    Args:
        service: 组合服务实例。
        symbol: 股票代码。
        account_id: 指定账户；为空时需检查是否唯一。

    Returns:
        dict: 供分析任务提交的上下文字段。

    Raises:
        HTTPException: 持仓不存在或多账户歧义。
    """
    target = service._normalize_symbol_for_position(symbol)
    if not target:
        raise ValueError("symbol must not be empty")

    snapshot = service.get_portfolio_snapshot(account_id=account_id, cost_method="fifo")
    matches = []
    for account in snapshot.get("accounts") or []:
        for position in account.get("positions") or []:
            position_symbol = service._normalize_symbol_for_position(
                str(position.get("symbol") or "")
            )
            if position_symbol != target:
                continue
            try:
                quantity = float(position.get("quantity") or 0)
            except (TypeError, ValueError):
                quantity = 0.0
            if quantity <= 0:
                continue
            matches.append((account, position, position_symbol))

    if not matches:
        raise api_error(404, "not_found", f"No non-zero portfolio position for {target}")
    if account_id is None:
        account_ids = {
            int(account.get("account_id"))
            for account, _, _ in matches
            if account.get("account_id") is not None
        }
        if len(account_ids) > 1:
            raise api_error(
                400,
                "ambiguous_position_account",
                f"{target} is held in multiple accounts; pass account_id",
            )

    account, position, position_symbol = matches[0]
    return {
        "account_id": account.get("account_id"),
        "account_name": account.get("account_name"),
        "symbol": position_symbol or target,
        "market": position.get("market"),
        "currency": position.get("currency"),
        "quantity": position.get("quantity"),
        "avg_cost": position.get("avg_cost"),
        "total_cost": position.get("total_cost"),
        "unrealized_pnl_base": position.get("unrealized_pnl_base"),
        "unrealized_pnl_pct": position.get("unrealized_pnl_pct"),
        "price_source": position.get("price_source"),
        "price_provider": position.get("price_provider"),
        "price_date": position.get("price_date"),
        "price_stale": bool(position.get("price_stale")),
        "price_available": bool(position.get("price_available", True)),
        "cost_method": snapshot.get("cost_method") or "fifo",
    }


@router.post(
    "/imports/csv/parse",
    response_model=PortfolioImportParseResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Parse broker CSV into normalized trade records",
)
def parse_csv_import(
    broker: str = Form(..., description="Broker id: huatai/citic/cmb"),
    file: UploadFile = File(...),
) -> PortfolioImportParseResponse:
    """解析券商交易 CSV 导入内容（只预览不写库）。

    Args:
        broker: 指定券商格式；为空时按文件内容自动识别。
        file: 上传的交易流水文件。

    Returns:
        PortfolioImportParseResponse: 预览记录、识别结果与错误统计。

    Raises:
        HTTPException: 文件格式不支持或解析失败。

    Side Effects:
        无；仅解析上传文件。
    """
    importer = PortfolioImportService()
    try:
        content = file.file.read()
        parsed = importer.parse_trade_csv(broker=broker, content=content)
        return PortfolioImportParseResponse(
            broker=parsed["broker"],
            record_count=parsed["record_count"],
            skipped_count=parsed["skipped_count"],
            error_count=parsed["error_count"],
            records=[_serialize_import_record(item) for item in parsed.get("records", [])],
            errors=list(parsed.get("errors", [])),
        )
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Parse CSV import failed", exc)


@router.get(
    "/imports/csv/brokers",
    response_model=PortfolioImportBrokerListResponse,
    responses={500: {"model": ErrorResponse}},
    summary="List supported broker CSV parsers",
)
def list_csv_brokers() -> PortfolioImportBrokerListResponse:
    """列出支持的券商 CSV 格式。

    Args:
        无参数。

    Returns:
        PortfolioImportBrokerListResponse: 券商标识、别名与展示名。
    """
    importer = PortfolioImportService()
    try:
        return PortfolioImportBrokerListResponse(brokers=importer.list_supported_brokers())
    except Exception as exc:
        raise _internal_error("List CSV brokers failed", exc)


@router.post(
    "/imports/csv/commit",
    response_model=PortfolioImportCommitResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Parse and commit broker CSV with dedup",
)
def commit_csv_import(
    account_id: int = Form(...),
    broker: str = Form(..., description="Broker id: huatai/citic/cmb"),
    dry_run: bool = Form(False),
    file: UploadFile = File(...),
) -> PortfolioImportCommitResponse:
    """提交 CSV 导入记录。

    dry_run=True 时只统计不写库；重复记录由去重哈希判定并跳过。

    Args:
        account_id: 写入的目标账户。
        broker: 券商格式标识。
        dry_run: 是否试运行。
        file: 上传的交易流水文件。

    Returns:
        PortfolioImportCommitResponse: 插入/重复/失败计数。

    Side Effects:
        非 dry_run 时批量写入交易记录。
    """
    importer = PortfolioImportService()
    try:
        content = file.file.read()
        parsed = importer.parse_trade_csv(broker=broker, content=content)
        result = importer.commit_trade_records(
            account_id=account_id,
            broker=parsed["broker"],
            records=list(parsed.get("records", [])),
            dry_run=dry_run,
        )
        return PortfolioImportCommitResponse(**result)
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Commit CSV import failed", exc)


@router.post(
    "/fx/refresh",
    response_model=PortfolioFxRefreshResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Refresh FX cache online with stale fallback",
)
def refresh_fx_rates(
    account_id: Optional[int] = Query(None, description="Optional account id"),
    as_of: Optional[date] = Query(None, description="Rate date, default today"),
) -> PortfolioFxRefreshResponse:
    """刷新汇率数据。

    Args:
        account_id: 指定账户；为空表示刷新全部涉及的货币对。
        as_of: 基准日；为空表示当前。

    Returns:
        PortfolioFxRefreshResponse: 更新/过期/失败计数与禁用原因。

    Side Effects:
        调用外部汇率源并更新本地缓存。
    """
    service = PortfolioService()
    try:
        data = service.refresh_fx_rates(account_id=account_id, as_of=as_of)
        return PortfolioFxRefreshResponse(**data)
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Refresh FX rates failed", exc)


@router.get(
    "/risk",
    response_model=PortfolioRiskResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Get portfolio risk report",
)
def get_risk_report(
    account_id: Optional[int] = Query(None, description="Optional account id"),
    as_of: Optional[date] = Query(None, description="Risk report date, default today"),
    cost_method: str = Query("fifo", description="Cost method: fifo or avg"),
    include_realtime: bool = Query(
        True,
        description="Whether today's risk snapshot should try realtime quotes before historical close fallback",
    ),
) -> PortfolioRiskResponse:
    """获取组合风险报告。

    Args:
        account_id: 指定账户；为空表示跨账户汇总。
        as_of: 基准日。
        cost_method: 持仓成本计算方法，与快照口径保持一致。
        include_realtime: 是否使用实时价格计算风险。

    Returns:
        PortfolioRiskResponse: 集中度、回撤、止损与信号风险各区块。
    """
    service = PortfolioRiskService()
    try:
        data = service.get_risk_report(
            account_id=account_id,
            as_of=as_of,
            cost_method=cost_method,
            include_realtime=include_realtime,
        )
        return PortfolioRiskResponse(**data)
    except ValueError as exc:
        raise _bad_request(exc)
    except Exception as exc:
        raise _internal_error("Get risk report failed", exc)
