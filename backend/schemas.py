"""Pydantic schemas for the CareerPilot FastAPI backend."""

import re
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator

_MODEL_ID_RE = re.compile(r"^[a-zA-Z0-9._-]+$")

ChatMode = Literal[
    "resume-review",
    "interview-prep",
    "cover-letter",
    "career-advice",
]


class MessageIn(BaseModel):
    role: Literal["user", "assistant", "system"] = Field(
        ..., description="Message sender role"
    )
    content: str = Field(..., description="Message text")


class ChatContext(BaseModel):
    resume: str = Field(default="", description="Candidate resume text")
    job_description: str = Field(default="", description="Target job description text")


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, description="Current user message")
    model: Optional[str] = Field(
        default=None, description="Gemini model ID (defaults to GEMINI_MODEL env)"
    )
    temperature: float = Field(
        default=0.4, ge=0.0, le=1.0, description="Sampling temperature"
    )
    max_tokens: int = Field(
        default=4096, ge=128, le=8192, description="Maximum output tokens"
    )
    mode: ChatMode = Field(
        default="resume-review",
        description="Career coaching mode",
    )
    context: Optional[ChatContext] = Field(
        default=None,
        description="Optional resume and job description context",
    )
    history: list[MessageIn] = Field(
        default_factory=list, description="Previous conversation messages"
    )

    @field_validator("message")
    @classmethod
    def _validate_message(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Message cannot be empty or whitespace only.")
        return stripped

    @field_validator("model")
    @classmethod
    def _validate_model(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        if not _MODEL_ID_RE.match(cleaned):
            raise ValueError("Invalid model identifier.")
        return cleaned


class ChatResponse(BaseModel):
    reply: str
    model: str


class ModelInfo(BaseModel):
    id: str
    label: str
    description: str


class HealthResponse(BaseModel):
    status: str
    api_key_configured: bool
    default_model: str
    available_models: list[ModelInfo]
