import asyncio
import html
import os
import re
import time
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/api/kids/quran", tags=["kids-quran"])

UMMAH_API_BASE = "https://ummahapi.com/api"


def _unwrap(payload: dict[str, Any]) -> dict[str, Any]:
    data = payload.get("data")
    return data if isinstance(data, dict) else payload


async def _fetch_chapter_ummah(chapter_number: int) -> list[dict[str, Any]]:
    async with httpx.AsyncClient(timeout=30.0) as client:
        surah_response, words_response = await __import__("asyncio").gather(
            client.get(
                f"{UMMAH_API_BASE}/quran/surah/{chapter_number}",
                params={"script": "uthmani", "translation": "sahih_international"},
            ),
            client.get(f"{UMMAH_API_BASE}/quran/words/{chapter_number}"),
        )

    if surah_response.status_code >= 400 or words_response.status_code >= 400:
        raise HTTPException(status_code=502, detail="UmmahAPI is temporarily unavailable.")

    surah_root = _unwrap(surah_response.json())
    word_root = _unwrap(words_response.json())

    raw_verses = surah_root.get("ayahs") or surah_root.get("verses") or []
    raw_word_verses = word_root.get("verses") or []

    words_by_ayah: dict[int, list[dict[str, str]]] = {}
    for word_verse in raw_word_verses:
        ayah_number = word_verse.get("ayah") or word_verse.get("ayah_number") or word_verse.get("verse")
        try:
            ayah_number = int(ayah_number)
        except (TypeError, ValueError):
            continue

        parsed_words: list[dict[str, str]] = []
        for word in word_verse.get("words") or []:
            if word.get("type") not in (None, "word"):
                continue
            arabic = str(word.get("arabic") or word.get("text") or "").strip()
            if not arabic:
                continue
            transliteration = word.get("transliteration") or ""
            if isinstance(transliteration, dict):
                transliteration = transliteration.get("text") or ""
            translation = word.get("translation") or word.get("meaning") or ""
            if isinstance(translation, dict):
                translation = translation.get("text") or translation.get("english") or ""
            parsed_words.append(
                {
                    "arabic": arabic,
                    "simple_arabic": re.sub(r"[\u064B-\u065F\u0670\u06D6-\u06ED]", "", arabic),
                    "translation": str(translation).strip(),
                    "transliteration": str(transliteration).strip(),
                }
            )
        words_by_ayah[ayah_number] = parsed_words

    verses: list[dict[str, Any]] = []
    for index, verse in enumerate(raw_verses, start=1):
        number = verse.get("ayah") or verse.get("numberInSurah") or verse.get("verse_number") or verse.get("number") or index
        try:
            number = int(number)
        except (TypeError, ValueError):
            number = index

        arabic = str(
            verse.get("arabic")
            or verse.get("text")
            or verse.get("text_uthmani")
            or ""
        ).strip()
        translation = verse.get("translation")
        if isinstance(translation, dict):
            translation = translation.get("text") or translation.get("english") or ""
        if not translation:
            translations = verse.get("translations")
            if isinstance(translations, dict):
                translation = translations.get("sahih_international") or translations.get("en") or ""
            elif isinstance(translations, list) and translations:
                first = translations[0]
                translation = first.get("text", "") if isinstance(first, dict) else str(first)

        words = words_by_ayah.get(number) or _tokenize_arabic(arabic)
        verses.append(
            {
                "chapter_number": chapter_number,
                "verse_key": str(verse.get("reference") or f"{chapter_number}:{number}"),
                "verse_number": number,
                "arabic": arabic,
                "translation": _plain_text(str(translation or "")),
                "words": words,
            }
        )

    if not verses:
        raise HTTPException(status_code=502, detail="UmmahAPI returned incomplete Quran data.")

    return verses


_TOKEN_CACHE: dict[str, Any] = {"token": None, "expires_at": 0.0}


def _environment() -> str:
    value = os.getenv("QF_ENV", "prelive").strip().lower()
    return value if value in {"prelive", "production"} else "prelive"


def _endpoints() -> tuple[str, str]:
    if _environment() == "production":
        return "https://oauth2.quran.foundation", "https://apis.quran.foundation"
    return "https://prelive-oauth2.quran.foundation", "https://apis-prelive.quran.foundation"


def _credentials() -> tuple[str, str]:
    client_id = os.getenv("QF_CLIENT_ID", "").strip()
    client_secret = os.getenv("QF_CLIENT_SECRET", "").strip()
    if not client_id or not client_secret:
        raise HTTPException(
            status_code=503,
            detail="Quran Foundation API is not connected yet. Add QF_CLIENT_ID and QF_CLIENT_SECRET on the server.",
        )
    return client_id, client_secret


