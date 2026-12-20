"""URL validation used by host configuration."""

from typing import Tuple
from urllib.parse import urlparse

from agent_service import (
    canonical_ipv4_numeric_host as _canonical_ipv4_numeric_host,
    is_noncanonical_ipv4_numeric_host as _is_noncanonical_ipv4_numeric_host,
    normalize_hostname_for_security as _normalize_hostname_for_security,
    is_valid_llm_base_url as _is_valid_llm_base_url,
    is_safe_base_url as _is_safe_base_url,
    build_llm_models_url as _build_llm_models_url,
)


def _is_valid_url(value: str, allowed_schemes: Tuple[str, ...]) -> bool:
    """Return True when *value* looks like a valid absolute URL."""
    parsed = urlparse(value)
    return parsed.scheme in allowed_schemes and bool(parsed.netloc)
