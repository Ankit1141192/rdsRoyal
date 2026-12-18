"""Admin dashboard, analytics, moderation, user/wallet/audit, transactions, and delivery partner controller."""

from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from typing import Any, Literal

from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from config.settings import settings
from controllers.auth_controller import serialize_user
from controllers.catalog_controller import serialize_product
from controllers.engagement_controller import recalculate_product_rating
from controllers.order_controller import serialize_order, track_order
from controllers.payment_controller import serialize_payment
from models.audit import AuditLog
from models.catalog import Category, InventoryAlert, Product
from models.engagement import Coupon, Review
from models.loyalty_design import CoinTransaction, Design, Wallet, WalletTransaction
from models.order import DeliveryPartner, Order, OrderItem, Payment
from models.user import User
from schemas.commerce import OrderStatusUpdateSchema
from schemas.engagement import ReviewModerationSchema
from services.audit_service import log_audit
from services.wallet_service import credit_coins, credit_wallet, debit_wallet, ensure_wallet, spend_coins
from utils.helpers import compute_initials, decode_b64, new_token, new_uuid, utcnow
from utils.ironkit_store import encrypt_data, sign_payload


class AdminUserUpdateSchema(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    email: str | None = Field(default=None, max_length=160)
    mobile: str | None = Field(default=None, max_length=32)
    city: str | None = Field(default=None, max_length=120)
    role: Literal["user", "admin"] | None = None
    is_active: bool | None = None


class AdminWalletAdjustSchema(BaseModel):
    txn_type: Literal["CREDIT", "DEBIT"]
    amount: float = Field(..., gt=0, le=1000000)
    label: str = Field(default="Admin Wallet Adjustment", min_length=2, max_length=200)


class AdminCoinsAdjustSchema(BaseModel):
    txn_type: Literal["EARN", "SPEND"]
    coins: int = Field(..., ge=1, le=1000000)
    label: str = Field(default="Admin Royal Coins Adjustment", min_length=2, max_length=200)


class AdminPaymentStatusUpdateSchema(BaseModel):
    status: Literal["PENDING", "INITIATED", "SUCCESS", "FAILED", "REFUNDED"]
    gateway_reference: str | None = Field(default=None, max_length=120)
    note: str | None = Field(default=None, max_length=255)


class DeliveryPartnerCreateSchema(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=6, max_length=32)
    email: str | None = Field(default=None, max_length=160)
    vehicle_type: str = Field(default="Bike Express", max_length=60)
    vehicle_number: str | None = Field(default=None, max_length=40)
    hub_city: str = Field(default="Kanpur Hub, UP", max_length=100)
    status: Literal["ACTIVE", "ON_DELIVERY", "INACTIVE"] = "ACTIVE"


class DeliveryPartnerUpdateSchema(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=6, max_length=32)
    email: str | None = Field(default=None, max_length=160)
    vehicle_type: str | None = Field(default=None, max_length=60)
    vehicle_number: str | None = Field(default=None, max_length=40)
    hub_city: str | None = Field(default=None, max_length=100)
    status: Literal["ACTIVE", "ON_DELIVERY", "INACTIVE"] | None = None
    is_active: bool | None = None


class OrderAssignPartnerSchema(BaseModel):
    delivery_partner_id: int | None = None


class AdminImageUploadSchema(BaseModel):
    filename: str = Field(default="upload.png", max_length=255)
    data_base64: str
    folder: Literal["products", "designs"] = "products"


def _parse_date_range(
    period: str | None,
    start_date: str | None,
    end_date: str | None,
) -> tuple[datetime | None, datetime | None]:
    now = datetime.now(timezone.utc)
    p = (period or "all").lower()
    if p == "daily":
        start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        return start, now
    if p == "weekly":
        return now - timedelta(days=7), now
    if p == "monthly":
        return now - timedelta(days=30), now
    if p == "custom" or start_date or end_date:
        s_dt = None
        e_dt = None
        if start_date:
            try:
                s_dt = datetime.fromisoformat(start_date.replace("Z", "+00:00"))
                if s_dt.tzinfo is None:
                    s_dt = s_dt.replace(tzinfo=timezone.utc)
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid start_date format (use YYYY-MM-DD)")
        if end_date:
            try:
                e_dt = datetime.fromisoformat(end_date.replace("Z", "+00:00"))
                if e_dt.tzinfo is None:
                    e_dt = e_dt.replace(tzinfo=timezone.utc)
                if len(end_date.strip()) <= 10:
                    e_dt = e_dt.replace(hour=23, minute=59, second=59, microsecond=999999)
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid end_date format (use YYYY-MM-DD)")
        return s_dt, e_dt
    return None, None


def _in_range(dt: datetime | None, start_dt: datetime | None, end_dt: datetime | None) -> bool:
    if not dt:
        return start_dt is None and end_dt is None
    aware = dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    if start_dt and aware < start_dt:
        return False
    if end_dt and aware > end_dt:
        return False
    return True


def _serialize_partner(partner: DeliveryPartner, active_orders_count: int = 0) -> dict:
    return {
        "id": partner.id,
        "name": partner.name,
        "phone": partner.phone,
        "email": partner.email,
        "vehicle_type": partner.vehicle_type,
        "vehicle_number": partner.vehicle_number,
        "hub_city": partner.hub_city,
        "status": partner.status,
        "rating": partner.rating,
        "completed_deliveries": partner.completed_deliveries,
        "active_orders_count": active_orders_count,
        "is_active": partner.is_active,
        "created_at": partner.created_at.isoformat() if partner.created_at else None,
    }


def get_admin_dashboard(db: Session) -> dict:
    total_users = db.query(User).count()
    active_users = db.query(User).filter(User.is_active.is_(True)).count()
    inactive_users = total_users - active_users

    total_products = db.query(Product).count()
    active_products = db.query(Product).filter(Product.is_active.is_(True)).count()
    customizable_products = (
        db.query(Product)
        .filter(Product.is_active.is_(True), Product.allow_design_upload.is_(True))
        .count()
    )
    total_categories = db.query(Category).filter(Category.is_active.is_(True)).count()
    total_orders = db.query(Order).count()

    revenue_row = (
        db.query(func.coalesce(func.sum(Order.total_amount), 0.0))
        .filter(Order.status != "CANCELLED")
        .first()
    )
    total_revenue = round(float(revenue_row[0] or 0.0), 2)

    units_sold_row = (
        db.query(func.coalesce(func.sum(OrderItem.quantity), 0))
        .join(Order, Order.id == OrderItem.order_id)
        .filter(Order.status != "CANCELLED")
        .first()
    )
    total_units_sold = int(units_sold_row[0] or 0)

    orders_by_status_rows = db.query(Order.status, func.count(Order.id)).group_by(Order.status).all()
    orders_by_status = {status: count for status, count in orders_by_status_rows}

    open_low_stock_alerts = db.query(InventoryAlert).filter(InventoryAlert.status == "OPEN").count()
    pending_reviews = db.query(Review).filter(Review.status == "PENDING").count()
    pending_designs = db.query(Design).filter(Design.status == "SUBMITTED").count()
    active_coupons = db.query(Coupon).filter(Coupon.is_active.is_(True)).count()
    pending_payments = db.query(Payment).filter(Payment.status.in_(["PENDING", "INITIATED"])).count()

    total_delivery_partners = db.query(DeliveryPartner).count()
    active_delivery_partners = (
        db.query(DeliveryPartner)
        .filter(DeliveryPartner.is_active.is_(True), DeliveryPartner.status != "INACTIVE")
        .count()
    )

    top_products_rows = (
        db.query(
            OrderItem.product_id,
            OrderItem.product_title,
            func.sum(OrderItem.quantity).label("units_sold"),
            func.sum(OrderItem.price * OrderItem.quantity).label("gross_sales"),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .filter(Order.status != "CANCELLED")
        .group_by(OrderItem.product_id, OrderItem.product_title)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(5)
        .all()
    )

    recent_orders = (
        db.query(Order)
        .options(
            joinedload(Order.items),
            joinedload(Order.payments),
            joinedload(Order.user),
            joinedload(Order.delivery_partner),
        )
        .order_by(Order.created_at.desc())
        .limit(10)
        .all()
    )

    return {
        "status": True,
        "data": {
            "metrics": {
                "total_users": total_users,
                "active_users": active_users,
                "inactive_users": inactive_users,
                "total_products": total_products,
                "active_products": active_products,
                "customizable_products": customizable_products,
                "total_categories": total_categories,
                "total_orders": total_orders,
                "total_units_sold": total_units_sold,
                "total_revenue": total_revenue,
                "pending_payments": pending_payments,
                "open_low_stock_alerts": open_low_stock_alerts,
                "pending_reviews": pending_reviews,
                "pending_designs": pending_designs,
                "active_coupons": active_coupons,
                "total_delivery_partners": total_delivery_partners,
                "active_delivery_partners": active_delivery_partners,
            },
            "orders_by_status": orders_by_status,
            "top_products": [
                {
                    "product_id": r[0],
                    "title": r[1],
                    "units_sold": int(r[2] or 0),
                    "gross_sales": round(float(r[3] or 0.0), 2),
                }
                for r in top_products_rows
            ],
            "recent_orders": [serialize_order(o) for o in recent_orders],
        },
    }


def admin_upload_image(payload: AdminImageUploadSchema, admin: User) -> dict:
    raw_b64 = payload.data_base64.split(",", 1)[-1] if payload.data_base64.startswith("data:") else payload.data_base64
    try:
        binary = decode_b64(raw_b64, as_bytes=True)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 image payload")

    safe_ext = Path(payload.filename or "image.png").suffix[:10] or ".png"
    stored_name = f"{new_uuid()}{safe_ext}"
    target_dir = settings.PRODUCT_UPLOAD_DIR if payload.folder == "products" else settings.UPLOAD_DIR
    target_dir.mkdir(parents=True, exist_ok=True)
    (target_dir / stored_name).write_bytes(binary)
    public_url = f"/uploads/{payload.folder}/{stored_name}"
    return {
        "status": True,
        "message": "Image uploaded",
        "data": {
            "url": public_url,
            "filename": stored_name,
            "size_kb": max(1, round(len(binary) / 1024)),
            "uploaded_by": admin.email,
        },
    }


def admin_list_products(db: Session, include_inactive: bool = True) -> dict:
    query = db.query(Product).options(joinedload(Product.category), joinedload(Product.variants))
    if not include_inactive:
        query = query.filter(Product.is_active.is_(True))
    products = query.order_by(Product.id.desc()).all()

    sales_rows = (
        db.query(
            OrderItem.product_id,
            func.coalesce(func.sum(OrderItem.quantity), 0),
            func.coalesce(func.sum(OrderItem.price * OrderItem.quantity), 0.0),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .filter(Order.status != "CANCELLED")
        .group_by(OrderItem.product_id)
        .all()
    )
    sales_map = {
        r[0]: {"units_sold": int(r[1] or 0), "gross_sales": round(float(r[2] or 0.0), 2)}
        for r in sales_rows
    }

    review_counts = dict(
        db.query(Review.product_id, func.count(Review.id)).group_by(Review.product_id).all()
    )

    items = []
    for p in products:
        row = serialize_product(p)
        s = sales_map.get(p.id, {"units_sold": 0, "gross_sales": 0.0})
        row["units_sold"] = s["units_sold"]
        row["gross_sales"] = s["gross_sales"]
        row["total_reviews_count"] = int(review_counts.get(p.id, 0))
        items.append(row)
    return {"status": True, "data": items}


def admin_delete_product(db: Session, admin: User, product_id: int, hard: bool = False) -> dict:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    title = product.name
    if hard:
        db.delete(product)
        action = "PRODUCT_DELETED"
        msg = "Product permanently deleted"
    else:
        product.is_active = False
        action = "PRODUCT_ARCHIVED"
        msg = "Product archived"
    log_audit(
        db,
        actor=admin,
        action=action,
        entity_type="product",
        entity_id=product_id,
        summary=f"{msg}: {title}",
    )
    db.commit()
    return {"status": True, "message": msg}


def admin_list_users(db: Session) -> dict:
    users = db.query(User).order_by(User.created_at.desc()).all()
    wallets = {w.user_id: w for w in db.query(Wallet).all()}

    order_stats = {
        r[0]: {"orders_count": int(r[1] or 0), "total_spent": round(float(r[2] or 0.0), 2)}
        for r in db.query(
            Order.user_id,
            func.count(Order.id),
            func.coalesce(func.sum(Order.total_amount), 0.0),
        )
        .filter(Order.status != "CANCELLED")
        .group_by(Order.user_id)
        .all()
    }
    design_counts = dict(db.query(Design.user_id, func.count(Design.id)).group_by(Design.user_id).all())
    review_counts = dict(db.query(Review.user_id, func.count(Review.id)).group_by(Review.user_id).all())

    rows = []
    for u in users:
        data = serialize_user(u)
        w = wallets.get(u.id)
        os_data = order_stats.get(u.id, {"orders_count": 0, "total_spent": 0.0})
        data["wallet_balance"] = round(float(w.balance), 2) if w else 0.0
        data["coin_balance"] = int(w.coin_balance) if w else 0
        data["orders_count"] = os_data["orders_count"]
        data["total_spent"] = os_data["total_spent"]
        data["designs_count"] = int(design_counts.get(u.id, 0))
        data["reviews_count"] = int(review_counts.get(u.id, 0))
        rows.append(data)
    return {"status": True, "data": rows}


def admin_get_user_detail(db: Session, user_id: str) -> dict:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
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
    orders = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payments), joinedload(Order.delivery_partner))
        .filter(Order.user_id == user.id)
        .order_by(Order.created_at.desc())
        .all()
    )
    designs = (
        db.query(Design)
        .options(joinedload(Design.product))
        .filter((Design.user_id == user.id) | (Design.email == user.email))
        .order_by(Design.created_at.desc())
        .all()
    )
    audits = (
        db.query(AuditLog)
        .filter((AuditLog.actor_id == user.id) | (AuditLog.target_user_id == user.id))
        .order_by(AuditLog.created_at.desc())
        .limit(50)
        .all()
    )
    db.commit()
    return {
        "status": True,
        "data": {
            "user": serialize_user(user),
            "wallet": {
                "balance": round(float(wallet.balance), 2),
                "coin_balance": int(wallet.coin_balance),
                "wallet_transactions": [
                    {
                        "id": t.id,
                        "type": t.txn_type,
                        "amount": t.amount,
                        "label": t.label,
                        "reference_id": t.reference_id,
                        "created_at": t.created_at.isoformat() if t.created_at else None,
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
                        "created_at": t.created_at.isoformat() if t.created_at else None,
                    }
                    for t in c_txns
                ],
            },
            "orders": [serialize_order(o) for o in orders],
            "designs": [
                {
                    "id": d.id,
                    "product_id": d.product_id,
                    "product_name": d.product.name if d.product else None,
                    "category": d.category,
                    "quantity": d.quantity,
                    "file_name": d.file_name,
                    "preview_url": d.preview_url,
                    "status": d.status,
                    "created_at": d.created_at.isoformat() if d.created_at else None,
                }
                for d in designs
            ],
            "audits": [
                {
                    "id": a.id,
                    "action": a.action,
                    "actor_name": a.actor_name,
                    "entity_type": a.entity_type,
                    "entity_id": a.entity_id,
                    "summary": a.summary,
                    "created_at": a.created_at.isoformat() if a.created_at else None,
                }
                for a in audits
            ],
        },
    }


