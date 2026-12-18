"""Categories, Products, Variants, and Inventory routes."""

from fastapi import APIRouter, Depends, Header, Query
from sqlalchemy.orm import Session

from config.database import get_db
from controllers.catalog_controller import (
    ProductDesignUploadSchema,
    add_variant,
    create_category,
    create_product,
    delete_category,
    delete_product,
    delete_variant,
    get_category,
    get_inventory_overview,
    get_product_customization,
    get_product_detail,
    list_categories,
    list_inventory_alerts,
    list_products,
    resolve_inventory_alert,
    update_category,
    update_product,
    update_product_customization,
    update_product_stock,
    update_variant,
    update_variant_stock,
    upload_product_design,
)
from models.user import User
from schemas.catalog import (
    CategoryCreateSchema,
    CategoryUpdateSchema,
    ProductCreateSchema,
    ProductCustomizationConfigSchema,
    ProductUpdateSchema,
    ProductVariantCreateSchema,
    ProductVariantUpdateSchema,
    StockUpdateSchema,
)
from services.recommendation_service import get_related_products
from utils.security import get_optional_user, require_admin

categories_router = APIRouter(prefix="/api/v1/categories", tags=["Categories"])
products_router = APIRouter(prefix="/api/v1/products", tags=["Products"])
inventory_router = APIRouter(prefix="/api/v1/inventory", tags=["Inventory"])


# ---- Categories ----
@categories_router.get("")
def get_all_categories(db: Session = Depends(get_db)):
    return list_categories(db)


@categories_router.get("/{slug_or_id}")
def get_single_category(slug_or_id: str, db: Session = Depends(get_db)):
    return get_category(db, slug_or_id)


@categories_router.post("", status_code=201)
def add_category(
    payload: CategoryCreateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return create_category(db, payload)


@categories_router.put("/{category_id}")
def edit_category(
    category_id: int,
    payload: CategoryUpdateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_category(db, category_id, payload)


@categories_router.delete("/{category_id}")
def remove_category(
    category_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return delete_category(db, category_id)


# ---- Products ----
@products_router.get("")
def get_products(
    q: str | None = None,
    category: str | None = None,
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    in_stock: bool = False,
    featured: bool | None = None,
    new_arrival: bool | None = None,
    offers: bool = False,
    sort: str = "featured",
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=24, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return list_products(
        db,
        q=q,
        category=category,
        min_price=min_price,
        max_price=max_price,
        in_stock=in_stock,
        featured=featured,
        new_arrival=new_arrival,
        offers=offers,
        sort=sort,
        page=page,
        limit=limit,
    )


@products_router.get("/{product_id}")
def get_product(
    product_id: int,
    x_session_id: str | None = Header(default=None),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return get_product_detail(
        db,
        product_id=product_id,
        user_id=user.id if user else None,
        session_key=x_session_id,
    )


@products_router.get("/{product_id}/related")
def related_products(product_id: int, limit: int = Query(default=6, ge=1, le=20), db: Session = Depends(get_db)):
    return {"status": True, "data": get_related_products(db, product_id, limit)}


@products_router.post("", status_code=201)
def add_product(
    payload: ProductCreateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return create_product(db, payload)


@products_router.put("/{product_id}")
def edit_product(
    product_id: int,
    payload: ProductUpdateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_product(db, product_id, payload)


@products_router.delete("/{product_id}")
def archive_product(
    product_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return delete_product(db, product_id)


@products_router.get("/{product_id}/customization")
def fetch_product_customization(product_id: int, db: Session = Depends(get_db)):
    return get_product_customization(db, product_id)


@products_router.put("/{product_id}/customization")
def configure_product_customization(
    product_id: int,
    payload: ProductCustomizationConfigSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_product_customization(db, product_id, payload)


@products_router.post("/{product_id}/design-upload", status_code=201)
def user_upload_product_design(
    product_id: int,
    payload: ProductDesignUploadSchema,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return upload_product_design(db, product_id, payload, user)


@products_router.post("/{product_id}/variants", status_code=201)
def create_product_variant(
    product_id: int,
    payload: ProductVariantCreateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return add_variant(db, product_id, payload)


@products_router.put("/variants/{variant_id}")
def edit_product_variant(
    variant_id: int,
    payload: ProductVariantUpdateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_variant(db, variant_id, payload)


@products_router.delete("/variants/{variant_id}")
def remove_product_variant(
    variant_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return delete_variant(db, variant_id)


# ---- Inventory ----
@inventory_router.get("")
def inventory_overview(
    low_stock_only: bool = False,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return get_inventory_overview(db, low_stock_only=low_stock_only)


@inventory_router.get("/alerts")
def inventory_alerts(
    status_filter: str | None = "OPEN",
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return list_inventory_alerts(db, status_filter=status_filter)


@inventory_router.patch("/products/{product_id}/stock")
def set_product_stock(
    product_id: int,
    payload: StockUpdateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_product_stock(db, product_id, payload)


@inventory_router.patch("/variants/{variant_id}/stock")
def set_variant_stock(
    variant_id: int,
    payload: StockUpdateSchema,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_variant_stock(db, variant_id, payload)


@inventory_router.post("/alerts/{alert_id}/resolve")
def resolve_alert(
    alert_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return resolve_inventory_alert(db, alert_id)
