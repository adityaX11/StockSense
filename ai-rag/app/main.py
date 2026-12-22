import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from .config import get_settings
from .db import close_mongo_client, get_database
from .ingestion.embeddings import _get_local_embedder
from .routers.rag_router import router as rag_router
from .tools.inventory_tools import close_http_client


async def _warmup():
    """Pre-warm MongoDB connection pool and local ONNX embedding model so the first query is instant."""
    settings = get_settings()
    try:
        await asyncio.to_thread(lambda: get_database().command("ping"))
    except Exception:
        pass
    if (settings.EMBEDDING_PROVIDER or "").lower() in ("local", "local_fastembed", "fastembed"):
        try:
            await asyncio.to_thread(_get_local_embedder, settings.EMBEDDING_MODEL)
        except Exception:
            pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    asyncio.create_task(_warmup())
    yield
    await close_http_client()
    close_mongo_client()


app = FastAPI(
    title="StockSense AI & RAG Service",
    description="FastAPI + LangChain + Groq + fastembed (all-MiniLM-L6-v2) + MongoDB Atlas Vector Search microservice.",
    version="2.1.0",
    lifespan=lifespan,
)


@app.get("/health")
async def health():
    return {"success": True, "service": "stocksense-ai-rag-fastapi", "status": "ok"}


app.include_router(rag_router)
