"""Category, Product, ProductVariant, InventoryAlert, and WishlistItem ORM models."""

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from config.database import Base
from utils.helpers import utcnow


class Category(Base):
    """Product category hierarchy and taxonomy."""

    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), nullable=False, unique=True)
    slug = Column(String(100), nullable=False, unique=True, index=True)
    description = Column(Text, nullable=True)
    parent_id = Column(Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True, index=True)
    image = Column(Text, nullable=True)
    display_order = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    parent = relationship("Category", remote_side=[id], backref="children")
    products = relationship("Product", back_populates="category")

    @property
    def category_id(self) -> int:
        return self.id


class Product(Base):
    """Base product listings."""

    __tablename__ = "products"

    id = Column(Integer, primary_key=True, autoincrement=True)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False, index=True)
    name = Column(String(220), nullable=False, index=True)
    slug = Column(String(240), nullable=False, unique=True, index=True)
    brand = Column(String(120), nullable=False, default="RdsRoyal")
    price = Column(Float, nullable=False)
    mrp = Column(Float, nullable=False)
    discount_percent = Column(Integer, nullable=False, default=0)
    description = Column(Text, nullable=False, default="")
    image = Column(Text, nullable=False, default="")
    images_json = Column(Text, nullable=False, default="[]")
    allow_design_upload = Column(Boolean, nullable=False, default=False)
    design_template_image = Column(Text, nullable=True)
    design_instructions = Column(Text, nullable=True)
    customization_price = Column(Float, nullable=False, default=0.0)
    customization_options_json = Column(Text, nullable=False, default="{}")
    stock = Column(Integer, nullable=False, default=0)
    low_stock_threshold = Column(Integer, nullable=False, default=5)
    cod_eligible = Column(Boolean, nullable=False, default=True)
    is_featured = Column(Boolean, nullable=False, default=False)
    is_new_arrival = Column(Boolean, nullable=False, default=False)
    rating_avg = Column(Float, nullable=False, default=4.5)
    rating_count = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    category = relationship("Category", back_populates="products")
    variants = relationship("ProductVariant", back_populates="product", cascade="all, delete-orphan")
    reviews = relationship("Review", back_populates="product", cascade="all, delete-orphan")

    @property
    def product_id(self) -> int:
        return self.id


class ProductVariant(Base):
    """Variant specifics (size, color, SKU)."""

    __tablename__ = "product_variants"

    id = Column(Integer, primary_key=True, autoincrement=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    sku = Column(String(80), nullable=False, unique=True, index=True)
    size = Column(String(60), nullable=True)
    color = Column(String(60), nullable=True)
    label = Column(String(120), nullable=False)
    price_override = Column(Float, nullable=True)
    stock = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    product = relationship("Product", back_populates="variants")

    @property
    def variant_id(self) -> int:
        return self.id


class InventoryAlert(Base):
    """Low-stock alert log for inventory tracking and admin dashboard."""

    __tablename__ = "inventory_alerts"

    id = Column(Integer, primary_key=True, autoincrement=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    variant_id = Column(Integer, ForeignKey("product_variants.id", ondelete="CASCADE"), nullable=True, index=True)
    current_stock = Column(Integer, nullable=False)
    threshold = Column(Integer, nullable=False)
    status = Column(String(24), nullable=False, default="OPEN")  # OPEN | RESOLVED
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    resolved_at = Column(DateTime(timezone=True), nullable=True)

    product = relationship("Product")
    variant = relationship("ProductVariant")


class WishlistItem(Base):
    """Customer saved favorite products."""

    __tablename__ = "wishlists"
    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_wishlist_user_product"),)

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    user = relationship("User", back_populates="wishlist_items")
    product = relationship("Product")
