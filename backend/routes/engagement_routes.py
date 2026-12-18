"""Reviews, Coupons, Designs, Customizations, Wallet, Referrals, and Recommendations routes."""

from fastapi import APIRouter, Depends, Header, Query, Request
from ironkit import kit
from sqlalchemy.orm import Session

from config.database import get_db
from controllers.engagement_controller import (
    apply_referral_code,
    create_coupon,
    create_customization,
    create_design,
    create_review,
    delete_coupon,
    delete_review,
    get_recommendations,
    get_referrals_overview,
    get_wallet_overview,
    list_coupon_usage,
    list_coupons,
    list_customizations,
    list_designs,
    list_product_reviews,
    redeem_coins,
    topup_wallet,
    track_browsing_event,
    update_coupon,
    update_design_status,
    validate_coupon_endpoint,
)
from models.user import User
from schemas.commerce import CouponCreateSchema, CouponUpdateSchema, CouponValidateSchema
from schemas.engagement import (
    BrowsingEventCreateSchema,
    CoinRedeemSchema,
    CustomizationCreateSchema,
    DesignCreateSchema,
    DesignStatusUpdateSchema,
    ReferralApplySchema,
    ReviewCreateSchema,
    WalletTopUpSchema,
)
from utils.protection import token_bucket_guard
from utils.security import get_current_user, get_optional_user, require_admin

reviews_router = APIRouter(prefix="/api/v1/reviews", tags=["Reviews"])
coupons_router = APIRouter(prefix="/api/v1/coupons", tags=["Coupons"])
designs_router = APIRouter(prefix="/api/v1/designs", tags=["Designs & Customizations"])
wallet_router = APIRouter(prefix="/api/v1/wallet", tags=["Wallet & Coins"])
referrals_router = APIRouter(prefix="/api/v1/referrals", tags=["Referrals"])
recommendations_router = APIRouter(prefix="/api/v1/recommendations", tags=["Recommendations"])


# ---- Reviews ----
@reviews_router.get("/product/{product_id}")
def get_reviews_for_product(product_id: int, db: Session = Depends(get_db)):
    return list_product_reviews(db, product_id)


@reviews_router.post("/product/{product_id}", status_code=201)
def add_review_for_product(
    product_id: int,
    payload: ReviewCreateSchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return create_review(db, user, product_id, payload)


@reviews_router.delete("/{review_id}")
def remove_review(
    review_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return delete_review(db, user, review_id)


# ---- Coupons ----
@coupons_router.get("")
def get_coupons(include_inactive: bool = False, db: Session = Depends(get_db)):
    return list_coupons(db, include_inactive=include_inactive)


@coupons_router.post("/validate")
def validate_coupon(payload: CouponValidateSchema, db: Session = Depends(get_db)):
    return validate_coupon_endpoint(db, payload)


@coupons_router.get("/usage")
def coupon_usage_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return list_coupon_usage(db, user)


@coupons_router.post("", status_code=201)
def add_coupon(
    payload: CouponCreateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return create_coupon(db, payload)


@coupons_router.put("/{coupon_id}")
def edit_coupon(
    coupon_id: int,
    payload: CouponUpdateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_coupon(db, coupon_id, payload)


@coupons_router.delete("/{coupon_id}")
def remove_coupon(
    coupon_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return delete_coupon(db, coupon_id)


# ---- Designs & Customizations ----
@designs_router.post("", status_code=201)
@kit.body_limit("5MB")
async def submit_design(
    request: Request,
    payload: DesignCreateSchema,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    res = create_design(db, payload, user)
    return kit.res.s(data=res["data"], message=res["message"], code=201)


@designs_router.get("")
def get_designs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return list_designs(db, user)


@designs_router.patch("/{design_id}/status")
def set_design_status(
    design_id: int,
    payload: DesignStatusUpdateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_design_status(db, design_id, payload)


@designs_router.post("/customizations", status_code=201)
def add_customization(
    payload: CustomizationCreateSchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return create_customization(db, user, payload)


@designs_router.get("/customizations")
def get_customizations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return list_customizations(db, user)


# ---- Wallet & Coins ----
@wallet_router.get("")
def wallet_overview(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_wallet_overview(db, user)


@wallet_router.post("/topup")
def wallet_topup(
    payload: WalletTopUpSchema,
    user: User = Depends(get_current_user),
    _rl: dict = Depends(token_bucket_guard("wallet_topup", capacity=20, refill_rate="5/S")),
    db: Session = Depends(get_db),
):
    return topup_wallet(db, user, payload)


@wallet_router.post("/redeem-coins")
def wallet_redeem_coins(
    payload: CoinRedeemSchema,
    user: User = Depends(get_current_user),
    _rl: dict = Depends(token_bucket_guard("wallet_redeem", capacity=20, refill_rate="5/S")),
    db: Session = Depends(get_db),
):
    return redeem_coins(db, user, payload)


# ---- Referrals ----
@referrals_router.get("")
def referrals_overview(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_referrals_overview(db, user)


@referrals_router.post("/apply")
def apply_referral(
    payload: ReferralApplySchema,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return apply_referral_code(db, user, payload)


# ---- Recommendations & Browsing Intent ----
@recommendations_router.post("/events", status_code=201)
def log_browsing_event(
    payload: BrowsingEventCreateSchema,
    x_session_id: str | None = Header(default=None),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return track_browsing_event(db, payload, user, x_session_id)


@recommendations_router.get("")
def fetch_recommendations(
    limit: int = Query(default=8, ge=1, le=24),
    x_session_id: str | None = Header(default=None),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return get_recommendations(db, user=user, session_key=x_session_id, limit=limit)
