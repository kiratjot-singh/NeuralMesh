"""NVIDIA NIM chat client (OpenAI-compatible API)."""
import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from openai import APIConnectionError, APIStatusError, OpenAI

load_dotenv(Path(__file__).with_name(".env"))

_client = None


def _get_client():
    global _client
    if _client is None:
        api_key = os.getenv("NVIDIA_API_KEY")
        if not api_key:
            raise RuntimeError("NVIDIA_API_KEY is not set")
        _client = OpenAI(
            base_url=os.getenv("NIM_BASE_URL", "https://integrate.api.nvidia.com/v1"),
            api_key=api_key,
            timeout=180,
            max_retries=2,  # retries with backoff, including 429
        )
    return _client


def _create(model, messages, stream):
    """Try the requested model, then the fallback. Returns (response, model used)."""
    models = [model]
    # Set NIM_FALLBACK_MODEL=none when benchmarking a single model
    fallback = os.getenv("NIM_FALLBACK_MODEL", "nvidia/nemotron-3.5-lightning-30b-a3b")
    if fallback != "none" and fallback != model:
        models.append(fallback)

    for i, name in enumerate(models):
        try:
            response = _get_client().chat.completions.create(
                model=name, messages=messages, stream=stream, max_tokens=4096
            )
            return response, name
        except (APIConnectionError, APIStatusError) as error:
            status = getattr(error, "status_code", None)
            # Fall back on connection errors, missing/retired models, rate limits and server errors
            retryable = status is None or status in (404, 410, 429) or status >= 500
            if not retryable or i == len(models) - 1:
                raise
            logging.warning("NIM model %s failed, using fallback", name, exc_info=True)


def chat(model, messages, stream=False):
    response, used = _create(model, messages, stream)

    if stream:
        return (
            {"message": {"content": chunk.choices[0].delta.content or ""}, "model": used}
            for chunk in response
            if chunk.choices
        )

    usage = response.usage
    return {
        "model": used,
        "message": {"content": response.choices[0].message.content or ""},
        "prompt_eval_count": usage.prompt_tokens if usage else 0,
        "eval_count": usage.completion_tokens if usage else 0,
    }
