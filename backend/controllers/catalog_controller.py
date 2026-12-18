"""Categories, Products, Variants, and Inventory controller."""

import json
from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from models.catalog import Category, InventoryAlert, Product, ProductVariant
from models.engagement import Review
from models.loyalty_design import BrowsingEvent, Customization, Design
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
from services.inventory_service import sync_low_stock_alert
from utils.helpers import slugify, utcnow


def serialize_variant(v: ProductVariant) -> dict:
    return {
        "id": v.id,
        "variant_id": v.id,
        "product_id": v.product_id,
        "sku": v.sku,
        "size": v.size,
        "color": v.color,
        "label": v.label,
        "price_override": v.price_override,
        "stock": v.stock,
        "is_active": v.is_active,
    }


def _parse_images_list(primary: str | None, raw_json: str | None) -> list[str]:
    imgs: list[str] = []
    if raw_json:
        try:
            parsed = json.loads(raw_json)
            if isinstance(parsed, list):
                imgs = [str(x).strip() for x in parsed if str(x).strip()]
        except Exception:
            imgs = []
    if primary and primary.strip() and primary.strip() not in imgs:
        imgs.insert(0, primary.strip())
    return imgs


def serialize_product(p: Product, include_variants: bool = True) -> dict:
    images_list = _parse_images_list(p.image, getattr(p, "images_json", None))
    try:
        cust_opts = json.loads(getattr(p, "customization_options_json", "{}") or "{}")
    except Exception:
        cust_opts = {}
    data = {
        "id": p.id,
        "product_id": p.id,
        "category_id": p.category_id,
        "category_name": p.category.name if p.category else None,
        "category_slug": p.category.slug if p.category else None,
        "name": p.name,
        "title": p.name,
        "slug": p.slug,
        "brand": p.brand,
        "price": p.price,
        "mrp": p.mrp,
        "discount_percent": p.discount_percent,
        "description": p.description,
        "image": p.image or (images_list[0] if images_list else ""),
        "images": images_list,
        "allow_design_upload": bool(getattr(p, "allow_design_upload", False)),
        "design_template_image": getattr(p, "design_template_image", None),
        "design_instructions": getattr(p, "design_instructions", None),
        "customization_price": float(getattr(p, "customization_price", 0.0) or 0.0),
        "customization_options": cust_opts if isinstance(cust_opts, dict) else {},
        "stock": p.stock,
        "low_stock_threshold": p.low_stock_threshold,
        "is_low_stock": p.stock <= p.low_stock_threshold,
        "cod_eligible": p.cod_eligible,
        "is_featured": p.is_featured,
        "is_new_arrival": p.is_new_arrival,
        "rating": {"rate": p.rating_avg, "count": p.rating_count},
        "rating_avg": p.rating_avg,
        "rating_count": p.rating_count,
        "is_active": p.is_active,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }
    if include_variants:
        data["variants"] = [serialize_variant(v) for v in p.variants if v.is_active]
    return data


def serialize_category(c: Category, children: list[dict] | None = None) -> dict:
    payload = {
        "id": c.id,
        "category_id": c.id,
        "name": c.name,
        "slug": c.slug,
        "description": c.description,
        "parent_id": c.parent_id,
        "image": c.image,
        "display_order": c.display_order,
        "is_active": c.is_active,
    }
    if children is not None:
        payload["children"] = children
    return payload


def list_categories(db: Session) -> dict:
    cats = (
        db.query(Category)
        .filter(Category.is_active.is_(True))
        .order_by(Category.display_order.asc(), Category.id.asc())
        .all()
    )
    by_parent: dict[int | None, list[Category]] = {}
    for c in cats:
        by_parent.setdefault(c.parent_id, []).append(c)

    def build_tree(parent_id: int | None) -> list[dict]:
        nodes = []
        for cat in by_parent.get(parent_id, []):
            nodes.append(serialize_category(cat, children=build_tree(cat.id)))
        return nodes

    return {
        "status": True,
        "data": {
            "flat": [serialize_category(c) for c in cats],
            "tree": build_tree(None),
        },
    }


def get_category(db: Session, slug_or_id: str) -> dict:
    cat = None
    if slug_or_id.isdigit():
        cat = db.query(Category).filter(Category.id == int(slug_or_id)).first()
    if not cat:
        cat = db.query(Category).filter(Category.slug == slug_or_id.lower()).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    children = [serialize_category(ch) for ch in cat.children if ch.is_active]
    return {"status": True, "data": serialize_category(cat, children=children)}


