"""Provider configuration and image generation routing."""

import random
from typing import Any, Callable, Dict, List, Optional

from agent_service.domain.generation.hermes_rules import route_has_hermes
from agent_service.domain.generation.image import VISION_API_TIMEOUT


def resolve_vision_model(cfg: Any) -> str:
    """Determine the litellm model to use for vision."""
    # Prefer explicit vision model, then OPENAI_VISION_MODEL alias, then primary litellm model
    model = (cfg.vision_model or cfg.openai_vision_model or cfg.litellm_model or "").strip()
    if not model:
        # Fallback: infer from available keys
        if cfg.gemini_api_keys:
            model_name = cfg.gemini_model or "gemini-3.1-pro-preview"
            model = model_name if "/" in model_name else f"gemini/{model_name}"
        elif cfg.anthropic_api_keys:
            model = f"anthropic/{cfg.anthropic_model or 'claude-sonnet-4-6'}"
        elif cfg.openai_api_keys:
            model = f"openai/{cfg.openai_model or 'gpt-5.5'}"
        else:
            return ""
    return model


def get_vision_api_keys(model: str, cfg: Any) -> List[str]:
    """Return available API keys for the given litellm model."""
    if model.startswith("gemini/") or model.startswith("vertex_ai/"):
        return [k for k in cfg.gemini_api_keys if k and len(k) >= 8]
    if model.startswith("anthropic/"):
        return [k for k in cfg.anthropic_api_keys if k and len(k) >= 8]
    return [k for k in cfg.openai_api_keys if k and len(k) >= 8]


def complete_vision(
    cfg: Any, model: str, keys: List[str], image_b64: str, mime_type: str,
    prompt: str, completion_port_factory: Callable[[], Any], *, api_key: Optional[str] = None,
    timeout: int = VISION_API_TIMEOUT, max_tokens: int = 1024,
) -> str:
    """Submit a configured image request to the vision completion port."""
    if not model:
        raise ValueError("未配置 Vision API。请设置 LITELLM_MODEL 或相关 API Key。")
    if route_has_hermes(getattr(cfg, "llm_model_list", []) or [], model):
        raise ValueError("Hermes Vision 未验证：VISION_MODEL 不能选择包含 Hermes deployment 的 route。")

    if not keys:
        raise ValueError(f"No API key found for vision model {model}")
    key = api_key if api_key and api_key in keys else random.choice(keys)

    # api_base 与自定义 header 只对 OpenAI 兼容通道生效，判定留在用例层，适配器只负责发请求。
    api_base: Optional[str] = None
    extra_headers: Optional[Dict[str, str]] = None
    if not model.startswith("gemini/") and not model.startswith("anthropic/") and not model.startswith("vertex_ai/"):
        if cfg.openai_base_url:
            api_base = cfg.openai_base_url
        if cfg.openai_base_url and "aihubmix.com" in cfg.openai_base_url:
            extra_headers = {"APP-Code": "GPIJ3886"}

    return completion_port_factory().complete(
        model=model,
        api_key=key,
        mime_type=mime_type,
        image_b64=image_b64,
        prompt=prompt,
        timeout=timeout,
        max_tokens=max_tokens,
        api_base=api_base,
        extra_headers=extra_headers,
    )


