from typing import Any, Dict, List
import httpx
from ..config import get_settings

# All 12 read-only business tools executed securely via Express /api/internal/tools/*
INVENTORY_TOOL_DEFINITIONS: List[Dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "getInventorySummary",
            "description": "Returns aggregate inventory metrics: total products, warehouses, available/reserved/damaged units, cost/retail value, low/out-of-stock counts.",
            "parameters": {"type": "object", "properties": {"warehouseId": {"type": "string"}}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getLowStockProducts",
            "description": "Lists products above 0 units but at or below their reorder point.",
            "parameters": {"type": "object", "properties": {"warehouseId": {"type": "string"}, "limit": {"type": "integer"}}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getOutOfStockProducts",
            "description": "Lists products with 0 available units.",
            "parameters": {"type": "object", "properties": {"warehouseId": {"type": "string"}, "limit": {"type": "integer"}}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getExpiringProducts",
            "description": "Lists expired or soon-to-expire products and value at risk.",
            "parameters": {"type": "object", "properties": {"daysAhead": {"type": "integer"}, "limit": {"type": "integer"}}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getTopSellingProducts",
            "description": "Returns fastest-selling products by units sold and revenue.",
            "parameters": {"type": "object", "properties": {"days": {"type": "integer"}, "limit": {"type": "integer"}}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getSlowMovingProducts",
            "description": "Finds products with low sales velocity and tied-up capital.",
            "parameters": {"type": "object", "properties": {"days": {"type": "integer"}, "limit": {"type": "integer"}}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getSalesAnalytics",
            "description": "Returns revenue, cost, gross profit, profit margin %, orders, and average order value.",
            "parameters": {"type": "object", "properties": {"days": {"type": "integer"}}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getSupplierDetails",
            "description": "Looks up supplier contact details, lead time days, payment terms, and minimum order value.",
            "parameters": {"type": "object", "properties": {"query": {"type": "string"}}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getPurchaseHistory",
            "description": "Retrieves recent purchase orders.",
            "parameters": {"type": "object", "properties": {"supplierId": {"type": "string"}, "limit": {"type": "integer"}}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getWarehouseInventory",
            "description": "Lists warehouses and their stock balances.",
            "parameters": {"type": "object", "properties": {"warehouseId": {"type": "string"}, "limit": {"type": "integer"}}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getProductDetails",
            "description": "Searches product details, pricing, supplier, and per-warehouse stock by name or SKU.",
            "parameters": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getInventoryTransactions",
            "description": "Retrieves recent immutable stock ledger movements.",
            "parameters": {"type": "object", "properties": {"transactionType": {"type": "string"}, "limit": {"type": "integer"}}},
        },
    },
]

TOOL_LABELS = {
    "searchBusinessDocuments": "Retrieving authorized business documents",
    "getInventorySummary": "Checking overall inventory summary",
    "getLowStockProducts": "Checking low stock products",
    "getOutOfStockProducts": "Checking out-of-stock products",
    "getExpiringProducts": "Scanning expiring inventory batches",
    "getTopSellingProducts": "Identifying top-selling products",
    "getSlowMovingProducts": "Finding slow-moving inventory",
    "getSalesAnalytics": "Analyzing sales performance",
    "getSupplierDetails": "Retrieving supplier details",
    "getPurchaseHistory": "Checking purchase order history",
    "getWarehouseInventory": "Checking warehouse stock breakdown",
    "getProductDetails": "Looking up product details",
    "getInventoryTransactions": "Reviewing recent stock movements",
}

RAG_SEARCH_TOOL_DEF = {
    "type": "function",
    "function": {
        "name": "searchBusinessDocuments",
        "description": "Searches uploaded company Knowledge Base documents (supplier agreements, contracts, policies, warranties, CSV catalogs) via hybrid vector + keyword RAG search.",
        "parameters": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Semantic search query"},
                "topK": {"type": "integer", "description": "Number of passages (default 5)"},
            },
            "required": ["query"],
        },
    },
}


_http_client: httpx.AsyncClient | None = None


def _get_http_client() -> httpx.AsyncClient:
    """Reuse persistent keep-alive connections to Express internal endpoints."""
    global _http_client
    if _http_client is None or _http_client.is_closed:
        _http_client = httpx.AsyncClient(
            timeout=15.0,
            limits=httpx.Limits(max_keepalive_connections=20, max_connections=40),
        )
    return _http_client


async def close_http_client() -> None:
    global _http_client
    if _http_client is not None and not _http_client.is_closed:
        await _http_client.aclose()
        _http_client = None


async def call_express_inventory_tool(
    tool_name: str,
    args: Dict[str, Any],
    business_id: str,
    user_id: str,
    role: str,
) -> Any:
    """Securely delegates read-only business tool execution to Express API."""
    settings = get_settings()
    safe_args = {k: v for k, v in (args or {}).items() if k != "businessId"}
    url = f"{settings.EXPRESS_INTERNAL_URL.rstrip('/')}/api/internal/tools/{tool_name}"
    client = _get_http_client()
    resp = await client.post(
        url,
        headers={
            "X-Service-Key": settings.AI_SERVICE_KEY,
            "X-Business-Id": business_id,
            "X-User-Id": user_id,
            "X-User-Role": role,
        },
        json={"args": safe_args},
    )
    if resp.status_code >= 400:
        detail = resp.json().get("error", {}).get("message", resp.text[:200])
        raise RuntimeError(detail)
    return resp.json().get("data", {}).get("output")
