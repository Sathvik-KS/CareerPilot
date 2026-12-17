"""Gemini REST API client (zero native gRPC/cygrpc dependencies)."""

import json
import logging
from typing import Iterator
import requests

from schemas import MessageIn

logger = logging.getLogger(__name__)

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
REQUEST_TIMEOUT_SECONDS = 90


class GeminiAPIError(Exception):
    """Raised when the Gemini API returns an error or invalid response."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.status_code = status_code


def normalize_history(
    history: list[MessageIn], current_message: str
) -> list[dict]:
    """
    Convert frontend chat history into valid Gemini `contents` turns.

    - Skips `system` and empty messages.
    - Maps `assistant` -> `model`, `user` -> `user`.
    - Drops any leading `model` turn (e.g. a welcome message) because Gemini
      expects conversations to begin with a `user` turn.
    - Merges consecutive turns from the same role.
    """
    turns: list[dict] = []

    for msg in history:
        text = msg.content.strip()
        if not text or msg.role == "system":
            continue

        gemini_role = "model" if msg.role == "assistant" else "user"
        if not turns and gemini_role == "model":
            continue

        if turns and turns[-1]["role"] == gemini_role:
            turns[-1]["parts"][0]["text"] += f"\n\n{text}"
        else:
            turns.append({"role": gemini_role, "parts": [{"text": text}]})

    current = current_message.strip()
    if turns and turns[-1]["role"] == "user":
        turns[-1]["parts"][0]["text"] += f"\n\n{current}"
    else:
        turns.append({"role": "user", "parts": [{"text": current}]})

    return turns


def _build_payload(
    contents: list[dict],
    system_instruction: str,
    temperature: float,
    max_tokens: int,
) -> dict:
    return {
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": contents,
        "generationConfig": {
            "temperature": temperature,
            "topP": 0.9,
            "maxOutputTokens": max_tokens,
        },
    }


def _extract_error_message(response: requests.Response) -> str:
    try:
        data = response.json()
        err = data.get("error", {})
        msg = err.get("message") or response.text
    except ValueError:
        msg = response.text or f"HTTP {response.status_code}"

    lower = msg.lower()
    if response.status_code in (401, 403) or "api_key" in lower or "api key" in lower:
        return "Invalid or unauthorized Gemini API key. Check GEMINI_API_KEY in backend/.env."
    if response.status_code == 404 or "not found" in lower:
        return f"Gemini model not available: {msg}"
    if response.status_code == 429 or "quota" in lower or "rate limit" in lower:
        return "Gemini API rate limit or quota exceeded. Please wait a moment and try again."
    if response.status_code == 503 or "high demand" in lower or "overloaded" in lower:
        return "This Gemini model is currently experiencing high demand. Try switching to Gemini 2.5 Flash or Flash-Lite in Settings."
    return msg


def _extract_text_from_candidate(data: dict) -> str:
    candidates = data.get("candidates") or []
    if not candidates:
        prompt_feedback = data.get("promptFeedback") or {}
        block_reason = prompt_feedback.get("blockReason")
        if block_reason:
            raise GeminiAPIError(
                f"Response blocked by safety filter ({block_reason}).",
                status_code=400,
            )
        return ""

    first = candidates[0]
    content = first.get("content") or {}
    parts = content.get("parts") or []
    text = "".join(part.get("text", "") for part in parts)
    if not text:
        finish_reason = first.get("finishReason")
        if finish_reason in ("SAFETY", "RECITATION", "PROHIBITED_CONTENT", "BLOCKLIST"):
            raise GeminiAPIError(
                f"Response stopped by Gemini ({finish_reason}).",
                status_code=400,
            )
    if first.get("finishReason") == "MAX_TOKENS" and text:
        text += "\n\n*[Response reached max output tokens — ask \"continue\" or increase Max Output Tokens in Settings.]*"
    return text


def generate_reply(
    *,
    api_key: str,
    model: str,
    system_instruction: str,
    contents: list[dict],
    temperature: float,
    max_tokens: int,
) -> str:
    """Call Gemini generateContent synchronously (run via threadpool in async routes)."""
    url = f"{GEMINI_API_BASE}/{model}:generateContent"
    payload = _build_payload(contents, system_instruction, temperature, max_tokens)

    try:
        res = requests.post(
            url,
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": api_key,
            },
            json=payload,
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
    except requests.Timeout as exc:
        raise GeminiAPIError("Gemini API request timed out.", status_code=504) from exc
    except requests.RequestException as exc:
        raise GeminiAPIError(f"Network error calling Gemini API: {exc}", status_code=502) from exc

    if not res.ok:
        raise GeminiAPIError(_extract_error_message(res), status_code=res.status_code)

    data = res.json()
    text = _extract_text_from_candidate(data)
    return text or "I'm sorry, I couldn't generate a response. Please try rephrasing."


def stream_reply(
    *,
    api_key: str,
    model: str,
    system_instruction: str,
    contents: list[dict],
    temperature: float,
    max_tokens: int,
) -> Iterator[str]:
    """Yield text chunks from Gemini streamGenerateContent SSE endpoint."""
    url = f"{GEMINI_API_BASE}/{model}:streamGenerateContent"
    payload = _build_payload(contents, system_instruction, temperature, max_tokens)

    try:
        with requests.post(
            url,
            params={"alt": "sse"},
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": api_key,
            },
            json=payload,
            stream=True,
            timeout=REQUEST_TIMEOUT_SECONDS,
        ) as res:
            if not res.ok:
                raise GeminiAPIError(_extract_error_message(res), status_code=res.status_code)

            for raw_line in res.iter_lines(decode_unicode=True):
                if not raw_line:
                    continue
                if not raw_line.startswith("data:"):
                    continue

                json_str = raw_line[5:].strip()
                if not json_str or json_str == "[DONE]":
                    continue

                try:
                    chunk = json.loads(json_str)
                except json.JSONDecodeError:
                    continue

                text = _extract_text_from_candidate(chunk)
                if text:
                    yield text
    except GeminiAPIError:
        raise
    except requests.Timeout as exc:
        raise GeminiAPIError("Gemini API stream timed out.", status_code=504) from exc
    except requests.RequestException as exc:
        raise GeminiAPIError(f"Network error streaming from Gemini API: {exc}", status_code=502) from exc
