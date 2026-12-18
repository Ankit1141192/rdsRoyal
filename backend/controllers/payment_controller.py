"""Payments controller: gateway initiation, verification, AES-256-GCM encryption, and Ed25519 receipts."""

import json
from fastapi import HTTPException
from ironkit.aio import kit as aio_kit
from sqlalchemy.orm import Session

from models.order import Order, Payment
from models.user import User
from schemas.commerce import PaymentInitiateSchema, PaymentVerifySchema
from services.worker_service import enqueue_task
from utils.helpers import new_token, utcnow
from utils.ironkit_store import decrypt_data, encrypt_data, get_ironkit_store, sign_payload, verify_signature


def serialize_payment(p: Payment) -> dict:
    signature = None
    if p.gateway_payload_json:
        try:
            meta = json.loads(p.gateway_payload_json)
            if isinstance(meta, dict):
                signature = meta.get("signature")
        except Exception:
            pass
    return {
        "id": p.id,
        "payment_id": p.id,
        "order_id": p.order_id,
        "user_id": p.user_id,
        "transaction_id": p.transaction_id,
        "method": p.method,
        "amount": p.amount,
        "status": p.status,
        "upi_id": p.upi_id,
        "gateway_reference": p.gateway_reference,
        "receipt_signature": signature,
        "created_at": p.created_at.isoformat() if p.created_at else None,
        "verified_at": p.verified_at.isoformat() if p.verified_at else None,
    }


def initiate_payment(db: Session, user: User, payload: PaymentInitiateSchema) -> dict:
    with aio_kit.lock(f"payment:init:{payload.order_id}", timeout=15, store=get_ironkit_store()) as acquired:
        if not acquired:
            raise HTTPException(status_code=409, detail="Payment initiation already in progress")
        order = db.query(Order).filter(Order.id == payload.order_id, Order.user_id == user.id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        if order.status == "CANCELLED":
            raise HTTPException(status_code=400, detail="Cannot pay for a cancelled order")

        txn_id = f"TXN-{new_token(12).upper()}"
        enc_payload = encrypt_data(
            {"order_number": order.order_number, "method": payload.method, "upi_id": payload.upi_id}
        )
        payment = Payment(
            order_id=order.id,
            user_id=user.id,
            transaction_id=txn_id,
            method=payload.method,
            amount=order.net_payable if order.net_payable > 0 else order.total_amount,
            status="INITIATED" if payload.method != "COD" else "PENDING",
            upi_id=payload.upi_id,
            gateway_payload_json=json.dumps({"encrypted": enc_payload}),
        )
        db.add(payment)
        db.commit()
        db.refresh(payment)
        return {"status": True, "message": "Payment initiated", "data": serialize_payment(payment)}


def verify_payment(db: Session, user: User, payload: PaymentVerifySchema) -> dict:
    with aio_kit.lock(f"payment:verify:{payload.transaction_id}", timeout=15, store=get_ironkit_store()) as acquired:
        if not acquired:
            raise HTTPException(status_code=409, detail="Payment verification already in progress")
        payment = (
            db.query(Payment)
            .filter(Payment.transaction_id == payload.transaction_id, Payment.user_id == user.id)
            .first()
        )
        if not payment:
            raise HTTPException(status_code=404, detail="Payment transaction not found")

        payment.status = payload.status
        payment.gateway_reference = payload.gateway_reference or f"GW-{new_token(8).upper()}"
        receipt_body = {
            "transaction_id": payment.transaction_id,
            "order_id": payment.order_id,
            "user_id": payment.user_id,
            "amount": payment.amount,
            "status": payload.status,
            "gateway_reference": payment.gateway_reference,
        }
        signature = sign_payload(receipt_body)
        enc_receipt = encrypt_data(receipt_body)
        payment.gateway_payload_json = json.dumps({"encrypted": enc_receipt, "signature": signature})

        if payload.status == "SUCCESS":
            payment.verified_at = utcnow()
            payment.order.payment_status = "Paid Successfully"
        else:
            payment.order.payment_status = "Payment Failed"

        db.commit()
        db.refresh(payment)
        enqueue_task(
            "PAYMENT_AUDIT",
            {
                "transaction_id": payment.transaction_id,
                "status": payment.status,
                "amount": payment.amount,
                "signature": signature,
            },
        )
        return {"status": True, "message": f"Payment marked as {payload.status}", "data": serialize_payment(payment)}


def list_user_payments(db: Session, user: User) -> dict:
    rows = (
        db.query(Payment)
        .filter(Payment.user_id == user.id)
        .order_by(Payment.created_at.desc())
        .all()
    )
    return {"status": True, "data": [serialize_payment(p) for p in rows]}


def get_payment_detail(db: Session, user: User, payment_id: str) -> dict:
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.user_id != user.id and (user.role or "").lower() != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    return {"status": True, "data": serialize_payment(payment)}


def verify_payment_receipt(db: Session, user: User, payment_id: str) -> dict:
    """Decrypt AES-256-GCM receipt payload and verify Ed25519 signature."""
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.user_id != user.id and (user.role or "").lower() != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")

    if not payment.gateway_payload_json:
        return {"status": True, "data": {"signed": False, "valid": False, "receipt": None}}

    meta = json.loads(payment.gateway_payload_json)
    enc = meta.get("encrypted")
    sig = meta.get("signature")
    receipt = decrypt_data(enc) if enc else None
    sig_valid = bool(receipt and sig and verify_signature(receipt, sig))
    return {
        "status": True,
        "data": {
            "signed": bool(sig),
            "valid": sig_valid,
            "signature": sig,
            "receipt": receipt,
        },
    }
