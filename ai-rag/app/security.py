import hmac
from fastapi import Header, HTTPException, status
from .config import get_settings


def verify_service_key(x_service_key: str = Header(default="")) -> str:
    """Constant-time verification of the shared Express <-> FastAPI service key."""
    expected = get_settings().AI_SERVICE_KEY
    if not expected or not x_service_key or not hmac.compare_digest(expected, x_service_key):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid internal service credentials.",
        )
    return x_service_key
