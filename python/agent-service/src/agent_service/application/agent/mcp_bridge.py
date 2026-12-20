"""Register tools discovered through MCP with the normal synchronous Agent registry."""
from __future__ import annotations

import hashlib
import re
from copy import deepcopy
from typing import Any, Protocol

from agent_service.application.agent.tool_execution import ToolExecutionError, check_tool_execution
from agent_service.application.agent.tool_registry import ToolDefinition, ToolParameter, ToolRegistry


class MCPClientError(ToolExecutionError):
    """Structured MCP connection, discovery or tool execution failure."""


class MCPToolClient(Protocol):
    @property
    def name(self) -> str: ...

    def list_tools(self) -> list[dict[str, Any]]: ...

    def call_tool(self, name: str, arguments: dict[str, Any]) -> dict[str, Any]: ...


def _provider_name(name: str) -> str:
    # OpenAI/LiteLLM function names accept only ASCII letters, digits, _ and -
    # (at most 64 characters). Keep the canonical dotted name in the registry.
    slug = re.sub(r"[^A-Za-z0-9_-]", "_", name)[:47]
    suffix = hashlib.sha256(name.encode("utf-8")).hexdigest()[:16]
    return f"{slug}_{suffix}"


def _tool_definition(client: MCPToolClient, descriptor: dict[str, Any]) -> ToolDefinition:
    from jsonschema import ValidationError, SchemaError
    from jsonschema.validators import validator_for
    from referencing import Registry

    name = descriptor.get("name")
    schema = deepcopy(descriptor.get("inputSchema"))
    if not isinstance(name, str) or not name or not isinstance(schema, dict) or schema.get("type") != "object":
        raise MCPClientError("mcp_invalid_schema", "MCP tool requires a name and an object input schema")
    try:
        validator_cls = validator_for(schema)
        validator_cls.check_schema(schema)
        # An external tool schema must not trigger arbitrary outgoing $ref fetches.
        validator = validator_cls(schema, registry=Registry())
    except SchemaError:
        raise MCPClientError("mcp_invalid_schema", "MCP tool supplied an invalid JSON Schema") from None

    parameters = []
    required = schema.get("required", [])
    for key, prop in schema.get("properties", {}).items():
        metadata = prop if isinstance(prop, dict) else {}
        param_type = metadata.get("type")
        parameters.append(ToolParameter(
            name=key,
            type=param_type if isinstance(param_type, str) else "any",
            description=metadata.get("description", ""),
            required=key in required,
            enum=metadata.get("enum"),
            default=metadata.get("default"),
        ))

    def handler(**arguments: Any) -> dict[str, Any]:
        check_tool_execution()
        try:
            validator.validate(arguments)
        except ValidationError:
            raise MCPClientError("mcp_invalid_arguments", "Arguments do not match the MCP tool schema") from None
        except Exception:
            raise MCPClientError("mcp_invalid_schema", "MCP tool schema could not be resolved") from None
        result = client.call_tool(name, arguments)
        check_tool_execution()
        return result

    canonical_name = f"mcp.{client.name}.{name}"
    return ToolDefinition(
        name=canonical_name,
        description=descriptor.get("description") or "",
        parameters=parameters,
        handler=handler,
        category="mcp",
        # Remote read-only and cancellation annotations are untrusted hints.
        input_schema=schema,
        provider_name=_provider_name(canonical_name),
    )


def register_mcp_tools(client: MCPToolClient, registry: ToolRegistry) -> list[str]:
    """Discover and register a server's tools, rejecting name conflicts before mutation.

    The caller owns the connected client and registry lifetimes. Registering a second
    server is explicit, and no discovered tools run until the registry invokes them.
    """
    definitions = [_tool_definition(client, descriptor) for descriptor in client.list_tools()]
    names = set(registry.list_names())
    provider_names = {tool.provider_name or tool.name for tool in registry.list_tools()}
    for tool in definitions:
        if tool.name in names or tool.provider_name in provider_names:
            raise MCPClientError("mcp_tool_conflict", "MCP tool name conflicts with an existing registration")
        names.add(tool.name)
        provider_names.add(tool.provider_name)
    for tool in definitions:
        registry.register(tool)
    return [tool.name for tool in definitions]
