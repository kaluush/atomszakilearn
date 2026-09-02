"""
Text generation provider routing.

ZakiLearn has one internal text-generation seam. Behind it there can be two
providers:

  platform  — the built-in Atoms AI balance (AIHubService)
  own       — the school's own Anthropic (Claude) key, read from ANTHROPIC_API_KEY

Modes:
  platform  — only the platform balance
  own       — only the school's own key
  fallback  — try the platform first, and use the own key when the platform
              fails (typically because the AI balance has run out)

The key is only ever read from the environment on the server. It is never
returned to the browser, never logged, and never stored in the database.
"""

import logging
import os
from typing import Any, Optional

from schemas.aihub import ChatMessage, GenTxtRequest
from services.aihub import AIHubService

try:
    from core.telemetry import observe_external_http
except Exception:  # noqa: BLE001 - optional across mixed template versions

    async def observe_external_http(operation):
        return await operation


logger = logging.getLogger(__name__)

ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"
ANTHROPIC_VERSION = "2023-06-01"
DEFAULT_OWN_MODEL = "claude-sonnet-4-5"
DEFAULT_MAX_TOKENS = 4096
REQUEST_TIMEOUT = 180.0

MODE_PLATFORM = "platform"
MODE_OWN = "own"
MODE_FALLBACK = "fallback"
VALID_MODES = (MODE_PLATFORM, MODE_OWN, MODE_FALLBACK)


class AiProviderError(RuntimeError):
    """A text generation attempt failed and the reason is safe to show."""


def own_key() -> Optional[str]:
    """The school's own Anthropic key, if one has been saved."""
    key = (os.environ.get("ANTHROPIC_API_KEY") or "").strip()
    return key or None


def own_model() -> str:
    """Which Claude model the own key should call."""
    return (os.environ.get("ANTHROPIC_MODEL") or "").strip() or DEFAULT_OWN_MODEL


def platform_configured() -> bool:
    """Whether the built-in platform AI is wired up at all."""
    return bool(
        (os.environ.get("APP_AI_BASE_URL") or "").strip() and (os.environ.get("APP_AI_KEY") or "").strip()
    )


def resolve_mode() -> str:
    """
    Which routing mode is active.

    An explicit AI_PROVIDER_MODE always wins. Otherwise: use the own key as a
    fallback when one exists, and the platform alone when it does not.
    """
    requested = (os.environ.get("AI_PROVIDER_MODE") or "").strip().lower()
    if requested in VALID_MODES:
        if requested in (MODE_OWN, MODE_FALLBACK) and not own_key():
            logger.warning("AI_PROVIDER_MODE=%s but ANTHROPIC_API_KEY is missing; using platform only.", requested)
            return MODE_PLATFORM
        return requested
    return MODE_FALLBACK if own_key() else MODE_PLATFORM


def provider_status() -> dict[str, Any]:
    """Non-secret description of the current routing, safe for the admin panel."""
    mode = resolve_mode()
    has_own = bool(own_key())
    if mode == MODE_OWN:
        active = "own"
    elif mode == MODE_FALLBACK:
        active = "platform_then_own"
    else:
        active = "platform"
    return {
        "mode": mode,
        "active": active,
        "platform_configured": platform_configured(),
        "own_key_configured": has_own,
        "own_provider": "anthropic" if has_own else None,
        "own_model": own_model() if has_own else None,
    }


def _split_messages(messages: list[ChatMessage]) -> tuple[str, list[dict[str, str]]]:
    """
    Anthropic keeps the system prompt outside the message list, so pull the
    system turns out and keep the rest in order.
    """
    system_parts: list[str] = []
    turns: list[dict[str, str]] = []
    for message in messages:
        content = message.content
        if not isinstance(content, str):
            # Multimodal content is not used by any ZakiLearn text flow.
            content = str(content)
        if message.role == "system":
            if content.strip():
                system_parts.append(content.strip())
            continue
        role = "assistant" if message.role == "assistant" else "user"
        turns.append({"role": role, "content": content})

    if not turns:
        # Anthropic requires at least one non-system turn.
        turns = [{"role": "user", "content": "\n\n".join(system_parts) or "Continue."}]
        system_parts = []

    return "\n\n".join(system_parts), turns


def _extract_text(payload: dict[str, Any]) -> str:
    """Pull the assistant text out of an Anthropic messages response."""
    blocks = payload.get("content")
    if not isinstance(blocks, list):
        return ""
    parts: list[str] = []
    for block in blocks:
        if isinstance(block, dict) and block.get("type") == "text":
            text = block.get("text")
            if isinstance(text, str) and text.strip():
                parts.append(text)
    return "\n".join(parts).strip()