def create_category(db: Session, payload: CategoryCreateSchema) -> dict:
    cat_slug = slugify(payload.slug or payload.name)
    if db.query(Category).filter((Category.name == payload.name) | (Category.slug == cat_slug)).first():
        raise HTTPException(status_code=409, detail="Category name or slug already exists")
    if payload.parent_id is not None and not db.query(Category).filter(Category.id == payload.parent_id).first():
        raise HTTPException(status_code=404, detail="Parent category not found")
    cat = Category(
        name=payload.name.strip(),
        slug=cat_slug,
        description=payload.description,
        parent_id=payload.parent_id,
        image=payload.image,
        display_order=payload.display_order,
        is_active=payload.is_active,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return {"status": True, "message": "Category created", "data": serialize_category(cat)}


def update_category(db: Session, category_id: int, payload: CategoryUpdateSchema) -> dict:
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    updates = payload.model_dump(exclude_none=True)
    if "slug" in updates:
        updates["slug"] = slugify(updates["slug"])
    for k, v in updates.items():
        setattr(cat, k, v)
    db.commit()
    db.refresh(cat)
    return {"status": True, "message": "Category updated", "data": serialize_category(cat)}


def delete_category(db: Session, category_id: int) -> dict:
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    if db.query(Product).filter(Product.category_id == category_id).count() > 0:
        raise HTTPException(status_code=400, detail="Cannot delete category with existing products")
    db.delete(cat)
    db.commit()
    return {"status": True, "message": "Category deleted"}


def list_products(
    db: Session,
    q: str | None = None,
    category: str | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    in_stock: bool = False,
    featured: bool | None = None,
    new_arrival: bool | None = None,
    offers: bool = False,
    sort: str = "featured",
    page: int = 1,
    limit: int = 24,
) -> dict:
    query = (
        db.query(Product)
        .options(joinedload(Product.category), joinedload(Product.variants))
        .filter(Product.is_active.is_(True))
    )

    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Product.name.ilike(term),
                Product.description.ilike(term),
                Product.brand.ilike(term),
            )
        )

    if category and category.lower() not in ("all", "offers"):
        if category.isdigit():
            query = query.filter(Product.category_id == int(category))
        else:
            cat_obj = db.query(Category).filter(Category.slug == category.lower()).first()
            if cat_obj:
                child_ids = [c.id for c in cat_obj.children]
                query = query.filter(Product.category_id.in_([cat_obj.id, *child_ids]))
            else:
                query = query.filter(Product.id == -1)
    elif category and category.lower() == "offers":
        offers = True

    if offers:
        query = query.filter(Product.discount_percent >= 25)
    if min_price is not None:
        query = query.filter(Product.price >= min_price)
    if max_price is not None:
        query = query.filter(Product.price <= max_price)
    if in_stock:
        query = query.filter(Product.stock > 0)
    if featured is not None:
        query = query.filter(Product.is_featured.is_(featured))
    if new_arrival is not None:
        query = query.filter(Product.is_new_arrival.is_(new_arrival))

    if sort == "price_asc":
        query = query.order_by(Product.price.asc())
    elif sort == "price_desc":
        query = query.order_by(Product.price.desc())
    elif sort == "rating":
        query = query.order_by(Product.rating_avg.desc(), Product.rating_count.desc())
    elif sort == "newest":
        query = query.order_by(Product.is_new_arrival.desc(), Product.created_at.desc())
    else:
        query = query.order_by(Product.is_featured.desc(), Product.id.asc())

    total = query.count()
    offset = max(0, (page - 1) * limit)
    items = query.offset(offset).limit(limit).all()

    return {
        "status": True,
        "data": {
            "items": [serialize_product(p) for p in items],
            "total": total,
            "page": page,
            "limit": limit,
            "pages": max(1, (total + limit - 1) // limit),
        },
    }


def get_product_detail(
    db: Session,
    product_id: int,
    user_id: str | None = None,
    session_key: str | None = None,
) -> dict:
    product = (
        db.query(Product)
        .options(joinedload(Product.category), joinedload(Product.variants))
        .filter(Product.id == product_id, Product.is_active.is_(True))
        .first()
    )
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    # Record browsing intent when user or session inspects a product
    if user_id or session_key:
        db.add(
            BrowsingEvent(
                user_id=user_id,
                session_key=session_key,
                product_id=product.id,
                category_id=product.category_id,
                event_type="inspect",
            )
        )
        db.commit()

    approved_reviews = (
        db.query(Review)
        .options(joinedload(Review.user))
        .filter(Review.product_id == product.id, Review.status == "APPROVED")
        .order_by(Review.created_at.desc())
        .all()
    )

    detail = serialize_product(product)
    detail["reviews"] = [
        {
            "id": r.id,
            "review_id": r.id,
            "author": r.user.name if r.user else "Verified Shopper",
            "rating": r.rating,
            "comment": r.comment,
            "status": r.status,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in approved_reviews
    ]
    return {"status": True, "data": detail}


def create_product(db: Session, payload: ProductCreateSchema) -> dict:
    cat = db.query(Category).filter(Category.id == payload.category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    mrp = payload.mrp if payload.mrp and payload.mrp >= payload.price else payload.price
    discount_pct = (
        payload.discount_percent
        if payload.discount_percent is not None
        else (round(((mrp - payload.price) / mrp) * 100) if mrp > payload.price else 0)
    )
    base_slug = slugify(payload.slug or payload.name)
    slug = base_slug
    counter = 1
    while db.query(Product).filter(Product.slug == slug).first():
        counter += 1
        slug = f"{base_slug}-{counter}"

    clean_images = [str(u).strip() for u in (payload.images or []) if str(u).strip()]
    primary_image = (payload.image or "").strip() or (clean_images[0] if clean_images else "")
    if primary_image and primary_image not in clean_images:
        clean_images.insert(0, primary_image)

    product = Product(
        category_id=payload.category_id,
        name=payload.name.strip(),
        slug=slug,
        brand=payload.brand.strip(),
        price=payload.price,
        mrp=mrp,
        discount_percent=discount_pct,
        description=payload.description,
        image=primary_image,
        images_json=json.dumps(clean_images),
        allow_design_upload=payload.allow_design_upload,
        design_template_image=payload.design_template_image,
        design_instructions=payload.design_instructions,
        customization_price=payload.customization_price,
        customization_options_json=json.dumps(payload.customization_options or {}),
        stock=payload.stock,
        low_stock_threshold=payload.low_stock_threshold,
        cod_eligible=payload.cod_eligible,
        is_featured=payload.is_featured,
        is_new_arrival=payload.is_new_arrival,
    )
    db.add(product)
    db.flush()

    for v in payload.variants:
        if db.query(ProductVariant).filter(ProductVariant.sku == v.sku).first():
            raise HTTPException(status_code=409, detail=f"Variant SKU {v.sku} already exists")
        label = v.label or " / ".join(x for x in [v.size, v.color] if x) or v.sku
        variant = ProductVariant(
            product_id=product.id,
            sku=v.sku,
            size=v.size,
            color=v.color,
            label=label,
            price_override=v.price_override,
            stock=v.stock,
            is_active=v.is_active,
        )
        db.add(variant)
        db.flush()
        sync_low_stock_alert(db, product, variant)

    sync_low_stock_alert(db, product)
    db.commit()
    db.refresh(product)
    return {"status": True, "message": "Product created", "data": serialize_product(product)}


def update_product(db: Session, product_id: int, payload: ProductUpdateSchema) -> dict:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    updates = payload.model_dump(exclude_none=True)
    if "category_id" in updates and not db.query(Category).filter(Category.id == updates["category_id"]).first():
        raise HTTPException(status_code=404, detail="Category not found")
    if "images" in updates:
        clean_images = [str(u).strip() for u in updates.pop("images") if str(u).strip()]
        if "image" not in updates and clean_images:
            updates["image"] = clean_images[0]
        elif "image" in updates and updates["image"] and updates["image"] not in clean_images:
            clean_images.insert(0, updates["image"])
        product.images_json = json.dumps(clean_images)
    elif "image" in updates and updates["image"]:
        existing_imgs = _parse_images_list(updates["image"], product.images_json)
        product.images_json = json.dumps(existing_imgs)
    if "customization_options" in updates:
        product.customization_options_json = json.dumps(updates.pop("customization_options") or {})
    for k, v in updates.items():
        setattr(product, k, v)
    if ("price" in updates or "mrp" in updates) and "discount_percent" not in updates:
        if product.mrp and product.mrp > product.price:
            product.discount_percent = round(((product.mrp - product.price) / product.mrp) * 100)
        else:
            product.discount_percent = 0
    sync_low_stock_alert(db, product)
    db.commit()
    db.refresh(product)
    return {"status": True, "message": "Product updated", "data": serialize_product(product)}


def get_product_customization(db: Session, product_id: int) -> dict:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    try:
        opts = json.loads(product.customization_options_json or "{}")
    except Exception:
        opts = {}
    return {
        "status": True,
        "data": {
            "product_id": product.id,
            "product_title": product.name,
            "allow_design_upload": bool(product.allow_design_upload),
            "design_template_image": product.design_template_image,
            "design_instructions": product.design_instructions,
            "customization_price": float(product.customization_price or 0.0),
            "customization_options": opts if isinstance(opts, dict) else {},
        },
    }


def update_product_customization(db: Session, product_id: int, payload: ProductCustomizationConfigSchema) -> dict:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.allow_design_upload = payload.allow_design_upload
    product.design_template_image = payload.design_template_image
    product.design_instructions = payload.design_instructions
    product.customization_price = payload.customization_price
    product.customization_options_json = json.dumps(payload.customization_options or {})
    db.commit()
    db.refresh(product)
    return {
        "status": True,
        "message": (
            "Design customization enabled for product"
            if product.allow_design_upload
            else "Design customization disabled for product"
        ),
        "data": serialize_product(product),
    }


class ProductDesignUploadSchema(BaseModel):
    file_name: str | None = Field(default=None, max_length=255)
    file_data_base64: str | None = None
    preview_url: str | None = None
    engraving_text: str | None = Field(default=None, max_length=160)
    placement: str | None = Field(default=None, max_length=80)
    color_spec: str | None = Field(default=None, max_length=60)
    notes: str = Field(default="", max_length=2000)
    quantity: int = Field(default=1, ge=1, le=10000)
    name: str | None = Field(default=None, max_length=120)
    email: str | None = Field(default=None, max_length=160)


def upload_product_design(
    db: Session,
    product_id: int,
    payload: ProductDesignUploadSchema,
    user: User | None = None,
) -> dict:
    """Allow users to upload custom artwork ONLY on products where admin enabled allow_design_upload."""
    from controllers.engagement_controller import _save_base64_design_file

    product = db.query(Product).filter(Product.id == product_id, Product.is_active.is_(True)).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if not product.allow_design_upload:
        raise HTTPException(
            status_code=400,
            detail="Custom design upload is not available for this product.",
        )

    file_path, computed_kb, public_url = _save_base64_design_file(
        payload.file_name,
        payload.file_data_base64 or (payload.preview_url if (payload.preview_url or "").startswith("data:") else None),
    )
    resolved_preview = public_url or (
        payload.preview_url if not (payload.preview_url or "").startswith("data:") else None
    )

    design = Design(
        user_id=user.id if user else None,
        product_id=product.id,
        name=(payload.name or (user.name if user else "Customer")).strip(),
        email=(payload.email or (user.email if user else "guest@rdsroyal.in")).strip().lower(),
        category=product.category.name if product.category else "Custom Product",
        quantity=payload.quantity,
        notes=payload.notes or "",
        file_name=payload.file_name,
        file_size_kb=computed_kb,
        file_path=file_path,
        preview_url=resolved_preview,
        status="SUBMITTED",
    )
    db.add(design)
    db.flush()

    customization = Customization(
        user_id=user.id if user else None,
        design_id=design.id,
        product_id=product.id,
        engraving_text=payload.engraving_text,
        color_spec=payload.color_spec,
        placement=payload.placement,
        config_json=json.dumps({"preview_url": resolved_preview, "file_name": payload.file_name}),
        unit_price_adjustment=float(product.customization_price or 0.0),
    )
    db.add(customization)
    db.commit()
    db.refresh(design)
    db.refresh(customization)

    return {
        "status": True,
        "message": "Custom design uploaded and linked to product!",
        "data": {
            "design_id": design.id,
            "customization_id": customization.id,
            "product_id": product.id,
            "file_name": design.file_name,
            "file_size_kb": design.file_size_kb,
            "preview_url": design.preview_url,
            "unit_price_adjustment": customization.unit_price_adjustment,
            "status": design.status,
        },
    }


def delete_product(db: Session, product_id: int) -> dict:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.is_active = False
    db.commit()
    return {"status": True, "message": "Product archived"}


def add_variant(db: Session, product_id: int, payload: ProductVariantCreateSchema) -> dict:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if db.query(ProductVariant).filter(ProductVariant.sku == payload.sku).first():
        raise HTTPException(status_code=409, detail="Variant SKU already exists")
    label = payload.label or " / ".join(x for x in [payload.size, payload.color] if x) or payload.sku
    variant = ProductVariant(
        product_id=product.id,
        sku=payload.sku,
        size=payload.size,
        color=payload.color,
        label=label,
        price_override=payload.price_override,
        stock=payload.stock,
        is_active=payload.is_active,
    )
    db.add(variant)
    db.flush()
    sync_low_stock_alert(db, product, variant)
    db.commit()
    db.refresh(variant)
    return {"status": True, "message": "Variant added", "data": serialize_variant(variant)}


def update_variant(db: Session, variant_id: int, payload: ProductVariantUpdateSchema) -> dict:
    variant = db.query(ProductVariant).filter(ProductVariant.id == variant_id).first()
    if not variant:
        raise HTTPException(status_code=404, detail="Variant not found")
    for k, v in payload.model_dump(exclude_none=True).items():
        setattr(variant, k, v)
    sync_low_stock_alert(db, variant.product, variant)
    db.commit()
    db.refresh(variant)
    return {"status": True, "message": "Variant updated", "data": serialize_variant(variant)}


def delete_variant(db: Session, variant_id: int) -> dict:
    variant = db.query(ProductVariant).filter(ProductVariant.id == variant_id).first()
    if not variant:
        raise HTTPException(status_code=404, detail="Variant not found")
    db.delete(variant)
    db.commit()
    return {"status": True, "message": "Variant deleted"}


def get_inventory_overview(db: Session, low_stock_only: bool = False) -> dict:
    products = (
        db.query(Product)
        .options(joinedload(Product.variants), joinedload(Product.category))
        .filter(Product.is_active.is_(True))
        .order_by(Product.stock.asc())
        .all()
    )
    rows = []
    for p in products:
        is_low = p.stock <= p.low_stock_threshold
        if low_stock_only and not is_low:
            continue
        rows.append(
            {
                "product_id": p.id,
                "name": p.name,
                "category": p.category.name if p.category else None,
                "stock": p.stock,
                "low_stock_threshold": p.low_stock_threshold,
                "is_low_stock": is_low,
                "variants": [serialize_variant(v) for v in p.variants],
            }
        )
    return {"status": True, "data": rows}


def update_product_stock(db: Session, product_id: int, payload: StockUpdateSchema) -> dict:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.stock = payload.stock
    if payload.low_stock_threshold is not None:
        product.low_stock_threshold = payload.low_stock_threshold
    sync_low_stock_alert(db, product)
    db.commit()
    db.refresh(product)
    return {"status": True, "message": "Product stock updated", "data": serialize_product(product)}


def update_variant_stock(db: Session, variant_id: int, payload: StockUpdateSchema) -> dict:
    variant = db.query(ProductVariant).filter(ProductVariant.id == variant_id).first()
    if not variant:
        raise HTTPException(status_code=404, detail="Variant not found")
    variant.stock = payload.stock
    sync_low_stock_alert(db, variant.product, variant)
    db.commit()
    db.refresh(variant)
    return {"status": True, "message": "Variant stock updated", "data": serialize_variant(variant)}


def list_inventory_alerts(db: Session, status_filter: str | None = "OPEN") -> dict:
    query = db.query(InventoryAlert).options(
        joinedload(InventoryAlert.product),
        joinedload(InventoryAlert.variant),
    )
    if status_filter:
        query = query.filter(InventoryAlert.status == status_filter.upper())
    alerts = query.order_by(InventoryAlert.created_at.desc()).all()
    return {
        "status": True,
        "data": [
            {
                "id": a.id,
                "product_id": a.product_id,
                "product_name": a.product.name if a.product else None,
                "variant_id": a.variant_id,
                "variant_sku": a.variant.sku if a.variant else None,
                "current_stock": a.current_stock,
                "threshold": a.threshold,
                "status": a.status,
                "created_at": a.created_at.isoformat() if a.created_at else None,
                "resolved_at": a.resolved_at.isoformat() if a.resolved_at else None,
            }
            for a in alerts
        ],
    }


def resolve_inventory_alert(db: Session, alert_id: int) -> dict:
    alert = db.query(InventoryAlert).filter(InventoryAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.status = "RESOLVED"
    alert.resolved_at = utcnow()
    db.commit()
    return {"status": True, "message": "Low-stock alert resolved"}
