import asyncio
from typing import Dict, List, Optional
from bson import ObjectId
from ..config import get_settings
from ..db import get_database
from ..ingestion.embeddings import generate_query_embedding
from .fusion import cosine_similarity, reciprocal_rank_fusion

COLLECTION = "DocumentChunks"


def _get_active_docs(business_id: str, document_ids: Optional[List[str]] = None):
    db = get_database()
    query: Dict = {"businessId": ObjectId(business_id), "status": "COMPLETED"}
    if document_ids:
        valid_ids = [ObjectId(i) for i in document_ids if ObjectId.is_valid(i)]
        if not valid_ids:
            return [], {}
        query["_id"] = {"$in": valid_ids}
    docs = list(db["documents"].find(query, {"_id": 1, "activeVersion": 1}))
    return [d["_id"] for d in docs], {str(d["_id"]): int(d.get("activeVersion", 1)) for d in docs}


def _vector_search(business_id: str, active_ids: List[ObjectId], version_map: Dict[str, int], query_vec: List[float], model: str, limit: int) -> List[Dict]:
    settings = get_settings()
    db = get_database()
    try:
        pipeline = [
            {
                "$vectorSearch": {
                    "index": settings.RAG_VECTOR_INDEX_NAME,
                    "path": "embedding",
                    "queryVector": query_vec,
                    "numCandidates": max(limit * 10, 50),
                    "limit": limit * 2,
                    "filter": {
                        "businessId": {"$eq": ObjectId(business_id)},
                        "documentId": {"$in": active_ids},
                        "embeddingModel": {"$eq": model},
                    },
                }
            },
            {
                "$project": {
                    "_id": 1,
                    "documentId": 1,
                    "content": 1,
                    "chunkIndex": 1,
                    "pageNumber": 1,
                    "metadata": 1,
                    "documentVersion": 1,
                    "score": {"$meta": "vectorSearchScore"},
                }
            },
        ]
        raw = list(db[COLLECTION].aggregate(pipeline))
        out = []
        for r in raw:
            if r.get("documentVersion") != version_map.get(str(r["documentId"]), 1):
                continue
            out.append(
                {
                    "chunkId": str(r["_id"]),
                    "documentId": str(r["documentId"]),
                    "fileName": (r.get("metadata") or {}).get("fileName", "Document"),
                    "content": r["content"],
                    "chunkIndex": r["chunkIndex"],
                    "pageNumber": r.get("pageNumber", 1),
                    "score": round(float(r.get("score", 0.0)), 4),
                    "retrievalSource": "vector",
                }
            )
        return out[:limit]
    except Exception:
        # Exact cosine fallback when Atlas Vector Search index is not provisioned yet
        chunks = list(
            db[COLLECTION]
            .find({"businessId": ObjectId(business_id), "documentId": {"$in": active_ids}, "embeddingModel": model})
            .limit(500)
        )
        scored = []
        for c in chunks:
            if c.get("documentVersion") != version_map.get(str(c["documentId"]), 1):
                continue
            scored.append(
                {
                    "chunkId": str(c["_id"]),
                    "documentId": str(c["documentId"]),
                    "fileName": (c.get("metadata") or {}).get("fileName", "Document"),
                    "content": c["content"],
                    "chunkIndex": c["chunkIndex"],
                    "pageNumber": c.get("pageNumber", 1),
                    "score": round(cosine_similarity(query_vec, c.get("embedding", [])), 4),
                    "retrievalSource": "vector_fallback",
                }
            )
        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[:limit]


def _keyword_search(business_id: str, active_ids: List[ObjectId], version_map: Dict[str, int], query: str, limit: int) -> List[Dict]:
    settings = get_settings()
    db = get_database()
    try:
        pipeline = [
            {
                "$search": {
                    "index": settings.RAG_SEARCH_INDEX_NAME,
                    "compound": {
                        "must": [
                            {
                                "text": {
                                    "query": query,
                                    "path": ["content", "metadata.fileName", "metadata.heading"],
                                    "fuzzy": {"maxEdits": 1, "prefixLength": 2},
                                }
                            }
                        ],
                        "filter": [
                            {"equals": {"path": "businessId", "value": ObjectId(business_id)}},
                            {"in": {"path": "documentId", "value": active_ids}},
                        ],
                    },
                }
            },
            {
                "$project": {
                    "_id": 1,
                    "documentId": 1,
                    "content": 1,
                    "chunkIndex": 1,
                    "pageNumber": 1,
                    "metadata": 1,
                    "documentVersion": 1,
                    "score": {"$meta": "searchScore"},
                }
            },
            {"$limit": limit * 2},
        ]
        raw = list(db[COLLECTION].aggregate(pipeline))
        return [
            {
                "chunkId": str(r["_id"]),
                "documentId": str(r["documentId"]),
                "fileName": (r.get("metadata") or {}).get("fileName", "Document"),
                "content": r["content"],
                "chunkIndex": r["chunkIndex"],
                "pageNumber": r.get("pageNumber", 1),
                "score": round(float(r.get("score", 0.0)), 4),
                "retrievalSource": "keyword",
            }
            for r in raw
            if r.get("documentVersion") == version_map.get(str(r["documentId"]), 1)
        ][:limit]
    except Exception:
        return []


async def retrieve_relevant_chunks(
    business_id: str,
    query: str,
    top_k: Optional[int] = None,
    document_ids: Optional[List[str]] = None,
    hybrid: bool = True,
    threshold: Optional[float] = None,
) -> Dict:
    settings = get_settings()
    resolved_k = max(1, min(int(top_k or settings.RAG_TOP_K), 20))
    rel_threshold = float(threshold if threshold is not None else settings.RAG_RELEVANCE_THRESHOLD)

    active_ids, version_map = _get_active_docs(business_id, document_ids)
    if not active_ids:
        return {
            "results": [],
            "meta": {"hybridUsed": hybrid, "threshold": rel_threshold, "returnedCount": 0, "embeddingModel": settings.EMBEDDING_MODEL},
        }

    query_vec, model = await generate_query_embedding(query)
    candidate_limit = max(resolved_k * 2, 10)

    # Execute Atlas Vector Search and Atlas Keyword Search concurrently
    if hybrid:
        vec_results, kw_results = await asyncio.gather(
            asyncio.to_thread(_vector_search, business_id, active_ids, version_map, query_vec, model, candidate_limit),
            asyncio.to_thread(_keyword_search, business_id, active_ids, version_map, query, candidate_limit),
        )
    else:
        vec_results = await asyncio.to_thread(
            _vector_search, business_id, active_ids, version_map, query_vec, model, candidate_limit
        )
        kw_results = []

    candidates = (
        reciprocal_rank_fusion(vec_results, kw_results, limit=candidate_limit)
        if hybrid and kw_results
        else vec_results
    )
    filtered = [c for c in candidates if c["score"] >= rel_threshold][:resolved_k]

    return {
        "results": filtered,
        "meta": {
            "embeddingModel": model,
            "hybridUsed": bool(hybrid),
            "threshold": rel_threshold,
            "totalCandidates": len(candidates),
            "returnedCount": len(filtered),
        },
    }