def _readable_anthropic_error(status_code: int, body: str) -> str:
    """
    Translate an Anthropic failure into something a person can act on, keeping
    the wording close enough that the frontend can still classify it.
    """
    lowered = body.lower()
    if status_code in (401, 403) or "authentication" in lowered or "invalid x-api-key" in lowered:
        return "Your own Anthropic key was rejected. Check the key in settings, then try again."
    if status_code == 429 or "rate_limit" in lowered:
        return "Your own Anthropic key is rate limited right now. Wait a moment, then try again."
    if "credit balance is too low" in lowered or "insufficient" in lowered or "quota" in lowered:
        return "Your own Anthropic key has run out of credit balance. Top up the key, then try again."
    if status_code == 404 or "not_found_error" in lowered:
        return f"Anthropic does not recognise the model '{own_model()}'. Set ANTHROPIC_MODEL to a model your key can use."
    return f"Your own Anthropic key returned an error ({status_code})."


async def _generate_with_own_key(
    messages: list[ChatMessage],
    temperature: Optional[float],
    max_tokens: Optional[int],
) -> dict[str, Any]:
    """Call Anthropic directly with the school's own key."""
    key = own_key()
    if not key:
        raise AiProviderError("No Anthropic key is saved, so the school's own AI provider cannot be used.")

    import httpx

    system_prompt, turns = _split_messages(messages)
    model = own_model()
    body: dict[str, Any] = {
        "model": model,
        "max_tokens": max_tokens or DEFAULT_MAX_TOKENS,
        "messages": turns,
    }
    if system_prompt:
        body["system"] = system_prompt
    if temperature is not None:
        body["temperature"] = temperature

    try:
        async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT, trust_env=True) as http:
            response = await observe_external_http(
                http.post(
                    ANTHROPIC_URL,
                    json=body,
                    headers={
                        "x-api-key": key,
                        "anthropic-version": ANTHROPIC_VERSION,
                        "content-type": "application/json",
                    },
                )
            )
    except httpx.TimeoutException as exc:
        raise AiProviderError("Your own Anthropic key timed out. Try again.") from exc
    except httpx.HTTPError as exc:
        raise AiProviderError("Could not reach Anthropic with your own key. Try again.") from exc

    if response.status_code >= 400:
        # Never log the key; the body can still carry provider wording.
        logger.error("Anthropic request failed: status=%s", response.status_code)
        raise AiProviderError(_readable_anthropic_error(response.status_code, response.text or ""))

    try:
        payload = response.json()
    except ValueError as exc:
        raise AiProviderError("Anthropic returned a response that could not be read.") from exc

    content = _extract_text(payload)
    if not content:
        raise AiProviderError("Anthropic returned an empty response. Try again.")

    usage = payload.get("usage") if isinstance(payload.get("usage"), dict) else None
    return {
        "content": content,
        "model": payload.get("model") or model,
        "provider": "anthropic",
        "usage": usage,
    }


async def _generate_with_platform(
    messages: list[ChatMessage],
    model: str,
    temperature: Optional[float],
    max_tokens: Optional[int],
) -> dict[str, Any]:
    """Call the built-in platform AI balance."""
    if not platform_configured():
        raise AiProviderError("The platform AI service is not configured.")

    request = GenTxtRequest(
        messages=messages,
        model=model,
        stream=False,
        **({"temperature": temperature} if temperature is not None else {}),
        **({"max_tokens": max_tokens} if max_tokens is not None else {}),
    )
    response = await AIHubService().gentxt(request)
    content = (response.content or "").strip()
    if not content:
        raise AiProviderError("The platform AI returned an empty response. Try again.")
    return {
        "content": content,
        "model": response.model,
        "provider": "platform",
        "usage": response.usage,
    }


async def generate_text(
    messages: list[ChatMessage],
    model: str,
    temperature: Optional[float] = None,
    max_tokens: Optional[int] = None,
) -> dict[str, Any]:
    """
    Generate text through whichever provider the current mode selects.

    In fallback mode a platform failure is not fatal: the own key is tried next,
    and only if that also fails does the caller see an error. The returned
    payload always says which provider actually answered.
    """
    mode = resolve_mode()

    if mode == MODE_OWN:
        return await _generate_with_own_key(messages, temperature, max_tokens)

    if mode == MODE_PLATFORM:
        return await _generate_with_platform(messages, model, temperature, max_tokens)

    # fallback: platform first, then the school's own key.
    try:
        return await _generate_with_platform(messages, model, temperature, max_tokens)
    except Exception as platform_error:  # noqa: BLE001 - any platform failure may be recoverable
        logger.warning("Platform AI failed, falling back to the school's own key: %s", platform_error)
        try:
            result = await _generate_with_own_key(messages, temperature, max_tokens)
        except AiProviderError as own_error:
            raise AiProviderError(
                f"Both AI providers failed. Platform: {platform_error}. Your own key: {own_error}"
            ) from own_error
        result["fell_back_from"] = "platform"
        return result