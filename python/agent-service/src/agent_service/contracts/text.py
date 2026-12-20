"""Wire request for text generation with optional caller-side validation."""

from dataclasses import dataclass, field
from typing import Any, Optional


@dataclass
class TextGenerationRequest:
    request_id: str
    prompt: str
    system_prompt: str
    generation_config: dict[str, Any] = field(default_factory=dict)
    stream: bool = False
    validate_response: bool = False
    audit_context: Optional[dict[str, Any]] = None
    backend_id: Optional[str] = None


@dataclass
class TextValidationResult:
    candidate_id: str
    accepted: bool
