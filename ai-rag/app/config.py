from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    PORT: int = 8000
    ENVIRONMENT: str = "development"

    MONGODB_URI: str = ""
    MONGODB_DB_NAME: str = "stocksense"

    AI_SERVICE_KEY: str = "stocksense-dev-internal-service-key-32chars"
    EXPRESS_INTERNAL_URL: str = "http://localhost:5000"

    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "qwen/qwen3.8-27b"

    HUGGINGFACE_API_KEY: str = ""
    EMBEDDING_MODEL: str = "sentence-transformers/all-MiniLM-L6-v2"
    EMBEDDING_DIMENSIONS: int = 384
    EMBEDDING_PROVIDER: str = "local_fastembed"

    RAG_CHUNK_SIZE: int = 1000
    RAG_CHUNK_OVERLAP: int = 150
    RAG_TOP_K: int = 5
    RAG_RELEVANCE_THRESHOLD: float = 0.35
    RAG_VECTOR_INDEX_NAME: str = "document_chunks_vector_index"
    RAG_SEARCH_INDEX_NAME: str = "document_chunks_text_index"
    AI_HISTORY_WINDOW: int = 6


@lru_cache
def get_settings() -> Settings:
    return Settings()
