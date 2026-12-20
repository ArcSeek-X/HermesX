"""Per-request extra headers for provider calls made through the LiteLLM SDK.

Some callers run third-party code that calls ``litellm.completion`` directly while
the host must attach channel-scoped headers. The bridge installs one wrapper on the
SDK module and resolves headers from a context variable, so concurrent requests
never share routing state.
"""

from __future__ import annotations

import importlib
import threading
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any, Dict, Iterator, List, Optional, Tuple

_COMPLETION_ROUTES: ContextVar[Optional[Tuple[Dict[str, Any], ...]]] = ContextVar(
    "agent_service_completion_routes",
    default=None,
)
BRIDGE_ATTR = "_alphasift_litellm_completion_bridge"
_INSTALL_LOCK = threading.Lock()


def _text(value: Any) -> str:
    return str(value).strip() if value is not None else ""


def match_completion_headers(
    args: Tuple[Any, ...],
    kwargs: Dict[str, Any],
    routes: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Return the headers declared for the model/credential of one call."""
    model = _text(kwargs.get("model"))
    if not model and args:
        model = _text(args[0])
    if not model:
        return {}

    api_key = _text(kwargs.get("api_key"))
    api_base = _text(kwargs.get("api_base") or kwargs.get("base_url"))
    for route in routes:
        if model not in set(route.get("models") or []):
            continue
        route_api_key = _text(route.get("api_key"))
        if route_api_key and api_key and route_api_key != api_key:
            continue
        route_api_base = _text(route.get("api_base"))
        if route_api_base and api_base and route_api_base != api_base:
            continue
        headers = route.get("extra_headers")
        return dict(headers) if isinstance(headers, dict) else {}
    return {}


@contextmanager
def completion_headers(routes: List[Dict[str, Any]]) -> Iterator[None]:
    """Attach ``routes`` headers to SDK completion calls made inside the block."""
    normalized = [route.copy() for route in routes if isinstance(route, dict)]
    if not normalized:
        yield
        return

    try:
        module = importlib.import_module("litellm")
    except Exception:
        yield
        return

    completion = getattr(module, "completion", None)
    if not callable(completion):
        yield
        return

    if not getattr(completion, BRIDGE_ATTR, False):
        original = completion

        def completion_with_headers(*args: Any, **kwargs: Any) -> Any:
            """Forward the call with headers resolved for this request."""
            active = _COMPLETION_ROUTES.get()
            if active:
                headers = match_completion_headers(args, kwargs, list(active))
                if headers:
                    existing = kwargs.get("extra_headers")
                    if isinstance(existing, dict):
                        merged = dict(headers)
                        merged.update(existing)
                        kwargs = dict(kwargs)
                        kwargs["extra_headers"] = merged
                    elif existing in (None, ""):
                        kwargs = dict(kwargs)
                        kwargs["extra_headers"] = dict(headers)
            return original(*args, **kwargs)

        setattr(completion_with_headers, BRIDGE_ATTR, True)
        setattr(completion_with_headers, "_agent_service_completion_original", original)
        completion_with_headers.__name__ = "completion_with_headers"
        with _INSTALL_LOCK:
            if not getattr(getattr(module, "completion", None), BRIDGE_ATTR, False):
                setattr(module, "completion", completion_with_headers)

    token = _COMPLETION_ROUTES.set(tuple(normalized))
    try:
        yield
    finally:
        _COMPLETION_ROUTES.reset(token)
