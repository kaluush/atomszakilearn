"""
The single internal text-generation endpoint used by the whole frontend.

The frontend never talks to a provider directly and never sees a key. It posts
messages here, and this router decides whether the platform AI balance or the
school's own Anthropic key answers.
"""

import logging
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from dependencies.auth import get_current_user
from schemas.aihub import ChatMessage
from schemas.auth import UserResponse
from services.ai_provider import AiProviderError, generate_text, provider_status

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/ai", tags=["ai"])


class TextRequest(BaseModel):
    """One text generation request from the frontend."""

    messages: list[ChatMessage] = Field(..., min_length=1)
    model: str = "gpt-5.5"
    temperature: Optional[float] = None
    max_tokens: Optional[int] = None


class TextResponse(BaseModel):
    """The generated text plus which provider answered."""

    content: str
    model: str
    provider: str
    fell_back_from: Optional[str] = None
    usage: Optional[dict[str, Any]] = None


class ProviderStatusResponse(BaseModel):
    """Non-secret routing status for the executive panel."""

    mode: str
    active: str
    platform_configured: bool
    own_key_configured: bool
    own_provider: Optional[str] = None
    own_model: Optional[str] = None


@router.get("/provider", response_model=ProviderStatusResponse)
async def read_provider_status(
    current_user: UserResponse = Depends(get_current_user),
) -> ProviderStatusResponse:
    """Report which providers are available and which one is in use."""
    return ProviderStatusResponse(**provider_status())


@router.post("/gentxt", response_model=TextResponse)
async def generate(
    data: TextRequest,
    current_user: UserResponse = Depends(get_current_user),
) -> TextResponse:
    """Generate text through the active provider."""
    try:
        result = await generate_text(
            messages=data.messages,
            model=data.model,
            temperature=data.temperature,
            max_tokens=data.max_tokens,
        )
    except AiProviderError as exc:
        # Already worded for a person; the frontend adds audience-specific advice.
        logger.error("Text generation failed: %s", exc)
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001 - surface a readable reason, never a bare 500
        logger.error("Text generation failed unexpectedly: %s", exc, exc_info=True)
        raise HTTPException(status_code=502, detail=str(exc) or "Text generation failed.") from exc

    return TextResponse(
        content=result["content"],
        model=result.get("model") or data.model,
        provider=result.get("provider") or "platform",
        fell_back_from=result.get("fell_back_from"),
        usage=result.get("usage"),
    )