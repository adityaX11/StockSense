import asyncio
from typing import List, Optional, Tuple
import httpx
import numpy as np
from ..config import get_settings

BATCH_SIZE = 16
MAX_RETRIES = 3

_local_model = None


def _get_local_embedder(model_name: str):
    """Lazy-load lightweight ONNX sentence-transformers/all-MiniLM-L6-v2 model via fastembed."""
    global _local_model
    if _local_model is None:
        from fastembed import TextEmbedding

        _local_model = TextEmbedding(model_name=model_name)
    return _local_model


def _embed_local_sync(texts: List[str], model_name: str) -> Tuple[List[List[float]], str, int]:
    model = _get_local_embedder(model_name)
    clean_texts = [(t or "").strip() or " " for t in texts]
    vectors = [vec.tolist() for vec in model.embed(clean_texts)]
    dims = len(vectors[0]) if vectors else 0
    return vectors, model_name, dims


def _normalize_output(raw) -> List[List[float]]:
    if not isinstance(raw, list) or len(raw) == 0:
        raise ValueError("Empty embedding output received from Hugging Face.")
    if isinstance(raw[0], (int, float)):
        return [[float(x) for x in raw]]
    if isinstance(raw[0], list) and raw[0] and isinstance(raw[0][0], (int, float)):
        return [[float(x) for x in vec] for vec in raw]
    if isinstance(raw[0], list) and raw[0] and isinstance(raw[0][0], list):
        pooled = []
        for token_matrix in raw:
            arr = np.array(token_matrix, dtype=np.float32)
            pooled.append(arr.mean(axis=0).tolist())
        return pooled
    raise ValueError("Unexpected embedding tensor shape from Hugging Face API.")


async def _call_hf_router(texts: List[str], api_key: str, model: str) -> List[List[float]]:
    """Call the active Hugging Face Inference Router endpoint (old api-inference DNS is retired)."""
    url = f"https://router.huggingface.co/hf-inference/models/{model}/pipeline/feature-extraction"
    last_error = None
    async with httpx.AsyncClient(timeout=60.0) as client:
        for attempt in range(MAX_RETRIES):
            try:
                resp = await client.post(
                    url,
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json={"inputs": texts, "options": {"wait_for_model": True, "use_cache": True}},
                )
                if resp.status_code == 402:
                    raise RuntimeError(
                        "Hugging Face Inference Router requires billing credits (HTTP 402). "
                        "Switch EMBEDDING_PROVIDER=local_fastembed in ai-rag/.env to run all-MiniLM-L6-v2 locally for free."
                    )
                if resp.status_code in (429, 503):
                    retry_after = float(resp.headers.get("retry-after", 0) or 0)
                    delay = retry_after if retry_after > 0 else min(2 ** attempt, 10)
                    last_error = RuntimeError(f"Hugging Face Router HTTP {resp.status_code}")
                    await asyncio.sleep(delay)
                    continue
                if resp.status_code >= 400:
                    raise RuntimeError(f"Hugging Face Router error {resp.status_code}: {resp.text[:240]}")
                return _normalize_output(resp.json())
            except RuntimeError as exc:
                if "HTTP 402" in str(exc) or "error 4" in str(exc):
                    raise
                last_error = exc
                if attempt < MAX_RETRIES - 1:
                    await asyncio.sleep(min(2 ** attempt, 8))
            except Exception as exc:
                last_error = exc
                if attempt < MAX_RETRIES - 1:
                    await asyncio.sleep(min(2 ** attempt, 8))
    raise RuntimeError(f"Hugging Face embedding failed after {MAX_RETRIES} retries: {last_error}")


async def generate_embeddings_batch(texts: List[str]) -> Tuple[List[List[float]], str, int]:
    """
    Generate real 384-dim embeddings using sentence-transformers/all-MiniLM-L6-v2.
    - local_fastembed (default): runs the exact model locally via ONNX (free, fast, no card required).
    - huggingface_api: calls Hugging Face Router API (requires HF Inference credits).
    Never fabricates fake vectors.
    """
    settings = get_settings()
    model = settings.EMBEDDING_MODEL
    if not texts:
        return [], model, settings.EMBEDDING_DIMENSIONS

    provider = (settings.EMBEDDING_PROVIDER or "local_fastembed").lower().strip()

    if provider in ("local", "local_fastembed", "fastembed"):
        vectors, used_model, dims = await asyncio.to_thread(_embed_local_sync, texts, model)
    else:
        if not settings.HUGGINGFACE_API_KEY:
            raise RuntimeError("HUGGINGFACE_API_KEY is not configured in ai-rag/.env.")
        vectors = []
        for i in range(0, len(texts), BATCH_SIZE):
            batch = [(t or "").strip() or " " for t in texts[i : i + BATCH_SIZE]]
            batch_vecs = await _call_hf_router(batch, settings.HUGGINGFACE_API_KEY, model)
            if len(batch_vecs) != len(batch):
                raise RuntimeError(f"Embedding count mismatch: expected {len(batch)}, got {len(batch_vecs)}")
            vectors.extend(batch_vecs)
        used_model = model
        dims = len(vectors[0]) if vectors else 0

    if settings.EMBEDDING_DIMENSIONS and dims != settings.EMBEDDING_DIMENSIONS:
        raise RuntimeError(
            f"Embedding dimension mismatch for {used_model}: expected {settings.EMBEDDING_DIMENSIONS}, got {dims}."
        )
    return vectors, used_model, dims


async def generate_query_embedding(query: str) -> Tuple[List[float], str]:
    vecs, model, _ = await generate_embeddings_batch([query])
    return vecs[0], model
