"""User profile, preferences, addresses, and wishlist controller."""

import json
from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from controllers.auth_controller import serialize_user
from models.catalog import Product, WishlistItem
from models.user import Address, User
from schemas.auth import (
    AddressCreateSchema,
    AddressUpdateSchema,
    UserProfileUpdateSchema,
    UserSettingsUpdateSchema,
)
from utils.helpers import compute_initials
from utils.ironkit_store import guard_clean_text


def serialize_address(addr: Address) -> dict:
    return {
        "id": addr.id,
        "address_id": addr.id,
        "user_id": addr.user_id,
        "label": addr.label,
        "full_name": addr.full_name,
        "phone": addr.phone,
        "line1": addr.line1,
        "city": addr.city,
        "state": addr.state,
        "pincode": addr.pincode,
        "is_default": addr.is_default,
        "is_billing": addr.is_billing,
        "created_at": addr.created_at.isoformat() if addr.created_at else None,
    }


def update_profile(db: Session, user: User, payload: UserProfileUpdateSchema) -> dict:
    if payload.name is not None:
        user.name = guard_clean_text(payload.name, "name")
        user.avatar_initials = compute_initials(user.name)
    if payload.username is not None:
        clean_un = guard_clean_text(payload.username, "username").lower()
        existing = db.query(User).filter(User.username == clean_un, User.id != user.id).first()
        if existing:
            raise HTTPException(status_code=409, detail="Username already taken")
        user.username = clean_un
    if payload.mobile is not None:
        clean_mob = guard_clean_text(payload.mobile, "mobile") if payload.mobile.strip() else ""
        if clean_mob:
            existing = db.query(User).filter(User.mobile == clean_mob, User.id != user.id).first()
            if existing:
                raise HTTPException(status_code=409, detail="Mobile number already registered")
        user.mobile = clean_mob or None
    if payload.city is not None:
        user.city = guard_clean_text(payload.city, "city")
    if payload.profile_photo is not None:
        user.profile_photo = payload.profile_photo

    db.commit()
    db.refresh(user)
    return {"status": True, "message": "Profile updated successfully", "data": serialize_user(user)}


def update_settings(db: Session, user: User, payload: UserSettingsUpdateSchema) -> dict:
    try:
        current = json.loads(user.settings_json or "{}")
    except Exception:
        current = {}
    updates = payload.model_dump(exclude_none=True)
    current.update(updates)
    user.settings_json = json.dumps(current)
    db.commit()
    db.refresh(user)
    return {"status": True, "message": "Preferences saved", "data": current}


def list_addresses(db: Session, user: User) -> dict:
    rows = (
        db.query(Address)
        .filter(Address.user_id == user.id)
        .order_by(Address.is_default.desc(), Address.created_at.desc())
        .all()
    )
    return {"status": True, "data": [serialize_address(a) for a in rows]}


def create_address(db: Session, user: User, payload: AddressCreateSchema) -> dict:
    has_existing = db.query(Address).filter(Address.user_id == user.id).count() > 0
    make_default = payload.is_default or not has_existing
    if make_default:
        db.query(Address).filter(Address.user_id == user.id).update({"is_default": False})

    addr = Address(
        user_id=user.id,
        label=guard_clean_text(payload.label, "label"),
        full_name=guard_clean_text(payload.full_name, "full_name"),
        phone=guard_clean_text(payload.phone, "phone"),
        line1=guard_clean_text(payload.line1, "line1"),
        city=guard_clean_text(payload.city, "city"),
        state=guard_clean_text(payload.state, "state"),
        pincode=guard_clean_text(payload.pincode, "pincode"),
        is_default=make_default,
        is_billing=payload.is_billing,
    )
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return {"status": True, "message": "Delivery address saved", "data": serialize_address(addr)}


def update_address(db: Session, user: User, address_id: str, payload: AddressUpdateSchema) -> dict:
    addr = db.query(Address).filter(Address.id == address_id, Address.user_id == user.id).first()
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found")

    updates = payload.model_dump(exclude_none=True)
    if updates.get("is_default"):
        db.query(Address).filter(Address.user_id == user.id, Address.id != addr.id).update({"is_default": False})

    for field, val in updates.items():
        setattr(addr, field, val.strip() if isinstance(val, str) else val)

    db.commit()
    db.refresh(addr)
    return {"status": True, "message": "Address updated", "data": serialize_address(addr)}


def set_primary_address(db: Session, user: User, address_id: str) -> dict:
    addr = db.query(Address).filter(Address.id == address_id, Address.user_id == user.id).first()
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found")
    db.query(Address).filter(Address.user_id == user.id).update({"is_default": False})
    addr.is_default = True
    db.commit()
    db.refresh(addr)
    return {"status": True, "message": "Primary location updated", "data": serialize_address(addr)}


def delete_address(db: Session, user: User, address_id: str) -> dict:
    addr = db.query(Address).filter(Address.id == address_id, Address.user_id == user.id).first()
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found")
    was_default = addr.is_default
    db.delete(addr)
    db.flush()
    if was_default:
        nxt = db.query(Address).filter(Address.user_id == user.id).first()
        if nxt:
            nxt.is_default = True
    db.commit()
    return {"status": True, "message": "Address removed"}


def list_wishlist(db: Session, user: User) -> dict:
    items = (
        db.query(WishlistItem)
        .options(joinedload(WishlistItem.product).joinedload(Product.category))
        .filter(WishlistItem.user_id == user.id)
        .order_by(WishlistItem.created_at.desc())
        .all()
    )
    data = []
    for item in items:
        p = item.product
        if not p:
            continue
        data.append(
            {
                "wishlist_id": item.id,
                "product_id": p.id,
                "name": p.name,
                "price": p.price,
                "mrp": p.mrp,
                "discount_percent": p.discount_percent,
                "image": p.image,
                "brand": p.brand,
                "category_name": p.category.name if p.category else None,
                "stock": p.stock,
                "added_at": item.created_at.isoformat() if item.created_at else None,
            }
        )
    return {"status": True, "data": data}


def toggle_wishlist(db: Session, user: User, product_id: int) -> dict:
    product = db.query(Product).filter(Product.id == product_id, Product.is_active.is_(True)).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    existing = (
        db.query(WishlistItem)
        .filter(WishlistItem.user_id == user.id, WishlistItem.product_id == product_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"status": True, "in_wishlist": False, "message": "Removed from favorites"}

    item = WishlistItem(user_id=user.id, product_id=product_id)
    db.add(item)
    db.commit()
    return {"status": True, "in_wishlist": True, "message": "Saved to favorites"}


def remove_from_wishlist(db: Session, user: User, product_id: int) -> dict:
    existing = (
        db.query(WishlistItem)
        .filter(WishlistItem.user_id == user.id, WishlistItem.product_id == product_id)
        .first()
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Wishlist item not found")
    db.delete(existing)
    db.commit()
    return {"status": True, "message": "Removed from favorites"}
