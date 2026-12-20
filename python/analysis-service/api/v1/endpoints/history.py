# -*- coding: utf-8 -*-
"""
@file: history.py
@description: 分析历史端点：列表、删除、个股栏、报告详情、Markdown 导出、运行诊断与运行流、关联新闻；由 api.v1.router 挂到 /api/v1/history，查询与报告组装在 analysis_service.application.history。
@author: Lensgcx (GaoCangxiong)

===================================
历史记录接口
===================================

职责：
1. 提供 GET /api/v1/history 历史列表查询接口
2. 提供 GET /api/v1/history/{query_id} 历史详情查询接口
"""

import logging
from typing import Optional

from fastapi import APIRouter, HTTPException, Query, Depends, Body

from api.deps import get_history_query_service
from api.v1.schemas.history import (
    HistoryListResponse,
    HistoryItem,
    DeleteHistoryRequest,
    DeleteHistoryResponse,
    NewsIntelItem,
    NewsIntelResponse,
    AnalysisReport,
    ReportMeta,
    ReportSummary,
    ReportStrategy,
    ReportDetails,
    MarkdownReportResponse,
    RunDiagnosticSummaryResponse,
    StockBarItem,
    StockBarResponse,
)
from api.v1.schemas.common import ErrorResponse
from analysis_service.domain.analysis.flow_snapshot import RunFlowSnapshot
from analysis_service.application.history import (
    HistoryMarkdownGenerationError,
    HistoryQueryService,
    HistoryValidationError,
)
from analysis_service.domain.shared.report_language import (
    get_sentiment_label,
    get_localized_stock_name,
    localize_operation_advice,
    localize_trend_prediction,
    normalize_report_language,
)
from analysis_service.utils.data_processing import (
    normalize_model_used,
    extract_fundamental_detail_fields,
    extract_board_detail_fields,
    extract_market_structure_detail_field,
    extract_realtime_detail_fields,
)
from analysis_service.application.analysis.context_pack_overview import (
    extract_analysis_context_pack_overview,
    sanitize_context_snapshot_for_api,
)
from analysis_service.application.market.phase_summary import extract_market_phase_summary

# 模块级日志器，记录历史查询与报告组装失败。
logger = logging.getLogger(__name__)

# 本模块的 APIRouter；由 api.v1.router 挂到 /api/v1/history。
router = APIRouter()


@router.get(
    "",
    response_model=HistoryListResponse,
    responses={
        200: {"description": "历史记录列表"},
        500: {"description": "服务器错误", "model": ErrorResponse},
    },
    summary="获取历史分析列表",
    description="分页获取历史分析记录摘要，支持按股票代码和日期范围筛选"
)
def get_history_list(
    stock_code: Optional[str] = Query(None, description="股票代码筛选"),
    report_type: Optional[str] = Query(None, description="报告类型筛选，如 market_review"),
    start_date: Optional[str] = Query(None, description="开始日期 (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="结束日期 (YYYY-MM-DD)"),
    page: int = Query(1, ge=1, description="页码（从 1 开始）"),
    limit: int = Query(20, ge=1, le=100, description="每页数量"),
    service: HistoryQueryService = Depends(get_history_query_service),
) -> HistoryListResponse:
    """获取历史分析列表。

    同步函数由 FastAPI 放入线程池执行，避免报告字段解析阻塞事件循环。

    Args:
        stock_code: 股票代码过滤。
        report_type: 报告类型过滤。
        start_date / end_date: 分析日期区间（含端点）。
        page / limit: 分页参数。
        service: 历史查询用例，由 Depends(get_history_query_service) 装配。

    Returns:
        HistoryListResponse: 总数、分页参数与记录列表。

    Raises:
        HTTPException: 查询失败返回 500。
    """
    try:
        # 使用 def 而非 async def，FastAPI 自动在线程池中执行
        result = service.list_records(
            stock_code=stock_code,
            report_type=report_type,
            start_date=start_date,
            end_date=end_date,
            page=page,
            limit=limit
        )
        
        # 转换为响应模型
        items = [
            HistoryItem(
                id=item.get("id"),
                query_id=item.get("query_id", ""),
                stock_code=item.get("stock_code", ""),
                stock_name=item.get("stock_name"),
                report_type=item.get("report_type"),
                region=item.get("region"),
                trend_prediction=item.get("trend_prediction"),
                analysis_summary=item.get("analysis_summary"),
                sentiment_score=item.get("sentiment_score"),
                operation_advice=item.get("operation_advice"),
                action=item.get("action"),
                action_label=item.get("action_label"),
                current_price=item.get("current_price"),
                change_pct=item.get("change_pct"),
                volume_ratio=item.get("volume_ratio"),
                turnover_rate=item.get("turnover_rate"),
                model_used=item.get("model_used"),
                created_at=item.get("created_at"),
                market_phase_summary=item.get("market_phase_summary"),
            )
            for item in result.get("items", [])
        ]
        
        return HistoryListResponse(
            total=result.get("total", 0),
            page=page,
            limit=limit,
            items=items
        )
        
    except Exception as e:
        logger.error(f"查询历史列表失败: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": f"查询历史列表失败: {str(e)}"
            }
        )


