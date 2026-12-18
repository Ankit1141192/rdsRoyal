"""User, Address, and RevokedToken ORM models."""

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from config.database import Base
from utils.helpers import new_uuid, utcnow


class User(Base):
    """Customers and system administrators."""

    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=new_uuid)
    name = Column(String(120), nullable=False)
    username = Column(String(80), unique=True, nullable=True, index=True)
    email = Column(String(160), unique=True, nullable=False, index=True)
    mobile = Column(String(32), unique=True, nullable=True, index=True)
    password = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False, default="user")
    profile_photo = Column(Text, nullable=True)
    city = Column(String(120), nullable=True, default="Kanpur, Uttar Pradesh")
    avatar_initials = Column(String(8), nullable=False, default="RR")
    referral_code = Column(String(32), unique=True, nullable=True, index=True)
    settings_json = Column(
        Text,
        nullable=False,
        default='{"orderUpdatesSms": true, "emailPromotions": true, "codPreferred": true, "compactView": false}',
    )
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    addresses = relationship("Address", back_populates="user", cascade="all, delete-orphan")
    cart = relationship("Cart", back_populates="user", uselist=False, cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="user", cascade="all, delete-orphan")
    wallet = relationship("Wallet", back_populates="user", uselist=False, cascade="all, delete-orphan")
    reviews = relationship("Review", back_populates="user", cascade="all, delete-orphan")
    wishlist_items = relationship("WishlistItem", back_populates="user", cascade="all, delete-orphan")

    @property
    def user_id(self) -> str:
        return self.id


class Address(Base):
    """Customer delivery and billing addresses."""

    __tablename__ = "addresses"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    label = Column(String(40), nullable=False, default="Home")
    full_name = Column(String(120), nullable=False)
    phone = Column(String(32), nullable=False)
    line1 = Column(String(255), nullable=False)
    city = Column(String(100), nullable=False)
    state = Column(String(100), nullable=False)
    pincode = Column(String(12), nullable=False)
    is_default = Column(Boolean, nullable=False, default=False)
    is_billing = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    user = relationship("User", back_populates="addresses")

    @property
    def address_id(self) -> str:
        return self.id


class RevokedToken(Base):
    """Invalidated JWT IDs recorded on user logout."""

    __tablename__ = "revoked_tokens"

    id = Column(Integer, primary_key=True, autoincrement=True)
    jti = Column(String(64), unique=True, nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
