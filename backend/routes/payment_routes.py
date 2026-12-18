"""Payments gateway initiation, verification, Ed25519 receipt verification, and transaction log routes."""

from fastapi import APIRouter, Depends
from ironkit import kit
from sqlalchemy.orm import Session

from config.database import get_db
from controllers.payment_controller import (
    get_payment_detail,
    initiate_payment,
    list_user_payments,
    verify_payment,
    verify_payment_receipt,
)
from models.user import User
from schemas.commerce import PaymentInitiateSchema, PaymentVerifySchema
from utils.protection import token_bucket_guard
from utils.security import get_current_user

router = APIRouter(prefix="/api/v1/payments", tags=["Payments"])


@router.post("/initiate", status_code=201)
def initiate(
    payload: PaymentInitiateSchema,
    user: User = Depends(get_current_user),
    _rl: dict = Depends(token_bucket_guard("payments_initiate", capacity=30, refill_rate="5/S")),
    db: Session = Depends(get_db),
):
    res = initiate_payment(db, user, payload)
    return kit.res.s(data=res["data"], message=res["message"], code=201)


@router.post("/verify")
def verify(
    payload: PaymentVerifySchema,
    user: User = Depends(get_current_user),
    _rl: dict = Depends(token_bucket_guard("payments_verify", capacity=30, refill_rate="5/S")),
    db: Session = Depends(get_db),
):
    res = verify_payment(db, user, payload)
    return kit.res.s(data=res["data"], message=res["message"])


@router.get("")
def get_payments(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    res = list_user_payments(db, user)
    return kit.res.s(data=res["data"], message="Payments fetched")


@router.get("/{payment_id}/receipt")
def verify_receipt(
    payment_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    res = verify_payment_receipt(db, user, payment_id)
    return kit.res.s(data=res["data"], message="Payment receipt verified")


@router.get("/{payment_id}")
def get_payment(
    payment_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    res = get_payment_detail(db, user, payment_id)
    return kit.res.s(data=res["data"], message="Payment fetched")