async def _access_token(force_refresh: bool = False) -> str:
    now = time.time()
    if not force_refresh and _TOKEN_CACHE["token"] and now < _TOKEN_CACHE["expires_at"]:
        return str(_TOKEN_CACHE["token"])

    client_id, client_secret = _credentials()
    auth_base, _ = _endpoints()

    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await client.post(
            f"{auth_base}/oauth2/token",
            auth=httpx.BasicAuth(client_id, client_secret),
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            data={"grant_type": "client_credentials", "scope": "content"},
        )

    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="Unable to authenticate with Quran Foundation.")

    payload = response.json()
    token = payload.get("access_token")
    if not token:
        raise HTTPException(status_code=502, detail="Quran Foundation did not return an access token.")

    expires_in = int(payload.get("expires_in", 3600))
    _TOKEN_CACHE["token"] = token
    _TOKEN_CACHE["expires_at"] = now + max(60, expires_in - 60)
    return str(token)


async def _content_get(path: str, params: dict[str, Any]) -> dict[str, Any]:
    client_id, _ = _credentials()
    _, api_base = _endpoints()

    for attempt in range(2):
        token = await _access_token(force_refresh=attempt == 1)
        async with httpx.AsyncClient(timeout=25.0) as client:
            response = await client.get(
                f"{api_base}/content/api/v4{path}",
                params=params,
                headers={"x-auth-token": token, "x-client-id": client_id},
            )
        if response.status_code == 401 and attempt == 0:
            continue
        if response.status_code >= 400:
            raise HTTPException(
                status_code=502,
                detail=f"Quran Foundation request failed with status {response.status_code}.",
            )
        return response.json()

    raise HTTPException(status_code=502, detail="Unable to reach Quran Foundation.")


def _plain_text(value: str | None) -> str:
    if not value:
        return ""
    return html.unescape(re.sub(r"<[^>]+>", "", value)).strip()


@router.get("/status")
async def quran_status():
    qf_configured = bool(os.getenv("QF_CLIENT_ID", "").strip() and os.getenv("QF_CLIENT_SECRET", "").strip())
    return {
        "configured": True,
        "primary": "UmmahAPI",
        "primary_requires_key": False,
        "quran_foundation_configured": qf_configured,
        "quran_foundation_environment": _environment(),
        "translation": "Saheeh International",
    }


def _tokenize_arabic(text: str) -> list[dict[str, str]]:
    cleaned = re.sub(r"[۞۩﴿﴾٠-٩0-9]", " ", text or "")
    pieces = [part.strip("،؛؟.,:!()[]{}") for part in cleaned.split()]
    return [
        {
            "arabic": part,
            "simple_arabic": re.sub(r"[\u064B-\u065F\u0670\u06D6-\u06ED]", "", part),
            "translation": "",
            "transliteration": "",
        }
        for part in pieces
        if part
    ]


async def _fetch_chapter_fallback(chapter_number: int) -> list[dict[str, Any]]:
    url = f"https://api.alquran.cloud/v1/surah/{chapter_number}/editions/quran-uthmani,en.sahih"
    async with httpx.AsyncClient(timeout=25.0) as client:
        response = await client.get(url)
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="Fallback Quran source is temporarily unavailable.")

    payload = response.json()
    editions = payload.get("data") or []
    if len(editions) < 2:
        raise HTTPException(status_code=502, detail="Fallback Quran source returned incomplete data.")

    arabic = next((item for item in editions if (item.get("edition") or {}).get("identifier") == "quran-uthmani"), editions[0])
    english = next((item for item in editions if (item.get("edition") or {}).get("identifier") == "en.sahih"), editions[-1])
    english_by_number = {ayah.get("numberInSurah"): ayah.get("text", "") for ayah in english.get("ayahs", [])}

    verses: list[dict[str, Any]] = []
    for ayah in arabic.get("ayahs", []):
        number = ayah.get("numberInSurah")
        text = ayah.get("text", "")
        verses.append(
            {
                "chapter_number": chapter_number,
                "verse_key": f"{chapter_number}:{number}",
                "verse_number": number,
                "arabic": text,
                "translation": english_by_number.get(number, ""),
                "words": _tokenize_arabic(text),
            }
        )
    return verses


