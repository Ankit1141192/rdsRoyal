"""Shopping cart controller: add/remove items, update quantities, coupon application, and pricing."""

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from models.cart import Cart, CartItem
from models.catalog import Product, ProductVariant
from models.loyalty_design import Customization
from models.user import User
from schemas.commerce import ApplyCouponSchema, CartAddItemSchema, CartUpdateItemSchema
from services.pricing_service import (
    calculate_cart_pricing,
    resolve_item_unit_price,
    validate_and_compute_coupon,
)


def _get_or_create_cart(db: Session, user: User) -> Cart:
    cart = (
        db.query(Cart)
        .options(
            joinedload(Cart.items).joinedload(CartItem.product),
            joinedload(Cart.items).joinedload(CartItem.variant),
            joinedload(Cart.items).joinedload(CartItem.customization),
        )
        .filter(Cart.user_id == user.id)
        .first()
    )
    if not cart:
        cart = Cart(user_id=user.id)
        db.add(cart)
        db.flush()
    return cart


def serialize_cart(db: Session, cart: Cart) -> dict:
    items_out = []
    for item in cart.items:
        if not item.product:
            continue
        unit_price, unit_mrp = resolve_item_unit_price(item)
        available_stock = item.variant.stock if item.variant else item.product.stock
        items_out.append(
            {
                "id": item.id,
                "cart_item_id": item.id,
                "cart_id": cart.id,
                "product_id": item.product_id,
                "variant_id": item.variant_id,
                "customization_id": item.customization_id,
                "title": item.product.name,
                "brand": item.product.brand,
                "image": item.product.image,
                "variant": item.variant.label if item.variant else "Standard",
                "sku": item.variant.sku if item.variant else None,
                "price": unit_price,
                "mrp": unit_mrp,
                "quantity": item.quantity,
                "line_total": round(unit_price * item.quantity, 2),
                "available_stock": available_stock,
            }
        )
    pricing = calculate_cart_pricing(db, cart.items, cart.applied_coupon_code)
    return {
        "cart_id": cart.id,
        "user_id": cart.user_id,
        "applied_coupon_code": cart.applied_coupon_code,
        "items": items_out,
        "pricing": pricing,
    }


def get_cart(db: Session, user: User) -> dict:
    cart = _get_or_create_cart(db, user)
    db.commit()
    return {"status": True, "data": serialize_cart(db, cart)}


def add_cart_item(db: Session, user: User, payload: CartAddItemSchema) -> dict:
    product = db.query(Product).filter(Product.id == payload.product_id, Product.is_active.is_(True)).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    variant = None
    if payload.variant_id is not None:
        variant = (
            db.query(ProductVariant)
            .filter(ProductVariant.id == payload.variant_id, ProductVariant.product_id == product.id)
            .first()
        )
        if not variant or not variant.is_active:
            raise HTTPException(status_code=404, detail="Product variant not found")

    if payload.customization_id is not None:
        cust = db.query(Customization).filter(Customization.id == payload.customization_id).first()
        if not cust:
            raise HTTPException(status_code=404, detail="Customization not found")

    available_stock = variant.stock if variant else product.stock
    if available_stock <= 0:
        raise HTTPException(status_code=400, detail="Product is currently out of stock")

    cart = _get_or_create_cart(db, user)
    existing = (
        db.query(CartItem)
        .filter(
            CartItem.cart_id == cart.id,
            CartItem.product_id == payload.product_id,
            CartItem.variant_id == payload.variant_id,
            CartItem.customization_id == payload.customization_id,
        )
        .first()
    )

    if existing:
        new_qty = min(existing.quantity + payload.quantity, available_stock)
        if new_qty == existing.quantity and existing.quantity >= available_stock:
            raise HTTPException(status_code=400, detail=f"Only {available_stock} unit(s) available in stock")
        existing.quantity = new_qty
    else:
        if payload.quantity > available_stock:
            raise HTTPException(status_code=400, detail=f"Only {available_stock} unit(s) available in stock")
        db.add(
            CartItem(
                cart_id=cart.id,
                product_id=payload.product_id,
                variant_id=payload.variant_id,
                customization_id=payload.customization_id,
                quantity=payload.quantity,
            )
        )

    db.commit()
    cart = _get_or_create_cart(db, user)
    return {"status": True, "message": "Item added to cart", "data": serialize_cart(db, cart)}


def update_cart_item(db: Session, user: User, cart_item_id: int, payload: CartUpdateItemSchema) -> dict:
    cart = _get_or_create_cart(db, user)
    item = db.query(CartItem).filter(CartItem.id == cart_item_id, CartItem.cart_id == cart.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Cart item not found")

    if payload.quantity <= 0:
        db.delete(item)
    else:
        available_stock = item.variant.stock if item.variant else item.product.stock
        if payload.quantity > available_stock:
            raise HTTPException(status_code=400, detail=f"Only {available_stock} unit(s) available in stock")
        item.quantity = payload.quantity

    db.commit()
    cart = _get_or_create_cart(db, user)
    return {"status": True, "message": "Cart updated", "data": serialize_cart(db, cart)}


def remove_cart_item(db: Session, user: User, cart_item_id: int) -> dict:
    cart = _get_or_create_cart(db, user)
    item = db.query(CartItem).filter(CartItem.id == cart_item_id, CartItem.cart_id == cart.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Cart item not found")
    db.delete(item)
    db.commit()
    cart = _get_or_create_cart(db, user)
    return {"status": True, "message": "Item removed from cart", "data": serialize_cart(db, cart)}


def clear_cart(db: Session, user: User) -> dict:
    cart = _get_or_create_cart(db, user)
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    cart.applied_coupon_code = None
    db.commit()
    cart = _get_or_create_cart(db, user)
    return {"status": True, "message": "Cart cleared", "data": serialize_cart(db, cart)}


def apply_coupon_to_cart(db: Session, user: User, payload: ApplyCouponSchema) -> dict:
    cart = _get_or_create_cart(db, user)
    subtotal = sum(resolve_item_unit_price(i)[0] * i.quantity for i in cart.items if i.product)
    res = validate_and_compute_coupon(db, payload.code, subtotal)
    if not res["valid"]:
        raise HTTPException(status_code=400, detail=res["message"])
    cart.applied_coupon_code = res["coupon"].code
    db.commit()
    cart = _get_or_create_cart(db, user)
    return {"status": True, "message": res["message"], "data": serialize_cart(db, cart)}


def remove_coupon_from_cart(db: Session, user: User) -> dict:
    cart = _get_or_create_cart(db, user)
    cart.applied_coupon_code = None
    db.commit()
    cart = _get_or_create_cart(db, user)
    return {"status": True, "message": "Coupon removed", "data": serialize_cart(db, cart)}
