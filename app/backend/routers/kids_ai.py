import re
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from schemas.aihub import ChatMessage
from services.ai_provider import AiProviderError, generate_text

router = APIRouter(prefix="/api/kids/ai", tags=["kids-ai"])

ALLOWED_CHILDREN = {"Salman", "Siham", "Suhaib", "Samir", "Sudais", "Mohamed", "Hamza"}
ALLOWED_AREAS = {"quran", "dua", "history", "seerah"}

SYSTEM_PROMPT = """You are Zaki, a warm learning guide for children.

Your job is to explain only the lesson text provided by ZakiLearn.

Rules:
- Use very simple English suitable for children.
- Keep the response short: about 80-140 words.
- Never invent Qur'an verses, Arabic text, hadith, dates, events, or religious rulings.
- If the lesson is Qur'an, never create or rewrite the Qur'an translation. Explain the provided verified translation only.
- If the provided material is not enough to answer safely, say: "Let's stay with what this lesson teaches."
- Do not ask for personal information.
- End with one tiny check question the child can answer mentally.
- Be encouraging without excessive praise.
"""


class ExplainRequest(BaseModel):
    child: str = Field(..., min_length=2, max_length=40)
    area: Literal["quran", "dua", "history", "seerah"]
    title: str = Field(..., min_length=1, max_length=180)
    source_text: str = Field(..., min_length=1, max_length=5000)


class ExplainResponse(BaseModel):
    explanation: str
    provider: str
    model: str


def _clean(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


@router.get("/status")
async def kids_ai_status():
    # Do not expose keys or provider details here.
    from services.ai_provider import own_key, platform_configured

    return {"configured": bool(own_key() or platform_configured())}


@router.post("/explain", response_model=ExplainResponse)
async def explain_lesson(data: ExplainRequest) -> ExplainResponse:
    if data.child not in ALLOWED_CHILDREN:
        raise HTTPException(status_code=400, detail="Unknown child profile.")
    if data.area not in ALLOWED_AREAS:
        raise HTTPException(status_code=400, detail="Unknown learning area.")

    source = _clean(data.source_text)
    title = _clean(data.title)
    prompt = (
        f"Child: {data.child}\n"
        f"Learning area: {data.area}\n"
        f"Lesson title: {title}\n\n"
        "Approved lesson material:\n"
        f"{source}\n\n"
        "Explain this lesson simply. Do not add facts that are not supported by the approved material."
    )

    try:
        result = await generate_text(
            messages=[
                ChatMessage(role="system", content=SYSTEM_PROMPT),
                ChatMessage(role="user", content=prompt),
            ],
            model="claude-sonnet-4-5",
            temperature=0.2,
            max_tokens=450,
        )
    except AiProviderError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail="The learning helper is temporarily unavailable.") from exc

    return ExplainResponse(
        explanation=(result.get("content") or "").strip(),
        provider=result.get("provider") or "ai",
        model=result.get("model") or "unknown",
    )
