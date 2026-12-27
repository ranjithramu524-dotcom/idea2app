import json
from typing import Any, Dict, Optional, Tuple
import httpx

from app.core.config import settings
from app.core.logging_config import logger
from app.core.security import decrypt_secret


def resolve_llm_config(user=None) -> Tuple[Optional[str], str, str, str]:
    """Return (api_key, base_url, model, mode_label)."""
    if user is not None and getattr(user, "encrypted_llm_key", None):
        user_key = decrypt_secret(user.encrypted_llm_key)
        if user_key:
            base_url = getattr(user, "llm_base_url", None) or settings.OPENAI_BASE_URL
            model = getattr(user, "preferred_llm_model", None) or settings.OPENAI_MODEL
            return user_key, base_url.rstrip("/"), model, f"live_llm:{model}"

    if settings.llm_configured:
        return (
            settings.OPENAI_API_KEY,
            settings.OPENAI_BASE_URL.rstrip("/"),
            settings.OPENAI_MODEL,
            f"live_llm:{settings.OPENAI_MODEL}",
        )

    return None, settings.OPENAI_BASE_URL.rstrip("/"), settings.OPENAI_MODEL, "demo_mode"


async def call_llm_json(
    system_prompt: str,
    user_prompt: str,
    user=None,
    temperature: float = 0.2,
) -> Tuple[Optional[Dict[str, Any]], str, Optional[str]]:
    """
    Attempt a structured JSON completion from the configured OpenAI-compatible LLM.
    Returns (parsed_json_or_none, mode_label, error_or_none).
    """
    api_key, base_url, model, mode_label = resolve_llm_config(user)
    if not api_key:
        return None, "demo_mode", None

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "temperature": temperature,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(f"{base_url}/chat/completions", headers=headers, json=payload)
            if resp.status_code != 200:
                err_msg = f"LLM provider returned HTTP {resp.status_code}: {resp.text[:240]}"
                logger.warning(err_msg)
                return None, "demo_mode_fallback", err_msg
            data = resp.json()
            content = data["choices"][0]["message"]["content"]
            parsed = json.loads(content)
            return parsed, mode_label, None
    except Exception as exc:
        logger.warning("LLM call failed, falling back to deterministic engine: %s", exc)
        return None, "demo_mode_fallback", str(exc)


async def call_llm_vision_json(
    system_prompt: str,
    user_prompt: str,
    image_data_urls: list,
    user=None,
    temperature: float = 0.2,
) -> Tuple[Optional[Dict[str, Any]], str, Optional[str]]:
    """
    Attempt a structured JSON vision completion using an OpenAI-compatible multimodal endpoint.
    Returns (parsed_json_or_none, mode_label, error_or_none).
    """
    api_key, base_url, model, mode_label = resolve_llm_config(user)
    if not api_key:
        return None, "demo_vision_mode", None

    content_blocks = [{"type": "text", "text": user_prompt}]
    for url in image_data_urls[:3]:
        if isinstance(url, str) and url.startswith("data:image/"):
            content_blocks.append({"type": "image_url", "image_url": {"url": url}})

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "temperature": temperature,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": content_blocks},
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=55.0) as client:
            resp = await client.post(f"{base_url}/chat/completions", headers=headers, json=payload)
            if resp.status_code != 200:
                err_msg = f"Vision LLM returned HTTP {resp.status_code}: {resp.text[:240]}"
                logger.warning(err_msg)
                return None, "demo_vision_fallback", err_msg
            data = resp.json()
            content = data["choices"][0]["message"]["content"]
            parsed = json.loads(content)
            return parsed, f"vision:{model}", None
    except Exception as exc:
        logger.warning("Vision LLM call failed, falling back to local analyzer: %s", exc)
        return None, "demo_vision_fallback", str(exc)
