"""Execute configured generation backends with the common fallback policy."""
from typing import Callable, Optional

from agent_service.contracts import GenerationBackend, GenerationError, GenerationErrorCode, GenerationResult
from agent_service.infrastructure.generation.litellm_completion import AllModelsFailedError


def generate_with_backend_fallback(
    get_backend: Callable[[str], GenerationBackend],
    backend_id: str,
    fallback_backend_id: Optional[str],
    prompt: str,
    generation_config: dict,
    *,
    system_prompt=None,
    stream=False,
    stream_progress_callback=None,
    response_validator=None,
    audit_context=None,
) -> GenerationResult:
    """Generate using the primary backend and its configured fallback."""
    try:
        result = get_backend(backend_id).generate(
            prompt,
            generation_config,
            system_prompt=system_prompt,
            stream=stream,
            stream_progress_callback=stream_progress_callback,
            response_validator=response_validator,
            audit_context=audit_context,
        )
    except GenerationError as exc:
        if not exc.fallbackable or not fallback_backend_id:
            raise
        try:
            fallback_backend = get_backend(fallback_backend_id)
        except GenerationError as fallback_exc:
            raise GenerationError(
                error_code=fallback_exc.error_code,
                stage="fallback",
                retryable=False,
                fallbackable=False,
                backend=fallback_backend_id,
                provider=fallback_exc.provider,
                details={
                    "primary_error": {
                        "error_code": exc.error_code.value,
                        "backend": exc.backend,
                        "provider": exc.provider,
                        "stage": exc.stage,
                        "details": exc.details,
                    },
                    "fallback_error": fallback_exc.details,
                },
            ) from fallback_exc
        try:
            result = fallback_backend.generate(
                prompt,
                generation_config,
                system_prompt=system_prompt,
                stream=stream,
                stream_progress_callback=stream_progress_callback,
                response_validator=response_validator,
                audit_context=audit_context,
            )
        except AllModelsFailedError:
            raise
        except GenerationError as fallback_exc:
            raise GenerationError(
                error_code=fallback_exc.error_code,
                stage="fallback",
                retryable=False,
                fallbackable=False,
                backend=fallback_backend_id,
                provider=fallback_exc.provider,
                details={
                    "reason": "fallback_backend_failed",
                    "primary_error": {
                        "error_code": exc.error_code.value,
                        "backend": exc.backend,
                        "provider": exc.provider,
                        "stage": exc.stage,
                        "details": exc.details,
                    },
                    "fallback_error": {
                        "error_code": fallback_exc.error_code.value,
                        "backend": fallback_exc.backend,
                        "provider": fallback_exc.provider,
                        "stage": fallback_exc.stage,
                        "details": fallback_exc.details,
                    },
                },
            ) from fallback_exc
        except Exception as fallback_exc:
            raise GenerationError(
                error_code=GenerationErrorCode.UNKNOWN_BACKEND_ERROR,
                stage="fallback",
                retryable=False,
                fallbackable=False,
                backend=fallback_backend_id,
                provider=fallback_backend_id,
                details={
                    "reason": "fallback_backend_failed",
                    "primary_error": {
                        "error_code": exc.error_code.value,
                        "backend": exc.backend,
                        "provider": exc.provider,
                        "stage": exc.stage,
                        "details": exc.details,
                    },
                    "fallback_error": str(fallback_exc),
                },
            ) from fallback_exc
    return result
