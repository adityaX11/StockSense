from datetime import datetime, timezone
from typing import Dict, List
from bson import ObjectId
from pymongo import UpdateOne
from ..db import get_database

COLLECTION = "DocumentChunks"


def store_document_chunks(
    chunks: List[Dict],
    embeddings: List[List[float]],
    embedding_model: str,
) -> int:
    if len(chunks) != len(embeddings):
        raise ValueError("Chunks and embeddings length mismatch.")
    if not chunks:
        return 0

    db = get_database()
    now = datetime.now(timezone.utc)
    ops = []
    for chunk, vec in zip(chunks, embeddings):
        ops.append(
            UpdateOne(
                {"idempotencyKey": chunk["idempotencyKey"]},
                {
                    "$setOnInsert": {
                        "businessId": ObjectId(chunk["businessId"]),
                        "documentId": ObjectId(chunk["documentId"]),
                        "content": chunk["content"],
                        "embedding": vec,
                        "chunkIndex": chunk["chunkIndex"],
                        "pageNumber": chunk["pageNumber"],
                        "metadata": chunk["metadata"],
                        "embeddingModel": embedding_model,
                        "chunkingVersion": chunk["chunkingVersion"],
                        "documentVersion": chunk["documentVersion"],
                        "idempotencyKey": chunk["idempotencyKey"],
                        "createdAt": now,
                    }
                },
                upsert=True,
            )
        )
    result = db[COLLECTION].bulk_write(ops, ordered=False)
    return (result.upserted_count or 0) + (result.matched_count or 0)


def count_chunks(business_id: str, document_id: str, document_version: int) -> int:
    db = get_database()
    return db[COLLECTION].count_documents(
        {
            "businessId": ObjectId(business_id),
            "documentId": ObjectId(document_id),
            "documentVersion": int(document_version),
        }
    )


def delete_old_versions(business_id: str, document_id: str, keep_version: int) -> int:
    db = get_database()
    res = db[COLLECTION].delete_many(
        {
            "businessId": ObjectId(business_id),
            "documentId": ObjectId(document_id),
            "documentVersion": {"$ne": int(keep_version)},
        }
    )
    return res.deleted_count


def delete_all_document_chunks(business_id: str, document_id: str) -> int:
    db = get_database()
    res = db[COLLECTION].delete_many(
        {
            "businessId": ObjectId(business_id),
            "documentId": ObjectId(document_id),
        }
    )
    return res.deleted_count