@router.delete(
    "/by-code/{stock_code}",
    response_model=DeleteHistoryResponse,
    responses={
        200: {"description": "删除成功"},
        400: {"description": "股票代码不能为空", "model": ErrorResponse},
        404: {"description": "未找到记录", "model": ErrorResponse},
        500: {"description": "服务器错误", "model": ErrorResponse},
    },
    summary="按股票代码删除历史分析记录",
    description="删除指定股票代码的所有分析历史记录（支持代码变体归一化匹配）",
)
def delete_history_by_code(
    stock_code: str,
    service: HistoryQueryService = Depends(get_history_query_service),
) -> DeleteHistoryResponse:
    """按股票代码删除分析历史。

    Args:
        stock_code: 股票代码，来自查询参数。
        service: 历史查询用例，由 Depends 装配。

    Returns:
        DeleteHistoryResponse: 实际删除条数。

    Raises:
        HTTPException: 参数缺失或删除失败。

    Side Effects:
        删除该股票的全部历史分析记录。
    """
    try:
        return DeleteHistoryResponse(deleted=service.delete_by_code(stock_code))
    except HistoryValidationError as e:
        raise HTTPException(
            status_code=400,
            detail={"error": e.error_code, "message": e.message},
        )
    except Exception as e:
        logger.error(f"按股票代码删除历史记录失败: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail={"error": "internal_error", "message": f"删除失败: {str(e)}"},
        )


@router.delete(
    "",
    response_model=DeleteHistoryResponse,
    responses={
        200: {"description": "删除成功"},
        400: {"description": "请求参数错误", "model": ErrorResponse},
        500: {"description": "服务器错误", "model": ErrorResponse},
    },
    summary="删除历史分析记录",
    description="按历史记录主键 ID 批量删除分析历史"
)
def delete_history_records(
    request: DeleteHistoryRequest = Body(...),
    service: HistoryQueryService = Depends(get_history_query_service),
) -> DeleteHistoryResponse:
    """按主键 ID 批量删除历史分析记录。

    Args:
        request: 删除请求体，含待删除主键列表。
        service: 历史查询用例，由 Depends 装配。

    Returns:
        DeleteHistoryResponse: 实际删除条数。

    Raises:
        HTTPException: 参数非法或删除失败。

    Side Effects:
        批量删除历史记录。
    """
    record_ids = sorted({record_id for record_id in request.record_ids if record_id is not None})
    if not record_ids:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "invalid_request",
                "message": "record_ids 不能为空"
            }
        )

    try:
        deleted = service.delete_records(record_ids)
        return DeleteHistoryResponse(deleted=deleted)
    except Exception as e:
        logger.error(f"删除历史记录失败: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": f"删除历史记录失败: {str(e)}"
            }
        )


