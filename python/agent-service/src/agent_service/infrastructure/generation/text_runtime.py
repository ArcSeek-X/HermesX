"""Service-owned text generation using the shared model and backend runtime."""
from typing import Optional

from agent_service.application.generation.catalog import (
    resolve_generation_backend_id,
    resolve_generation_fallback_backend_id,
)
from agent_service.contracts import GenerationError, GenerationErrorCode, GenerationResult
from agent_service.contracts.text import TextGenerationRequest
from agent_service.domain.generation.backend_identity import LOCAL_CLI_GENERATION_BACKEND_IDS, LITELLM_BACKEND_ID
from agent_service.infrastructure.generation.adapters.port_provider_cache import ProviderCacheAdapter
from agent_service.infrastructure.generation.adapters.port_runtime import GenerationRuntimeAdapter
from agent_service.infrastructure.generation.adapters.port_usage import GenerationUsageAdapter
from agent_service.infrastructure.generation.backend_factory import create_generation_backend
from agent_service.infrastructure.generation.backend_fallback import generate_with_backend_fallback
from agent_service.infrastructure.generation.litellm_completion import LiteLLMCompletionExecutor
from agent_service.infrastructure.generation.litellm_router import (
    get_hermes_config_error, get_mixed_hermes_route_error, initialize_litellm_router,
)
from agent_service.infrastructure.generation.litellm_runtime import LiteLLMRuntimeAdapter


class TextGenerationRuntime:
    """Own credentials, router, backend selection and provider telemetry on the AI service."""

    def __init__(self, config, *, llm_port=None):
        self.config = config
        llm_port = llm_port or LiteLLMRuntimeAdapter()
        self.router_state = initialize_litellm_router(config, llm_port)
        self.executor = LiteLLMCompletionExecutor(
            config=config,
            router=self.router_state.router,
            legacy_router_model_list=self.router_state.legacy_model_list,
            llm_port=llm_port,
            runtime_port=GenerationRuntimeAdapter(),
            usage_port=GenerationUsageAdapter(),
            cache_port=ProviderCacheAdapter(),
        )

    def _complete(self, prompt, generation_config, **kwargs):
        return self.executor.execute(prompt, generation_config, call_type="analysis", **kwargs)

    def get_backend(self, backend_id):
        return create_generation_backend(
            backend_id, config=self.config, litellm_completion_callable=self._complete,
        )

    def resolve_backends(self):
        return resolve_generation_backend_id(self.config), resolve_generation_fallback_backend_id(self.config)

    def _litellm_available(self):
        return self.router_state.router is not None or self.router_state.available

    def get_config_error(self, backend_id=None) -> Optional[GenerationError]:
        try:
            primary, fallback = self.resolve_backends()
            if backend_id is not None and backend_id not in {primary, fallback}:
                return GenerationError(GenerationErrorCode.BACKEND_NOT_CONFIGURED, "configuration", False, False, backend_id)
            selected = backend_id or primary
            error = get_hermes_config_error(self.config)
            if error is not None:
                return error
            for model in [self.config.litellm_model, *self.config.litellm_fallback_models]:
                error = get_mixed_hermes_route_error(self.config, model)
                if error is not None:
                    return error
            if selected in LOCAL_CLI_GENERATION_BACKEND_IDS:
                error = self.get_backend(selected).get_config_error()
                if error is None:
                    return None
                if backend_id is None and error.fallbackable and fallback == LITELLM_BACKEND_ID and self._litellm_available():
                    return None
                return error
            if not self._litellm_available():
                return GenerationError(GenerationErrorCode.BACKEND_NOT_CONFIGURED, "configuration", False, False, selected)
        except GenerationError as exc:
            return exc
        return None

    def configuration(self) -> dict:
        error = self.get_config_error()
        try:
            primary, fallback = self.resolve_backends()
        except GenerationError:
            primary, fallback = "", None
        return {
            "backend_id": primary,
            "fallback_backend_id": fallback,
            "model": self.config.litellm_model,
            "temperature": self.config.llm_temperature,
            "available": error is None,
            "error": error,
        }

    def generate(self, request: TextGenerationRequest, *, progress=None, validator=None) -> GenerationResult:
        error = self.get_config_error(request.backend_id)
        if error is not None:
            raise error
        backend_id, fallback = self.resolve_backends()
        if request.backend_id is not None:
            backend_id, fallback = request.backend_id, None
        return generate_with_backend_fallback(
            self.get_backend, backend_id, fallback, request.prompt, request.generation_config,
            system_prompt=request.system_prompt, stream=request.stream,
            stream_progress_callback=progress, response_validator=validator,
            audit_context=request.audit_context,
        )
