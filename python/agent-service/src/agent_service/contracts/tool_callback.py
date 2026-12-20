"""Wire contracts for a tool invocation authorized by the business host."""

import json
import re
from dataclasses import dataclass, field
from typing import Any, Optional

from agent_service.contracts.completion import CONTRACT_VERSION

MAX_CALLBACK_BODY_BYTES = 64 * 1024
_TOOL_NAME = re.compile(r"[a-zA-Z0-9_-]{1,128}")


def valid_tool_name(name: str) -> bool:
    return isinstance(name, str) and _TOOL_NAME.fullmatch(name) is not None


def valid_callback_id(value: str) -> bool:
    return isinstance(value, str) and 0 < len(value) <= 128 and all(
        char.isprintable() and not char.isspace() for char in value
    )


@dataclass(frozen=True)
class ToolCallbackRequest:
    """Only correlation identifiers and tool arguments cross this boundary."""

    request_id: str
    tool_call_id: str
    arguments: dict[str, Any]

    def __post_init__(self) -> None:
        if not valid_callback_id(self.request_id) or not valid_callback_id(self.tool_call_id):
            raise ValueError("Invalid callback identifier")
        if not isinstance(self.arguments, dict):
            raise ValueError("Tool arguments must be an object")


@dataclass
class ToolCallbackResult:
    """The public Tool Surface response with the original call identity."""

    request_id: str
    tool_call_id: str
    tool_name: str
    ok: bool
    result: Any = None
    result_text: str = ""
    error: Optional[dict[str, Any]] = None
    audit: dict[str, Any] = field(default_factory=dict)
    diagnostics: dict[str, Any] = field(default_factory=dict)
    contract_version: str = CONTRACT_VERSION

    @classmethod
    def failure(
        cls, request: ToolCallbackRequest, name: str, code: str, message: str, *, retriable: bool = False,
    ) -> "ToolCallbackResult":
        error = {"code": code, "message": message, "retriable": retriable, "details": {}}
        return cls(
            request_id=request.request_id,
            tool_call_id=request.tool_call_id,
            tool_name=name,
            ok=False,
            result_text=json.dumps(error, ensure_ascii=False),
            error=error,
        )
