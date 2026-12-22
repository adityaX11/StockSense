from typing import Any, Dict, List, Optional
from groq import Groq
from ..config import get_settings

_groq_client: Optional[Groq] = None


def get_groq_client() -> Groq:
    global _groq_client
    settings = get_settings()
    if not settings.GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY is not configured in ai-rag/.env.")
    if _groq_client is None:
        _groq_client = Groq(api_key=settings.GROQ_API_KEY, timeout=30.0)
    return _groq_client


def call_groq_chat(
    messages: List[Dict[str, Any]],
    tools: Optional[List[Dict[str, Any]]] = None,
    temperature: float = 0.15,
    max_tokens: int = 950,
) -> Dict[str, Any]:
    settings = get_settings()
    client = get_groq_client()
    kwargs: Dict[str, Any] = {
        "model": settings.GROQ_MODEL,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    # Minimize hidden reasoning overhead if using gpt-oss reasoning models
    if settings.GROQ_MODEL.startswith("openai/gpt-oss"):
        kwargs["reasoning_effort"] = "low"
    if tools:
        kwargs["tools"] = tools
        kwargs["tool_choice"] = "auto"

    resp = client.chat.completions.create(**kwargs)
    msg = resp.choices[0].message
    tool_calls = []
    if msg.tool_calls:
        for tc in msg.tool_calls:
            tool_calls.append(
                {
                    "id": tc.id,
                    "type": "function",
                    "function": {
                        "name": tc.function.name,
                        "arguments": tc.function.arguments or "{}",
                    },
                }
            )
    return {"content": msg.content or "", "tool_calls": tool_calls}
