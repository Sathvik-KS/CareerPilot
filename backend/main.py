"""
FastAPI backend for CareerPilot — AI Resume & Career Coach using Google Gemini REST API.

Endpoints:
  GET  /health       - health check & available models
  GET  /models       - list supported Gemini models
  POST /chat         - non-streaming chat completion
  POST /chat/stream  - SSE streaming chat completion
"""

import json
import logging
import os
import sys
from pathlib import Path
from typing import AsyncIterator

_BACKEND_DIR = str(Path(__file__).resolve().parent)
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from starlette.concurrency import iterate_in_threadpool, run_in_threadpool

from gemini_client import GeminiAPIError, generate_reply, normalize_history, stream_reply
from prompts import build_system_instruction
from schemas import ChatRequest, ChatResponse, HealthResponse, ModelInfo

# ---------------------------------------------------------------------------
# Logging & environment
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("careerpilot")

ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
DEFAULT_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip().strip('"').strip("'")

AVAILABLE_MODELS: list[ModelInfo] = [
    ModelInfo(
        id="gemini-2.5-flash",
        label="Gemini 2.5 Flash",
        description="Fast, stable, high-availability default",
    ),
    ModelInfo(
        id="gemini-2.5-flash-lite",
        label="Gemini 2.5 Flash-Lite",
        description="Lightest & fastest responses",
    ),
    ModelInfo(
        id="gemini-2.5-pro",
        label="Gemini 2.5 Pro",
        description="Deepest reasoning & nuanced feedback",
    ),
    ModelInfo(
        id="gemini-3.5-flash-lite",
        label="Gemini 3.5 Flash-Lite",
        description="Lightweight 3.5 series",
    ),
]


def _is_key_configured() -> bool:
    return bool(GEMINI_API_KEY) and GEMINI_API_KEY != "PASTE_YOUR_GEMINI_API_KEY_HERE"


if not _is_key_configured():
    logger.warning(
        "GEMINI_API_KEY is not configured. Add your key to %s before calling /chat.",
        ENV_PATH,
    )

# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------
app = FastAPI(title="CareerPilot Backend", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _resolve_model(requested_model: str | None) -> str:
    model_name = (requested_model or DEFAULT_MODEL).strip()
    allowed = {m.id for m in AVAILABLE_MODELS} | {DEFAULT_MODEL}
    if model_name not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported model '{model_name}'.",
        )
    return model_name


def _require_api_key() -> str:
    if not _is_key_configured():
        raise HTTPException(
            status_code=500,
            detail="GEMINI_API_KEY is not configured. Paste your key into backend/.env.",
        )
    return GEMINI_API_KEY


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        api_key_configured=_is_key_configured(),
        default_model=DEFAULT_MODEL,
        available_models=AVAILABLE_MODELS,
    )


@app.get("/models", response_model=list[ModelInfo])
async def list_models() -> list[ModelInfo]:
    return AVAILABLE_MODELS


@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest) -> ChatResponse:
    api_key = _require_api_key()
    model_name = _resolve_model(req.model)
    system_instruction = build_system_instruction(req.mode, req.context)
    contents = normalize_history(req.history, req.message)

    try:
        reply = await run_in_threadpool(
            generate_reply,
            api_key=api_key,
            model=model_name,
            system_instruction=system_instruction,
            contents=contents,
            temperature=req.temperature,
            max_tokens=req.max_tokens,
        )
        return ChatResponse(reply=reply, model=model_name)
    except GeminiAPIError as exc:
        logger.warning("Gemini API error (%s): %s", exc.status_code, exc)
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Unexpected error in /chat: %s", exc)
        raise HTTPException(status_code=500, detail="Internal server error.") from exc


@app.post("/chat/stream")
async def chat_stream(req: ChatRequest) -> StreamingResponse:
    api_key = _require_api_key()
    model_name = _resolve_model(req.model)
    system_instruction = build_system_instruction(req.mode, req.context)
    contents = normalize_history(req.history, req.message)

    async def event_generator() -> AsyncIterator[str]:
        try:
            sync_iter = stream_reply(
                api_key=api_key,
                model=model_name,
                system_instruction=system_instruction,
                contents=contents,
                temperature=req.temperature,
                max_tokens=req.max_tokens,
            )
            async for chunk in iterate_in_threadpool(sync_iter):
                yield f"data: {json.dumps({'text': chunk})}\n\n"
            yield f"data: {json.dumps({'done': True, 'model': model_name})}\n\n"
        except GeminiAPIError as exc:
            logger.warning("Gemini stream error (%s): %s", exc.status_code, exc)
            yield f"data: {json.dumps({'error': str(exc)})}\n\n"
        except Exception as exc:
            logger.exception("Unexpected error in /chat/stream: %s", exc)
            yield f"data: {json.dumps({'error': 'Unexpected streaming error.'})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
