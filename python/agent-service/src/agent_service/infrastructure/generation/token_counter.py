"""Model token estimation with a deterministic fallback."""

import logging
import math
from typing import Any

from agent_service.config.llm_channels import get_effective_agent_primary_model

logger = logging.getLogger(__name__)


def estimate_text_tokens(text: str, config: Any) -> int:
    """Estimate tokens deterministically enough for compression decisions."""
    normalized_text = text or ""
    try:
        import litellm  # type: ignore

        model = get_effective_agent_primary_model(config)
        count = litellm.token_counter(model=model, text=normalized_text)
        return max(0, int(count or 0))
    except Exception as exc:
        logger.debug("Token counter failed; using character heuristic: %s", exc)
        return int(math.ceil(len(normalized_text) / 3))


