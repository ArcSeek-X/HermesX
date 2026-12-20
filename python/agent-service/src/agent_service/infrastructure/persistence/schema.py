"""Agent-service SQLite schema, independent of the business database metadata."""

from __future__ import annotations

import sqlite3

SCHEMA_VERSION = 1
META_TABLE = "agent_storage_meta"
CORRELATION_COLUMNS = {"trace_id": "TEXT", "task_id": "TEXT", "business_ref": "TEXT"}

# Keep the legacy audit dimensions so a one-time import can preserve existing data.
# The repository accepts only these telemetry columns for newly written records.
USAGE_TELEMETRY_COLUMNS = {
    "provider": "TEXT",
    "provider_usage_json": "TEXT",
    "provider_usage_schema_name": "TEXT",
    "provider_usage_schema_version": "TEXT",
    "provider_usage_observed_at": "TEXT",
    "normalized_prompt_tokens": "INTEGER",
    "normalized_completion_tokens": "INTEGER",
    "normalized_total_tokens": "INTEGER",
    "normalized_cache_read_tokens": "INTEGER",
    "normalized_cache_write_tokens": "INTEGER",
    "normalized_cache_miss_tokens": "INTEGER",
    "normalized_uncached_input_tokens": "INTEGER",
    "normalized_cache_eligible_input_tokens": "INTEGER",
    "normalized_cache_hit_ratio": "REAL",
    "normalized_cache_write_ratio": "REAL",
    "cache_capability": "TEXT",
    "cache_eligibility": "TEXT",
    "cache_observation": "TEXT",
    "estimated_prefix_tokens": "INTEGER",
    "provider_reported_prompt_tokens": "INTEGER",
    "provider_reported_cached_tokens": "INTEGER",
    "provider_min_cache_tokens": "INTEGER",
    "eligibility_confidence": "TEXT",
    "tokenizer_name": "TEXT",
    "tokenizer_version": "TEXT",
    "messages_hmac": "TEXT",
    "system_message_hmac": "TEXT",
    "user_message_hmac": "TEXT",
    "hmac_key_version": "TEXT",
    "hmac_domain": "TEXT",
    "hash_scope": "TEXT",
    "language": "TEXT",
    "market_group": "TEXT",
    "analysis_mode": "TEXT",
    "legacy_prompt_mode": "TEXT",
    "skill_config_hmac": "TEXT",
    "transport": "TEXT",
    "message_count": "INTEGER",
    "estimated_total_prompt_tokens": "INTEGER",
    "approx_common_prefix_chars": "INTEGER",
    "approx_common_prefix_tokens": "INTEGER",
    "known_dynamic_marker_positions": "TEXT",
}

TABLE_COLUMNS = {
    "conversation_messages": {
        "id": "INTEGER PRIMARY KEY AUTOINCREMENT",
        "session_id": "TEXT NOT NULL",
        "role": "TEXT NOT NULL",
        "content": "TEXT NOT NULL",
        "created_at": "TEXT",
        **CORRELATION_COLUMNS,
    },
    "conversation_summaries": {
        "id": "INTEGER PRIMARY KEY AUTOINCREMENT",
        "session_id": "TEXT NOT NULL UNIQUE",
        "summary": "TEXT NOT NULL",
        "covered_message_id": "INTEGER NOT NULL DEFAULT 0",
        "source_message_count": "INTEGER NOT NULL DEFAULT 0",
        "estimated_tokens": "INTEGER NOT NULL DEFAULT 0",
        "created_at": "TEXT",
        "updated_at": "TEXT",
        **CORRELATION_COLUMNS,
    },
    "agent_provider_turns": {
        "id": "INTEGER PRIMARY KEY AUTOINCREMENT",
        "session_id": "TEXT NOT NULL",
        "run_id": "TEXT NOT NULL",
        "provider": "TEXT NOT NULL",
        "model": "TEXT NOT NULL",
        "anchor_user_message_id": "INTEGER NOT NULL",
        "anchor_assistant_message_id": "INTEGER NOT NULL",
        "messages_json": "TEXT NOT NULL",
        "contains_reasoning": "INTEGER NOT NULL DEFAULT 0",
        "contains_tool_calls": "INTEGER NOT NULL DEFAULT 0",
        "contains_thinking_blocks": "INTEGER NOT NULL DEFAULT 0",
        "must_roundtrip": "INTEGER NOT NULL DEFAULT 0",
        "estimated_tokens": "INTEGER NOT NULL DEFAULT 0",
        "created_at": "TEXT",
        **CORRELATION_COLUMNS,
    },
    "llm_usage": {
        "id": "INTEGER PRIMARY KEY AUTOINCREMENT",
        "call_type": "TEXT NOT NULL",
        "model": "TEXT NOT NULL",
        "stock_code": "TEXT",
        "prompt_tokens": "INTEGER NOT NULL DEFAULT 0",
        "completion_tokens": "INTEGER NOT NULL DEFAULT 0",
        "total_tokens": "INTEGER NOT NULL DEFAULT 0",
        **USAGE_TELEMETRY_COLUMNS,
        "called_at": "TEXT",
        **CORRELATION_COLUMNS,
    },
}

INDEXES = {
    "conversation_messages": [("session_id", "created_at", "id")],
    "conversation_summaries": [],  # session_id has a UNIQUE index
    "agent_provider_turns": [("session_id", "provider", "model", "must_roundtrip", "created_at", "id")],
    "llm_usage": [("called_at", "id"), ("call_type", "called_at"), ("model", "called_at")],
}


def initialize_schema(connection: sqlite3.Connection) -> None:
    """Initialize a new AI database or verify that the file already belongs to it.

    The caller holds a write transaction. A pre-existing database without our
    ownership marker is rejected before any DDL is issued.
    """
    objects = {
        row[0]
        for row in connection.execute(
            "SELECT name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'"
        )
    }
    if META_TABLE in objects:
        version = connection.execute(
            f"SELECT version FROM {META_TABLE} WHERE id = 1"
        ).fetchone()
        if version is None or version[0] != SCHEMA_VERSION:
            raise ValueError("Unsupported agent storage schema version")
        for table, columns in TABLE_COLUMNS.items():
            existing = {row[1] for row in connection.execute(f"PRAGMA table_info({table})")}
            if existing != set(columns):
                raise ValueError(f"Agent storage schema mismatch: {table}")
        return
    if objects:
        raise ValueError("Database is not an independent agent storage database")

    connection.execute(
        f"CREATE TABLE {META_TABLE} ("
        "id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL, migration_report TEXT)"
    )
    connection.execute(f"INSERT INTO {META_TABLE}(id, version) VALUES (1, ?)", (SCHEMA_VERSION,))
    for table, columns in TABLE_COLUMNS.items():
        definition = ", ".join(f"{name} {kind}" for name, kind in columns.items())
        connection.execute(f"CREATE TABLE {table} ({definition})")
        for index, fields in enumerate([*INDEXES[table], *((name,) for name in CORRELATION_COLUMNS)]):
            connection.execute(f"CREATE INDEX ix_{table}_{index} ON {table} ({', '.join(fields)})")