@router.get(
    "/stocks",
    response_model=StockBarResponse,
    responses={
        200: {"description": "不重复个股列表"},
        500: {"description": "服务器错误", "model": ErrorResponse},
    },
    summary="获取不重复个股列表",
    description="返回历史记录中每只股票的最新一条分析摘要，不包含大盘复盘（code=MARKET）。",
)
def get_stock_bar(
    start_date: Optional[str] = Query(None, description="开始日期 (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="结束日期 (YYYY-MM-DD)"),
    limit: int = Query(200, ge=1, le=500, description="最大返回数量"),
    service: HistoryQueryService = Depends(get_history_query_service),
) -> StockBarResponse:
    """获取股票 K 线数据。

    返回按股票去重后的最新分析摘要，供侧栏个股栏展示。

    Args:
        start_date / end_date: 统计日期区间。
        limit: 返回个股数量上限。
        service: 历史查询用例，由 Depends 装配。

    Returns:
        StockBarResponse: 去重个股数与该股最新分析摘要列表。

    Raises:
        HTTPException: 查询失败返回 500。
    """
    try:
        items = [
            StockBarItem(**item)
            for item in service.list_stock_bar(
                start_date=start_date,
                end_date=end_date,
                limit=limit,
            )
        ]
        return StockBarResponse(total=len(items), items=items)

    except Exception as e:
        logger.error(f"查询个股栏失败: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": f"查询个股栏失败: {str(e)}",
            },
        )


@router.get(
    "/{record_id}",
    response_model=AnalysisReport,
    responses={
        200: {"description": "报告详情"},
        404: {"description": "报告不存在", "model": ErrorResponse},
        500: {"description": "服务器错误", "model": ErrorResponse},
    },
    summary="获取历史报告详情",
    description="根据分析历史记录 ID 或 query_id 获取完整的历史分析报告"
)
def get_history_detail(
    record_id: str,
    service: HistoryQueryService = Depends(get_history_query_service),
) -> AnalysisReport:
    """获取历史报告详情。

    把持久化的原始结果与上下文快照组装成 meta/summary/strategy/details 四区；旧记录缺字段时走兼容回退，避免历史报告打不开。

    Args:
        record_id: 历史记录标识，可为数字主键或 query_id。
        service: 历史查询用例，由 Depends 装配。

    Returns:
        AnalysisReport: 规范化后的完整报告。

    Raises:
        HTTPException: 记录不存在 404、组装失败 500。
    """
    try:
        # Try integer ID first, fall back to query_id string lookup
        # 兼容两种历史标识：优先按数字主键查，查不到再按 query_id 字符串回退，保证旧链接与批量分析产生的重复 query_id 仍可定位报告。
        result = service.get_detail(record_id)
        
        if result is None:
            raise HTTPException(
                status_code=404,
                detail={
                    "error": "not_found",
                    "message": f"未找到 id/query_id={record_id} 的分析记录"
                }
            )
        
        # 从 context_snapshot 中提取价格信息
        # 注意：使用 `is None` 而非 `or`，避免把 0.0（平盘）误判为缺失值；
        # 同时不混用 `change_60d`（60 日累计涨跌幅）作为日内 change_pct 的兜底。
        context_snapshot = result.get("context_snapshot")
        analysis_context_pack_overview = extract_analysis_context_pack_overview(context_snapshot)
        market_phase_summary = result.get("market_phase_summary")
        if market_phase_summary is None:
            market_phase_summary = extract_market_phase_summary(context_snapshot)
        api_context_snapshot = sanitize_context_snapshot_for_api(context_snapshot)
        realtime_fields = extract_realtime_detail_fields(context_snapshot)
        current_price = realtime_fields.get("current_price")
        change_pct = realtime_fields.get("change_pct")
        
        raw_result = result.get("raw_result")
        if not isinstance(raw_result, dict):
            raw_result = {}
        report_language = normalize_report_language(
            result.get("report_language")
            or raw_result.get("report_language")
            or (
                context_snapshot.get("report_language")
                if isinstance(context_snapshot, dict)
                else None
            )
        )
        stock_name = get_localized_stock_name(
            result.get("stock_name"),
            result.get("stock_code", ""),
            report_language,
        )

        # 构建响应模型
        meta = ReportMeta(
            id=result.get("id"),
            query_id=result.get("query_id", ""),
            stock_code=result.get("stock_code", ""),
            stock_name=stock_name,
            report_type=result.get("report_type"),
            report_language=report_language,
            created_at=result.get("created_at"),
            current_price=current_price,
            change_pct=change_pct,
            model_used=normalize_model_used(result.get("model_used")),
            market_phase_summary=market_phase_summary,
        )
        
        summary = ReportSummary(
            analysis_summary=result.get("analysis_summary"),
            operation_advice=localize_operation_advice(
                result.get("operation_advice"),
                report_language,
            ),
            action=result.get("action"),
            action_label=result.get("action_label"),
            trend_prediction=localize_trend_prediction(
                result.get("trend_prediction"),
                report_language,
            ),
            sentiment_score=result.get("sentiment_score"),
            sentiment_label=(
                get_sentiment_label(result.get("sentiment_score"), report_language)
                if result.get("sentiment_score") is not None
                else result.get("sentiment_label")
            )
        )
        
        strategy = ReportStrategy(
            ideal_buy=result.get("ideal_buy"),
            secondary_buy=result.get("secondary_buy"),
            stop_loss=result.get("stop_loss"),
            take_profit=result.get("take_profit")
        )
        
        fallback_fundamental = service.get_latest_fundamental_snapshot(
            query_id=result.get("query_id", ""),
            code=result.get("storage_stock_code") or result.get("stock_code", ""),
        )
        extracted_fundamental = extract_fundamental_detail_fields(
            context_snapshot=result.get("context_snapshot"),
            fallback_fundamental_payload=fallback_fundamental,
        )
        extracted_boards = extract_board_detail_fields(
            context_snapshot=result.get("context_snapshot"),
            fallback_fundamental_payload=fallback_fundamental,
        )
        market_structure = extract_market_structure_detail_field(
            result.get("context_snapshot"),
            result.get("raw_result"),
        )

        details = ReportDetails(
            news_content=result.get("news_content"),
            raw_result=result.get("raw_result"),
            context_snapshot=api_context_snapshot,
            analysis_context_pack_overview=analysis_context_pack_overview,
            financial_report=extracted_fundamental.get("financial_report"),
            dividend_metrics=extracted_fundamental.get("dividend_metrics"),
            belong_boards=extracted_boards.get("belong_boards"),
            sector_rankings=extracted_boards.get("sector_rankings"),
            concept_rankings=extracted_boards.get("concept_rankings"),
            market_structure=market_structure,
        )
        
        return AnalysisReport(
            meta=meta,
            summary=summary,
            strategy=strategy,
            details=details
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"查询历史详情失败: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": f"查询历史详情失败: {str(e)}"
            }
        )


