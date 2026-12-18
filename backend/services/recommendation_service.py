"""Smart Recommendation Engine implementing Purchase-Based, Browsing Intent, and Cart & Favorites Intelligence."""

from collections import Counter
from sqlalchemy.orm import Session, joinedload

from models.cart import Cart, CartItem
from models.catalog import Product, WishlistItem
from models.loyalty_design import BrowsingEvent
from models.order import Order, OrderItem


def _serialize_recommended_product(product: Product, reason: str, signal: str) -> dict:
    return {
        "id": product.id,
        "name": product.name,
        "slug": product.slug,
        "brand": product.brand,
        "price": product.price,
        "mrp": product.mrp,
        "discount_percent": product.discount_percent,
        "image": product.image,
        "category_id": product.category_id,
        "category_name": product.category.name if product.category else None,
        "category_slug": product.category.slug if product.category else None,
        "rating_avg": product.rating_avg,
        "rating_count": product.rating_count,
        "stock": product.stock,
        "reason": reason,
        "signal": signal,
    }


def _fetch_products_in_categories(
    db: Session,
    category_ids: list[int],
    exclude_product_ids: set[int],
    limit: int,
) -> list[Product]:
    if not category_ids:
        return []
    query = (
        db.query(Product)
        .options(joinedload(Product.category))
        .filter(
            Product.is_active.is_(True),
            Product.stock > 0,
            Product.category_id.in_(category_ids),
        )
    )
    if exclude_product_ids:
        query = query.filter(~Product.id.in_(exclude_product_ids))
    return (
        query.order_by(Product.is_featured.desc(), Product.rating_avg.desc(), Product.id.asc())
        .limit(limit)
        .all()
    )


