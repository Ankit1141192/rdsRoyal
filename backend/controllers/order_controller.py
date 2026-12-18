"""Orders controller: checkout processing, order history, tracking timeline, status updates, and cancellation."""

from datetime import datetime, timedelta, timezone
import json
import secrets
from fastapi import HTTPException
from ironkit.aio import kit as aio_kit
from sqlalchemy.orm import Session, joinedload

from models.cart import Cart, CartItem
from models.catalog import Product, ProductVariant
from models.engagement import CouponUsage
from models.loyalty_design import Referral
from models.order import Order, OrderItem, Payment
from models.user import Address, User
from schemas.commerce import CheckoutSchema
from services.inventory_service import sync_low_stock_alert
from services.pricing_service import (
    calculate_cart_pricing,
    resolve_item_unit_price,
    validate_and_compute_coupon,
)
from services.wallet_service import credit_coins, credit_wallet, debit_wallet, ensure_wallet
from services.worker_service import enqueue_task
from utils.helpers import new_token, utcnow
from utils.ironkit_store import encrypt_data, get_ironkit_store, guard_clean_text

ORDER_FLOW = ["PLACED", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"]
ORDER_TIMELINE_META = {
    "PLACED": ("Order Placed", "Confirmed & queued for dispatch"),
    "PACKED": ("Packed at Kanpur Hub", "Quality checked & royal gift-sealed"),
    "SHIPPED": ("In Transit", "Handed over to Royal Express courier"),
    "OUT_FOR_DELIVERY": ("Out for Delivery", "Executive is on the way (COD Ready)"),
    "DELIVERED": ("Delivered", "Package handed over safely"),
    "CANCELLED": ("Cancelled", "Order cancelled & eligible refund processed"),
}


def serialize_order(order: Order) -> dict:
    try:
        addr_snapshot = json.loads(order.shipping_address_snapshot_json or "{}")
    except Exception:
        addr_snapshot = {}
    return {
        "id": order.id,
        "order_id": order.id,
        "order_number": order.order_number,
        "user_id": order.user_id,
        "user_name": order.user.name if order.user else None,
        "user_email": order.user.email if order.user else None,
        "address_id": order.address_id,
        "address": addr_snapshot,
        "delivery_partner_id": order.delivery_partner_id,
        "delivery_partner": (
            {
                "id": order.delivery_partner.id,
                "name": order.delivery_partner.name,
                "phone": order.delivery_partner.phone,
                "vehicle_type": order.delivery_partner.vehicle_type,
                "vehicle_number": order.delivery_partner.vehicle_number,
                "hub_city": order.delivery_partner.hub_city,
                "status": order.delivery_partner.status,
            }
            if order.delivery_partner
            else None
        ),
        "status": order.status,
        "payment_method": order.payment_method,
        "payment_status": order.payment_status,
        "coupon_code": order.coupon_code,
        "notes": order.notes,
        "estimated_delivery": order.estimated_delivery,
        "total_amount": order.total_amount,
        "net_payable": order.net_payable,
        "pricing": {
            "subtotal": order.subtotal,
            "product_discount": order.product_discount,
            "coupon_discount": order.coupon_discount,
            "shipping_fee": order.shipping_fee,
            "cod_fee": order.cod_fee,
            "wallet_used": order.wallet_used,
            "included_gst": order.gst_included,
            "total_amount": order.total_amount,
            "net_payable": order.net_payable,
            "loyalty_reward": order.loyalty_reward,
        },
        "items": [
            {
                "id": it.id,
                "order_item_id": it.id,
                "product_id": it.product_id,
                "variant_id": it.variant_id,
                "customization_id": it.customization_id,
                "title": it.product_title,
                "variant": it.variant_label,
                "image": it.image,
                "quantity": it.quantity,
                "price": it.price,
                "mrp": it.mrp,
            }
            for it in order.items
        ],
        "payments": [
            {
                "payment_id": p.id,
                "transaction_id": p.transaction_id,
                "method": p.method,
                "amount": p.amount,
                "status": p.status,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in order.payments
        ],
        "created_at": order.created_at.isoformat() if order.created_at else None,
        "updated_at": order.updated_at.isoformat() if order.updated_at else None,
    }


def checkout_order(db: Session, user: User, payload: CheckoutSchema) -> dict:
    with aio_kit.lock(f"checkout:{user.id}", timeout=15, store=get_ironkit_store()) as acquired:
        if not acquired:
            raise HTTPException(status_code=409, detail="Checkout already in progress. Please retry.")
        return _checkout_order_locked(db, user, payload)


def _checkout_order_locked(db: Session, user: User, payload: CheckoutSchema) -> dict:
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
    if not cart or not cart.items:
        raise HTTPException(status_code=400, detail="Your cart is empty")

    # Resolve delivery address
    address = None
    if payload.address_id:
        address = db.query(Address).filter(Address.id == payload.address_id, Address.user_id == user.id).first()
    if not address:
        address = (
            db.query(Address)
            .filter(Address.user_id == user.id)
            .order_by(Address.is_default.desc(), Address.created_at.desc())
            .first()
        )
    if not address:
        raise HTTPException(status_code=400, detail="Please add or select a delivery address")

    if payload.payment_method == "UPI" and (not payload.upi_id or "@" not in payload.upi_id):
        raise HTTPException(status_code=400, detail="Enter a valid UPI ID (e.g. name@okaxis)")

    # Verify stock availability for every item
    for item in cart.items:
        if not item.product or not item.product.is_active:
            raise HTTPException(status_code=400, detail="One or more products in cart are unavailable")
        if payload.payment_method == "COD" and not item.product.cod_eligible:
            raise HTTPException(status_code=400, detail=f"{item.product.name} is not eligible for COD")
        avail = item.variant.stock if item.variant else item.product.stock
        if item.quantity > avail:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for {item.product.name} (available: {avail})",
            )

    wallet = ensure_wallet(db, user.id)
    coupon_code = payload.coupon_code or cart.applied_coupon_code
    use_wallet = payload.use_wallet or payload.payment_method == "WALLET"
    wallet_available = wallet.balance if use_wallet else 0.0

    pricing = calculate_cart_pricing(
        db,
        cart.items,
        coupon_code=coupon_code,
        use_wallet_balance=wallet_available,
        payment_method=payload.payment_method,
    )

    if coupon_code and not pricing["coupon_valid"]:
        raise HTTPException(status_code=400, detail=pricing["coupon_message"] or "Invalid coupon")

    if payload.payment_method == "WALLET" and pricing["net_payable"] > 0:
        raise HTTPException(
            status_code=400,
            detail="Wallet balance is lower than total payable. Use COD/UPI for the remaining amount or top up wallet.",
        )

    order_number = f"RDS-{datetime.now(timezone.utc).year}-{secrets.randbelow(900000) + 100000}"
    eta_dt = datetime.now(timezone.utc) + timedelta(days=3)
    estimated_delivery = eta_dt.strftime("%a, %d %b %Y")

    addr_snapshot = {
        "id": address.id,
        "label": address.label,
        "full_name": address.full_name,
        "phone": address.phone,
        "line1": address.line1,
        "city": address.city,
        "state": address.state,
        "pincode": address.pincode,
    }

    if payload.payment_method == "COD":
        payment_status = "Paid via Wallet" if pricing["net_payable"] == 0 else "Cash on Delivery (Pending)"
        pay_row_status = "SUCCESS" if pricing["net_payable"] == 0 else "PENDING"
    elif payload.payment_method == "WALLET":
        payment_status = "Paid via Wallet"
        pay_row_status = "SUCCESS"
    else:
        payment_status = "Paid Successfully"
        pay_row_status = "SUCCESS"

    order = Order(
        order_number=order_number,
        user_id=user.id,
        address_id=address.id,
        shipping_address_snapshot_json=json.dumps(addr_snapshot),
        subtotal=pricing["subtotal"],
        product_discount=pricing["product_discount"],
        coupon_code=pricing["coupon_code"],
        coupon_discount=pricing["coupon_discount"],
        shipping_fee=pricing["shipping_fee"],
        cod_fee=pricing["cod_fee"],
        wallet_used=pricing["wallet_used"],
        gst_included=pricing["included_gst"],
        total_amount=pricing["total_amount"],
        net_payable=pricing["net_payable"],
        loyalty_reward=pricing["loyalty_reward"],
        status="PLACED",
        payment_method=payload.payment_method,
        payment_status=payment_status,
        notes=guard_clean_text(payload.notes, "notes", strict=False) if (payload.notes or "").strip() else "",
        estimated_delivery=estimated_delivery,
    )
    db.add(order)
    db.flush()

    # Create order items and decrement stock
    for item in cart.items:
        unit_price, unit_mrp = resolve_item_unit_price(item)
        db.add(
            OrderItem(
                order_id=order.id,
                product_id=item.product_id,
                variant_id=item.variant_id,
                customization_id=item.customization_id,
                product_title=item.product.name,
                variant_label=item.variant.label if item.variant else "Standard",
                image=item.product.image,
                quantity=item.quantity,
                price=unit_price,
                mrp=unit_mrp,
            )
        )
        if item.variant:
            item.variant.stock = max(0, item.variant.stock - item.quantity)
            item.product.stock = max(0, item.product.stock - item.quantity)
            sync_low_stock_alert(db, item.product, item.variant)
            sync_low_stock_alert(db, item.product)
        else:
            item.product.stock = max(0, item.product.stock - item.quantity)
            sync_low_stock_alert(db, item.product)

    # Record coupon usage
    if pricing["coupon_code"]:
        c_res = validate_and_compute_coupon(db, pricing["coupon_code"], pricing["subtotal"])
        if c_res["valid"] and c_res["coupon"]:
            c_res["coupon"].used_count += 1
            db.add(
                CouponUsage(
                    coupon_id=c_res["coupon"].id,
                    user_id=user.id,
                    order_id=order.id,
                    discount_applied=pricing["coupon_discount"],
                )
            )

    # Debit wallet if used, credit loyalty coins + cashback
    if pricing["wallet_used"] > 0:
        debit_wallet(db, user.id, pricing["wallet_used"], f"Order Payment ({order_number})", reference_id=order_number)
    if pricing["loyalty_reward"] > 0:
        credit_wallet(
            db,
            user.id,
            pricing["loyalty_reward"],
            f"2% Royal Cashback ({order_number})",
            reference_id=order_number,
        )
        credit_coins(
            db,
            user.id,
            pricing["loyalty_reward"],
            f"Order Cashback Coins ({order_number})",
            reference_id=order_number,
        )

    # Complete pending referral reward on user's first order
    pending_ref = (
        db.query(Referral)
        .filter(Referral.referred_user_id == user.id, Referral.status == "PENDING")
        .first()
    )
    if pending_ref:
        pending_ref.status = "COMPLETED"
        pending_ref.completed_at = utcnow()
        credit_wallet(
            db,
            pending_ref.referrer_id,
            pending_ref.reward_wallet_amount,
            f"Referral Bonus for {user.name}",
            reference_id=order_number,
        )
        credit_coins(
            db,
            pending_ref.referrer_id,
            pending_ref.reward_coins,
            f"Referral Coins for {user.name}",
            reference_id=order_number,
        )

    # Create payment record with encrypted metadata via ironkit
    txn_id = f"TXN-{new_token(12).upper()}"
    enc_meta = encrypt_data(
        {"order_number": order_number, "method": payload.payment_method, "upi_id": payload.upi_id}
    )
    db.add(
        Payment(
            order_id=order.id,
            user_id=user.id,
            transaction_id=txn_id,
            method=payload.payment_method,
            amount=pricing["net_payable"] if pricing["net_payable"] > 0 else pricing["wallet_used"],
            status=pay_row_status,
            upi_id=payload.upi_id if payload.payment_method == "UPI" else None,
            gateway_payload_json=json.dumps({"encrypted": enc_meta}),
            verified_at=utcnow() if pay_row_status == "SUCCESS" else None,
        )
    )

    # Clear cart
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    cart.applied_coupon_code = None

    db.commit()
    order = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payments))
        .filter(Order.id == order.id)
        .first()
    )
    task_id = enqueue_task(
        "ORDER_CONFIRMATION",
        {"order_number": order_number, "user_id": user.id, "total_amount": pricing["total_amount"]},
    )
    data = serialize_order(order)
    data["background_task_id"] = task_id
    return {"status": True, "message": f"Order {order_number} confirmed!", "data": data}


