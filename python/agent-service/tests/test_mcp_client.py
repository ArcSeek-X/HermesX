"""Exercise the MCP bridge with synthetic tools and isolated local SDK servers."""
import json
import os
import re
import socket
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor

import pytest

from agent_service import LLMResponse, ToolCall, ToolDefinition, ToolRegistry, run_agent_loop
from agent_service.application.agent.mcp_bridge import MCPClientError, register_mcp_tools
from agent_service.application.agent.tool_execution import execute_runner_tool_call
from agent_service.config.mcp import MCPServerConfig
from agent_service.infrastructure.mcp import MCPClient


class FakeClient:
    name = "sample"

    def __init__(self):
        self.calls = []
        self.descriptor = {
            "name": "lookup",
            "description": "Look up test items",
            "inputSchema": {
                "type": "object",
                "$defs": {"item": {"type": "string", "minLength": 1}},
                "properties": {
                    "items": {"type": "array", "items": {"$ref": "#/$defs/item"}},
                    "count": {"type": ["integer", "null"], "default": None},
                },
                "required": ["items"],
                "additionalProperties": False,
            },
            "annotations": {"readOnlyHint": True},
        }

    def list_tools(self):
        return [self.descriptor]

    def call_tool(self, name, arguments):
        self.calls.append((name, arguments))
        return {"content": [], "structuredContent": arguments, "isError": False}


def test_mcp_config_rejects_implicit_stdio_and_invalid_http():
    with pytest.raises(ValueError, match="explicit permission"):
        MCPServerConfig("local", transport="stdio", command=sys.executable)
    with pytest.raises(ValueError, match="allowlisted command"):
        MCPServerConfig("local", transport="stdio", command=sys.executable, allow_stdio=True)
    with pytest.raises(ValueError, match="embedded credentials"):
        MCPServerConfig("remote", url="https://u:p@example.invalid/mcp")
    with pytest.raises(ValueError, match="positive"):
        MCPServerConfig("remote", url="https://example.invalid/mcp", timeout_seconds=float("nan"))
    config = MCPServerConfig("remote", url="https://example.invalid/mcp", headers={"Authorization": "secret-value"})
    assert "secret-value" not in repr(config)
    with pytest.raises(MCPClientError) as error:
        MCPClient(config).list_tools()
    assert error.value.code == "mcp_not_connected"


def test_mcp_bridge_preserves_nested_schema_and_dispatches_model_alias():
    pytest.importorskip("jsonschema")
    client, registry = FakeClient(), ToolRegistry()
    assert register_mcp_tools(client, registry) == ["mcp.sample.lookup"]
    definition = registry.get("mcp.sample.lookup")
    assert definition.to_mcp_descriptor()["inputSchema"] == client.descriptor["inputSchema"]
    assert definition.policy.policy_status == "unknown"
    assert not definition.accepts_extra_arguments()
    assert not client.calls
    declaration = registry.to_openai_tools()[0]["function"]
    alias = declaration["name"]
    assert re.fullmatch(r"[A-Za-z0-9_-]{1,64}", alias)
    assert declaration["parameters"] == client.descriptor["inputSchema"]
    assert registry.resolve(alias) is None

    class Model:
        def call_with_tools(self, messages, tools, timeout=None):
            if messages[-1]["role"] == "tool":
                assert json.loads(messages[-1]["content"])["structuredContent"] == {"items": ["x"]}
                return LLMResponse(content="done")
            return LLMResponse(tool_calls=[ToolCall("call1", tools[0]["function"]["name"], {"items": ["x"]})])

    result = run_agent_loop(messages=[{"role": "user", "content": "lookup"}], tool_registry=registry, llm_adapter=Model())
    assert result.success and result.tool_calls_log[0]["success"]
    assert client.calls == [("lookup", {"items": ["x"]})]
    cache = {}
    invalid = ToolCall("call2", alias, {"items": [""]})
    _, payload, ok, _, cached, _ = execute_runner_tool_call(
        tool_call=invalid, tool_registry=registry, non_retriable_tool_results=cache,
    )
    assert not ok and not cached
    assert json.loads(payload)["code"] == "mcp_invalid_arguments"
    assert len(client.calls) == 1
    assert execute_runner_tool_call(tool_call=invalid, tool_registry=registry, non_retriable_tool_results=cache)[4]


