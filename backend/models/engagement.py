"""Review, Coupon, and CouponUsage ORM models."""

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from config.database import Base
from utils.helpers import utcnow


class Review(Base):
    """Product ratings, feedback, and moderation."""

    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    rating = Column(Integer, nullable=False)
    comment = Column(Text, nullable=False, default="")
    status = Column(String(24), nullable=False, default="APPROVED", index=True)  # PENDING | APPROVED | REJECTED
    moderated_by = Column(String(36), nullable=True)
    moderation_note = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="reviews")
    product = relationship("Product", back_populates="reviews")

    @property
    def review_id(self) -> int:
        return self.id


class Coupon(Base):
    """Discount codes and promotions."""

    __tablename__ = "coupons"

    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String(40), unique=True, nullable=False, index=True)
    title = Column(String(140), nullable=False)
    description = Column(Text, nullable=False, default="")
    discount_type = Column(String(20), nullable=False, default="percent")  # percent | flat | freeship
    discount = Column(Float, nullable=False, default=0.0)
    min_order_amount = Column(Float, nullable=False, default=0.0)
    max_discount_amount = Column(Float, nullable=False, default=0.0)
    tag = Column(String(40), nullable=True)
    usage_limit = Column(Integer, nullable=True)
    used_count = Column(Integer, nullable=False, default=0)
    expiry_date = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    usages = relationship("CouponUsage", back_populates="coupon", cascade="all, delete-orphan")

    @property
    def coupon_id(self) -> int:
        return self.id


class CouponUsage(Base):
    """Coupon redemption logs and history."""

    __tablename__ = "coupon_usage"

    id = Column(Integer, primary_key=True, autoincrement=True)
    coupon_id = Column(Integer, ForeignKey("coupons.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    discount_applied = Column(Float, nullable=False, default=0.0)
    used_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    coupon = relationship("Coupon", back_populates="usages")
    user = relationship("User")
    order = relationship("Order")
