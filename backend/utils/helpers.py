"""Common helper functions for IDs, tokens, Base64, slugs, pincode serviceability, and timestamps."""

import re
import secrets
import string
from datetime import datetime, timezone

from ironkit import kit


def utcnow() -> datetime:
    """Return timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    """Generate a lowercase UUID4 string via ironkit."""
    return kit.uuid()


def new_token(length: int = 24) -> str:
    """Generate a cryptographically secure URL-safe token via ironkit."""
    return kit.token(length=length)


def encode_b64(data: str | bytes, urlsafe: bool = False) -> str:
    """Encode string or bytes to Base64 via ironkit."""
    return kit.b64_encode(data, urlsafe=urlsafe)


def decode_b64(encoded: str, urlsafe: bool = False, as_bytes: bool = False) -> str | bytes:
    """Decode Base64 string via ironkit."""
    return kit.b64_decode(encoded, urlsafe=urlsafe, as_bytes=as_bytes)


def generate_referral_code(name: str) -> str:
    """Create a readable referral code such as AARAV-4F8A."""
    prefix = re.sub(r"[^A-Z0-9]", "", (name or "RDS").upper())[:5] or "ROYAL"
    suffix = "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(4))
    return f"{prefix}-{suffix}"


def compute_initials(name: str) -> str:
    """Derive 1-2 uppercase avatar initials from a user's full name."""
    parts = [p for p in (name or "").strip().split() if p]
    if not parts:
        return "RR"
    return "".join(p[0].upper() for p in parts[:2])


def slugify(text: str) -> str:
    """Convert text to URL-safe lowercase slug."""
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "-", (text or "").strip().lower()).strip("-")
    return cleaned or "item"


def check_pincode_serviceability(pincode: str) -> dict:
    """Mirror frontend pincode serviceability & COD eligibility rules."""
    clean = re.sub(r"\D", "", str(pincode or ""))
    if len(clean) != 6:
        return {
            "valid": False,
            "pincode": clean,
            "cod_available": False,
            "delivery_days": None,
            "city_hint": None,
            "message": "Enter a valid 6-digit Indian pincode.",
        }
    is_kanpur = clean.startswith("208")
    is_up = clean.startswith(("20", "21", "22"))
    return {
        "valid": True,
        "pincode": clean,
        "cod_available": True,
        "delivery_days": (
            "Next-day Express Delivery (Kanpur Hub)"
            if is_kanpur
            else "2–3 Business Days"
            if is_up
            else "3–5 Business Days"
        ),
        "city_hint": (
            "Kanpur, Uttar Pradesh"
            if is_kanpur
            else "Uttar Pradesh"
            if is_up
            else "Pan-India Express"
        ),
        "message": "Serviceable with Free Cash on Delivery",
    }
