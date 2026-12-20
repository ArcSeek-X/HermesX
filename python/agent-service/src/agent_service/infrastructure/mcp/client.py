"""MCP client using the official SDK, with a synchronous Agent-facing interface."""
from __future__ import annotations

import json
import logging
from contextlib import ExitStack, asynccontextmanager
from typing import Any

from agent_service.application.agent.mcp_bridge import MCPClientError
from agent_service.config.mcp import MCPServerConfig

logger = logging.getLogger(__name__)


class MCPClient:
    """Connected client for use with synchronous tool handlers and worker threads.

    Use as a context manager, or call connect() and close(). The SDK session and
    transport stay on the portal's event loop for their entire lifetime. The
    owner must finish using registered tools before closing the client.
    """

    def __init__(self, config: MCPServerConfig):
        self.config = config
        self._stack: ExitStack | None = None
        self._portal = None
        self._session = None

    @property
    def name(self) -> str:
        return self.config.name

    def __enter__(self) -> MCPClient:
        self.connect()
        return self

    def __exit__(self, exc_type, exc, traceback) -> None:
        self.close()

    def connect(self) -> None:
        if self._stack is not None:
            return
        try:
            from anyio.from_thread import start_blocking_portal
            from mcp import ClientSession
        except ImportError:
            raise MCPClientError("mcp_sdk_unavailable", "Install hermesx-agent-service[mcp] to enable MCP") from None

        stack = ExitStack()
        try:
            portal = stack.enter_context(start_blocking_portal())
            session = stack.enter_context(portal.wrap_async_context_manager(self._connect(ClientSession)))
        except Exception as exc:
            stack.close()
            raise _connection_error(exc, "MCP connection failed") from None
        self._portal = portal
        self._session = session
        self._stack = stack

    def close(self) -> None:
        """Release the session and transport without masking an earlier failure.

        A timed-out or broken request can leave the transport half-closed, so
        cleanup is best effort. The mapped error code is logged instead of the
        raw message, which may contain the server URL or headers.
        """
        stack = self._stack
        self._stack = self._portal = self._session = None
        if stack is None:
            return
        try:
            stack.close()
        except Exception as exc:
            logger.warning("MCP connection cleanup failed: %s", _connection_error(exc, "cleanup").code)

    @asynccontextmanager
    async def _connect(self, session_type):
        import anyio

        # Enter/exit the SDK contexts in the same task, including on startup
        # cancellation. Once initialized, the connection itself has no deadline.
        with anyio.fail_after(self.config.timeout_seconds) as startup:
            async with self._transport() as streams:
                async with session_type(streams[0], streams[1]) as session:
                    await session.initialize()
                    startup.deadline = float("inf")
                    try:
                        yield session
                    finally:
                        startup.deadline = anyio.current_time() + self.config.timeout_seconds

    @asynccontextmanager
    async def _transport(self):
        config = self.config
        if config.transport == "stdio":
            from mcp import StdioServerParameters
            from mcp.client.stdio import stdio_client

            # MCPServerConfig rejects stdio unless the host opted in and explicitly
            # allowlisted this command. The SDK launches it with an argv, no shell.
            params = StdioServerParameters(
                command=config.command, args=list(config.args), env=dict(config.env), cwd=config.cwd,
            )
            async with stdio_client(params) as streams:
                yield streams
        elif config.transport == "sse":
            from mcp.client.sse import sse_client

            async with sse_client(config.url, headers=dict(config.headers), timeout=config.timeout_seconds) as streams:
                yield streams
        else:
            import httpx
            from mcp.client.streamable_http import streamable_http_client

            async with httpx.AsyncClient(
                headers=dict(config.headers),
                timeout=httpx.Timeout(config.timeout_seconds, read=max(300.0, config.timeout_seconds)),
                follow_redirects=False,
            ) as http_client:
                async with streamable_http_client(config.url, http_client=http_client) as streams:
                    yield streams

    def _request(self, operation, *args):
        portal, session = self._portal, self._session
        if portal is None or session is None:
            raise MCPClientError("mcp_not_connected", "MCP client is not connected")
        try:
            return portal.call(operation, session, *args)
        except MCPClientError:
            raise
        except Exception as exc:
            raise _connection_error(exc, "MCP request failed") from None

    def list_tools(self) -> list[dict[str, Any]]:
        """Discover every page of the configured server's tools."""
        return self._request(self._list_tools)

    async def _list_tools(self, session) -> list[dict[str, Any]]:
        import anyio
        from mcp.types import PaginatedRequestParams

        tools = []
        cursor = None
        seen_cursors = set()
        with anyio.fail_after(self.config.timeout_seconds):
            while True:
                page = await session.list_tools(params=PaginatedRequestParams(cursor=cursor) if cursor else None)
                tools.extend(tool.model_dump(mode="json", by_alias=True, exclude_none=True) for tool in page.tools)
                cursor = page.nextCursor
                if cursor is None:
                    return tools
                if cursor in seen_cursors:
                    raise MCPClientError("mcp_invalid_pagination", "MCP server repeated a discovery cursor")
                seen_cursors.add(cursor)

    def call_tool(self, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
        """Return a JSON-compatible MCP result, including structured and multimodal content."""
        return self._request(self._call_tool, name, arguments)

    async def _call_tool(self, session, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
        import anyio

        with anyio.fail_after(self.config.timeout_seconds):
            result = await session.call_tool(name, arguments=arguments)
        payload = result.model_dump(mode="json", by_alias=True, exclude_none=True)
        # Measure the representation consumed by the runner, including binary
        # content encoded by the SDK and non-ASCII text.
        size = len(json.dumps(payload, ensure_ascii=False).encode("utf-8"))
        if size > self.config.max_result_bytes:
            raise MCPClientError("mcp_result_too_large", "MCP tool result exceeded its byte limit")
        if result.isError:
            raise MCPClientError("mcp_tool_error", "MCP server reported a tool execution error")
        return payload


def _connection_error(exc: Exception, message: str) -> MCPClientError:
    """Map nested SDK/AnyIO failures without exposing URLs, headers or arguments."""
    from httpx import TimeoutException
    from mcp.shared.exceptions import McpError

    errors = [exc]
    while errors:
        error = errors.pop()
        if isinstance(error, (TimeoutError, TimeoutException)) or isinstance(error, McpError) and error.error.code == 408:
            return MCPClientError("mcp_timeout", "MCP request timed out")
        errors.extend(getattr(error, "exceptions", ()))
    # A remote tool may already have executed. The runner must not automatically
    # retry a failed request with unknown side effects.
    return MCPClientError("mcp_request_failed", message)
