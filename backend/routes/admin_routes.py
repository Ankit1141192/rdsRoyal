"""Admin dashboard, analytics, moderation, user/wallet/audit, transactions, and delivery partner routes."""

from fastapi import APIRouter, Depends, Query
from ironkit import kit
from pydantic import BaseModel
from sqlalchemy.orm import Session

from config.database import get_db
from controllers.admin_controller import (
    AdminCoinsAdjustSchema,
    AdminImageUploadSchema,
    AdminPaymentStatusUpdateSchema,
    AdminUserUpdateSchema,
    AdminWalletAdjustSchema,
    DeliveryPartnerCreateSchema,
    DeliveryPartnerUpdateSchema,
    OrderAssignPartnerSchema,
    admin_adjust_user_coins,
    admin_adjust_user_wallet,
    admin_assign_order_partner,
    admin_create_partner,
    admin_delete_partner,
    admin_delete_product,
    admin_delete_user,
    admin_get_user_detail,
    admin_list_audits,
    admin_list_orders,
    admin_list_partners,
    admin_list_payments,
    admin_list_products,
    admin_list_reviews,
    admin_list_transactions,
    admin_list_users,
    admin_moderate_review,
    admin_track_order,
    admin_update_order_status,
    admin_update_partner,
    admin_update_payment_status,
    admin_update_user,
    admin_update_user_role,
    admin_update_user_status,
    admin_upload_image,
    get_admin_dashboard,
)
from controllers.engagement_controller import list_designs
from models.user import User
from schemas.commerce import OrderStatusUpdateSchema
from schemas.engagement import ReviewModerationSchema
from services.worker_service import fetch_external_catalog_preview, get_worker_task_status
from utils.security import require_admin

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])


class UserStatusPatch(BaseModel):
    is_active: bool


class UserRolePatch(BaseModel):
    role: str


@router.get("/dashboard")
def dashboard(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return get_admin_dashboard(db)


@router.post("/upload")
def upload_image(
    payload: AdminImageUploadSchema,
    admin: User = Depends(require_admin),
):
    return admin_upload_image(payload, admin)


@router.get("/products")
def list_all_products(
    include_inactive: bool = True,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_list_products(db, include_inactive=include_inactive)


@router.delete("/products/{product_id}")
def remove_product(
    product_id: int,
    hard: bool = False,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_delete_product(db, admin, product_id, hard=hard)


@router.get("/users")
def list_users(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_list_users(db)


@router.get("/users/{user_id}")
def get_user_detail(
    user_id: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_get_user_detail(db, user_id)


@router.put("/users/{user_id}")
def edit_user(
    user_id: str,
    payload: AdminUserUpdateSchema,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_update_user(db, admin, user_id, payload)


@router.delete("/users/{user_id}")
def remove_user(
    user_id: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_delete_user(db, admin, user_id)


@router.post("/users/{user_id}/wallet-adjust")
def adjust_user_wallet(
    user_id: str,
    payload: AdminWalletAdjustSchema,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_adjust_user_wallet(db, admin, user_id, payload)


@router.post("/users/{user_id}/coins-adjust")
def adjust_user_coins(
    user_id: str,
    payload: AdminCoinsAdjustSchema,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_adjust_user_coins(db, admin, user_id, payload)


@router.patch("/users/{user_id}/status")
def set_user_status(
    user_id: str,
    payload: UserStatusPatch,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_update_user_status(db, user_id, payload.is_active, admin=admin)


@router.patch("/users/{user_id}/role")
def set_user_role(
    user_id: str,
    payload: UserRolePatch,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_update_user_role(db, user_id, payload.role, admin=admin)


@router.get("/audits")
def list_audits(
    user_id: str | None = None,
    action: str | None = None,
    entity_type: str | None = None,
    limit: int = Query(default=150, ge=1, le=500),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_list_audits(db, user_id=user_id, action=action, entity_type=entity_type, limit=limit)


@router.get("/orders")
def list_orders(
    status_filter: str | None = None,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_list_orders(db, status_filter=status_filter)


@router.get("/orders/{order_id}/track")
def track_order_admin(
    order_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_track_order(db, order_id)


@router.patch("/orders/{order_id}/status")
def update_order_status(
    order_id: int,
    payload: OrderStatusUpdateSchema,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_update_order_status(db, order_id, payload, admin=admin)


@router.patch("/orders/{order_id}/assign-partner")
def assign_order_partner(
    order_id: int,
    payload: OrderAssignPartnerSchema,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_assign_order_partner(db, admin, order_id, payload)


@router.get("/reviews")
def list_reviews(
    status_filter: str | None = None,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_list_reviews(db, status_filter=status_filter)


@router.patch("/reviews/{review_id}/moderate")
def moderate_review(
    review_id: int,
    payload: ReviewModerationSchema,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_moderate_review(db, admin, review_id, payload)


@router.get("/designs")
def admin_designs(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return list_designs(db, admin)


@router.get("/payments")
def list_payments(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_list_payments(db)


@router.patch("/payments/{payment_id}/status")
def update_payment_status_manual(
    payment_id: str,
    payload: AdminPaymentStatusUpdateSchema,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_update_payment_status(db, admin, payment_id, payload)


@router.get("/transactions")
def list_transactions(
    period: str = "all",
    start_date: str | None = None,
    end_date: str | None = None,
    source: str = "all",
    status_filter: str | None = None,
    q: str | None = None,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_list_transactions(
        db,
        period=period,
        start_date=start_date,
        end_date=end_date,
        source=source,
        status_filter=status_filter,
        q=q,
    )


@router.get("/partners")
def list_partners(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_list_partners(db)


@router.post("/partners", status_code=201)
def create_partner(
    payload: DeliveryPartnerCreateSchema,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_create_partner(db, admin, payload)


@router.put("/partners/{partner_id}")
def edit_partner(
    partner_id: int,
    payload: DeliveryPartnerUpdateSchema,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_update_partner(db, admin, partner_id, payload)


@router.delete("/partners/{partner_id}")
def remove_partner(
    partner_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return admin_delete_partner(db, admin, partner_id)


@router.get("/tasks/{task_id}")
def get_task_status(
    task_id: str,
    _admin: User = Depends(require_admin),
):
    return kit.res.s(data=get_worker_task_status(task_id), message="Task status fetched")


@router.get("/external-catalog-preview")
def external_catalog_preview(_admin: User = Depends(require_admin)):
    return kit.res.s(data=fetch_external_catalog_preview(), message="External catalog preview")
