# -*- coding: utf-8 -*-
"""Repository for immutable skill opinion samples.

持久化实现：``SkillOpinionSampleRepositoryPort``（``analysis_service.application.decision.ports``）
的 infra 侧实现。
"""

from __future__ import annotations

from typing import Any, Dict, Iterable, List, Optional

from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from analysis_service.storage import DatabaseManager
from analysis_service.infrastructure.persistence.models.analysis import AnalysisHistory
from analysis_service.infrastructure.persistence.models.decision import SkillOpinionSampleRecord


class SkillOpinionSampleRepository:
    """Persist low-sensitivity samples without mutating an existing sample."""

    def __init__(self, db_manager: Optional[DatabaseManager] = None):
        """构造技能观点样本仓储并装配依赖。"""
        self.db = db_manager or DatabaseManager.get_instance()

    def insert_missing(self, rows: Iterable[Dict[str, Any]]) -> int:
        """批量插入尚不存在的样本记录。"""
        values = list(rows)
        if not values:
            return 0

        def _insert(session):
            """在会话内插入单条样本记录。"""
            history_ids = {
                row.get("analysis_history_id")
                for row in values
                if row.get("analysis_history_id") is not None
            }
            if not history_ids:
                return 0
            existing_history_ids = set(
                session.execute(
                    select(AnalysisHistory.id).where(AnalysisHistory.id.in_(history_ids))
                ).scalars()
            )
            eligible_values = [
                row
                for row in values
                if row.get("analysis_history_id") in existing_history_ids
            ]
            if not eligible_values:
                return 0

            statement = sqlite_insert(SkillOpinionSampleRecord).values(eligible_values)
            statement = statement.on_conflict_do_nothing(
                index_elements=[
                    "analysis_history_id",
                    "skill_id",
                    "sample_schema_version",
                ]
            )
            result = session.execute(statement)
            return result.rowcount or 0

        return self.db._run_write_transaction(
            "insert skill opinion samples",
            _insert,
        )

    def list_for_history(self, analysis_history_id: int) -> List[SkillOpinionSampleRecord]:
        """列出指定历史记录关联的样本。"""
        with self.db.get_session() as session:
            rows = session.execute(
                select(SkillOpinionSampleRecord)
                .where(SkillOpinionSampleRecord.analysis_history_id == analysis_history_id)
                .order_by(SkillOpinionSampleRecord.id)
            ).scalars().all()
            return list(rows)