def admin_update_user(db: Session, admin: User, user_id: str, payload: AdminUserUpdateSchema) -> dict:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    updates = payload.model_dump(exclude_none=True)
    if "email" in updates:
        email = updates["email"].strip().lower()
        existing = db.query(User).filter(User.email == email, User.id != user_id).first()
        if existing:
            raise HTTPException(status_code=409, detail="Email already in use")
        updates["email"] = email
    if "mobile" in updates and updates["mobile"]:
        mobile = updates["mobile"].strip()
        existing = db.query(User).filter(User.mobile == mobile, User.id != user_id).first()
        if existing:
            raise HTTPException(status_code=409, detail="Mobile already in use")
        updates["mobile"] = mobile
    if "name" in updates:
        updates["name"] = updates["name"].strip()
        user.avatar_initials = compute_initials(updates["name"])

    for k, v in updates.items():
        setattr(user, k, v)

    log_audit(
        db,
        actor=admin,
        target_user_id=user.id,
        action="USER_UPDATED",
        entity_type="user",
        entity_id=user.id,
        summary=f"Updated user {user.email} ({', '.join(updates.keys())})",
        details=updates,
    )
    db.commit()
    db.refresh(user)
    return {"status": True, "message": "User updated successfully", "data": serialize_user(user)}


