"""Password hashing (Argon2id via ironkit) and Fluent Encrypted JWT authentication utilities."""

import base64
import hashlib
import hmac
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, Header, HTTPException, Request, status
from ironkit import kit
from sqlalchemy.orm import Session

from config.database import get_db
from config.settings import settings
from utils.ironkit_store import get_ironkit_store


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + padding)


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id via ironkit."""
    return kit.hash(password)


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against Argon2id (or legacy scrypt) stored hash."""
    if not isinstance(password, str) or not isinstance(stored_hash, str):
        return False
    if stored_hash.startswith("scrypt$"):
        try:
            _scheme, n_s, r_s, p_s, salt_s, hash_s = stored_hash.split("$")
            salt = _b64url_decode(salt_s)
            expected = _b64url_decode(hash_s)
            derived = hashlib.scrypt(
                password.encode("utf-8"),
                salt=salt,
                n=int(n_s),
                r=int(r_s),
                p=int(p_s),
                dklen=len(expected),
            )
            return hmac.compare_digest(derived, expected)
        except Exception:
            return False
    return kit.verify(password, stored_hash)


def create_access_token(
    data: dict[str, Any],
    expires_minutes: int | None = None,
) -> tuple[str, str, datetime]:
    """Create a fluent AES-256-GCM encrypted & signed JWT via ironkit library store."""
    ttl_minutes = expires_minutes if expires_minutes is not None else settings.JWT_EXPIRY_MINUTES
    ttl_seconds = max(60, int(ttl_minutes) * 60)
    store = get_ironkit_store()

    res = (
        kit.jwt(settings.JWT_SECRET)
        .db(store)
        .usecase("auth")
        .data(data)
        .expiry(ttl_seconds)
        .create()
    )
    if not res.get("status"):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=res.get("error") or "Failed to create authentication token",
        )
    expires_at = datetime.fromtimestamp(int(res["expires_at"]), tz=timezone.utc)
    return res["token"], res["jti"], expires_at


def decode_access_token(token: str, request: Request | None = None) -> dict[str, Any]:
    """Verify an ironkit encrypted JWT against the built-in library store."""
    store = get_ironkit_store()
    res = (
        kit.jwt(settings.JWT_SECRET)
        .db(store)
        .usecase("auth")
        .verify(token, request=request)
        .execute()
    )
    if not res.get("status"):
        err = res.get("error", "invalid_token")
        detail_map = {
            "token_expired": "Token has expired",
            "token_revoked": "Session has been logged out",
            "attempt_limit_exceeded": "Token attempt limit exceeded",
            "rate_limited": "Token rate limit exceeded",
            "ip_mismatch": "Session IP mismatch",
            "device_mismatch": "Session device mismatch",
        }
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail_map.get(err, "Invalid authentication token"),
        )
    payload = dict(res.get("data") or {})
    meta = res.get("meta") or {}
    payload["jti"] = res.get("jti")
    payload["iat"] = meta.get("iat")
    payload["exp"] = meta.get("exp")
    return payload


def revoke_access_token(jti: str) -> dict[str, Any]:
    """Revoke a token in ironkit's built-in library store."""
    store = get_ironkit_store()
    return kit.jwt(settings.JWT_SECRET).db(store).revoke(jti)


def extract_bearer_token(authorization: str | None) -> str | None:
    """Extract raw JWT token from Authorization: Bearer <token> header."""
    if not authorization:
        return None
    parts = authorization.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return None


def get_current_token_payload(
    request: Request,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Decode bearer token and ensure it has not been revoked."""
    from models.user import RevokedToken

    token = extract_bearer_token(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided",
        )
    payload = decode_access_token(token, request=request)
    jti = payload.get("jti")
    if jti and db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been logged out",
        )
    return payload


def get_current_user(
    payload: dict[str, Any] = Depends(get_current_token_payload),
    db: Session = Depends(get_db),
):
    """Return the active authenticated User ORM instance."""
    from models.user import User

    user_id = payload.get("user_id")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject",
        )
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive",
        )
    return user


def get_optional_user(
    request: Request,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    """Return the authenticated User if a valid token is supplied, otherwise None."""
    from models.user import RevokedToken, User

    token = extract_bearer_token(authorization)
    if not token:
        return None
    try:
        payload = decode_access_token(token, request=request)
    except HTTPException:
        return None
    jti = payload.get("jti")
    if jti and db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        return None
    user_id = payload.get("user_id")
    if not user_id:
        return None
    return db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()


def require_admin(user=Depends(get_current_user)):
    """Ensure the authenticated user has admin role."""
    if (user.role or "").lower() != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required",
        )
    return user