async def _fetch_chapter_quran_foundation(chapter_number: int) -> list[dict[str, Any]]:
    all_verses: list[dict[str, Any]] = []
    page = 1
    while page <= 20:
        payload = await _content_get(
            f"/verses/by_chapter/{chapter_number}",
            {
                "language": "en",
                "words": "true",
                "translations": "131",
                "fields": "text_uthmani",
                "word_fields": "text_uthmani,text_imlaei",
                "page": page,
                "per_page": 50,
            },
        )
        all_verses.extend(payload.get("verses", []))
        pagination = payload.get("pagination") or {}
        next_page = pagination.get("next_page")
        if not next_page:
            break
        page = int(next_page)

    verses: list[dict[str, Any]] = []
    for verse in all_verses:
        translations = verse.get("translations") or []
        translation = _plain_text(translations[0].get("text")) if translations else ""
        words = []
        for word in verse.get("words") or []:
            if word.get("char_type_name") != "word":
                continue
            words.append(
                {
                    "arabic": word.get("text_uthmani") or word.get("text_imlaei") or "",
                    "simple_arabic": word.get("text_imlaei") or word.get("text_uthmani") or "",
                    "translation": ((word.get("translation") or {}).get("text") or "").strip(),
                    "transliteration": ((word.get("transliteration") or {}).get("text") or "").strip(),
                }
            )
        verses.append(
            {
                "chapter_number": chapter_number,
                "verse_key": verse.get("verse_key"),
                "verse_number": verse.get("verse_number"),
                "arabic": verse.get("text_uthmani") or "",
                "translation": translation,
                "words": words,
            }
        )
    if not verses:
        raise HTTPException(status_code=502, detail="Quran Foundation returned incomplete Quran data.")
    return verses


async def _fetch_chapter(chapter_number: int) -> tuple[list[dict[str, Any]], str, str]:
    # Primary: UmmahAPI. It is keyless and includes full-Quran word-by-word meanings.
    try:
        verses = await _fetch_chapter_ummah(chapter_number)
        return verses, "Saheeh International", "UmmahAPI"
    except Exception:
        pass

    # Secondary: Quran Foundation, whenever its credentials are available.
    configured = bool(os.getenv("QF_CLIENT_ID", "").strip() and os.getenv("QF_CLIENT_SECRET", "").strip())
    if configured:
        try:
            verses = await _fetch_chapter_quran_foundation(chapter_number)
            return verses, "Dr. Mustafa Khattab, The Clear Quran", "Quran Foundation Content API"
        except Exception:
            pass

    # Last-resort continuity source: full Arabic + verse translation, but no word glosses.
    verses = await _fetch_chapter_fallback(chapter_number)
    return verses, "Saheeh International", "Al Quran Cloud fallback"


@router.get("/chapter/{chapter_number}")
async def quran_chapter(chapter_number: int):
    if chapter_number < 1 or chapter_number > 114:
        raise HTTPException(status_code=400, detail="Chapter number must be between 1 and 114.")

    verses, translation, source = await _fetch_chapter(chapter_number)
    return {
        "chapter_number": chapter_number,
        "chapter_start": chapter_number,
        "chapter_end": chapter_number,
        "translation": translation,
        "source": source,
        "word_meanings_available": source in {"UmmahAPI", "Quran Foundation Content API"},
        "verses": verses,
    }


@router.get("/range/{chapter_start}/{chapter_end}")
async def quran_range(chapter_start: int, chapter_end: int):
    if chapter_start < 1 or chapter_start > 114 or chapter_end < 1 or chapter_end > 114:
        raise HTTPException(status_code=400, detail="Surah numbers must be between 1 and 114.")
    if chapter_start > chapter_end:
        raise HTTPException(status_code=400, detail="The first Surah must come before the last Surah.")
    if chapter_end - chapter_start > 9:
        raise HTTPException(status_code=400, detail="Choose at most 10 Surahs at a time for this family version.")

    verses: list[dict[str, Any]] = []
    translation = ""
    source = ""
    word_meanings_available = True
    results = await asyncio.gather(
        *[_fetch_chapter(chapter_number) for chapter_number in range(chapter_start, chapter_end + 1)]
    )
    for chapter_verses, chapter_translation, chapter_source in results:
        verses.extend(chapter_verses)
        translation = chapter_translation
        source = chapter_source
        if chapter_source not in {"UmmahAPI", "Quran Foundation Content API"}:
            word_meanings_available = False

    return {
        "chapter_start": chapter_start,
        "chapter_end": chapter_end,
        "translation": translation,
        "source": source,
        "word_meanings_available": word_meanings_available,
        "verses": verses,
    }
