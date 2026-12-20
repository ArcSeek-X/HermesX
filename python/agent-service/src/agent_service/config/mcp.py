"""Explicit connection configuration for external MCP servers."""
from __future__ import annotations

import math
import re
from dataclasses import dataclass, field
from typing import Literal
from urllib.parse import urlsplit


@dataclass(frozen=True)
class MCPServerConfig:
    name: str
    transport: Literal["http", "streamable_http", "sse", "stdio"] = "http"
    url: str | None = field(default=None, repr=False)
    headers: dict[str, str] = field(default_factory=dict, repr=False)
    command: str | None = None
    args: tuple[str, ...] = field(default_factory=tuple, repr=False)
    env: dict[str, str] = field(default_factory=dict, repr=False)
    cwd: str | None = None
    allow_stdio: bool = False
    allowed_commands: tuple[str, ...] = ()
    timeout_seconds: float = 30.0
    max_result_bytes: int = 256 * 1024

    def __post_init__(self) -> None:
        if not re.fullmatch(r"[A-Za-z0-9_-]+", self.name):
            raise ValueError("MCP server name must contain only letters, numbers, underscores or hyphens")
        if not math.isfinite(self.timeout_seconds) or self.timeout_seconds <= 0:
            raise ValueError("MCP timeout must be finite and positive")
        if self.max_result_bytes <= 0:
            raise ValueError("MCP result byte limit must be positive")

        if self.transport == "stdio":
            if not self.allow_stdio or not self.command or self.command not in self.allowed_commands:
                raise ValueError("MCP stdio requires explicit permission and an allowlisted command")
        elif self.transport in {"http", "streamable_http", "sse"}:
            parsed = urlsplit(self.url or "")
            if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username is not None:
                raise ValueError("MCP HTTP transport requires an HTTP(S) URL without embedded credentials")
        else:
            raise ValueError("Unsupported MCP transport")