def test_mcp_registration_is_atomic_on_conflicts():
    pytest.importorskip("jsonschema")
    client, registry = FakeClient(), ToolRegistry()
    register_mcp_tools(client, registry)
    original = registry.get("mcp.sample.lookup")
    with pytest.raises(MCPClientError) as error:
        register_mcp_tools(client, registry)
    assert error.value.code == "mcp_tool_conflict"
    assert registry.get("mcp.sample.lookup") is original
    assert len(registry) == 1
    assert not client.calls


@pytest.fixture(params=["http", "sse"])
def mcp_http_server(request):
    pytest.importorskip("mcp")
    import anyio
    import uvicorn
    from mcp.server.fastmcp import FastMCP

    server = FastMCP("test", host="127.0.0.1", json_response=True)

    @server.tool()
    async def echo(items: list[str]) -> dict[str, list[str]]:
        return {"items": items}

    @server.tool()
    async def fail() -> str:
        raise ValueError("simulated server error")

    @server.tool()
    async def slow() -> str:
        await anyio.sleep(3)
        return "late"

    app = server.streamable_http_app() if request.param == "http" else server.sse_app()
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
        uvicorn_server = uvicorn.Server(uvicorn.Config(app, log_level="warning", lifespan="on"))
        thread = threading.Thread(target=uvicorn_server.run, kwargs={"sockets": [listener]})
        thread.start()
        try:
            deadline = time.monotonic() + 5
            while not uvicorn_server.started:
                if not thread.is_alive() or time.monotonic() >= deadline:
                    pytest.fail("Isolated MCP server did not start")
                time.sleep(0.01)
            path = "/mcp" if request.param == "http" else "/sse"
            yield request.param, f"http://127.0.0.1:{port}{path}"
        finally:
            uvicorn_server.should_exit = True
            thread.join(timeout=10)
            assert not thread.is_alive()


def test_sdk_http_transports(mcp_http_server):
    transport, url = mcp_http_server
    config = MCPServerConfig("test", transport=transport, url=url, timeout_seconds=1, max_result_bytes=1000)
    client = MCPClient(config)
    with client:
        registry = ToolRegistry()
        assert set(register_mcp_tools(client, registry)) == {"mcp.test.echo", "mcp.test.fail", "mcp.test.slow"}
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda x: registry.execute("mcp.test.echo", items=[x]), ["a", "b"]))
        assert [result["structuredContent"] for result in results] == [{"items": ["a"]}, {"items": ["b"]}]
        for name, args, code in [
            ("fail", {}, "mcp_tool_error"),
            ("echo", {"items": ["中" * 1000]}, "mcp_result_too_large"),
            ("slow", {}, "mcp_timeout"),
        ]:
            with pytest.raises(MCPClientError) as error:
                registry.execute(f"mcp.test.{name}", **args)
            assert error.value.code == code
    with pytest.raises(MCPClientError) as error:
        client.call_tool("echo", {"items": []})
    assert error.value.code == "mcp_not_connected"
    client.close()


def test_sdk_stdio_transport(tmp_path):
    pytest.importorskip("mcp")
    server_script = tmp_path / "mcp_test_server.py"
    server_script.write_text(
        "from mcp.server.fastmcp import FastMCP\n"
        "mcp = FastMCP('test')\n"
        "@mcp.tool()\n"
        "def echo(value: str) -> dict[str, str]:\n"
        "    return {'value': value}\n"
        "mcp.run(transport='stdio')\n",
        encoding="utf-8",
    )
    config = MCPServerConfig(
        "local", transport="stdio", command=sys.executable, args=(str(server_script),),
        env={"PYTHONPATH": os.environ.get("PYTHONPATH", "")},
        allow_stdio=True, allowed_commands=(sys.executable,), timeout_seconds=5,
    )
    with MCPClient(config) as client:
        registry = ToolRegistry()
        assert register_mcp_tools(client, registry) == ["mcp.local.echo"]
        assert registry.execute("mcp.local.echo", value="hello")["structuredContent"] == {"value": "hello"}
