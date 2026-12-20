"""Drive the private callback through ASGI, using only fake tool handlers."""

import threading
import time

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api.middlewares.auth import add_auth_middleware
from api.tool_callback import router
from analysis_service.application.agent.stock_scope import StockScope
from analysis_service.application.agent.tools.execution import ToolAccessContext, check_tool_execution
from analysis_service.application.agent.tools.registry import ToolDefinition, ToolParameter, ToolPolicy, ToolRegistry
from analysis_service.infrastructure.agent_runtime.tool_callback import ToolCallbackAuthorizations


TOKEN_HEADERS = {"Authorization": "Bearer callback-test-token"}


@pytest.fixture
def callback_app(monkeypatch):
    monkeypatch.setenv("AGENT_SERVICE_TOKEN", "callback-test-token")
    monkeypatch.setattr("api.middlewares.auth.is_auth_enabled", lambda: True)
    app = FastAPI()
    app.state.tool_callbacks = ToolCallbackAuthorizations()
    app.include_router(router)
    add_auth_middleware(app)
    return app, TestClient(app)


def test_app_factory_mounts_callback(tmp_path, monkeypatch):
    from api.app import create_app

    monkeypatch.setenv("AGENT_SERVICE_TOKEN", "callback-test-token")
    app = create_app(static_dir=tmp_path)
    assert isinstance(app.state.tool_callbacks, ToolCallbackAuthorizations)
    response = post(TestClient(app))
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "unknown_request"
    assert "/internal/agent/tools/{name}/execute" not in app.openapi()["paths"]


def test_mounted_callback_still_requires_service_token(callback_app):
    app, _ = callback_app
    register(app, lambda stock_code: {"code": stock_code})
    outer = FastAPI()
    outer.mount("/prefix", app)
    client = TestClient(outer)
    path = "/prefix/internal/agent/tools/quote/execute"
    body = {"request_id": "req-1", "tool_call_id": "c", "arguments": {"stock_code": "600519"}}
    assert client.post(path, json=body).status_code == 401
    assert client.post(path, json=body, headers=TOKEN_HEADERS).json()["ok"] is True


def register(app, handler, *, context=None, ttl=300, request_id="req-1"):
    registry = ToolRegistry()
    registry.register(ToolDefinition(
        name="quote", description="quote", handler=handler,
        parameters=[ToolParameter("stock_code", "string", "Stock code")],
        policy=ToolPolicy.declared(read_only=True, scope_dimensions=["stock"], cancellation_safe=True),
    ))
    registry.register(ToolDefinition(
        name="ungranted", description="ungranted", handler=lambda: {"unexpected": True}, parameters=[],
        policy=ToolPolicy.declared(read_only=True, cancellation_safe=True),
    ))
    if context is None:
        context = ToolAccessContext(stock_scope=StockScope(expected_stock_code="600519"))
    app.state.tool_callbacks.register(
        request_id, registry=registry, allowed_tools=["quote"], context=context, ttl_seconds=ttl,
    )


def post(client, name="quote", *, stock="600519", call_id="call-1", request_id="req-1", headers=TOKEN_HEADERS, **extra):
    return client.post(
        f"/internal/agent/tools/{name}/execute",
        headers=headers,
        json={"request_id": request_id, "tool_call_id": call_id, "arguments": {"stock_code": stock}, **extra},
    )


def test_authentication_and_exact_route(callback_app, monkeypatch):
    app, client = callback_app
    register(app, lambda stock_code: {"code": stock_code})
    for admin_auth in (True, False):
        monkeypatch.setattr("api.middlewares.auth.is_auth_enabled", lambda: admin_auth)
        assert post(client, headers={}).status_code == 401
        assert post(client, headers={"Authorization": "Bearer wrong"}).status_code == 401
        assert post(client, headers={"Cookie": "session=anything"}).status_code == 401
        assert post(client).status_code == 200
        assert client.get("/internal/agent/tools/quote/execute", headers=TOKEN_HEADERS).status_code == 404
        assert client.post("/internal/agent/tools/quote/execute/extra", headers=TOKEN_HEADERS).status_code == 404
        assert client.post("/internal/unrelated", headers=TOKEN_HEADERS).status_code == 404
    monkeypatch.delenv("AGENT_SERVICE_TOKEN")
    assert post(client).status_code == 401