@router.get(
    "/{record_id}/diagnostics",
    response_model=RunDiagnosticSummaryResponse,
    responses={
        200: {"description": "运行诊断摘要"},
        404: {"description": "报告不存在", "model": ErrorResponse},
        500: {"description": "服务器错误", "model": ErrorResponse},
    },
    summary="获取历史报告运行诊断摘要",
    description="根据分析历史记录 ID 或 query_id 获取用户可读诊断摘要和脱敏复制文本。",
)
def get_history_diagnostics(
    record_id: str,
    service: HistoryQueryService = Depends(get_history_query_service),
) -> RunDiagnosticSummaryResponse:
    """获取历史报告运行诊断摘要。

    Args:
        record_id: 历史记录标识。
        service: 历史查询用例，由 Depends 装配。

    Returns:
        RunDiagnosticSummaryResponse: 脱敏的总体状态、原因与关键链路组件。

    Raises:
        HTTPException: 记录不存在 404。
    """
    try:
        summary = service.get_diagnostics(record_id)
        if summary is None:
            raise HTTPException(
                status_code=404,
                detail={
                    "error": "not_found",
                    "message": f"未找到 id/query_id={record_id} 的分析记录",
                },
            )
        return RunDiagnosticSummaryResponse.model_validate(summary)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"查询运行诊断摘要失败: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": f"查询运行诊断摘要失败: {str(e)}",
            },
        )


