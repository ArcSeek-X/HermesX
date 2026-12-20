# -*- coding: utf-8 -*-
"""Stock-analysis tool registry and Tool Surface scope policy."""

from typing import Any, Dict, List, Optional

from agent_service import (
    ToolDefinition as BaseToolDefinition,
    ToolRegistry as BaseToolRegistry,
    ToolParameter,
    ToolPolicy,
    tool as register_tool,
)

__all__ = ["ToolDefinition", "ToolRegistry", "ToolParameter", "ToolPolicy", "tool",
           "get_default_registry", "SUPPORTED_TOOL_SURFACE_SCOPE_DIMENSIONS"]

SUPPORTED_TOOL_SURFACE_SCOPE_DIMENSIONS = frozenset({"stock"})


class ToolDefinition(BaseToolDefinition):
    """Expose the stock-specific public descriptor consumed by Tool Surface."""

    def to_public_descriptor(self) -> dict:
        descriptor = super().to_public_descriptor()
        descriptor["scope"]["requires_stock_scope"] = "stock" in self.policy.scope_dimensions
        return descriptor


class ToolRegistry(BaseToolRegistry):
    """Validate the stock scope contract for tools registered by HermesX."""

    def validate_scope_policy(self, tool_def: BaseToolDefinition) -> List[Dict[str, Any]]:
        policy = tool_def.policy
        issues: List[Dict[str, Any]] = []
        unsupported_scopes = [
            dimension
            for dimension in policy.scope_dimensions
            if dimension not in SUPPORTED_TOOL_SURFACE_SCOPE_DIMENSIONS
        ]
        for dimension in unsupported_scopes:
            issues.append({
                "tool": tool_def.name,
                "code": "unsupported_scope_dimension",
                "message": f"Tool declares unsupported scope dimension: {dimension}.",
                "dimension": dimension,
            })
        has_stock_param = any(param.name == "stock_code" for param in tool_def.parameters)
        declares_stock_scope = "stock" in policy.scope_dimensions
        if has_stock_param and not declares_stock_scope:
            issues.append({
                "tool": tool_def.name,
                "code": "stock_scope_missing",
                "message": "Tool has stock_code parameter but does not declare stock scope.",
            })
        if declares_stock_scope and not has_stock_param:
            issues.append({
                "tool": tool_def.name,
                "code": "stock_scope_parameter_missing",
                "message": "Tool declares stock scope but has no stock_code parameter.",
            })
        return issues


_default_registry: Optional[ToolRegistry] = None


def get_default_registry() -> ToolRegistry:
    """Get the stock-analysis default registry."""
    global _default_registry
    if _default_registry is None:
        _default_registry = ToolRegistry()
    return _default_registry


def tool(
    name: str,
    description: str,
    category: str = "data",
    parameters: Optional[List[ToolParameter]] = None,
    registry: Optional[ToolRegistry] = None,
    policy: Optional[ToolPolicy] = None,
):
    """Register a tool using the stock-specific definition and registry."""
    return register_tool(
        name, description, category, parameters,
        registry=registry or get_default_registry(),
        policy=policy, definition_type=ToolDefinition,
    )
