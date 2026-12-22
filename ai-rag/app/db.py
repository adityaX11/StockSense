from typing import Optional
from pymongo import MongoClient
from pymongo.database import Database
from .config import get_settings

_client: Optional[MongoClient] = None


def get_mongo_client() -> MongoClient:
    global _client
    if _client is None:
        settings = get_settings()
        if not settings.MONGODB_URI:
            raise RuntimeError("MONGODB_URI is not configured in ai-rag/.env.")
        _client = MongoClient(settings.MONGODB_URI, serverSelectionTimeoutMS=8000)
    return _client


def get_database() -> Database:
    settings = get_settings()
    client = get_mongo_client()
    # Use DB from URI if present, else fallback to MONGODB_DB_NAME
    try:
        db = client.get_default_database()
        if db is not None:
            return db
    except Exception:
        pass
    return client[settings.MONGODB_DB_NAME]


def close_mongo_client() -> None:
    global _client
    if _client is not None:
        _client.close()
        _client = None
