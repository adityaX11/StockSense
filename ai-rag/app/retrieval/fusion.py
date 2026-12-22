import math
from typing import Dict, List


def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def reciprocal_rank_fusion(
    vector_results: List[Dict],
    keyword_results: List[Dict],
    k: int = 60,
    vector_weight: float = 0.65,
    keyword_weight: float = 0.35,
    limit: int = 10,
) -> List[Dict]:
    fused: Dict[str, Dict] = {}
    for idx, item in enumerate(vector_results):
        key = item.get("chunkId") or f"{item['documentId']}:{item['chunkIndex']}"
        rank_score = vector_weight * (1.0 / (k + idx + 1))
        fused[key] = {
            **item,
            "vectorScore": item["score"],
            "keywordScore": 0.0,
            "rrfScore": rank_score,
            "retrievalSource": "vector",
        }
    for idx, item in enumerate(keyword_results):
        key = item.get("chunkId") or f"{item['documentId']}:{item['chunkIndex']}"
        rank_score = keyword_weight * (1.0 / (k + idx + 1))
        if key in fused:
            fused[key]["keywordScore"] = item["score"]
            fused[key]["rrfScore"] += rank_score
            fused[key]["retrievalSource"] = "hybrid"
        else:
            fused[key] = {
                **item,
                "vectorScore": 0.0,
                "keywordScore": item["score"],
                "rrfScore": rank_score,
                "retrievalSource": "keyword",
            }

    theoretical_max = (vector_weight + keyword_weight) * (1.0 / (k + 1))
    ranked = []
    for item in fused.values():
        norm_rrf = item["rrfScore"] / theoretical_max
        if item["vectorScore"] > 0:
            score = min(0.7 * item["vectorScore"] + 0.3 * norm_rrf, 1.0)
        else:
            score = min(norm_rrf, 0.9)
        item["score"] = round(score, 4)
        item["rrfScore"] = round(item["rrfScore"], 6)
        ranked.append(item)
    ranked.sort(key=lambda x: (x["rrfScore"], x["score"]), reverse=True)
    return ranked[:limit]