def list_user_orders(db: Session, user: User) -> dict:
    orders = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payments))
        .filter(Order.user_id == user.id)
        .order_by(Order.created_at.desc())
        .all()
    )
    return {"status": True, "data": [serialize_order(o) for o in orders]}


def _find_order_for_user(db: Session, identifier: str, user: User) -> Order:
    query = db.query(Order).options(joinedload(Order.items), joinedload(Order.payments))
    if identifier.isdigit():
        order = query.filter(Order.id == int(identifier)).first()
    else:
        order = query.filter(Order.order_number == identifier.upper()).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.user_id != user.id and (user.role or "").lower() != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to access this order")
    return order


def get_order_detail(db: Session, user: User, identifier: str) -> dict:
    order = _find_order_for_user(db, identifier, user)
    return {"status": True, "data": serialize_order(order)}


def track_order(db: Session, identifier: str, user: User | None = None) -> dict:
    query = db.query(Order).options(joinedload(Order.items), joinedload(Order.payments))
    if identifier.isdigit():
        order = query.filter(Order.id == int(identifier)).first()
    else:
        order = query.filter(Order.order_number == identifier.upper()).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if user and order.user_id != user.id and (user.role or "").lower() != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to track this order")

    current_idx = ORDER_FLOW.index(order.status) if order.status in ORDER_FLOW else -1
    timeline = []
    for idx, step_key in enumerate(ORDER_FLOW):
        title, subtitle = ORDER_TIMELINE_META[step_key]
        timeline.append(
            {
                "key": step_key,
                "label": title,
                "subtitle": subtitle,
                "completed": order.status != "CANCELLED" and idx <= current_idx,
                "current": order.status == step_key,
            }
        )
    if order.status == "CANCELLED":
        title, subtitle = ORDER_TIMELINE_META["CANCELLED"]
        timeline.append({"key": "CANCELLED", "label": title, "subtitle": subtitle, "completed": True, "current": True})

    return {
        "status": True,
        "data": {
            "order_id": order.id,
            "order_number": order.order_number,
            "status": order.status,
            "payment_status": order.payment_status,
            "estimated_delivery": order.estimated_delivery,
            "timeline": timeline,
        },
    }


