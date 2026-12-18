"""Reviews, Coupons, Designs, Customizations, Wallet, Coins, Referrals, and Recommendations controller."""

from datetime import datetime, timezone
import json
from pathlib import Path
from fastapi import HTTPException
from ironkit.aio import kit as aio_kit
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from config.settings import settings
from models.catalog import Product
from models.engagement import Coupon, CouponUsage, Review
from models.loyalty_design import (
    BrowsingEvent,
    CoinTransaction,
    Customization,
    Design,
    Referral,
    WalletTransaction,
)
from models.user import User
from schemas.commerce import CouponCreateSchema, CouponUpdateSchema, CouponValidateSchema
from schemas.engagement import (
    BrowsingEventCreateSchema,
    CoinRedeemSchema,
    CustomizationCreateSchema,
    DesignCreateSchema,
    DesignStatusUpdateSchema,
    ReferralApplySchema,
    ReviewCreateSchema,
    ReviewModerationSchema,
    WalletTopUpSchema,
)
from services.pricing_service import validate_and_compute_coupon
from services.recommendation_service import get_personalized_recommendations
from services.wallet_service import credit_wallet, ensure_wallet, spend_coins
from utils.helpers import decode_b64, new_uuid
from utils.ironkit_store import get_ironkit_store, guard_clean_text


def recalculate_product_rating(db: Session, product: Product) -> None:
    """Recompute product average rating and count from APPROVED reviews."""
    agg = (
        db.query(func.avg(Review.rating), func.count(Review.id))
        .filter(Review.product_id == product.id, Review.status == "APPROVED")
        .first()
    )
    avg_val, cnt_val = agg[0], agg[1]
    if cnt_val and cnt_val > 0:
        product.rating_avg = round(float(avg_val), 2)
        product.rating_count = int(cnt_val)
    else:
        product.rating_avg = 0.0
        product.rating_count = 0


def list_product_reviews(db: Session, product_id: int) -> dict:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    reviews = (
        db.query(Review)
        .options(joinedload(Review.user))
        .filter(Review.product_id == product_id, Review.status == "APPROVED")
        .order_by(Review.created_at.desc())
        .all()
    )
    return {
        "status": True,
        "data": {
            "rating_avg": product.rating_avg,
            "rating_count": product.rating_count,
            "reviews": [
                {
                    "id": r.id,
                    "review_id": r.id,
                    "product_id": r.product_id,
                    "user_id": r.user_id,
                    "author": r.user.name if r.user else "Verified Shopper",
                    "rating": r.rating,
                    "comment": r.comment,
                    "status": r.status,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                }
                for r in reviews
            ],
        },
    }


def create_review(db: Session, user: User, product_id: int, payload: ReviewCreateSchema) -> dict:
    product = db.query(Product).filter(Product.id == product_id, Product.is_active.is_(True)).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    review = Review(
        user_id=user.id,
        product_id=product_id,
        rating=payload.rating,
        comment=guard_clean_text(payload.comment, "comment", strict=False),
        status="APPROVED",
    )
    db.add(review)
    db.flush()
    recalculate_product_rating(db, product)
    db.commit()
    db.refresh(review)

    return {
        "status": True,
        "message": "Thank you! Your review has been published.",
        "data": {
            "id": review.id,
            "review_id": review.id,
            "product_id": review.product_id,
            "author": user.name,
            "rating": review.rating,
            "comment": review.comment,
            "status": review.status,
            "created_at": review.created_at.isoformat() if review.created_at else None,
        },
    }


