"""Authentication routes: register, login, logout, current user, session info, change password."""

from fastapi import APIRouter, Depends, Request
from ironkit import kit
from sqlalchemy.orm import Session

from config.database import get_db
from controllers.auth_controller import (
    auth_change_password,
    auth_login,
    auth_logout,
    auth_register,
    serialize_user,
)
from models.user import User
from schemas.auth import ChangePasswordSchema, LoginSchema, RegisterSchema
from utils.ironkit_store import get_ironkit_store
from utils.protection import get_client_info
from utils.security import get_current_token_payload, get_current_user

router = APIRouter(prefix="/api/v1/auth", tags=["Auth"])


@router.post("/register", status_code=201)
@kit.body_limit("64KB")
@kit.limit(max_requests=60, window=60, store=get_ironkit_store())
async def register(request: Request, payload: RegisterSchema, db: Session = Depends(get_db)):
    res = auth_register(db, payload, request=request)
    return kit.res.s(data=res["data"], message=res["message"], code=201)


@router.post("/login")
@kit.body_limit("64KB")
@kit.limit(max_requests=60, window=60, store=get_ironkit_store())
async def login(request: Request, payload: LoginSchema, db: Session = Depends(get_db)):
    res = auth_login(db, payload, request=request)
    return kit.res.s(data=res["data"], message=res["message"])


@router.post("/logout")
def logout(
    user: User = Depends(get_current_user),
    token_payload: dict = Depends(get_current_token_payload),
    db: Session = Depends(get_db),
):
    res = auth_logout(db, user, token_payload)
    return kit.res.s(message=res["message"])


@router.get("/me")
def get_me(user: User = Depends(get_current_user)):
    return kit.res.s(data=serialize_user(user), message="Authenticated profile")


@router.get("/session-info")
def session_info(
    request: Request,
    user: User = Depends(get_current_user),
    token_payload: dict = Depends(get_current_token_payload),
):
    return kit.res.s(
        data={
            "user_id": user.id,
            "jti": token_payload.get("jti"),
            "iat": token_payload.get("iat"),
            "exp": token_payload.get("exp"),
            "client": get_client_info(request),
        },
        message="Active session details",
    )


@router.post("/change-password")
def change_password(
    payload: ChangePasswordSchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    res = auth_change_password(db, user, payload)
    return kit.res.s(message=res["message"])