def get_personalized_recommendations(
    db: Session,
    user_id: str | None = None,
    session_key: str | None = None,
    limit: int = 8,
) -> dict:
    """
    Compute personalized product recommendations across three signals:
    1. Purchase-Based Recommendations ('Suggested for you')
    2. Browsing Intent Tracking (triggers when >= 2 items from the same category are inspected)
    3. Cart & Favorites Intelligence
    """
    purchase_based: list[dict] = []
    browsing_intent: list[dict] = []
    cart_and_favorites: list[dict] = []

    purchased_ids: set[int] = set()
    cart_ids: set[int] = set()
    favorite_ids: set[int] = set()
    inspected_ids: set[int] = set()

    # 1. Purchase-Based Recommendations ("Suggested for you")
    if user_id:
        purchased_rows = (
            db.query(OrderItem.product_id, Product.category_id)
            .join(Order, Order.id == OrderItem.order_id)
            .join(Product, Product.id == OrderItem.product_id)
            .filter(Order.user_id == user_id, Order.status != "CANCELLED")
            .all()
        )
        purchased_ids = {row[0] for row in purchased_rows if row[0] is not None}
        cat_counts = Counter(row[1] for row in purchased_rows if row[1] is not None)
        if cat_counts:
            top_cats = [cid for cid, _ in cat_counts.most_common(3)]
            candidates = _fetch_products_in_categories(db, top_cats, purchased_ids, limit)
            for prod in candidates:
                cat_label = prod.category.name if prod.category else "your past orders"
                purchase_based.append(
                    _serialize_recommended_product(
                        prod,
                        reason=f"Suggested for you based on your {cat_label} purchase",
                        signal="purchase_based",
                    )
                )

    # 2. Browsing Intent Tracking (2+ items inspected in the same category)
    event_query = db.query(BrowsingEvent.product_id, BrowsingEvent.category_id)
    if user_id and session_key:
        event_query = event_query.filter(
            (BrowsingEvent.user_id == user_id) | (BrowsingEvent.session_key == session_key)
        )
    elif user_id:
        event_query = event_query.filter(BrowsingEvent.user_id == user_id)
    elif session_key:
        event_query = event_query.filter(BrowsingEvent.session_key == session_key)
    else:
        event_query = None

    triggered_intent_categories: list[int] = []
    if event_query is not None:
        events = event_query.order_by(BrowsingEvent.created_at.desc()).limit(100).all()
        cat_distinct_products: dict[int, set[int]] = {}
        for prod_id, cat_id in events:
            inspected_ids.add(prod_id)
            cat_distinct_products.setdefault(cat_id, set()).add(prod_id)

        # Trigger targeted suggestions when user inspects >= 2 items from the same category
        triggered_intent_categories = [
            cat_id
            for cat_id, prod_set in sorted(
                cat_distinct_products.items(), key=lambda kv: len(kv[1]), reverse=True
            )
            if len(prod_set) >= 2
        ]
        if triggered_intent_categories:
            candidates = _fetch_products_in_categories(
                db, triggered_intent_categories, inspected_ids | purchased_ids, limit
            )
            for prod in candidates:
                cat_label = prod.category.name if prod.category else "this category"
                browsing_intent.append(
                    _serialize_recommended_product(
                        prod,
                        reason=f"Because you explored multiple items in {cat_label}",
                        signal="browsing_intent",
                    )
                )

    # 3. Cart & Favorites Intelligence
    if user_id:
        cart = db.query(Cart).filter(Cart.user_id == user_id).first()
        cf_cat_counts: Counter[int] = Counter()
        if cart:
            c_rows = (
                db.query(CartItem.product_id, Product.category_id)
                .join(Product, Product.id == CartItem.product_id)
                .filter(CartItem.cart_id == cart.id)
                .all()
            )
            for pid, cid in c_rows:
                cart_ids.add(pid)
                cf_cat_counts[cid] += 1

        w_rows = (
            db.query(WishlistItem.product_id, Product.category_id)
            .join(Product, Product.id == WishlistItem.product_id)
            .filter(WishlistItem.user_id == user_id)
            .all()
        )
        for pid, cid in w_rows:
            favorite_ids.add(pid)
            cf_cat_counts[cid] += 1

        if cf_cat_counts:
            cf_cats = [cid for cid, _ in cf_cat_counts.most_common(3)]
            candidates = _fetch_products_in_categories(
                db, cf_cats, cart_ids | favorite_ids, limit
            )
            for prod in candidates:
                cat_label = prod.category.name if prod.category else "your saved picks"
                cart_and_favorites.append(
                    _serialize_recommended_product(
                        prod,
                        reason=f"Matches items in your cart & favorites ({cat_label})",
                        signal="cart_and_favorites",
                    )
                )

    # Combined deduplicated list, falling back to featured top-rated items if cold-start
    combined: list[dict] = []
    seen_ids: set[int] = set()
    for group in (browsing_intent, cart_and_favorites, purchase_based):
        for item in group:
            if item["id"] not in seen_ids:
                seen_ids.add(item["id"])
                combined.append(item)

    if len(combined) < limit:
        exclude = seen_ids | cart_ids
        fallback_query = (
            db.query(Product)
            .options(joinedload(Product.category))
            .filter(Product.is_active.is_(True), Product.stock > 0)
        )
        if exclude:
            fallback_query = fallback_query.filter(~Product.id.in_(exclude))
        fallback_prods = (
            fallback_query.order_by(Product.is_featured.desc(), Product.rating_avg.desc())
            .limit(limit - len(combined))
            .all()
        )
        for prod in fallback_prods:
            combined.append(
                _serialize_recommended_product(
                    prod,
                    reason="Trending Royal Pick",
                    signal="trending",
                )
            )

    return {
        "purchase_based": purchase_based[:limit],
        "browsing_intent": browsing_intent[:limit],
        "browsing_intent_triggered_categories": triggered_intent_categories,
        "cart_and_favorites": cart_and_favorites[:limit],
        "suggested_for_you": combined[:limit],
    }


def get_related_products(db: Session, product_id: int, limit: int = 6) -> list[dict]:
    """Return related products from the same category."""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        return []
    related = _fetch_products_in_categories(db, [product.category_id], {product_id}, limit)
    return [
        _serialize_recommended_product(
            p,
            reason=f"More from {p.category.name if p.category else 'this collection'}",
            signal="related",
        )
        for p in related
    ]
