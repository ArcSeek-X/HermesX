"""SQLite adapter for Agent conversation state and LLM usage audit data."""

from __future__ import annotations

import json
import logging
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from threading import RLock
from typing import Any, Iterator, Mapping

from agent_service.application.agent.provider_trace import PROVIDER_TRACE_RETENTION_LIMIT
from agent_service.infrastructure.generation.usage import _as_non_negative_int, _safe_provider_usage_json

from .schema import CORRELATION_COLUMNS, USAGE_TELEMETRY_COLUMNS, initialize_schema

logger = logging.getLogger(__name__)
_TIMESTAMPS = {"created_at", "updated_at", "called_at"}
_USAGE_PUBLIC_COLUMNS = (
    "id", "call_type", "model", "stock_code", "prompt_tokens", "completion_tokens", "total_tokens", "called_at",
    *CORRELATION_COLUMNS,
)


def _timestamp(value: datetime | None = None) -> str:
    # Match legacy SQLAlchemy SQLite DateTime representation (local wall time).
    # Aware inputs are converted to local time before the timezone is removed.
    value = value or datetime.now()
    if value.tzinfo is not None:
        value = value.astimezone().replace(tzinfo=None)
    return value.isoformat(sep=" ", timespec="microseconds")


def _row_dict(row: sqlite3.Row) -> dict[str, Any]:
    result = dict(row)
    for key in _TIMESTAMPS.intersection(result):
        if result[key] is not None:
            result[key] = datetime.fromisoformat(result[key])
    return result


def _correlations(trace_id: str | None, task_id: str | None, business_ref: str | None) -> dict[str, str | None]:
    return {"trace_id": trace_id, "task_id": task_id, "business_ref": business_ref}


def _add_correlation_filters(
    conditions: list[str], params: list[Any], correlations: Mapping[str, str | None]
) -> None:
    for key, value in correlations.items():
        if value is not None:
            conditions.append(f"{key} = ?")
            params.append(value)


def _insert(connection: sqlite3.Connection, table: str, values: Mapping[str, Any]) -> int:
    columns = ", ".join(values)
    placeholders = ", ".join("?" for _ in values)
    cursor = connection.execute(
        f"INSERT INTO {table} ({columns}) VALUES ({placeholders})", tuple(values.values())
    )
    return int(cursor.lastrowid)


