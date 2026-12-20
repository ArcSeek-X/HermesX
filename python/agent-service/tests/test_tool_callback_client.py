"""The reverse tool client uses the fixed service destination and call identity."""

from dataclasses import asdict
import json

import httpx
import pytest

from agent_service.contracts.agent import ToolCall
from agent_service.contracts.tool_callback import ToolCallbackRequest, ToolCallbackResult
from agent_service.infrastructure.agent_runtime.tool_callback import RemoteToolCallbackClient


CALL = ToolCall(id="call-1", name="quote", arguments={"stock_code": "600519"})


def test_callback_carries_identity_and_service_auth_only_in_header():
    def handler(request):
        assert request.url == "https://analysis.example/internal/agent/tools/quote/execute"
        assert request.headers["authorization"] == "Bearer test-service-token"
        assert json.loads(request.content) == {
            "request_id": "req-1", "tool_call_id": "call-1", "arguments": {"stock_code": "600519"},
        }
        result = ToolCallbackResult("req-1", "call-1", "quote", True, result={"price": 42}, result_text='{"price":42}')
        return httpx.Response(200, json=asdict(result))

    with httpx.Client(transport=httpx.MockTransport(handler)) as connection:
        client = RemoteToolCallbackClient("https://analysis.example", "test-service-token", client=connection)
        result = client.execute_tool_call("req-1", CALL)
    assert result.ok is True
    assert result.result == {"price": 42}


def test_callback_propagates_structured_errors_and_rejects_bad_identity():
    response = ToolCallbackResult.failure(
        ToolCallbackRequest("req-1", "call-1", CALL.arguments), "quote", "stock_scope_violation", "Outside scope.",
    )
    with httpx.Client(transport=httpx.MockTransport(lambda request: httpx.Response(200, json=asdict(response)))) as conn:
        client = RemoteToolCallbackClient("https://analysis.example", "test-service-token", client=conn)
        assert client.execute_tool_call("req-1", CALL).error["code"] == "stock_scope_violation"
        assert client.execute_tool_call("req-other", CALL).error["code"] == "invalid_response"


def test_callback_does_not_follow_redirect_or_automatically_retry():
    destinations = []

    def redirect(request):
        destinations.append(str(request.url))
        return httpx.Response(307, headers={"Location": "https://unconfigured.example/path"})

    with httpx.Client(transport=httpx.MockTransport(redirect), follow_redirects=True) as conn:
        client = RemoteToolCallbackClient("https://analysis.example", "test-service-token", client=conn)
        assert client.execute_tool_call("req-1", CALL).error["code"] == "invalid_response"
        assert client.execute_tool_call("req-1", ToolCall("c", "../escape", {})).error["code"] == "invalid_tool_name"
    assert len(destinations) == 1


def test_timeout_is_structured_and_retriable():
    def handler(request):
        raise httpx.ReadTimeout("test", request=request)

    with httpx.Client(transport=httpx.MockTransport(handler)) as conn:
        client = RemoteToolCallbackClient("https://analysis.example", "test-service-token", client=conn)
        result = client.execute_tool_call("req-1", CALL)
    assert result.error["code"] == "timeout"
    assert result.error["retriable"] is True


@pytest.mark.parametrize("url", ["", "file:///private", "https://user:pass@host", "https://host?url=elsewhere"])
def test_requires_explicit_http_destination(url):
    with pytest.raises(ValueError):
        RemoteToolCallbackClient(url, "test-service-token")