@router.get(
    "/{record_id}/flow",
    response_model=RunFlowSnapshot,
    responses={
        200: {"description": "运行流快照"},
        404: {"description": "报告不存在", "model": ErrorResponse},
        500: {"description": "服务器错误", "model": ErrorResponse},
    },
    summary="获取历史报告运行流",
    description="根据分析历史记录 ID 或 query_id 获取数据流/信息流快照。",
)
def get_history_run_flow(
    record_id: str,
    service: HistoryQueryService = Depends(get_history_query_service),
) -> RunFlowSnapshot:
    """获取历史报告运行流。

    Args:
        record_id: 历史记录标识。
        service: 历史查询用例，由 Depends 装配。

    Returns:
        RunFlowSnapshot: 本次分析的链路节点快照。

    Raises:
        HTTPException: 记录不存在或无运行流数据。
    """
    try:
        snapshot = service.get_run_flow(record_id)
        if snapshot is None:
            raise HTTPException(
                status_code=404,
                detail={
                    "error": "not_found",
                    "message": f"未找到 id/query_id={record_id} 的分析记录",
                },
            )
        return snapshot
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"查询运行流快照失败: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": f"查询运行流快照失败: {str(e)}",
            },
        )


@router.get(
    "/{record_id}/news",
    response_model=NewsIntelResponse,
    responses={
        200: {"description": "新闻情报列表"},
        500: {"description": "服务器错误", "model": ErrorResponse},
    },
    summary="获取历史报告关联新闻",
    description="根据分析历史记录 ID 获取关联的新闻情报列表（为空也返回 200）"
)
def get_history_news(
    record_id: str,
    limit: int = Query(20, ge=1, le=100, description="返回数量限制"),
    service: HistoryQueryService = Depends(get_history_query_service),
) -> NewsIntelResponse:
    """获取历史报告关联新闻。

    Args:
        record_id: 历史记录标识。
        limit: 返回新闻条数上限。
        service: 历史查询用例，由 Depends 装配。

    Returns:
        NewsIntelResponse: 新闻条数与条目列表。

    Raises:
        HTTPException: 记录不存在 404。
    """
    try:
        items = service.get_news(record_id=record_id, limit=limit)

        response_items = [
            NewsIntelItem(
                title=item.get("title", ""),
                snippet=item.get("snippet"),
                url=item.get("url", "")
            )
            for item in items
        ]

        return NewsIntelResponse(
            total=len(response_items),
            items=response_items
        )

    except Exception as e:
        logger.error(f"查询新闻情报失败: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": f"查询新闻情报失败: {str(e)}"
            }
        )


@router.get(
    "/{record_id}/markdown",
    response_model=MarkdownReportResponse,
    responses={
        200: {"description": "Markdown 格式报告"},
        404: {"description": "报告不存在", "model": ErrorResponse},
        500: {"description": "服务器错误", "model": ErrorResponse},
    },
    summary="获取历史报告 Markdown 格式",
    description="根据分析历史记录 ID 获取 Markdown 格式的完整分析报告"
)
def get_history_markdown(
    record_id: str,
    service: HistoryQueryService = Depends(get_history_query_service),
) -> MarkdownReportResponse:
    """获取历史报告的 Markdown 格式内容。

    Args:
        record_id: 历史记录标识。
        service: 历史查询用例，由 Depends 装配。

    Returns:
        MarkdownReportResponse: 可直接渲染或复制的整篇 Markdown。

    Raises:
        HTTPException: 记录不存在 404。
    """
    try:
        markdown_content = service.get_markdown(record_id)
    except HistoryMarkdownGenerationError as e:
        logger.error(f"Markdown report generation failed for {record_id}: {e.message}")
        raise HTTPException(
            status_code=500,
            detail={
                "error": "generation_failed",
                "message": f"生成 Markdown 报告失败: {e.message}"
            }
        )
    except Exception as e:
        logger.error(f"获取 Markdown 报告失败: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": f"获取 Markdown 报告失败: {str(e)}"
            }
        )

    if markdown_content is None:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "not_found",
                "message": f"未找到 id/query_id={record_id} 的分析记录"
            }
        )

    return MarkdownReportResponse(content=markdown_content)
