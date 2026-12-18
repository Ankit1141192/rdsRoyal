"""Coupon validation and cart/checkout pricing calculation service."""

from datetime import datetime, timezone
from sqlalchemy.orm import Session

from models.cart import CartItem
from models.engagement import Coupon

FREE_SHIPPING_THRESHOLD = 999.0
STANDARD_SHIPPING_FEE = 79.0
COD_HANDLING_FEE = 0.0


def _ensure_aware(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def validate_and_compute_coupon(db: Session, code: str | None, subtotal: float) -> dict:
    """Validate a coupon against database rules, expiry, usage limits, and order subtotal."""
    normalized = (code or "").strip().upper()
    if not normalized:
        return {
            "valid": False,
            "coupon": None,
            "discount": 0.0,
            "free_shipping": False,
            "message": "Enter a coupon code.",
        }

    coupon = db.query(Coupon).filter(Coupon.code == normalized).first()
    if not coupon or not coupon.is_active:
        return {
            "valid": False,
            "coupon": None,
            "discount": 0.0,
            "free_shipping": False,
            "message": f'Coupon "{normalized}" is invalid or inactive.',
        }

    expiry = _ensure_aware(coupon.expiry_date)
    if expiry and expiry < datetime.now(timezone.utc):
        return {
            "valid": False,
            "coupon": None,
            "discount": 0.0,
            "free_shipping": False,
            "message": f'Coupon "{normalized}" has expired.',
        }

    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return {
            "valid": False,
            "coupon": None,
            "discount": 0.0,
            "free_shipping": False,
            "message": f'Coupon "{normalized}" has reached its redemption limit.',
        }

    if subtotal < coupon.min_order_amount:
        gap = round(coupon.min_order_amount - subtotal)
        return {
            "valid": False,
            "coupon": None,
            "discount": 0.0,
            "free_shipping": False,
            "message": f"Add ₹{gap:,} more to unlock {coupon.code}.",
        }

    if coupon.discount_type == "freeship":
        return {
            "valid": True,
            "coupon": coupon,
            "discount": 0.0,
            "free_shipping": True,
            "message": f"{coupon.code} applied! Express shipping is now FREE.",
        }

    discount = 0.0
    if coupon.discount_type == "percent":
        raw_discount = round((subtotal * coupon.discount) / 100.0)
        max_cap = coupon.max_discount_amount if coupon.max_discount_amount > 0 else raw_discount
        discount = float(min(raw_discount, max_cap, subtotal))
    elif coupon.discount_type == "flat":
        discount = float(min(coupon.discount, subtotal))

    return {
        "valid": True,
        "coupon": coupon,
        "discount": discount,
        "free_shipping": False,
        "message": f"{coupon.code} applied! You save ₹{int(discount):,}.",
    }


def resolve_item_unit_price(item: CartItem) -> tuple[float, float]:
    """Return effective (unit_price, unit_mrp) including variant override and customization adjustment."""
    product = item.product
    base_price = (
        item.variant.price_override
        if item.variant and item.variant.price_override is not None
        else product.price
    )
    customization_adj = item.customization.unit_price_adjustment if item.customization else 0.0
    unit_price = float(base_price + customization_adj)
    unit_mrp = float(max(product.mrp or unit_price, unit_price))
    return unit_price, unit_mrp


def calculate_cart_pricing(
    db: Session,
    cart_items: list[CartItem],
    coupon_code: str | None = None,
    use_wallet_balance: float = 0.0,
    payment_method: str = "COD",
) -> dict:
    """Compute complete cart/checkout pricing breakdown matching business rules."""
    item_count = sum(item.quantity for item in cart_items)
    mrp_total = 0.0
    subtotal = 0.0

    for item in cart_items:
        unit_price, unit_mrp = resolve_item_unit_price(item)
        subtotal += unit_price * item.quantity
        mrp_total += unit_mrp * item.quantity

    product_discount = max(0.0, mrp_total - subtotal)
    coupon_result = (
        validate_and_compute_coupon(db, coupon_code, subtotal) if coupon_code else None
    )
    coupon_discount = coupon_result["discount"] if coupon_result and coupon_result["valid"] else 0.0
    free_shipping_by_coupon = bool(
        coupon_result and coupon_result["valid"] and coupon_result["free_shipping"]
    )

    after_coupon = max(0.0, subtotal - coupon_discount)
    shipping_fee = (
        0.0
        if subtotal == 0 or subtotal >= FREE_SHIPPING_THRESHOLD or free_shipping_by_coupon
        else STANDARD_SHIPPING_FEE
    )
    cod_fee = COD_HANDLING_FEE if payment_method == "COD" else 0.0
    gross_payable = after_coupon + shipping_fee + cod_fee
    wallet_used = float(min(max(0.0, use_wallet_balance), gross_payable))
    net_payable = float(max(0.0, gross_payable - wallet_used))

    included_gst = float(round(after_coupon - after_coupon / 1.12))
    total_savings = float(
        product_discount
        + coupon_discount
        + (STANDARD_SHIPPING_FEE if shipping_fee == 0 and subtotal > 0 else 0.0)
    )
    free_shipping_progress = (
        min(100, round((subtotal / FREE_SHIPPING_THRESHOLD) * 100)) if subtotal > 0 else 0
    )
    amount_to_free_shipping = float(max(0.0, FREE_SHIPPING_THRESHOLD - subtotal))
    loyalty_reward = int(round(after_coupon * 0.02))

    return {
        "item_count": item_count,
        "mrp_total": round(mrp_total, 2),
        "subtotal": round(subtotal, 2),
        "product_discount": round(product_discount, 2),
        "coupon_code": coupon_result["coupon"].code if coupon_result and coupon_result["valid"] else None,
        "coupon_valid": bool(coupon_result and coupon_result["valid"]),
        "coupon_message": coupon_result["message"] if coupon_result else None,
        "coupon_discount": round(coupon_discount, 2),
        "shipping_fee": round(shipping_fee, 2),
        "cod_fee": round(cod_fee, 2),
        "wallet_used": round(wallet_used, 2),
        "total_amount": round(gross_payable, 2),
        "net_payable": round(net_payable, 2),
        "included_gst": included_gst,
        "total_savings": round(total_savings, 2),
        "free_shipping_progress": free_shipping_progress,
        "amount_to_free_shipping": round(amount_to_free_shipping, 2),
        "loyalty_reward": loyalty_reward,
    }
