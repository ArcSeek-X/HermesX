"""Private reverse callback route; grants are registered only by the Python host."""

import json
from dataclasses import asdict

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from agent_service.contracts import MAX_CALLBACK_BODY_BYTES, ToolCallbackRequest

router = APIRouter(include_in_schema=False)


@router.post("/internal/agent/tools/{name}/execute")
async def execute_tool_callback(name: str, request: Request) -> JSONResponse:
    # Limit the body before parsing, and never echo validation input (which may
    # contain provider credentials or other untrusted values).
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > MAX_CALLBACK_BODY_BYTES:
            return JSONResponse({"error": "callback_body_too_large"}, status_code=413)
        raw.extend(chunk)
    try:
        data = json.loads(raw)
        if not isinstance(data, dict):
            raise ValueError("Callback body must be an object")
        call = ToolCallbackRequest(**data)
    except (ValueError, TypeError, RecursionError):
        return JSONResponse({"error": "invalid_callback_request"}, status_code=422)

    status, result = await run_in_threadpool(request.app.state.tool_callbacks.execute, name, call)
    return JSONResponse(asdict(result), status_code=status, headers={"Cache-Control": "no-store"})
