"""Shopping cart routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from config.database import get_db
from controllers.cart_controller import (
    add_cart_item,
    apply_coupon_to_cart,
    clear_cart,
    get_cart,
    remove_cart_item,
    remove_coupon_from_cart,
    update_cart_item,
)
from models.user import User
from schemas.commerce import ApplyCouponSchema, CartAddItemSchema, CartUpdateItemSchema
from utils.security import get_current_user

router = APIRouter(prefix="/api/v1/cart", tags=["Cart"])


@router.get("")
def fetch_cart(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_cart(db, user)


@router.post("/items", status_code=201)
def add_item(
    payload: CartAddItemSchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return add_cart_item(db, user, payload)


@router.put("/items/{cart_item_id}")
def update_item(
    cart_item_id: int,
    payload: CartUpdateItemSchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return update_cart_item(db, user, cart_item_id, payload)


@router.delete("/items/{cart_item_id}")
def delete_item(
    cart_item_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return remove_cart_item(db, user, cart_item_id)


@router.delete("")
def empty_cart(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return clear_cart(db, user)


@router.post("/apply-coupon")
def apply_coupon(
    payload: ApplyCouponSchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return apply_coupon_to_cart(db, user, payload)


@router.delete("/coupon")
def remove_coupon(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return remove_coupon_from_cart(db, user)
