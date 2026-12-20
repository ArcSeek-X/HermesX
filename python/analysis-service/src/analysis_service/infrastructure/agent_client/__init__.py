"""Adapters for communicating with the reusable AI runtime."""

import os
from typing import Optional

from analysis_service.infrastructure.agent_client.remote_completion import RemoteAgentLLMClient


def build_remote_client() -> Optional[RemoteAgentLLMClient]:
    """Read the explicit transport configuration shared by the host adapters."""
    mode = os.getenv("AGENT_SERVICE_MODE", "local").strip().lower()
    if mode == "local":
        return None
    if mode != "remote":
        raise ValueError("AGENT_SERVICE_MODE must be local or remote")
    return RemoteAgentLLMClient(
        os.getenv("AGENT_SERVICE_URL", ""),
        os.getenv("AGENT_SERVICE_TOKEN", ""),
    )


__all__ = ["RemoteAgentLLMClient", "build_remote_client"]