class SQLiteAgentRepository:
    """Independent Agent database, with explicit lifetime and no host imports.

    A connection is serialized within each instance, and BEGIN IMMEDIATE
    serializes writers across connections/processes. Multi-statement reads use
    a single snapshot. A finite SQLite busy timeout handles brief contention.
    The path must refer to a dedicated database, or be ``:memory:`` for tests.
    """

    def __init__(self, path: str | Path, *, timeout: float = 10.0) -> None:
        self._path = None if str(path) == ":memory:" else Path(path).resolve()
        self._lock = RLock()
        self._connection = sqlite3.connect(
            self._path or ":memory:", timeout=timeout, isolation_level=None, check_same_thread=False
        )
        self._connection.row_factory = sqlite3.Row
        try:
            with self._transaction(write=True) as connection:
                initialize_schema(connection)
        except BaseException:
            self.close()
            raise

    def __enter__(self) -> SQLiteAgentRepository:
        return self

    def __exit__(self, *exc: Any) -> None:
        self.close()

    def close(self) -> None:
        with self._lock:
            self._connection.close()

    @contextmanager
    def _transaction(self, *, write: bool = False) -> Iterator[sqlite3.Connection]:
        with self._lock:
            connection = self._connection
            connection.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            try:
                yield connection
                connection.commit()
            except BaseException:
                connection.rollback()
                raise

    def save_conversation_message(
        self, session_id: str, role: str, content: str, *,
        trace_id: str | None = None, task_id: str | None = None, business_ref: str | None = None,
    ) -> int:
        with self._transaction(write=True) as connection:
            return _insert(connection, "conversation_messages", {
                "session_id": session_id, "role": role, "content": content,
                "created_at": _timestamp(), **_correlations(trace_id, task_id, business_ref),
            })

    def get_conversation_history(self, session_id: str, limit: int = 20) -> list[dict[str, Any]]:
        with self._transaction() as connection:
            rows = connection.execute(
                "SELECT role, content FROM conversation_messages WHERE session_id = ? "
                "ORDER BY created_at DESC, id DESC LIMIT ?", (session_id, limit)
            ).fetchall()
        return [dict(row) for row in reversed(rows)]

    def get_visible_conversation_messages(
        self, session_id: str, limit: int | None = None
    ) -> list[dict[str, Any]]:
        query = (
            "SELECT id, role, content, created_at FROM conversation_messages "
            "WHERE session_id = ? AND role IN ('user', 'assistant') "
        )
        params: list[Any] = [session_id]
        if limit is None:
            query += "ORDER BY created_at, id"
        else:
            query += "ORDER BY created_at DESC, id DESC LIMIT ?"
            params.append(limit)
        with self._transaction() as connection:
            rows = connection.execute(query, params).fetchall()
        if limit is not None:
            rows.reverse()
        return [_row_dict(row) for row in rows if row["content"]]

    def get_conversation_summary(self, session_id: str) -> dict[str, Any] | None:
        with self._transaction() as connection:
            row = connection.execute(
                "SELECT * FROM conversation_summaries WHERE session_id = ?", (session_id,)
            ).fetchone()
        return _row_dict(row) if row is not None else None

    def upsert_conversation_summary(
        self, session_id: str, summary: str, covered_message_id: int,
        source_message_count: int, estimated_tokens: int, *,
        trace_id: str | None = None, task_id: str | None = None, business_ref: str | None = None,
    ) -> None:
        with self._transaction(write=True) as connection:
            now = _timestamp()
            values = {
                "session_id": session_id, "summary": summary,
                "covered_message_id": int(covered_message_id or 0),
                "source_message_count": int(source_message_count or 0),
                "estimated_tokens": int(estimated_tokens or 0),
                "created_at": now, "updated_at": now,
                **_correlations(trace_id, task_id, business_ref),
            }
            columns = ", ".join(values)
            placeholders = ", ".join("?" for _ in values)
            update = ", ".join(f"{key} = excluded.{key}" for key in values if key not in {"session_id", "created_at"})
            # Concurrent compaction must never replace a newer coverage anchor
            # with an older summary. Equal coverage remains replaceable.
            connection.execute(
                f"INSERT INTO conversation_summaries ({columns}) VALUES ({placeholders}) "
                f"ON CONFLICT(session_id) DO UPDATE SET {update} "
                "WHERE excluded.covered_message_id >= conversation_summaries.covered_message_id",
                tuple(values.values()),
            )

    def save_agent_provider_turn(
        self, *, session_id: str, run_id: str, provider: str, model: str,
        anchor_user_message_id: int, anchor_assistant_message_id: int,
        messages: list[dict[str, Any]], contains_reasoning: bool, contains_tool_calls: bool,
        contains_thinking_blocks: bool, must_roundtrip: bool, estimated_tokens: int,
        trace_id: str | None = None, task_id: str | None = None, business_ref: str | None = None,
    ) -> int:
        with self._transaction(write=True) as connection:
            row_id = _insert(connection, "agent_provider_turns", {
                "session_id": session_id, "run_id": run_id, "provider": provider, "model": model,
                "anchor_user_message_id": int(anchor_user_message_id or 0),
                "anchor_assistant_message_id": int(anchor_assistant_message_id or 0),
                "messages_json": json.dumps(messages or [], ensure_ascii=False, default=str),
                "contains_reasoning": bool(contains_reasoning), "contains_tool_calls": bool(contains_tool_calls),
                "contains_thinking_blocks": bool(contains_thinking_blocks), "must_roundtrip": bool(must_roundtrip),
                "estimated_tokens": int(estimated_tokens or 0), "created_at": _timestamp(),
                **_correlations(trace_id, task_id, business_ref),
            })
            if must_roundtrip:
                connection.execute(
                    "DELETE FROM agent_provider_turns WHERE id IN ("
                    "SELECT id FROM agent_provider_turns "
                    "WHERE session_id = ? AND provider = ? AND model = ? AND must_roundtrip = 1 "
                    "ORDER BY created_at DESC, id DESC LIMIT -1 OFFSET ?)",
                    (session_id, provider, model, PROVIDER_TRACE_RETENTION_LIMIT),
                )
            return row_id

    def get_agent_provider_turns(
        self, session_id: str, *, provider: str | None = None, model: str | None = None,
        must_roundtrip_only: bool = True,
        trace_id: str | None = None, task_id: str | None = None, business_ref: str | None = None,
    ) -> list[dict[str, Any]]:
        conditions = ["session_id = ?"]
        params: list[Any] = [session_id]
        for key, value in (("provider", provider), ("model", model)):
            if value:
                conditions.append(f"{key} = ?")
                params.append(value)
        if must_roundtrip_only:
            conditions.append("must_roundtrip = 1")
        _add_correlation_filters(conditions, params, _correlations(trace_id, task_id, business_ref))
        with self._transaction() as connection:
            rows = connection.execute(
                f"SELECT * FROM agent_provider_turns WHERE {' AND '.join(conditions)} ORDER BY created_at, id",
                params,
            ).fetchall()
        result = []
        for row in rows:
            turn = _row_dict(row)
            for field in ("contains_reasoning", "contains_tool_calls", "contains_thinking_blocks", "must_roundtrip"):
                turn[field] = bool(turn[field])
            try:
                messages = json.loads(turn["messages_json"] or "[]")
            except json.JSONDecodeError:
                logger.warning("Invalid provider trace JSON for stored turn %s", turn["id"])
                messages = []
            turn["messages"] = messages if isinstance(messages, list) else []
            result.append(turn)
        return result

    def conversation_session_exists(self, session_id: str) -> bool:
        with self._transaction() as connection:
            return connection.execute(
                "SELECT 1 FROM conversation_messages WHERE session_id = ? LIMIT 1", (session_id,)
            ).fetchone() is not None

    def get_chat_sessions(
        self, limit: int = 50, session_prefix: str | None = None, extra_session_ids: list[str] | None = None,
    ) -> list[dict[str, Any]]:
        conditions: list[str] = []
        params: list[Any] = []
        if session_prefix:
            prefix = session_prefix if session_prefix.endswith(":") else f"{session_prefix}:"
            conditions.append("substr(session_id, 1, ?) = ?")
            params.extend([len(prefix), prefix])
        exact_ids = [sid for sid in (extra_session_ids or []) if sid]
        if exact_ids:
            conditions.append(f"session_id IN ({', '.join('?' for _ in exact_ids)})")
            params.extend(exact_ids)
        where = "WHERE " + " OR ".join(conditions) if conditions else ""
        params.append(limit)
        with self._transaction() as connection:
            rows = connection.execute(
                "SELECT session_id, count(*) AS message_count, min(created_at) AS created_at, "
                "max(created_at) AS last_active, "
                "(SELECT content FROM conversation_messages AS first_message "
                "WHERE first_message.session_id = messages.session_id AND first_message.role = 'user' "
                "ORDER BY created_at, id LIMIT 1) AS first_user_message "
                f"FROM conversation_messages AS messages {where} GROUP BY session_id "
                "ORDER BY last_active DESC, session_id LIMIT ?", params,
            ).fetchall()
        return [{
            "session_id": row["session_id"], "title": (row["first_user_message"] or "新对话")[:60],
            "message_count": row["message_count"],
            "created_at": datetime.fromisoformat(row["created_at"]).isoformat() if row["created_at"] else None,
            "last_active": datetime.fromisoformat(row["last_active"]).isoformat() if row["last_active"] else None,
        } for row in rows]

    def get_conversation_messages(
        self, session_id: str, limit: int = 100, *,
        trace_id: str | None = None, task_id: str | None = None, business_ref: str | None = None,
    ) -> list[dict[str, Any]]:
        conditions = ["session_id = ?"]
        params: list[Any] = [session_id]
        _add_correlation_filters(conditions, params, _correlations(trace_id, task_id, business_ref))
        params.append(limit)
        with self._transaction() as connection:
            rows = connection.execute(
                "SELECT id, role, content, created_at, trace_id, task_id, business_ref "
                f"FROM conversation_messages WHERE {' AND '.join(conditions)} ORDER BY created_at, id LIMIT ?", params,
            ).fetchall()
        result = []
        for row in rows:
            message = _row_dict(row)
            message["id"] = str(message["id"])
            if message["created_at"] is not None:
                message["created_at"] = message["created_at"].isoformat()
            result.append(message)
        return result

    def delete_conversation_session(self, session_id: str) -> int:
        with self._transaction(write=True) as connection:
            connection.execute("DELETE FROM agent_provider_turns WHERE session_id = ?", (session_id,))
            connection.execute("DELETE FROM conversation_summaries WHERE session_id = ?", (session_id,))
            cursor = connection.execute("DELETE FROM conversation_messages WHERE session_id = ?", (session_id,))
            return cursor.rowcount

    def record_llm_usage(
        self, call_type: str, model: str, prompt_tokens: int, completion_tokens: int, total_tokens: int,
        stock_code: str | None = None, *,
        trace_id: str | None = None, task_id: str | None = None, business_ref: str | None = None,
        **telemetry: Any,
    ) -> int:
        """Append usage only; unknown fields and retired tokenizer text are excluded."""
        values = {
            "call_type": call_type, "model": model or "unknown", "stock_code": stock_code,
            "prompt_tokens": _as_non_negative_int(prompt_tokens) or 0,
            "completion_tokens": _as_non_negative_int(completion_tokens) or 0,
            "total_tokens": _as_non_negative_int(total_tokens) or 0,
            **_correlations(trace_id, task_id, business_ref),
        }
        for key, kind in USAGE_TELEMETRY_COLUMNS.items():
            value = telemetry.get(key)
            if key in {"tokenizer_name", "tokenizer_version"}:
                value = None
            elif key == "provider_usage_json" and value is not None:
                # The usual input is normalized telemetry. Reapply the same
                # allowlist at the persistence boundary for direct callers.
                try:
                    payload = json.loads(value) if isinstance(value, str) else value
                except json.JSONDecodeError:
                    payload = None
                value = _safe_provider_usage_json(payload) if isinstance(payload, Mapping) else None
            elif kind == "INTEGER":
                value = _as_non_negative_int(value)
            values[key] = value
        with self._transaction(write=True) as connection:
            values["called_at"] = _timestamp()
            return _insert(connection, "llm_usage", values)

    def get_llm_usage_summary(
        self, from_dt: datetime, to_dt: datetime, *,
        trace_id: str | None = None, task_id: str | None = None, business_ref: str | None = None,
    ) -> dict[str, Any]:
        conditions = ["called_at >= ?", "called_at <= ?"]
        params: list[Any] = [_timestamp(from_dt), _timestamp(to_dt)]
        _add_correlation_filters(conditions, params, _correlations(trace_id, task_id, business_ref))
        where = " WHERE " + " AND ".join(conditions)
        totals_sql = (
            "count(*) AS calls, coalesce(sum(prompt_tokens), 0) AS prompt_tokens, "
            "coalesce(sum(completion_tokens), 0) AS completion_tokens, "
            "coalesce(sum(total_tokens), 0) AS total_tokens"
        )
        with self._transaction() as connection:
            totals = connection.execute(f"SELECT {totals_sql} FROM llm_usage{where}", params).fetchone()
            by_type = connection.execute(
                f"SELECT call_type, {totals_sql} FROM llm_usage{where} "
                "GROUP BY call_type ORDER BY total_tokens DESC, call_type", params,
            ).fetchall()
            by_model = connection.execute(
                f"SELECT model, {totals_sql}, max(total_tokens) AS max_total_tokens FROM llm_usage{where} "
                "GROUP BY model ORDER BY total_tokens DESC, model", params,
            ).fetchall()
        return {
            "total_calls": totals["calls"], "total_prompt_tokens": totals["prompt_tokens"],
            "total_completion_tokens": totals["completion_tokens"], "total_tokens": totals["total_tokens"],
            "by_call_type": [dict(row) for row in by_type], "by_model": [dict(row) for row in by_model],
        }

    def get_llm_usage_records(
        self, from_dt: datetime, to_dt: datetime, limit: int = 50, *,
        trace_id: str | None = None, task_id: str | None = None, business_ref: str | None = None,
        include_telemetry: bool = False,
    ) -> list[dict[str, Any]]:
        conditions = ["called_at >= ?", "called_at <= ?"]
        params: list[Any] = [_timestamp(from_dt), _timestamp(to_dt)]
        _add_correlation_filters(conditions, params, _correlations(trace_id, task_id, business_ref))
        params.append(max(1, min(int(limit or 50), 200)))
        columns = "*" if include_telemetry else ", ".join(_USAGE_PUBLIC_COLUMNS)
        with self._transaction() as connection:
            rows = connection.execute(
                f"SELECT {columns} FROM llm_usage WHERE {' AND '.join(conditions)} "
                "ORDER BY called_at DESC, id DESC LIMIT ?", params,
            ).fetchall()
        return [_row_dict(row) for row in rows]

    def migrate_legacy_file(self, source_path: str | Path) -> dict[str, Any]:
        """Import a stable, read-only legacy snapshot into an unused target once."""
        from .legacy_migration import migrate_legacy_file

        source = Path(source_path).resolve(strict=True)
        if self._path is not None and source.samefile(self._path):
            raise ValueError("Legacy source and agent storage must be different databases")
        with self._transaction(write=True) as destination:
            return migrate_legacy_file(source, destination)
