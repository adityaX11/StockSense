from datetime import datetime, timezone
from typing import Dict, List, Optional
from bson import ObjectId
from ..config import get_settings
from ..db import get_database

COLLECTION = "aiconversations"


def get_or_create_conversation(
    business_id: str,
    user_id: str,
    conversation_id: Optional[str],
    mode: str,
    first_message: str,
) -> Dict:
    db = get_database()
    if conversation_id and ObjectId.is_valid(conversation_id):
        existing = db[COLLECTION].find_one(
            {
                "_id": ObjectId(conversation_id),
                "businessId": ObjectId(business_id),
                "userId": ObjectId(user_id),
            }
        )
        if existing:
            return existing

    title = (first_message.strip()[:56] + ("..." if len(first_message.strip()) > 56 else "")) or "New Conversation"
    now = datetime.now(timezone.utc)
    doc = {
        "businessId": ObjectId(business_id),
        "userId": ObjectId(user_id),
        "title": title,
        "mode": mode,
        "messages": [],
        "createdAt": now,
        "updatedAt": now,
    }
    res = db[COLLECTION].insert_one(doc)
    doc["_id"] = res.inserted_id
    return doc


def get_windowed_history(conversation: Dict) -> List[Dict]:
    window = max(2, int(get_settings().AI_HISTORY_WINDOW))
    msgs = conversation.get("messages", [])[-window:]
    return [{"role": m.get("role", "user"), "content": str(m.get("content", ""))[:2000]} for m in msgs]


def append_conversation_turn(
    conversation_id: ObjectId,
    business_id: str,
    user_id: str,
    mode: str,
    user_message: str,
    assistant_message: str,
    sources: List[Dict],
    tool_calls: List[Dict],
    recommendations: List[str],
    insufficient_context: bool = False,
) -> None:
    db = get_database()
    now = datetime.now(timezone.utc)
    db[COLLECTION].update_one(
        {
            "_id": conversation_id,
            "businessId": ObjectId(business_id),
            "userId": ObjectId(user_id),
        },
        {
            "$set": {"mode": mode, "updatedAt": now},
            "$push": {
                "messages": {
                    "$each": [
                        {
                            "role": "user",
                            "content": user_message,
                            "mode": mode,
                            "sources": [],
                            "toolCalls": [],
                            "recommendations": [],
                            "insufficientContext": False,
                            "timestamp": now,
                        },
                        {
                            "role": "assistant",
                            "content": assistant_message,
                            "mode": mode,
                            "sources": sources,
                            "toolCalls": tool_calls,
                            "recommendations": recommendations,
                            "insufficientContext": insufficient_context,
                            "timestamp": now,
                        },
                    ]
                }
            },
        },
    )