def admin_delete_user(db: Session, admin: User, user_id: str) -> dict:
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="You cannot delete your own active admin account")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    email = user.email
    name = user.name
    log_audit(
        db,
        actor=admin,
        action="USER_DELETED",
        entity_type="user",
        entity_id=user_id,
        summary=f"Deleted user {name} ({email})",
    )
    db.delete(user)
    db.commit()
    return {"status": True, "message": f"User {email} deleted"}


def admin_adjust_user_wallet(
    db: Session,
    admin: User,
    user_id: str,
    payload: AdminWalletAdjustSchema,
) -> dict:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.txn_type == "CREDIT":
        wallet = credit_wallet(db, user.id, payload.amount, payload.label, reference_id=f"ADMIN-{admin.id[:6]}")
    else:
        wallet = debit_wallet(db, user.id, payload.amount, payload.label, reference_id=f"ADMIN-{admin.id[:6]}")
    log_audit(
        db,
        actor=admin,
        target_user_id=user.id,
        action=f"WALLET_{payload.txn_type}",
        entity_type="wallet",
        entity_id=wallet.id,
        summary=f"{payload.txn_type} ₹{payload.amount:.2f} for {user.email}: {payload.label}",
        details={"amount": payload.amount, "txn_type": payload.txn_type, "label": payload.label},
    )
    db.commit()
    db.refresh(wallet)
    return {
        "status": True,
        "message": f"Wallet {payload.txn_type.lower()}ed by ₹{payload.amount:,.2f}",
        "data": {"balance": wallet.balance, "coin_balance": wallet.coin_balance},
    }


