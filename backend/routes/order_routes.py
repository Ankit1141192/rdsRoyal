"""Orders, checkout, tracking, cancellation, and pincode serviceability routes."""

from fastapi import APIRouter, Depends, Request
from ironkit import kit
from sqlalchemy.orm import Session

from config.database import get_db
from controllers.order_controller import (
    advance_order_status,
    cancel_order,
    checkout_order,
    get_order_detail,
    list_user_orders,
    track_order,
)
from models.user import User
from schemas.commerce import CheckoutSchema
from utils.helpers import check_pincode_serviceability
from utils.protection import token_bucket_guard
from utils.security import get_current_user, get_optional_user

router = APIRouter(prefix="/api/v1/orders", tags=["Orders"])


@router.get("/serviceability/{pincode}")
def pincode_serviceability(pincode: str):
    return {"status": True, "data": check_pincode_serviceability(pincode)}


@router.post("/checkout", status_code=201)
@kit.body_limit("256KB")
async def checkout(
    request: Request,
    payload: CheckoutSchema,
    user: User = Depends(get_current_user),
    _rl: dict = Depends(token_bucket_guard("orders_checkout", capacity=20, refill_rate="5/S")),
    db: Session = Depends(get_db),
):
    res = checkout_order(db, user, payload)
    return kit.res.s(data=res["data"], message=res["message"], code=201)


@router.get("")
def get_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return list_user_orders(db, user)


@router.get("/track/{identifier}")
def track_user_order(
    identifier: str,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return track_order(db, identifier, user)


@router.get("/{identifier}")
def get_order(
    identifier: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_order_detail(db, user, identifier)


@router.patch("/{identifier}/advance")
def advance_order(
    identifier: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return advance_order_status(db, user, identifier)


@router.post("/{identifier}/cancel")
def cancel_user_order(
    identifier: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return cancel_order(db, user, identifier)
