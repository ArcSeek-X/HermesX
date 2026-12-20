"""Host persistence for shared generation usage telemetry."""
from typing import Any, Optional

from agent_service import GenerationUsageAdapter as SharedUsageAdapter


class GenerationUsageAdapter(SharedUsageAdapter):
    """Keep usage persistence in the analysis service."""

    def persist(
        self,
        usage: Any,
        model: str,
        *,
        call_type: str,
        stock_code: Optional[str] = None,
    ) -> None:
        """写入一条 LLM 用量遥测（委托 ``analysis_service.storage``）。"""
        from analysis_service.storage import persist_llm_usage

        persist_llm_usage(usage, model, call_type=call_type, stock_code=stock_code)