def admin_adjust_user_coins(
    db: Session,
    admin: User,
    user_id: str,
    payload: AdminCoinsAdjustSchema,
) -> dict:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.txn_type == "EARN":
        wallet = credit_coins(db, user.id, payload.coins, payload.label, reference_id=f"ADMIN-{admin.id[:6]}")
    else:
        wallet = spend_coins(db, user.id, payload.coins, payload.label, reference_id=f"ADMIN-{admin.id[:6]}")
    log_audit(
        db,
        actor=admin,
        target_user_id=user.id,
        action=f"COINS_{payload.txn_type}",
        entity_type="wallet",
        entity_id=wallet.id,
        summary=f"{payload.txn_type} {payload.coins} coins for {user.email}: {payload.label}",
        details={"coins": payload.coins, "txn_type": payload.txn_type, "label": payload.label},
    )
    db.commit()
    db.refresh(wallet)
    return {
        "status": True,
        "message": f"Coins updated ({payload.txn_type} {payload.coins})",
        "data": {"balance": wallet.balance, "coin_balance": wallet.coin_balance},
    }


def admin_update_user_status(db: Session, user_id: str, is_active: bool, admin: User | None = None) -> dict:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = is_active
    log_audit(
        db,
        actor=admin,
        target_user_id=user.id,
        action="USER_STATUS_CHANGED",
        entity_type="user",
        entity_id=user.id,
        summary=f"Set {user.email} active={is_active}",
    )
    db.commit()
    return {"status": True, "message": "User status updated", "data": serialize_user(user)}


