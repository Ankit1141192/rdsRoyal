"""Authentication controller: registration, login, logout, and password management."""

from datetime import datetime, timezone
import json
from fastapi import HTTPException, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from config.settings import settings
from models.loyalty_design import Referral
from models.user import Address, RevokedToken, User
from schemas.auth import ChangePasswordSchema, LoginSchema, RegisterSchema
from services.audit_service import log_audit
from services.wallet_service import credit_coins, credit_wallet, ensure_wallet
from services.worker_service import enqueue_task
from utils.helpers import compute_initials, generate_referral_code
from utils.ironkit_store import guard_clean_text, record_inmemory_event
from utils.protection import get_client_info
from utils.security import create_access_token, hash_password, revoke_access_token, verify_password


def serialize_user(user: User) -> dict:
    """Convert User ORM model into safe API dictionary (excluding password hash)."""
    try:
        user_settings = json.loads(user.settings_json or "{}")
    except Exception:
        user_settings = {}
    return {
        "id": user.id,
        "user_id": user.id,
        "name": user.name,
        "username": user.username,
        "email": user.email,
        "mobile": user.mobile,
        "role": user.role,
        "city": user.city,
        "profile_photo": user.profile_photo,
        "avatar_initials": user.avatar_initials,
        "referral_code": user.referral_code,
        "settings": user_settings,
        "is_active": user.is_active,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


def auth_register(db: Session, payload: RegisterSchema, request: Request | None = None) -> dict:
    """Register a new customer account with welcome wallet bonus, coins, and optional referral."""
    clean_name = guard_clean_text(payload.name, "name")
    clean_city = guard_clean_text(payload.city or "Kanpur, Uttar Pradesh", "city")

    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    if payload.mobile:
        clean_mobile = guard_clean_text(payload.mobile, "mobile")
        if db.query(User).filter(User.mobile == clean_mobile).first():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Mobile number already registered")
    else:
        clean_mobile = None

    raw_username = payload.username or payload.email.split("@")[0]
    username = guard_clean_text(raw_username, "username").lower()
    if db.query(User).filter(User.username == username).first():
        username = f"{username}_{generate_referral_code(clean_name).split('-')[-1].lower()}"

    ref_code = generate_referral_code(clean_name)
    while db.query(User).filter(User.referral_code == ref_code).first():
        ref_code = generate_referral_code(clean_name)

    new_user = User(
        name=clean_name,
        username=username,
        email=payload.email,
        mobile=clean_mobile,
        password=hash_password(payload.password),
        role="user",
        city=clean_city,
        avatar_initials=compute_initials(clean_name),
        referral_code=ref_code,
        is_active=True,
    )
    db.add(new_user)
    db.flush()

    ensure_wallet(db, new_user.id)
    credit_wallet(
        db,
        new_user.id,
        settings.WELCOME_WALLET_BONUS,
        "Royal Welcome Bonus Credit",
        reference_id=new_user.id,
    )
    credit_coins(
        db,
        new_user.id,
        settings.WELCOME_COINS_BONUS,
        "Welcome Royal Coins",
        reference_id=new_user.id,
    )

    # Link referral if valid referral code was supplied
    if payload.referral_code:
        ref_input = payload.referral_code.strip().upper()
        referrer = db.query(User).filter(User.referral_code == ref_input).first()
        if referrer and referrer.id != new_user.id:
            db.add(
                Referral(
                    referrer_id=referrer.id,
                    referred_user_id=new_user.id,
                    referral_code=ref_input,
                    status="PENDING",
                    reward_coins=settings.REFERRAL_REWARD_COINS,
                    reward_wallet_amount=float(settings.REFERRAL_REWARD_WALLET),
                )
            )

    token, jti, expires_at = create_access_token({"user_id": new_user.id, "role": new_user.role})
    log_audit(
        db,
        actor=new_user,
        target_user_id=new_user.id,
        action="USER_REGISTER",
        entity_type="user",
        entity_id=new_user.id,
        summary=f"New customer registered ({new_user.email})",
    )
    db.commit()
    db.refresh(new_user)

    client_info = get_client_info(request)
    record_inmemory_event(
        "sessions",
        jti,
        {"user_id": new_user.id, "email": new_user.email, "client": client_info},
        ttl=settings.JWT_EXPIRY_MINUTES * 60,
    )
    enqueue_task(
        "USER_ONBOARDING",
        {"user_id": new_user.id, "email": new_user.email, "referral_code": new_user.referral_code},
    )

    return {
        "status": True,
        "message": f"Registration successful! ₹{settings.WELCOME_WALLET_BONUS} Royal Wallet bonus added.",
        "data": {
            "access_token": token,
            "token_type": "bearer",
            "expires_at": expires_at.isoformat(),
            "client_info": client_info,
            "user": serialize_user(new_user),
        },
    }


def auth_login(db: Session, payload: LoginSchema, request: Request | None = None) -> dict:
    """Authenticate user by email, username, or mobile and issue a JWT token."""
    identifier = guard_clean_text(payload.identifier, "identifier")
    lower_ident = identifier.lower()

    existing_user = (
        db.query(User)
        .filter(
            or_(
                User.email == lower_ident,
                User.username == lower_ident,
                User.mobile == identifier,
            )
        )
        .first()
    )

    if not existing_user or not verify_password(payload.password, existing_user.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/mobile or password",
        )

    if not existing_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive",
        )

    token, jti, expires_at = create_access_token(
        {"user_id": existing_user.id, "role": existing_user.role}
    )
    log_audit(
        db,
        actor=existing_user,
        target_user_id=existing_user.id,
        action="USER_LOGIN",
        entity_type="user",
        entity_id=existing_user.id,
        summary=f"{existing_user.role.capitalize()} signed in ({existing_user.email})",
    )
    db.commit()
    client_info = get_client_info(request)
    record_inmemory_event(
        "sessions",
        jti,
        {"user_id": existing_user.id, "email": existing_user.email, "client": client_info},
        ttl=settings.JWT_EXPIRY_MINUTES * 60,
    )

    return {
        "status": True,
        "message": "Login successful",
        "data": {
            "access_token": token,
            "token_type": "bearer",
            "expires_at": expires_at.isoformat(),
            "client_info": client_info,
            "user": serialize_user(existing_user),
        },
    }


def auth_logout(db: Session, user: User, token_payload: dict) -> dict:
    """Revoke the active JWT token in ironkit store and SQL audit log."""
    jti = token_payload.get("jti")
    exp = token_payload.get("exp")
    if jti:
        revoke_access_token(jti)
        if not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
            expires_at = datetime.fromtimestamp(int(exp), tz=timezone.utc) if exp else datetime.now(timezone.utc)
            db.add(RevokedToken(jti=jti, user_id=user.id, expires_at=expires_at))
            db.commit()
    return {"status": True, "message": "Logged out securely"}


def auth_change_password(db: Session, user: User, payload: ChangePasswordSchema) -> dict:
    """Update password after verifying current password."""
    if not verify_password(payload.current_password, user.password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    user.password = hash_password(payload.new_password)
    db.commit()
    return {"status": True, "message": "Password updated successfully"}
