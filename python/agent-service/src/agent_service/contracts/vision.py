"""Image generation request and response shared across service transports."""

from dataclasses import dataclass
from typing import Optional

from agent_service.contracts.completion import CONTRACT_VERSION
from agent_service.domain.generation.image import VISION_API_TIMEOUT


@dataclass
class VisionRequest:
    request_id: str
    prompt: str
    mime_type: str
    image_b64: str
    timeout: int = VISION_API_TIMEOUT
    max_tokens: int = 1024
    trace_id: Optional[str] = None
    task_id: Optional[str] = None
    business_ref: Optional[str] = None


@dataclass
class VisionResult:
    request_id: str
    text: str
    model: str
    contract_version: str = CONTRACT_VERSION
