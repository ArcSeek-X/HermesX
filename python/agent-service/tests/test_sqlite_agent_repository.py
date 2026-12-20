"""Exercise independent storage against memory and disposable SQLite files only."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import json
import sqlite3

import pytest

from agent_service.application.agent.provider_trace import PROVIDER_TRACE_RETENTION_LIMIT
from agent_service.infrastructure.persistence import SQLiteAgentRepository


WINDOW = (datetime(2000, 1, 1), datetime(2100, 1, 1))
CORRELATION = {"trace_id": "trace-1", "task_id": "task-1", "business_ref": "business-1"}


def _save_turn(repo, session_id, run_id, user_id, assistant_id, *, model="model", must_roundtrip=True):
    return repo.save_agent_provider_turn(
        session_id=session_id, run_id=run_id, provider="provider", model=model,
        anchor_user_message_id=user_id, anchor_assistant_message_id=assistant_id,
        messages=[{"role": "assistant", "tool_calls": [{"id": run_id}]}],
        contains_reasoning=False, contains_tool_calls=True, contains_thinking_blocks=False,
        must_roundtrip=must_roundtrip, estimated_tokens=12, **CORRELATION,
    )


def test_conversation_queries_summary_and_trace(tmp_path):
    path = tmp_path / "agent.db"
    with SQLiteAgentRepository(path) as repo:
        user = repo.save_conversation_message("scope_%:chat", "user", "First title", **CORRELATION)
        repo.save_conversation_message("scope_%:chat", "system", "System")
        assistant = repo.save_conversation_message("scope_%:chat", "assistant", "Answer", **CORRELATION)
        repo.save_conversation_message("scopeXX:chat", "user", "Other scope")
        repo.save_conversation_message("legacy-chat", "user", "Legacy")

        assert [message["content"] for message in repo.get_conversation_history("scope_%:chat", 2)] == ["System", "Answer"]
        visible = repo.get_visible_conversation_messages("scope_%:chat")
        assert [message["id"] for message in visible] == [user, assistant]
        assert isinstance(visible[0]["created_at"], datetime)
        assert repo.get_visible_conversation_messages("scope_%:chat", limit=1) == [visible[-1]]
        messages = repo.get_conversation_messages("scope_%:chat", **CORRELATION)
        assert [message["id"] for message in messages] == [str(user), str(assistant)]
        assert messages[0]["business_ref"] == CORRELATION["business_ref"]
        sessions = repo.get_chat_sessions(session_prefix="scope_%", extra_session_ids=["legacy-chat"])
        assert {session["session_id"] for session in sessions} == {"scope_%:chat", "legacy-chat"}
        session = next(session for session in sessions if session["session_id"] == "scope_%:chat")
        assert session["title"] == "First title"
        assert session["message_count"] == 3

        repo.upsert_conversation_summary("scope_%:chat", "Summary 1", user, 1, 10, **CORRELATION)
        before = repo.get_conversation_summary("scope_%:chat")
        repo.upsert_conversation_summary("scope_%:chat", "Summary 2", assistant, 2, 20, **CORRELATION)
        repo.upsert_conversation_summary("scope_%:chat", "Stale", user, 1, 10)
        after = repo.get_conversation_summary("scope_%:chat")
        assert after["created_at"] == before["created_at"]
        assert after["summary"] == "Summary 2"
        assert after["trace_id"] == CORRELATION["trace_id"]
        for index in range(PROVIDER_TRACE_RETENTION_LIMIT + 2):
            _save_turn(repo, "scope_%:chat", str(index), user, assistant)
        _save_turn(repo, "scope_%:chat", "other-model", user, assistant, model="other")
        _save_turn(repo, "scope_%:chat", "non-roundtrip", user, assistant, must_roundtrip=False)
        turns = repo.get_agent_provider_turns("scope_%:chat", model="model", **CORRELATION)
        assert len(turns) == PROVIDER_TRACE_RETENTION_LIMIT
        assert turns[0]["run_id"] == "2"
        assert turns[-1]["anchor_assistant_message_id"] == assistant
        assert turns[-1]["contains_tool_calls"] is True
        assert turns[-1]["messages"][0]["tool_calls"][0]["id"] == str(PROVIDER_TRACE_RETENTION_LIMIT + 1)
        assert len(repo.get_agent_provider_turns("scope_%:chat", must_roundtrip_only=False)) == PROVIDER_TRACE_RETENTION_LIMIT + 2

    with SQLiteAgentRepository(path) as repo:
        assert repo.get_conversation_summary("scope_%:chat")["summary"] == "Summary 2"
        assert repo.conversation_session_exists("scope_%:chat")
        assert repo.delete_conversation_session("scope_%:chat") == 3
        assert not repo.conversation_session_exists("scope_%:chat")
        assert repo.get_conversation_summary("scope_%:chat") is None
        assert repo.get_agent_provider_turns("scope_%:chat", must_roundtrip_only=False) == []
        assert repo.conversation_session_exists("scopeXX:chat")


def test_usage_aggregation_and_telemetry_privacy():
    with SQLiteAgentRepository(":memory:") as repo:
        first_id = repo.record_llm_usage(
            "agent", "model-a", 10, 5, 15, provider="provider", normalized_cache_read_tokens=3,
            provider_usage_json='{"prompt_tokens":10,"messages":"private text"}',
            tokenizer_name="private text", prompt="private text", **CORRELATION,
        )
        repo.record_llm_usage("analysis", "model-a", 20, 10, 30, business_ref="business-2")
        repo.record_llm_usage("agent", "model-b", 1, 1, 2, **CORRELATION)

        overall = repo.get_llm_usage_summary(*WINDOW)
        assert overall["total_calls"] == 3
        assert overall["total_tokens"] == 47
        assert overall["by_model"][0] == {
            "model": "model-a", "calls": 2, "prompt_tokens": 30,
            "completion_tokens": 15, "total_tokens": 45, "max_total_tokens": 30,
        }
        correlated = repo.get_llm_usage_summary(*WINDOW, **CORRELATION)
        assert correlated["total_calls"] == 2
        assert correlated["total_tokens"] == 17
        records = repo.get_llm_usage_records(*WINDOW, **CORRELATION)
        assert len(records) == 2 and records[-1]["id"] == first_id
        assert "provider_usage_json" not in records[-1]
        assert isinstance(records[-1]["called_at"], datetime)
        detail = repo.get_llm_usage_records(*WINDOW, include_telemetry=True)[-1]
        assert json.loads(detail["provider_usage_json"]) == {"prompt_tokens": 10}
        assert detail["normalized_cache_read_tokens"] == 3
        assert detail["tokenizer_name"] is None
        assert "private text" not in str(detail)
        assert "prompt" not in detail
        assert repo.get_llm_usage_summary(*WINDOW, trace_id="other")["total_calls"] == 0


def test_concurrent_writers_preserve_ids_and_retention(tmp_path):
    path = tmp_path / "agent.db"
    with SQLiteAgentRepository(path) as first, SQLiteAgentRepository(path) as second:
        def write(index):
            repo = first if index % 2 else second
            message_id = repo.save_conversation_message("shared", "assistant", str(index))
            repo.upsert_conversation_summary("shared", str(index), message_id, 1, 10)
            _save_turn(repo, "shared", str(index), 0, message_id)
            repo.record_llm_usage("agent", "model", 1, 1, 2, **CORRELATION)
            return message_id

        with ThreadPoolExecutor(max_workers=8) as executor:
            ids = list(executor.map(write, range(32)))
        assert len(set(ids)) == 32
        assert len(first.get_visible_conversation_messages("shared")) == 32
        assert first.get_conversation_summary("shared")["covered_message_id"] == max(ids)
        assert len(first.get_agent_provider_turns("shared")) == PROVIDER_TRACE_RETENTION_LIMIT
        assert second.get_llm_usage_summary(*WINDOW)["total_calls"] == 32


def _make_legacy_db(path, *, invalid_trace=False):
    with sqlite3.connect(path) as connection:
        connection.executescript("""
            CREATE TABLE stock_data(id INTEGER PRIMARY KEY, value TEXT);
            INSERT INTO stock_data VALUES(1, 'business only');
            CREATE TABLE conversation_messages(
                id INTEGER PRIMARY KEY, session_id TEXT NOT NULL, role TEXT NOT NULL,
                content TEXT NOT NULL, created_at DATETIME
            );
            INSERT INTO conversation_messages VALUES(20, 'legacy', 'user', '旧问题', '2025-01-01 10:00:00.000000');
            INSERT INTO conversation_messages VALUES(21, 'legacy', 'assistant', '旧回复', '2025-01-01 10:00:01.000000');
            CREATE TABLE conversation_summaries(
                id INTEGER PRIMARY KEY, session_id TEXT NOT NULL UNIQUE, summary TEXT NOT NULL,
                covered_message_id INTEGER NOT NULL, source_message_count INTEGER NOT NULL,
                estimated_tokens INTEGER NOT NULL, created_at DATETIME, updated_at DATETIME
            );
            INSERT INTO conversation_summaries VALUES(4, 'legacy', '摘要', 20, 1, 10,
                '2025-01-01 10:00:02.000000', '2025-01-01 10:00:02.000000');
            CREATE TABLE agent_provider_turns(
                id INTEGER PRIMARY KEY, session_id TEXT NOT NULL, run_id TEXT NOT NULL,
                provider TEXT NOT NULL, model TEXT NOT NULL, anchor_user_message_id INTEGER NOT NULL,
                anchor_assistant_message_id INTEGER NOT NULL, messages_json TEXT NOT NULL,
                contains_reasoning BOOLEAN NOT NULL, contains_tool_calls BOOLEAN NOT NULL,
                contains_thinking_blocks BOOLEAN NOT NULL, must_roundtrip BOOLEAN NOT NULL,
                estimated_tokens INTEGER NOT NULL, created_at DATETIME
            );
            CREATE TABLE llm_usage(
                id INTEGER PRIMARY KEY, call_type TEXT NOT NULL, model TEXT NOT NULL,
                stock_code TEXT, prompt_tokens INTEGER NOT NULL, completion_tokens INTEGER NOT NULL,
                total_tokens INTEGER NOT NULL, normalized_cache_read_tokens INTEGER, called_at DATETIME
            );
            INSERT INTO llm_usage VALUES(9, 'analysis', 'old-model', 'ABC', 100, 25, 125, 10,
                '2025-01-01 10:00:03.000000');
        """)
        connection.execute(
            "INSERT INTO agent_provider_turns VALUES(7, 'legacy', 'run', 'provider', 'old-model', 20, 21, ?, "
            "1, 1, 0, 1, 30, '2025-01-01 10:00:02.000000')",
            ("invalid json" if invalid_trace else '[{"role":"assistant"}]',),
        )


def test_legacy_import_preserves_ids_schema_and_source(tmp_path):
    source = tmp_path / "legacy.db"
    target = tmp_path / "agent.db"
    _make_legacy_db(source)
    source_content = source.read_bytes()
    with SQLiteAgentRepository(target) as repo:
        report = repo.migrate_legacy_file(source)
        assert report["already_migrated"] is False
        assert {table: data["count"] for table, data in report["tables"].items()} == {
            "conversation_messages": 2, "conversation_summaries": 1, "agent_provider_turns": 1, "llm_usage": 1,
        }
        assert all(count == 0 for count in report["dangling_references"].values())
        assert "provider_usage_json" in report["tables"]["llm_usage"]["missing_legacy_columns"]
        assert len(report["tables"]["llm_usage"]["sha256"]) == 64
        assert repo.get_conversation_messages("legacy")[0]["id"] == "20"
        assert repo.get_conversation_messages("legacy")[0]["content"] == "旧问题"
        assert repo.get_conversation_summary("legacy")["covered_message_id"] == 20
        turn = repo.get_agent_provider_turns("legacy")[0]
        assert (turn["id"], turn["anchor_user_message_id"], turn["anchor_assistant_message_id"]) == (7, 20, 21)
        usage = repo.get_llm_usage_records(*WINDOW, include_telemetry=True)[0]
        assert usage["id"] == 9 and usage["normalized_cache_read_tokens"] == 10
        assert usage["provider_usage_json"] is None and usage["trace_id"] is None
        assert repo.save_conversation_message("new", "user", "new message") > 21
        repo.record_llm_usage("agent", "new-model", 1, 1, 2)
    assert source.read_bytes() == source_content

    with SQLiteAgentRepository(target) as repo:
        repeat = repo.migrate_legacy_file(source)
        assert repeat == {**report, "already_migrated": True}
        assert repo.get_llm_usage_summary(*WINDOW)["total_calls"] == 2
        with sqlite3.connect(source) as connection:
            connection.execute("UPDATE conversation_messages SET content = 'changed' WHERE id = 20")
        with pytest.raises(ValueError, match="different source snapshot"):
            repo.migrate_legacy_file(source)
        assert repo.get_conversation_messages("legacy")[0]["content"] == "旧问题"
    with sqlite3.connect(target) as connection:
        names = {row[0] for row in connection.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        assert "stock_data" not in names


def test_legacy_import_rolls_back_on_invalid_data(tmp_path):
    source = tmp_path / "invalid.db"
    _make_legacy_db(source, invalid_trace=True)
    with SQLiteAgentRepository(tmp_path / "agent.db") as repo:
        with pytest.raises(ValueError, match="agent_provider_turns.messages_json"):
            repo.migrate_legacy_file(source)
        assert not repo.conversation_session_exists("legacy")
        assert repo.get_conversation_summary("legacy") is None
        with sqlite3.connect(source) as connection:
            connection.execute("UPDATE agent_provider_turns SET messages_json = '[]'")
        assert not repo.migrate_legacy_file(source)["already_migrated"]
        assert repo.conversation_session_exists("legacy")


def test_legacy_import_rejects_nonempty_target_and_host_db(tmp_path):
    source = tmp_path / "host.db"
    _make_legacy_db(source)
    original = source.read_bytes()
    with pytest.raises(ValueError, match="not an independent"):
        SQLiteAgentRepository(source)
    assert source.read_bytes() == original
    target = tmp_path / "ai.db"
    with SQLiteAgentRepository(target) as repo:
        with pytest.raises(ValueError, match="different databases"):
            repo.migrate_legacy_file(target)
        repo.save_conversation_message("existing", "user", "existing")
        repo.delete_conversation_session("existing")
        with pytest.raises(ValueError, match="unused agent database"):
            repo.migrate_legacy_file(source)
        assert not repo.conversation_session_exists("legacy")
    assert source.read_bytes() == original