def delete_review(db: Session, user: User, review_id: int) -> dict:
    review = db.query(Review).filter(Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    if review.user_id != user.id and (user.role or "").lower() != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to delete this review")
    product = db.query(Product).filter(Product.id == review.product_id).first()
    db.delete(review)
    db.flush()
    if product:
        recalculate_product_rating(db, product)
    db.commit()
    return {"status": True, "message": "Review deleted"}


def list_coupons(db: Session, include_inactive: bool = False) -> dict:
    query = db.query(Coupon)
    if not include_inactive:
        query = query.filter(Coupon.is_active.is_(True))
    rows = query.order_by(Coupon.id.asc()).all()
    return {
        "status": True,
        "data": [
            {
                "id": c.id,
                "coupon_id": c.id,
                "code": c.code,
                "title": c.title,
                "description": c.description,
                "type": c.discount_type,
                "discount_type": c.discount_type,
                "discount": c.discount,
                "min_order_amount": c.min_order_amount,
                "max_discount_amount": c.max_discount_amount,
                "tag": c.tag,
                "usage_limit": c.usage_limit,
                "used_count": c.used_count,
                "expiry_date": c.expiry_date.isoformat() if c.expiry_date else None,
                "is_active": c.is_active,
            }
            for c in rows
        ],
    }


def validate_coupon_endpoint(db: Session, payload: CouponValidateSchema) -> dict:
    res = validate_and_compute_coupon(db, payload.code, payload.subtotal)
    return {
        "status": res["valid"],
        "data": {
            "valid": res["valid"],
            "code": res["coupon"].code if res["coupon"] else payload.code.strip().upper(),
            "discount": res["discount"],
            "free_shipping": res["free_shipping"],
            "message": res["message"],
        },
    }


def _parse_expiry(raw: str | None) -> datetime | None:
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid expiry_date ISO format")


def create_coupon(db: Session, payload: CouponCreateSchema) -> dict:
    code = payload.code.strip().upper()
    if db.query(Coupon).filter(Coupon.code == code).first():
        raise HTTPException(status_code=409, detail="Coupon code already exists")
    coupon = Coupon(
        code=code,
        title=payload.title.strip(),
        description=payload.description,
        discount_type=payload.discount_type,
        discount=payload.discount,
        min_order_amount=payload.min_order_amount,
        max_discount_amount=payload.max_discount_amount,
        tag=payload.tag,
        usage_limit=payload.usage_limit,
        expiry_date=_parse_expiry(payload.expiry_date),
        is_active=payload.is_active,
    )
    db.add(coupon)
    db.commit()
    db.refresh(coupon)
    return {"status": True, "message": "Coupon created", "data": {"id": coupon.id, "code": coupon.code}}


def update_coupon(db: Session, coupon_id: int, payload: CouponUpdateSchema) -> dict:
    coupon = db.query(Coupon).filter(Coupon.id == coupon_id).first()
    if not coupon:
        raise HTTPException(status_code=404, detail="Coupon not found")
    updates = payload.model_dump(exclude_none=True)
    if "expiry_date" in updates:
        updates["expiry_date"] = _parse_expiry(updates["expiry_date"])
    for k, v in updates.items():
        setattr(coupon, k, v)
    db.commit()
    return {"status": True, "message": "Coupon updated"}


def delete_coupon(db: Session, coupon_id: int) -> dict:
    coupon = db.query(Coupon).filter(Coupon.id == coupon_id).first()
    if not coupon:
        raise HTTPException(status_code=404, detail="Coupon not found")
    db.delete(coupon)
    db.commit()
    return {"status": True, "message": "Coupon deleted"}


def list_coupon_usage(db: Session, user: User) -> dict:
    query = db.query(CouponUsage).options(joinedload(CouponUsage.coupon))
    if (user.role or "").lower() != "admin":
        query = query.filter(CouponUsage.user_id == user.id)
    rows = query.order_by(CouponUsage.used_at.desc()).all()
    return {
        "status": True,
        "data": [
            {
                "id": u.id,
                "coupon_id": u.coupon_id,
                "code": u.coupon.code if u.coupon else None,
                "user_id": u.user_id,
                "order_id": u.order_id,
                "discount_applied": u.discount_applied,
                "used_at": u.used_at.isoformat() if u.used_at else None,
            }
            for u in rows
        ],
    }


def _save_base64_design_file(file_name: str | None, data_str: str | None) -> tuple[str | None, int | None, str | None]:
    if not data_str:
        return None, None, None
    raw_b64 = data_str.split(",", 1)[-1] if data_str.startswith("data:") else data_str
    try:
        binary = decode_b64(raw_b64, as_bytes=True)
    except Exception:
        return None, None, None
    safe_ext = Path(file_name or "design.png").suffix[:10] or ".png"
    stored_name = f"{new_uuid()}{safe_ext}"
    target = settings.UPLOAD_DIR / stored_name
    target.write_bytes(binary)
    size_kb = max(1, round(len(binary) / 1024))
    return str(target), size_kb, f"/uploads/designs/{stored_name}"


def create_design(db: Session, payload: DesignCreateSchema, user: User | None = None) -> dict:
    if payload.product_id is not None:
        product = db.query(Product).filter(Product.id == payload.product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail="Selected product not found")
        if not product.allow_design_upload:
            raise HTTPException(
                status_code=400,
                detail=f"Custom design upload is not enabled for '{product.name}'",
            )

    file_path, computed_kb, public_url = _save_base64_design_file(
        payload.file_name,
        payload.file_data_base64 or (payload.preview_url if (payload.preview_url or "").startswith("data:") else None),
    )
    resolved_preview = public_url or (
        payload.preview_url if not (payload.preview_url or "").startswith("data:") else None
    )
    design = Design(
        user_id=user.id if user else None,
        product_id=payload.product_id,
        name=guard_clean_text(payload.name, "name"),
        email=payload.email.strip().lower(),
        category=guard_clean_text(payload.category, "category"),
        quantity=payload.quantity,
        city_address=guard_clean_text(payload.city_address, "city_address", strict=False),
        pincode=guard_clean_text(payload.pincode, "pincode"),
        notes=guard_clean_text(payload.notes, "notes", strict=False) if payload.notes.strip() else "",
        file_name=payload.file_name,
        file_size_kb=payload.file_size_kb or computed_kb,
        file_path=file_path,
        preview_url=resolved_preview,
        status="SUBMITTED",
    )
    db.add(design)
    db.commit()
    db.refresh(design)
    return {
        "status": True,
        "message": "Design uploaded & request submitted!",
        "data": {
            "id": design.id,
            "product_id": design.product_id,
            "name": design.name,
            "email": design.email,
            "category": design.category,
            "quantity": design.quantity,
            "file_name": design.file_name,
            "file_size_kb": design.file_size_kb,
            "preview_url": design.preview_url,
            "status": design.status,
            "created_at": design.created_at.isoformat() if design.created_at else None,
        },
    }


def list_designs(db: Session, user: User) -> dict:
    query = db.query(Design).options(joinedload(Design.product), joinedload(Design.user))
    if (user.role or "").lower() != "admin":
        query = query.filter((Design.user_id == user.id) | (Design.email == user.email))
    rows = query.order_by(Design.created_at.desc()).all()
    return {
        "status": True,
        "data": [
            {
                "id": d.id,
                "user_id": d.user_id,
                "user_name": d.user.name if d.user else d.name,
                "product_id": d.product_id,
                "product_name": d.product.name if d.product else None,
                "product_image": d.product.image if d.product else None,
                "name": d.name,
                "email": d.email,
                "category": d.category,
                "quantity": d.quantity,
                "city_address": d.city_address,
                "pincode": d.pincode,
                "notes": d.notes,
                "file_name": d.file_name,
                "file_size_kb": d.file_size_kb,
                "preview_url": d.preview_url,
                "status": d.status,
                "created_at": d.created_at.isoformat() if d.created_at else None,
            }
            for d in rows
        ],
    }


def update_design_status(db: Session, design_id: int, payload: DesignStatusUpdateSchema) -> dict:
    design = db.query(Design).filter(Design.id == design_id).first()
    if not design:
        raise HTTPException(status_code=404, detail="Design not found")
    design.status = payload.status
    db.commit()
    return {"status": True, "message": f"Design status updated to {payload.status}"}


def create_customization(db: Session, user: User, payload: CustomizationCreateSchema) -> dict:
    product = db.query(Product).filter(Product.id == payload.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    cust = Customization(
        user_id=user.id,
        design_id=payload.design_id,
        product_id=payload.product_id,
        variant_id=payload.variant_id,
        engraving_text=guard_clean_text(payload.engraving_text, "engraving_text", strict=False) if payload.engraving_text else None,
        color_spec=guard_clean_text(payload.color_spec, "color_spec", strict=False) if payload.color_spec else None,
        placement=guard_clean_text(payload.placement, "placement", strict=False) if payload.placement else None,
        config_json=json.dumps(payload.config),
        unit_price_adjustment=payload.unit_price_adjustment,
    )
    db.add(cust)
    db.commit()
    db.refresh(cust)
    return {
        "status": True,
        "message": "Customization configuration saved",
        "data": {
            "id": cust.id,
            "product_id": cust.product_id,
            "variant_id": cust.variant_id,
            "design_id": cust.design_id,
            "engraving_text": cust.engraving_text,
            "color_spec": cust.color_spec,
            "placement": cust.placement,
            "config": payload.config,
            "unit_price_adjustment": cust.unit_price_adjustment,
        },
    }


def list_customizations(db: Session, user: User) -> dict:
    rows = (
        db.query(Customization)
        .filter(Customization.user_id == user.id)
        .order_by(Customization.created_at.desc())
        .all()
    )
    return {
        "status": True,
        "data": [
            {
                "id": c.id,
                "product_id": c.product_id,
                "variant_id": c.variant_id,
                "design_id": c.design_id,
                "engraving_text": c.engraving_text,
                "color_spec": c.color_spec,
                "placement": c.placement,
                "config": json.loads(c.config_json or "{}"),
                "unit_price_adjustment": c.unit_price_adjustment,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
            for c in rows
        ],
    }


def get_wallet_overview(db: Session, user: User) -> dict:
    wallet = ensure_wallet(db, user.id)
    w_txns = (
        db.query(WalletTransaction)
        .filter(WalletTransaction.user_id == user.id)
        .order_by(WalletTransaction.created_at.desc())
        .all()
    )
    c_txns = (
        db.query(CoinTransaction)
        .filter(CoinTransaction.user_id == user.id)
        .order_by(CoinTransaction.created_at.desc())
        .all()
    )
    db.commit()
    return {
        "status": True,
        "data": {
            "wallet_id": wallet.id,
            "balance": wallet.balance,
            "coin_balance": wallet.coin_balance,
            "transactions": [
                {
                    "id": t.id,
                    "type": t.txn_type,
                    "amount": t.amount,
                    "label": t.label,
                    "reference_id": t.reference_id,
                    "date": t.created_at.isoformat() if t.created_at else None,
                }
                for t in w_txns
            ],
            "coin_transactions": [
                {
                    "id": t.id,
                    "type": t.txn_type,
                    "coins": t.coins,
                    "label": t.label,
                    "reference_id": t.reference_id,
                    "date": t.created_at.isoformat() if t.created_at else None,
                }
                for t in c_txns
            ],
        },
    }


def topup_wallet(db: Session, user: User, payload: WalletTopUpSchema) -> dict:
    with aio_kit.lock(f"wallet:{user.id}", timeout=10, store=get_ironkit_store()) as acquired:
        if not acquired:
            raise HTTPException(status_code=409, detail="Wallet operation in progress. Please retry.")
        wallet = credit_wallet(db, user.id, payload.amount, payload.label)
        db.commit()
        db.refresh(wallet)
        return {
            "status": True,
            "message": f"₹{int(payload.amount):,} added to your Royal Wallet!",
            "data": {"balance": wallet.balance, "coin_balance": wallet.coin_balance},
        }


def redeem_coins(db: Session, user: User, payload: CoinRedeemSchema) -> dict:
    """Convert Royal Coins to wallet balance (1 coin = ₹1)."""
    with aio_kit.lock(f"wallet:{user.id}", timeout=10, store=get_ironkit_store()) as acquired:
        if not acquired:
            raise HTTPException(status_code=409, detail="Wallet operation in progress. Please retry.")
        spend_coins(db, user.id, payload.coins, "Redeemed Royal Coins to Wallet")
        wallet = credit_wallet(db, user.id, float(payload.coins), f"Converted {payload.coins} Royal Coins")
        db.commit()
        db.refresh(wallet)
        return {
            "status": True,
            "message": f"Redeemed {payload.coins} Royal Coins for ₹{payload.coins} wallet credit!",
            "data": {"balance": wallet.balance, "coin_balance": wallet.coin_balance},
        }


def get_referrals_overview(db: Session, user: User) -> dict:
    refs = (
        db.query(Referral)
        .options(joinedload(Referral.referred_user))
        .filter(Referral.referrer_id == user.id)
        .order_by(Referral.created_at.desc())
        .all()
    )
    return {
        "status": True,
        "data": {
            "referral_code": user.referral_code,
            "referral_link": f"/register?ref={user.referral_code}",
            "total_referrals": len(refs),
            "completed_referrals": sum(1 for r in refs if r.status == "COMPLETED"),
            "referrals": [
                {
                    "id": r.id,
                    "referred_user_name": r.referred_user.name if r.referred_user else "Customer",
                    "status": r.status,
                    "reward_coins": r.reward_coins,
                    "reward_wallet_amount": r.reward_wallet_amount,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                    "completed_at": r.completed_at.isoformat() if r.completed_at else None,
                }
                for r in refs
            ],
        },
    }


def apply_referral_code(db: Session, user: User, payload: ReferralApplySchema) -> dict:
    existing = db.query(Referral).filter(Referral.referred_user_id == user.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Referral code already applied to your account")
    code = payload.referral_code.strip().upper()
    referrer = db.query(User).filter(User.referral_code == code).first()
    if not referrer:
        raise HTTPException(status_code=404, detail="Invalid referral code")
    if referrer.id == user.id:
        raise HTTPException(status_code=400, detail="You cannot refer yourself")
    ref = Referral(
        referrer_id=referrer.id,
        referred_user_id=user.id,
        referral_code=code,
        status="PENDING",
        reward_coins=settings.REFERRAL_REWARD_COINS,
        reward_wallet_amount=float(settings.REFERRAL_REWARD_WALLET),
    )
    db.add(ref)
    db.commit()
    return {
        "status": True,
        "message": f"Referral code {code} linked! Bonus unlocks on your first order.",
    }


def track_browsing_event(
    db: Session,
    payload: BrowsingEventCreateSchema,
    user: User | None = None,
    header_session_key: str | None = None,
) -> dict:
    product = db.query(Product).filter(Product.id == payload.product_id, Product.is_active.is_(True)).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    session_key = payload.session_key or header_session_key
    if not user and not session_key:
        raise HTTPException(status_code=400, detail="Provide authentication or X-Session-Id/session_key")

    db.add(
        BrowsingEvent(
            user_id=user.id if user else None,
            session_key=session_key,
            product_id=product.id,
            category_id=product.category_id,
            event_type=payload.event_type,
        )
    )
    db.commit()
    return {"status": True, "message": "Browsing event recorded"}


def get_recommendations(
    db: Session,
    user: User | None = None,
    session_key: str | None = None,
    limit: int = 8,
) -> dict:
    recs = get_personalized_recommendations(
        db,
        user_id=user.id if user else None,
        session_key=session_key,
        limit=limit,
    )
    return {"status": True, "data": recs}
