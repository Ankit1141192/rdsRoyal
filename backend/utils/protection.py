"""FastAPI route protection helpers (rate limit, token bucket, body limit, client info) via ironkit."""

from __future__ import annotations

from fastapi import HTTPException, Request, status
from fastapi.responses import JSONResponse
from ironkit import kit
from ironkit.aio import kit as aio_kit
from starlette.middleware.base import BaseHTTPMiddleware
from Sync.body import _parse_size

from utils.ironkit_store import get_ironkit_store


def get_client_info(request: Request | None = None) -> dict:
    """Extract client IP, User-Agent, browser, OS, and device using ironkit."""
    info = kit.info(request=request)
    if request is not None and not info.get("ip"):
        peer_ip = getattr(getattr(request, "client", None), "host", None)
        if peer_ip:
            info["ip"] = peer_ip
    return info


def rate_limit_guard(scope: str, max_requests: int = 120, window: int = 60):
    """FastAPI dependency enforcing sliding/fixed window rate limits via ironkit."""

    def _dependency(request: Request) -> dict:
        info = get_client_info(request)
        ip = info.get("ip") or "unknown"
        res = kit.rate_limit(
            f"{scope}:{ip}",
            max_requests=max_requests,
            window=window,
            store=get_ironkit_store(),
        )
        if not res.get("allowed", True):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Rate limit exceeded. Retry after {res.get('retry_after', 1)}s.",
                headers={"Retry-After": str(res.get("retry_after", 1))},
            )
        return res

    return _dependency


class IronkitBodyLimitMiddleware(BaseHTTPMiddleware):
    """Enforce ironkit body size limits before FastAPI/Pydantic parses large request bodies."""

    def __init__(self, app, default_limit: str = "2MB", route_limits: dict[str, str] | None = None):
        super().__init__(app)
        self.default_bytes = _parse_size(default_limit)
        self.route_limits = [(prefix, _parse_size(sz)) for prefix, sz in (route_limits or {}).items()]

    def _limit_for_path(self, path: str) -> int:
        for prefix, limit_bytes in self.route_limits:
            if path.startswith(prefix):
                return limit_bytes
        return self.default_bytes

    async def dispatch(self, request: Request, call_next):
        max_bytes = self._limit_for_path(request.url.path)
        cl = request.headers.get("content-length")
        if cl is not None:
            s = cl.strip()
            if not s.isascii() or not s.isdigit():
                return JSONResponse({"status": False, "error": "invalid_content_length", "code": 400}, status_code=400)
            if int(s) > max_bytes:
                return JSONResponse({"status": False, "error": "payload_too_large", "code": 413}, status_code=413)
        return await call_next(request)


def token_bucket_guard(scope: str, capacity: int = 30, refill_rate: float | str = "10/S", tokens: int = 1):
    """FastAPI async dependency enforcing Token Bucket rate limiting via ironkit."""

    async def _dependency(request: Request) -> dict:
        info = get_client_info(request)
        ip = info.get("ip") or "unknown"
        res = await aio_kit.bucket(
            f"{scope}:{ip}",
            capacity=capacity,
            refill_rate=refill_rate,
            tokens=tokens,
            store=get_ironkit_store(),
        )
        if not res.get("allowed", True):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many requests. Retry after {res.get('retry_after', 1)}s.",
                headers={"Retry-After": str(res.get("retry_after", 1))},
            )
        return res

    return _dependency


class IronkitBodyLimitMiddleware(BaseHTTPMiddleware):
    """Enforce ironkit body size limits before FastAPI/Pydantic parses large request bodies."""

    def __init__(self, app, default_limit: str = "2MB", route_limits: dict[str, str] | None = None):
        super().__init__(app)
        self.default_bytes = _parse_size(default_limit)
        self.route_limits = [(prefix, _parse_size(sz)) for prefix, sz in (route_limits or {}).items()]

    def _limit_for_path(self, path: str) -> int:
        for prefix, limit_bytes in self.route_limits:
            if path.startswith(prefix):
                return limit_bytes
        return self.default_bytes

    async def dispatch(self, request: Request, call_next):
        max_bytes = self._limit_for_path(request.url.path)
        cl = request.headers.get("content-length")
        if cl is not None:
            s = cl.strip()
            if not s.isascii() or not s.isdigit():
                return JSONResponse({"status": False, "error": "invalid_content_length", "code": 400}, status_code=400)
            if int(s) > max_bytes:
                return JSONResponse({"status": False, "error": "payload_too_large", "code": 413}, status_code=413)
        return await call_next(request)
