"""User profile, preferences, addresses, and wishlist routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from config.database import get_db
from controllers.auth_controller import serialize_user
from controllers.user_controller import (
    create_address,
    delete_address,
    list_addresses,
    list_wishlist,
    remove_from_wishlist,
    set_primary_address,
    toggle_wishlist,
    update_address,
    update_profile,
    update_settings,
)
from models.user import User
from schemas.auth import (
    AddressCreateSchema,
    AddressUpdateSchema,
    UserProfileUpdateSchema,
    UserSettingsUpdateSchema,
)
from utils.security import get_current_user

router = APIRouter(prefix="/api/v1/users", tags=["Users"])


@router.get("/profile")
def get_profile(user: User = Depends(get_current_user)):
    return {"status": True, "data": serialize_user(user)}


@router.put("/profile")
def edit_profile(
    payload: UserProfileUpdateSchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return update_profile(db, user, payload)


@router.put("/settings")
def edit_settings(
    payload: UserSettingsUpdateSchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return update_settings(db, user, payload)


@router.get("/addresses")
def get_addresses(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return list_addresses(db, user)


@router.post("/addresses", status_code=201)
def add_address(
    payload: AddressCreateSchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return create_address(db, user, payload)


@router.put("/addresses/{address_id}")
def edit_address(
    address_id: str,
    payload: AddressUpdateSchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return update_address(db, user, address_id, payload)


@router.patch("/addresses/{address_id}/primary")
def mark_primary_address(
    address_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return set_primary_address(db, user, address_id)


@router.delete("/addresses/{address_id}")
def remove_address(
    address_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return delete_address(db, user, address_id)


@router.get("/wishlist")
def get_wishlist(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return list_wishlist(db, user)


@router.post("/wishlist/{product_id}")
def toggle_wishlist_item(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return toggle_wishlist(db, user, product_id)


@router.delete("/wishlist/{product_id}")
def delete_wishlist_item(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return remove_from_wishlist(db, user, product_id)
