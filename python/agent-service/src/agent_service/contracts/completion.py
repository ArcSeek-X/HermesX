"""Wire contract for model completion over the service boundary."""

from dataclasses import dataclass, field
from typing import Any, Optional

from agent_service.contracts.agent import LLMResponse, ToolCall

CONTRACT_VERSION = "1"


@dataclass
class CompletionRequest:
    """Model input and correlation identifiers, with no provider credentials."""

    request_id: str
    messages: list[dict[str, Any]]
    tools: Optional[list[dict[str, Any]]] = None
    provider: Optional[str] = None
    temperature: Optional[float] = None
    max_tokens: Optional[int] = None
    timeout: Optional[float] = None
    trace_id: Optional[str] = None
    task_id: Optional[str] = None
    business_ref: Optional[str] = None


@dataclass
class CompletionResult:
    """Serializable completion response, excluding the raw provider SDK object."""

    request_id: str
    content: Optional[str]
    tool_calls: list[ToolCall] = field(default_factory=list)
    reasoning_content: Optional[str] = None
    provider_blocks: list[dict[str, Any]] = field(default_factory=list)
    usage: dict[str, Any] = field(default_factory=dict)
    provider: str = ""
    model: str = ""
    contract_version: str = CONTRACT_VERSION

    @classmethod
    def from_response(cls, request_id: str, response: LLMResponse) -> "CompletionResult":
        return cls(
            request_id=request_id, content=response.content, tool_calls=response.tool_calls,
            reasoning_content=response.reasoning_content, provider_blocks=response.provider_blocks,
            usage=response.usage, provider=response.provider, model=response.model,
        )

    def to_response(self) -> LLMResponse:
        return LLMResponse(
            content=self.content, tool_calls=self.tool_calls, reasoning_content=self.reasoning_content,
            provider_blocks=self.provider_blocks, usage=self.usage, provider=self.provider, model=self.model,
        )
