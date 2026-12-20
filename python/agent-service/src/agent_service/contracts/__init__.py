"""Public contracts shared by local and remote AI runtimes."""

from agent_service.contracts.agent import AgentLLMPort, LLMResponse, StageFailureReason, ToolCall
from agent_service.contracts.completion import CONTRACT_VERSION, CompletionRequest, CompletionResult
from agent_service.contracts.events import stream_event
from agent_service.contracts.generation import (
    GenerationBackend,
    GenerationCapabilities,
    GenerationError,
    GenerationErrorCode,
    GenerationResult,
)
from agent_service.contracts.text import TextGenerationRequest, TextValidationResult
from agent_service.contracts.tool_callback import (
    MAX_CALLBACK_BODY_BYTES,
    ToolCallbackRequest,
    ToolCallbackResult,
    valid_callback_id,
    valid_tool_name,
)
from agent_service.contracts.vision import VisionRequest, VisionResult

__all__ = [
    "AgentLLMPort",
    "CONTRACT_VERSION",
    "CompletionRequest",
    "CompletionResult",
    "StageFailureReason",
    "stream_event",
    "LLMResponse",
    "ToolCall",
    "GenerationBackend",
    "GenerationCapabilities",
    "GenerationError",
    "GenerationErrorCode",
    "GenerationResult",
    "VisionRequest",
    "VisionResult",
    "TextGenerationRequest",
    "TextValidationResult",
    "MAX_CALLBACK_BODY_BYTES",
    "ToolCallbackRequest",
    "ToolCallbackResult",
    "valid_callback_id",
    "valid_tool_name",
]
