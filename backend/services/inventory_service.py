"""Inventory tracking, stock updates, and low-stock alert service."""

from sqlalchemy.orm import Session

from config.settings import settings
from models.catalog import InventoryAlert, Product, ProductVariant
from utils.helpers import utcnow


def sync_low_stock_alert(
    db: Session,
    product: Product,
    variant: ProductVariant | None = None,
) -> None:
    """Create an OPEN low-stock alert when stock <= threshold, or resolve existing alerts if replenished."""
    threshold = product.low_stock_threshold if product.low_stock_threshold is not None else settings.LOW_STOCK_DEFAULT_THRESHOLD
    current_stock = variant.stock if variant is not None else product.stock
    variant_id = variant.id if variant is not None else None

    open_alert = (
        db.query(InventoryAlert)
        .filter(
            InventoryAlert.product_id == product.id,
            InventoryAlert.variant_id == variant_id,
            InventoryAlert.status == "OPEN",
        )
        .first()
    )

    if current_stock <= threshold:
        if open_alert:
            open_alert.current_stock = current_stock
            open_alert.threshold = threshold
        else:
            db.add(
                InventoryAlert(
                    product_id=product.id,
                    variant_id=variant_id,
                    current_stock=current_stock,
                    threshold=threshold,
                    status="OPEN",
                )
            )
    elif open_alert:
        open_alert.current_stock = current_stock
        open_alert.status = "RESOLVED"
        open_alert.resolved_at = utcnow()
