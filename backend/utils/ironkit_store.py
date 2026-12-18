"""Centralized ironkit store, cryptography, Ed25519 signatures, and input guards."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from fastapi import HTTPException
from ironkit import kit

from config.settings import settings

_STORE_INITIALIZED = False
_REDIS_STORE: Any = None
_REDIS_CHECKED = False


def init_ironkit_store() -> str:
    """Initialize ironkit's built-in SQLite WAL library store (`ironkit_inmemory.db`)."""
    global _STORE_INITIALIZED
    db_path = os.getenv("IRONKIT_DB", settings.IRONKIT_DB).strip() or settings.IRONKIT_DB
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    if not _STORE_INITIALIZED:
        kit.inmemory.persist(db_path)
        _STORE_INITIALIZED = True
    return db_path


def get_ironkit_store() -> Any:
    """Return optional Redis client if REDIS_URL is configured, else None (built-in ironkit store)."""
    global _REDIS_STORE, _REDIS_CHECKED
    init_ironkit_store()
    if _REDIS_CHECKED:
        return _REDIS_STORE
    _REDIS_CHECKED = True
    redis_url = os.getenv("REDIS_URL", settings.REDIS_URL).strip()
    if redis_url:
        try:
            _REDIS_STORE = kit.redis(url=redis_url)
        except Exception:
            _REDIS_STORE = None
    return _REDIS_STORE


def get_dsc_keys() -> tuple[str, str]:
    """Ensure Ed25519 signing keys exist and return (private_pem_path, public_pem_path)."""
    key_dir = Path(os.getenv("IRONKIT_DSC_DIR", str(settings.IRONKIT_DSC_DIR)))
    priv_path = key_dir / "private.pem"
    pub_path = key_dir / "public.pem"
    if not priv_path.exists() or not pub_path.exists():
        res = kit.dsc.keygen(str(key_dir))
        return res["private"], res["public"]
    return str(priv_path), str(pub_path)


def sign_payload(data: Any) -> str:
    """Sign JSON/text data with the backend Ed25519 private key."""
    priv_path, _ = get_dsc_keys()
    return kit.dsc.sign(data, priv_path)


def verify_signature(data: Any, signature: str) -> bool:
    """Verify an Ed25519 signature against the backend public key."""
    _, pub_path = get_dsc_keys()
    return kit.dsc.verify(data, signature, pub_path)


def encrypt_data(data: Any) -> str:
    """Encrypt sensitive data using AES-256-GCM + HKDF."""
    return kit.encrypt(data, settings.IRONKIT_DATA_KEY)


def decrypt_data(token: str) -> Any:
    """Decrypt AES-256-GCM encrypted token."""
    return kit.decrypt(token, settings.IRONKIT_DATA_KEY)


def guard_clean_text(value: Any, field_name: str = "input", strict: bool = True) -> str:
    """Validate string type and guard against control chars, invisible Unicode, and homoglyphs."""
    if not kit.type(value, str):
        raise HTTPException(status_code=400, detail=f"{field_name} must be a valid string")
    res = kit.guard_str(value, strict=strict, trim=True)
    if not res.get("valid"):
        err = (res.get("errors") or [{}])[0].get("message", "Invalid text input")
        raise HTTPException(status_code=400, detail=f"Invalid {field_name}: {err}")
    return res["value"]


def record_inmemory_event(table: str, key: str, value: Any, ttl: int | None = None) -> None:
    """Write a diagnostic/audit record into ironkit's built-in library store."""
    init_ironkit_store()
    kit.inmemory.insert(table, key, value, ttl=ttl)