def admin_update_user_role(db: Session, user_id: str, role: str, admin: User | None = None) -> dict:
    if role not in ("user", "admin"):
        raise HTTPException(status_code=400, detail="Role must be 'user' or 'admin'")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.role = role
    log_audit(
        db,
        actor=admin,
        target_user_id=user.id,
        action="USER_ROLE_CHANGED",
        entity_type="user",
        entity_id=user.id,
        summary=f"Changed {user.email} role to {role}",
    )
    db.commit()
    return {"status": True, "message": "User role updated", "data": serialize_user(user)}


def admin_list_audits(
    db: Session,
    user_id: str | None = None,
    action: str | None = None,
    entity_type: str | None = None,
    limit: int = 150,
) -> dict:
    query = db.query(AuditLog)
    if user_id:
        query = query.filter((AuditLog.actor_id == user_id) | (AuditLog.target_user_id == user_id))
    if action:
        query = query.filter(AuditLog.action == action.upper())
    if entity_type:
        query = query.filter(AuditLog.entity_type == entity_type.lower())
    rows = query.order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(limit).all()
    return {
        "status": True,
        "data": [
            {
                "id": a.id,
                "actor_id": a.actor_id,
                "actor_name": a.actor_name,
                "actor_role": a.actor_role,
                "target_user_id": a.target_user_id,
                "action": a.action,
                "entity_type": a.entity_type,
                "entity_id": a.entity_id,
                "summary": a.summary,
                "details": json.loads(a.details_json or "{}"),
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in rows
        ],
    }


def admin_list_orders(db: Session, status_filter: str | None = None) -> dict:
    query = db.query(Order).options(
        joinedload(Order.items),
        joinedload(Order.payments),
        joinedload(Order.user),
        joinedload(Order.delivery_partner),
    )
    if status_filter:
        query = query.filter(Order.status == status_filter.upper())
    orders = query.order_by(Order.created_at.desc()).all()
    return {"status": True, "data": [serialize_order(o) for o in orders]}


def admin_update_order_status(
    db: Session,
    order_id: int,
    payload: OrderStatusUpdateSchema,
    admin: User | None = None,
) -> dict:
    order = (
        db.query(Order)
        .options(
            joinedload(Order.items),
            joinedload(Order.payments),
            joinedload(Order.user),
            joinedload(Order.delivery_partner),
        )
        .filter(Order.id == order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    prev_status = order.status
    order.status = payload.status
    if payload.status == "DELIVERED":
        if order.payment_method == "COD" and order.net_payable > 0:
            order.payment_status = "Paid (Collected on Delivery)"
            for p in order.payments:
                if p.status == "PENDING":
                    p.status = "SUCCESS"
                    p.verified_at = utcnow()
        if order.delivery_partner and prev_status != "DELIVERED":
            order.delivery_partner.completed_deliveries += 1
            order.delivery_partner.status = "ACTIVE"
    elif payload.status == "OUT_FOR_DELIVERY" and order.delivery_partner:
        order.delivery_partner.status = "ON_DELIVERY"

    log_audit(
        db,
        actor=admin,
        target_user_id=order.user_id,
        action="ORDER_STATUS_UPDATED",
        entity_type="order",
        entity_id=order.id,
        summary=f"Order {order.order_number}: {prev_status} -> {payload.status}",
    )
    db.commit()
    db.refresh(order)
    return {"status": True, "message": f"Order status updated to {payload.status}", "data": serialize_order(order)}


def admin_assign_order_partner(
    db: Session,
    admin: User,
    order_id: int,
    payload: OrderAssignPartnerSchema,
) -> dict:
    order = (
        db.query(Order)
        .options(
            joinedload(Order.items),
            joinedload(Order.payments),
            joinedload(Order.user),
            joinedload(Order.delivery_partner),
        )
        .filter(Order.id == order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if payload.delivery_partner_id is None:
        order.delivery_partner_id = None
        summary = f"Unassigned delivery partner from order {order.order_number}"
    else:
        partner = db.query(DeliveryPartner).filter(DeliveryPartner.id == payload.delivery_partner_id).first()
        if not partner:
            raise HTTPException(status_code=404, detail="Delivery partner not found")
        order.delivery_partner_id = partner.id
        if order.status in ("SHIPPED", "OUT_FOR_DELIVERY"):
            partner.status = "ON_DELIVERY"
        summary = f"Assigned delivery partner {partner.name} to order {order.order_number}"

    log_audit(
        db,
        actor=admin,
        target_user_id=order.user_id,
        action="ORDER_PARTNER_ASSIGNED",
        entity_type="order",
        entity_id=order.id,
        summary=summary,
    )
    db.commit()
    db.refresh(order)
    return {"status": True, "message": summary, "data": serialize_order(order)}


def admin_track_order(db: Session, order_id: int) -> dict:
    res = track_order(db, str(order_id), user=None)
    order = (
        db.query(Order)
        .options(joinedload(Order.delivery_partner))
        .filter(Order.id == order_id)
        .first()
    )
    if order and order.delivery_partner:
        res["data"]["delivery_partner"] = _serialize_partner(order.delivery_partner)
    else:
        res["data"]["delivery_partner"] = None
    return res


def admin_list_reviews(db: Session, status_filter: str | None = None) -> dict:
    query = db.query(Review).options(joinedload(Review.user), joinedload(Review.product))
    if status_filter:
        query = query.filter(Review.status == status_filter.upper())
    reviews = query.order_by(Review.created_at.desc()).all()
    return {
        "status": True,
        "data": [
            {
                "id": r.id,
                "product_id": r.product_id,
                "product_name": r.product.name if r.product else None,
                "user_id": r.user_id,
                "author": r.user.name if r.user else None,
                "rating": r.rating,
                "comment": r.comment,
                "status": r.status,
                "moderation_note": r.moderation_note,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in reviews
        ],
    }


def admin_moderate_review(db: Session, admin_user: User, review_id: int, payload: ReviewModerationSchema) -> dict:
    review = db.query(Review).filter(Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    review.status = payload.status
    review.moderation_note = payload.moderation_note
    review.moderated_by = admin_user.id
    db.flush()
    product = db.query(Product).filter(Product.id == review.product_id).first()
    if product:
        recalculate_product_rating(db, product)
    log_audit(
        db,
        actor=admin_user,
        target_user_id=review.user_id,
        action="REVIEW_MODERATED",
        entity_type="review",
        entity_id=review.id,
        summary=f"Review #{review.id} marked {payload.status}",
    )
    db.commit()
    return {"status": True, "message": f"Review marked as {payload.status}"}


def admin_list_payments(db: Session) -> dict:
    rows = db.query(Payment).order_by(Payment.created_at.desc()).all()
    users = {u.id: u for u in db.query(User).all()}
    orders = {o.id: o for o in db.query(Order).all()}
    result = []
    for p in rows:
        item = serialize_payment(p)
        u = users.get(p.user_id)
        o = orders.get(p.order_id)
        item["user_name"] = u.name if u else None
        item["user_email"] = u.email if u else None
        item["order_number"] = o.order_number if o else None
        item["order_status"] = o.status if o else None
        result.append(item)
    return {"status": True, "data": result}


def admin_update_payment_status(
    db: Session,
    admin: User,
    payment_id: str,
    payload: AdminPaymentStatusUpdateSchema,
) -> dict:
    payment = db.query(Payment).filter((Payment.id == payment_id) | (Payment.transaction_id == payment_id)).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found")

    prev_status = payment.status
    payment.status = payload.status
    if payload.gateway_reference:
        payment.gateway_reference = payload.gateway_reference.strip()
    elif payload.status == "SUCCESS" and not payment.gateway_reference:
        payment.gateway_reference = f"MANUAL-{new_token(6).upper()}"

    order = db.query(Order).filter(Order.id == payment.order_id).first()

    if payload.status == "SUCCESS":
        payment.verified_at = utcnow()
        receipt_body = {
            "transaction_id": payment.transaction_id,
            "order_id": payment.order_id,
            "user_id": payment.user_id,
            "amount": payment.amount,
            "status": payload.status,
            "gateway_reference": payment.gateway_reference,
            "manual_admin_verify": True,
        }
        signature = sign_payload(receipt_body)
        enc_receipt = encrypt_data(receipt_body)
        payment.gateway_payload_json = json.dumps({"encrypted": enc_receipt, "signature": signature})
        if order:
            order.payment_status = "Paid Successfully (Admin Verified)"
    elif payload.status == "FAILED":
        if order:
            order.payment_status = "Payment Failed"
    elif payload.status == "REFUNDED":
        if order:
            order.payment_status = "Refunded"
    elif payload.status in ("PENDING", "INITIATED"):
        if order:
            order.payment_status = "Payment Pending Verification"

    log_audit(
        db,
        actor=admin,
        target_user_id=payment.user_id,
        action="PAYMENT_STATUS_OVERRIDE",
        entity_type="payment",
        entity_id=payment.transaction_id,
        summary=f"Payment {payment.transaction_id}: {prev_status} -> {payload.status}"
        + (f" ({payload.note})" if payload.note else ""),
        details={"prev_status": prev_status, "new_status": payload.status, "gateway_reference": payment.gateway_reference},
    )
    db.commit()
    db.refresh(payment)
    return {
        "status": True,
        "message": f"Payment status manually updated to {payload.status}",
        "data": serialize_payment(payment),
    }


def admin_list_transactions(
    db: Session,
    period: str = "all",
    start_date: str | None = None,
    end_date: str | None = None,
    source: str = "all",
    status_filter: str | None = None,
    q: str | None = None,
) -> dict:
    start_dt, end_dt = _parse_date_range(period, start_date, end_date)
    users = {u.id: u for u in db.query(User).all()}
    orders = {o.id: o for o in db.query(Order).all()}

    items: list[dict[str, Any]] = []
    src = (source or "all").lower()

    if src in ("all", "payment"):
        for p in db.query(Payment).order_by(Payment.created_at.desc()).all():
            if not _in_range(p.created_at, start_dt, end_dt):
                continue
            u = users.get(p.user_id)
            o = orders.get(p.order_id)
            items.append(
                {
                    "id": p.id,
                    "source": "payment",
                    "reference": p.transaction_id,
                    "user_id": p.user_id,
                    "user_name": u.name if u else "Customer",
                    "user_email": u.email if u else "",
                    "order_id": p.order_id,
                    "order_number": o.order_number if o else None,
                    "method": p.method,
                    "txn_type": "PAYMENT",
                    "amount": round(float(p.amount), 2),
                    "coins": 0,
                    "status": p.status,
                    "label": f"Order {o.order_number} ({p.method})" if o else f"Payment {p.method}",
                    "gateway_reference": p.gateway_reference,
                    "created_at": p.created_at.isoformat() if p.created_at else None,
                }
            )

    if src in ("all", "wallet"):
        for wt in db.query(WalletTransaction).order_by(WalletTransaction.created_at.desc()).all():
            if not _in_range(wt.created_at, start_dt, end_dt):
                continue
            u = users.get(wt.user_id)
            items.append(
                {
                    "id": wt.id,
                    "source": "wallet",
                    "reference": wt.reference_id or wt.id[:12],
                    "user_id": wt.user_id,
                    "user_name": u.name if u else "Customer",
                    "user_email": u.email if u else "",
                    "order_id": None,
                    "order_number": wt.reference_id if (wt.reference_id or "").startswith("RDS-") else None,
                    "method": "WALLET",
                    "txn_type": wt.txn_type,
                    "amount": round(float(wt.amount), 2),
                    "coins": 0,
                    "status": "COMPLETED",
                    "label": wt.label,
                    "gateway_reference": None,
                    "created_at": wt.created_at.isoformat() if wt.created_at else None,
                }
            )

    if src in ("all", "coin"):
        for ct in db.query(CoinTransaction).order_by(CoinTransaction.created_at.desc()).all():
            if not _in_range(ct.created_at, start_dt, end_dt):
                continue
            u = users.get(ct.user_id)
            items.append(
                {
                    "id": ct.id,
                    "source": "coin",
                    "reference": ct.reference_id or ct.id[:12],
                    "user_id": ct.user_id,
                    "user_name": u.name if u else "Customer",
                    "user_email": u.email if u else "",
                    "order_id": None,
                    "order_number": ct.reference_id if (ct.reference_id or "").startswith("RDS-") else None,
                    "method": "COINS",
                    "txn_type": ct.txn_type,
                    "amount": 0.0,
                    "coins": int(ct.coins),
                    "status": "COMPLETED",
                    "label": ct.label,
                    "gateway_reference": None,
                    "created_at": ct.created_at.isoformat() if ct.created_at else None,
                }
            )

    if status_filter:
        sf = status_filter.upper()
        items = [it for it in items if (it["status"] or "").upper() == sf]

    if q:
        ql = q.strip().lower()
        items = [
            it
            for it in items
            if ql in (it["reference"] or "").lower()
            or ql in (it["user_name"] or "").lower()
            or ql in (it["user_email"] or "").lower()
            or ql in (it["label"] or "").lower()
            or ql in (it["order_number"] or "").lower()
        ]

    items.sort(key=lambda x: x["created_at"] or "", reverse=True)

    payment_success_volume = round(
        sum(it["amount"] for it in items if it["source"] == "payment" and it["status"] == "SUCCESS"),
        2,
    )
    payment_pending_volume = round(
        sum(it["amount"] for it in items if it["source"] == "payment" and it["status"] in ("PENDING", "INITIATED")),
        2,
    )
    wallet_credits = round(
        sum(it["amount"] for it in items if it["source"] == "wallet" and it["txn_type"] == "CREDIT"),
        2,
    )
    wallet_debits = round(
        sum(it["amount"] for it in items if it["source"] == "wallet" and it["txn_type"] == "DEBIT"),
        2,
    )
    coins_earned = sum(it["coins"] for it in items if it["source"] == "coin" and it["txn_type"] == "EARN")
    coins_spent = sum(it["coins"] for it in items if it["source"] == "coin" and it["txn_type"] == "SPEND")

    return {
        "status": True,
        "data": {
            "items": items,
            "summary": {
                "total_count": len(items),
                "payment_success_volume": payment_success_volume,
                "payment_pending_volume": payment_pending_volume,
                "wallet_credits": wallet_credits,
                "wallet_debits": wallet_debits,
                "coins_earned": coins_earned,
                "coins_spent": coins_spent,
                "period": period,
            },
        },
    }


def admin_list_partners(db: Session) -> dict:
    partners = db.query(DeliveryPartner).order_by(DeliveryPartner.id.desc()).all()
    active_counts = dict(
        db.query(Order.delivery_partner_id, func.count(Order.id))
        .filter(
            Order.delivery_partner_id.isnot(None),
            Order.status.notin_(["DELIVERED", "CANCELLED"]),
        )
        .group_by(Order.delivery_partner_id)
        .all()
    )
    return {
        "status": True,
        "data": [_serialize_partner(p, int(active_counts.get(p.id, 0))) for p in partners],
    }


def admin_create_partner(db: Session, admin: User, payload: DeliveryPartnerCreateSchema) -> dict:
    if db.query(DeliveryPartner).filter(DeliveryPartner.phone == payload.phone.strip()).first():
        raise HTTPException(status_code=409, detail="Delivery partner phone already exists")
    partner = DeliveryPartner(
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        email=payload.email.strip().lower() if payload.email else None,
        vehicle_type=payload.vehicle_type.strip(),
        vehicle_number=payload.vehicle_number.strip() if payload.vehicle_number else None,
        hub_city=payload.hub_city.strip(),
        status=payload.status,
        is_active=payload.status != "INACTIVE",
    )
    db.add(partner)
    db.flush()
    log_audit(
        db,
        actor=admin,
        action="PARTNER_CREATED",
        entity_type="delivery_partner",
        entity_id=partner.id,
        summary=f"Added delivery partner {partner.name} ({partner.hub_city})",
    )
    db.commit()
    db.refresh(partner)
    return {"status": True, "message": "Delivery partner added", "data": _serialize_partner(partner)}


def admin_update_partner(
    db: Session,
    admin: User,
    partner_id: int,
    payload: DeliveryPartnerUpdateSchema,
) -> dict:
    partner = db.query(DeliveryPartner).filter(DeliveryPartner.id == partner_id).first()
    if not partner:
        raise HTTPException(status_code=404, detail="Delivery partner not found")
    updates = payload.model_dump(exclude_none=True)
    if "status" in updates and "is_active" not in updates:
        updates["is_active"] = updates["status"] != "INACTIVE"
    for k, v in updates.items():
        setattr(partner, k, v)
    log_audit(
        db,
        actor=admin,
        action="PARTNER_UPDATED",
        entity_type="delivery_partner",
        entity_id=partner.id,
        summary=f"Updated delivery partner {partner.name}",
    )
    db.commit()
    db.refresh(partner)
    return {"status": True, "message": "Delivery partner updated", "data": _serialize_partner(partner)}


def admin_delete_partner(db: Session, admin: User, partner_id: int) -> dict:
    partner = db.query(DeliveryPartner).filter(DeliveryPartner.id == partner_id).first()
    if not partner:
        raise HTTPException(status_code=404, detail="Delivery partner not found")
    name = partner.name
    log_audit(
        db,
        actor=admin,
        action="PARTNER_DELETED",
        entity_type="delivery_partner",
        entity_id=partner_id,
        summary=f"Deleted delivery partner {name}",
    )
    db.delete(partner)
    db.commit()
    return {"status": True, "message": "Delivery partner deleted"}