def advance_order_status(db: Session, user: User, identifier: str) -> dict:
    order = _find_order_for_user(db, identifier, user)
    if order.status == "CANCELLED":
        raise HTTPException(status_code=400, detail="Cannot advance a cancelled order")
    if order.status not in ORDER_FLOW:
        raise HTTPException(status_code=400, detail="Unknown order status")
    idx = ORDER_FLOW.index(order.status)
    if idx >= len(ORDER_FLOW) - 1:
        return {"status": True, "message": "Order is already delivered", "data": serialize_order(order)}

    next_status = ORDER_FLOW[idx + 1]
    order.status = next_status
    if next_status == "DELIVERED" and order.payment_method == "COD" and order.net_payable > 0:
        order.payment_status = "Paid (Collected on Delivery)"
        for p in order.payments:
            if p.status == "PENDING":
                p.status = "SUCCESS"
                p.verified_at = utcnow()
    db.commit()
    db.refresh(order)
    return {"status": True, "message": f"Order status updated to {next_status}", "data": serialize_order(order)}


def cancel_order(db: Session, user: User, identifier: str) -> dict:
    order = _find_order_for_user(db, identifier, user)
    if order.status in ("DELIVERED", "CANCELLED"):
        raise HTTPException(status_code=400, detail=f"Order cannot be cancelled when {order.status}")

    # Restore inventory
    for item in order.items:
        if item.product_id:
            product = db.query(Product).filter(Product.id == item.product_id).first()
            if product:
                product.stock += item.quantity
                if item.variant_id:
                    variant = db.query(ProductVariant).filter(ProductVariant.id == item.variant_id).first()
                    if variant:
                        variant.stock += item.quantity
                        sync_low_stock_alert(db, product, variant)
                sync_low_stock_alert(db, product)

    refund_amount = (
        order.wallet_used
        if order.payment_method == "COD"
        else (order.net_payable + order.wallet_used)
    )
    order.status = "CANCELLED"
    if refund_amount > 0:
        order.payment_status = "Refunded to Wallet"
        credit_wallet(
            db,
            order.user_id,
            refund_amount,
            f"Refund for Cancelled Order ({order.order_number})",
            reference_id=order.order_number,
        )
        for p in order.payments:
            if p.status == "SUCCESS":
                p.status = "REFUNDED"
    else:
        order.payment_status = "Cancelled"

    db.commit()
    db.refresh(order)
    return {"status": True, "message": f"Order {order.order_number} cancelled", "data": serialize_order(order)}
