"""ASGI factory for the standalone model completion service."""

import os
from pathlib import Path

from dotenv import load_dotenv

from agent_service import (
    LLMToolAdapter,
    LitellmVisionAdapter,
    complete_vision,
    configure_usage_path_resolver,
    get_vision_api_keys,
    list_agent_model_deployments,
    resolve_vision_model,
)
from agent_service.contracts import VisionRequest, VisionResult
from agent_service.infrastructure.generation.text_runtime import TextGenerationRuntime
from agent_service.config.channel_config import parse_litellm_yaml
from agent_service.config.model_config import load_llm_model_config
from api.app import create_app


def build_app():
    """Load only the AI service's runtime configuration and construct its app."""
    env_path = Path(os.getenv("ENV_FILE") or ".env").expanduser().resolve()
    load_dotenv(env_path, override=False)
    token = os.getenv("AGENT_SERVICE_TOKEN", "")
    if not token.strip():
        raise ValueError("AGENT_SERVICE_TOKEN must be configured")
    # Runtime files belong beside this service's own configuration, not the host's.
    configure_usage_path_resolver(lambda value: env_path.parent / Path(value).expanduser())
    config = load_llm_model_config(
        lambda path: parse_litellm_yaml(path, path_resolver=lambda value: env_path.parent / Path(value).expanduser())
    )

    def vision_handler(request: VisionRequest) -> VisionResult:
        model = resolve_vision_model(config)
        text = complete_vision(
            config, model, get_vision_api_keys(model, config), request.image_b64, request.mime_type,
            request.prompt, LitellmVisionAdapter, timeout=request.timeout, max_tokens=request.max_tokens,
        )
        return VisionResult(request.request_id, text, model)

    return create_app(
        LLMToolAdapter(config), token, vision_handler=vision_handler,
        model_catalog=lambda: list_agent_model_deployments(config),
        text_runtime=TextGenerationRuntime(config),
    )
