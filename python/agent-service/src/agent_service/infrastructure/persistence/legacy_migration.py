"""Explicit offline import from a legacy SQLite business-service snapshot.

The source is opened read-only and held in one read transaction. The caller
must quiesce legacy AI writes before taking the snapshot and switching traffic;
this importer has no dual-write or incremental catch-up behavior.
"""

from __future__ import annotations

import hashlib
import json
import math
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path
from typing import Any, Iterable

from .schema import CORRELATION_COLUMNS, META_TABLE, TABLE_COLUMNS, USAGE_TELEMETRY_COLUMNS

_TIMESTAMP_COLUMNS = {"created_at", "updated_at", "called_at"}
_BOOLEAN_COLUMNS = {"contains_reasoning", "contains_tool_calls", "contains_thinking_blocks", "must_roundtrip"}


def _validate_row(table: str, columns: dict[str, str], row: tuple[Any, ...]) -> None:
    """Reject unsupported representations before committing a partial import."""
    row_id = row[0]
    for (column, kind), value in zip(columns.items(), row):
        if value is None:
            valid = "NOT NULL" not in kind and column != "id"
        elif kind.startswith("INTEGER"):
            valid = type(value) is int
            if column == "id":
                valid = valid and value > 0
            if column in _BOOLEAN_COLUMNS:
                valid = valid and value in (0, 1)
        elif kind.startswith("REAL"):
            valid = type(value) in (float, int) and math.isfinite(value)
        else:
            valid = isinstance(value, str)
            if valid and column in _TIMESTAMP_COLUMNS:
                try:
                    datetime.fromisoformat(value)
                except ValueError:
                    valid = False
            if valid and column == "messages_json":
                try:
                    valid = isinstance(json.loads(value), list)
                except json.JSONDecodeError:
                    valid = False
        if not valid:
            raise ValueError(f"Invalid legacy value in {table}.{column}, row id {row_id!r}")


def _fingerprint(rows: Iterable[tuple[Any, ...]]) -> dict[str, Any]:
    digest = hashlib.sha256()
    count = 0
    for row in rows:
        digest.update(json.dumps(row, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8"))
        digest.update(b"\n")
        count += 1
    return {"count": count, "sha256": digest.hexdigest()}


def _legacy_rows(
    source: sqlite3.Connection, table: str, columns: dict[str, str], available: set[str],
) -> Iterable[tuple[Any, ...]]:
    selections = ", ".join(column if column in available else f"NULL AS {column}" for column in columns)
    for row in source.execute(f"SELECT {selections} FROM {table} ORDER BY id"):
        _validate_row(table, columns, row)
        yield row


def _copy_rows(
    rows: Iterable[tuple[Any, ...]], destination: sqlite3.Connection, table: str, columns: dict[str, str],
) -> Iterable[tuple[Any, ...]]:
    statement = f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({', '.join('?' for _ in columns)})"
    for row in rows:
        destination.execute(statement, row)
        yield row


def _reference_checks(destination: sqlite3.Connection) -> dict[str, int]:
    # Historical anchors can be absent (0, or an old turn whose visible
    # message was removed). Record dangling references in the report, preserving
    # raw IDs so that callers can apply their existing trace fallback behavior.
    result = {}
    for table, column in (
        ("conversation_summaries", "covered_message_id"),
        ("agent_provider_turns", "anchor_user_message_id"),
        ("agent_provider_turns", "anchor_assistant_message_id"),
    ):
        count = destination.execute(
            f"SELECT count(*) FROM {table} AS owner LEFT JOIN conversation_messages AS message "
            f"ON message.id = owner.{column} AND message.session_id = owner.session_id "
            f"WHERE owner.{column} != 0 AND message.id IS NULL"
        ).fetchone()[0]
        result[f"{table}.{column}"] = count
    return result


def migrate_legacy_file(source_path: Path, destination: sqlite3.Connection) -> dict[str, Any]:
    """Copy the four known AI tables, verify all copied rows and record the result.

    The destination transaction is owned by the repository. A matching repeat
    import returns the recorded verification report, including the original
    counts and digests. A changed source snapshot is rejected. An incomplete
    legacy schema may omit whole tables or optional usage telemetry columns;
    those omissions are explicit in the report.
    """
    migration = destination.execute(f"SELECT migration_report FROM {META_TABLE} WHERE id = 1").fetchone()[0]
    previous = json.loads(migration) if migration else None
    if previous is None:
        for table in TABLE_COLUMNS:
            if destination.execute(f"SELECT 1 FROM {table} LIMIT 1").fetchone() is not None:
                raise ValueError("Legacy migration requires an unused agent database")
        if destination.execute("SELECT 1 FROM sqlite_sequence WHERE seq > 0 LIMIT 1").fetchone() is not None:
            raise ValueError("Legacy migration requires an unused agent database")

    with closing(sqlite3.connect(f"{source_path.as_uri()}?mode=ro", uri=True, isolation_level=None)) as source:
        source.execute("BEGIN")
        source_tables = {row[0] for row in source.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        if META_TABLE in source_tables or not source_tables.intersection(TABLE_COLUMNS):
            raise ValueError("Source is not a recognized legacy AI database")
        report: dict[str, Any] = {"tables": {}, "missing_tables": []}
        for table, columns in TABLE_COLUMNS.items():
            if table not in source_tables:
                report["missing_tables"].append(table)
                report["tables"][table] = _fingerprint(())
                continue
            available = {row[1] for row in source.execute(f"PRAGMA table_info({table})")}
            unknown = available - set(columns)
            if unknown:
                raise ValueError(f"Unsupported legacy columns in {table}: {', '.join(sorted(unknown))}")
            optional = set(CORRELATION_COLUMNS)
            if table == "llm_usage":
                optional.update(USAGE_TELEMETRY_COLUMNS)
                optional.add("stock_code")
            missing_required = set(columns) - available - optional
            if missing_required:
                raise ValueError(f"Missing required legacy columns in {table}: {', '.join(sorted(missing_required))}")
            rows = _legacy_rows(source, table, columns, available)
            if previous is None:
                rows = _copy_rows(rows, destination, table, columns)
            fingerprint = _fingerprint(rows)
            if previous is None:
                persisted = destination.execute(f"SELECT {', '.join(columns)} FROM {table} ORDER BY id")
                if fingerprint != _fingerprint(tuple(row) for row in persisted):
                    raise ValueError(f"Imported row verification failed for {table}")
            fingerprint["missing_legacy_columns"] = sorted(set(columns) - available - set(CORRELATION_COLUMNS))
            report["tables"][table] = fingerprint

        if previous is not None:
            if any(report[key] != previous[key] for key in ("tables", "missing_tables")):
                raise ValueError("Legacy migration already completed using a different source snapshot")
            return {**previous, "already_migrated": True}

    report["dangling_references"] = _reference_checks(destination)
    destination.execute(
        f"UPDATE {META_TABLE} SET migration_report = ? WHERE id = 1", (json.dumps(report, sort_keys=True),)
    )
    return {**report, "already_migrated": False}
