"""Database initialization hook (no default/demo data seeded).

Optionally creates a real admin account ONLY when ADMIN_EMAIL and ADMIN_PASSWORD
are explicitly set in environment variables and no admin exists yet.
"""

import os
from sqlalchemy.orm import Session

from models.loyalty_design import Wallet
from models.user import User
from utils.helpers import compute_initials
from utils.security import hash_password


def seed_database(db: Session) -> None:
    """No default or demo records are created. Bootstraps admin only from env vars if provided."""
    admin_email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    admin_password = os.getenv("ADMIN_PASSWORD", "")
    admin_name = os.getenv("ADMIN_NAME", "Administrator").strip() or "Administrator"

    if not admin_email or not admin_password:
        return

    existing = db.query(User).filter(User.email == admin_email).first()
    if existing:
        return

    admin = User(
        name=admin_name,
        username=admin_email.split("@")[0],
        email=admin_email,
        password=hash_password(admin_password),
        role="admin",
        avatar_initials=compute_initials(admin_name),
        referral_code=None,
        is_active=True,
    )
    db.add(admin)
    db.flush()
    db.add(Wallet(user_id=admin.id, balance=0.0, coin_balance=0))
    db.commit()