def test_only_host_scope_and_registered_tools_are_authorized(callback_app):
    app, client = callback_app
    calls = []
    allowed = {"000001"}
    context = ToolAccessContext(stock_scope=StockScope(expected_stock_code="600519", allowed_stock_codes=allowed))
    register(app, lambda stock_code: calls.append(stock_code) or {"code": stock_code}, context=context)
    allowed.add("300750")
    assert post(client, request_id="unknown").json()["error"]["code"] == "unknown_request"
    for name in ("ungranted", "missing"):
        response = post(client, name, call_id=name)
        assert response.status_code == 403
        assert response.json()["error"]["code"] == "tool_not_allowed"
    assert post(client, allowed_stock_codes=["300750"]).status_code == 422
    denied = post(client, stock="300750", call_id="denied")
    assert denied.json()["error"]["code"] == "stock_scope_violation"
    assert post(client, stock="000001", call_id="allowed").json()["ok"] is True
    assert calls == ["000001"]


def test_same_id_replayed_conflicts_and_redaction(callback_app):
    app, client = callback_app
    calls = []
    register(app, lambda stock_code: calls.append(stock_code) or {"code": stock_code, "api_key": "test-secret-value"})
    first = post(client)
    duplicate = post(client)
    assert first.status_code == duplicate.status_code == 200
    assert first.json() == duplicate.json()
    assert "test-secret-value" not in first.text
    assert first.json()["result"]["api_key"] == "[REDACTED]"
    assert first.json()["audit"]["audit_context"]
    for response in (post(client, stock="000001"), post(client, "ungranted")):
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "idempotency_conflict"
    assert calls == ["600519"]


def test_expired_cancelled_and_capacity(callback_app):
    app, client = callback_app
    app.state.tool_callbacks = ToolCallbackAuthorizations(max_requests=2, max_calls_per_request=1)
    context = ToolAccessContext(
        stock_scope=StockScope(expected_stock_code="600519"), deadline=time.monotonic() - 1,
    )
    register(app, lambda stock_code: pytest.fail("expired tool ran"), context=context)
    assert post(client).json()["error"]["code"] == "request_expired"
    cancelled = threading.Event()
    context = ToolAccessContext(stock_scope=StockScope(expected_stock_code="600519"), cancel_event=cancelled)
    register(app, lambda stock_code: {"code": stock_code}, context=context, request_id="req-2")
    assert post(client, request_id="req-2").json()["ok"] is True
    assert post(client, request_id="req-2", call_id="second").status_code == 429
    cancelled.set()
    assert post(client, request_id="req-2").json()["error"]["code"] == "cancelled"
    app.state.tool_callbacks.revoke("req-2")
    assert post(client, request_id="req-2").status_code == 404


def test_concurrent_duplicate_is_not_executed_and_revoke_cancels(callback_app):
    app, client = callback_app
    started, release = threading.Event(), threading.Event()
    calls, responses = [], []

    def handler(stock_code):
        calls.append(stock_code)
        started.set()
        assert release.wait(timeout=5)
        check_tool_execution()
        return {"code": stock_code}

    register(app, handler)
    worker = threading.Thread(target=lambda: responses.append(post(client)))
    worker.start()
    try:
        assert started.wait(timeout=5)
        duplicate = post(client)
        assert duplicate.status_code == 409
        assert duplicate.json()["error"]["code"] == "call_in_progress"
        assert duplicate.json()["error"]["retriable"] is True
        app.state.tool_callbacks.revoke("req-1")
    finally:
        release.set()
        worker.join(timeout=5)
    assert not worker.is_alive()
    assert responses[0].json()["error"]["code"] == "cancelled"
    assert calls == ["600519"]


def test_schema_validation_and_tool_deadline(callback_app):
    app, client = callback_app
    context = ToolAccessContext(stock_scope=StockScope(expected_stock_code="600519"), timeout_seconds=0.01)

    def handler(stock_code):
        time.sleep(0.02)
        check_tool_execution()
        return {"code": stock_code}

    register(app, handler, context=context)
    wrong_type = post(client, stock=600519)
    assert wrong_type.json()["error"]["code"] == "invalid_arguments"
    timeout = post(client, call_id="timeout")
    assert timeout.json()["error"]["code"] == "timeout"
