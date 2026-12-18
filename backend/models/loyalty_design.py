"""Design, Customization, Wallet, WalletTransaction, CoinTransaction, Referral, and BrowsingEvent ORM models."""

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from config.database import Base
from utils.helpers import new_uuid, utcnow


class Design(Base):
    """Uploaded custom customer designs."""

    __tablename__ = "designs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True)
    name = Column(String(120), nullable=False)
    email = Column(String(160), nullable=False)
    category = Column(String(120), nullable=False, default="Custom Gift Hampers")
    quantity = Column(Integer, nullable=False, default=1)
    city_address = Column(String(255), nullable=False, default="")
    pincode = Column(String(12), nullable=False, default="")
    notes = Column(Text, nullable=False, default="")
    file_name = Column(String(255), nullable=True)
    file_size_kb = Column(Integer, nullable=True)
    file_path = Column(Text, nullable=True)
    preview_url = Column(Text, nullable=True)
    status = Column(String(32), nullable=False, default="SUBMITTED")  # SUBMITTED | MOCKUP_READY | APPROVED | REJECTED
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    user = relationship("User")
    product = relationship("Product")
    customizations = relationship("Customization", back_populates="design", cascade="all, delete-orphan")


class Customization(Base):
    """Custom product configuration settings."""

    __tablename__ = "customizations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    design_id = Column(Integer, ForeignKey("designs.id", ondelete="CASCADE"), nullable=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    variant_id = Column(Integer, ForeignKey("product_variants.id", ondelete="SET NULL"), nullable=True)
    engraving_text = Column(String(160), nullable=True)
    color_spec = Column(String(60), nullable=True)
    placement = Column(String(80), nullable=True)
    config_json = Column(Text, nullable=False, default="{}")
    unit_price_adjustment = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    design = relationship("Design", back_populates="customizations")
    product = relationship("Product")
    variant = relationship("ProductVariant")


class Wallet(Base):
    """Customer stored wallet balances."""

    __tablename__ = "wallets"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    balance = Column(Float, nullable=False, default=0.0)
    coin_balance = Column(Integer, nullable=False, default=0)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="wallet")
    transactions = relationship("WalletTransaction", back_populates="wallet", cascade="all, delete-orphan")


class WalletTransaction(Base):
    """Credit/debit transactions history."""

    __tablename__ = "wallet_transactions"

    id = Column(String(36), primary_key=True, default=new_uuid)
    wallet_id = Column(String(36), ForeignKey("wallets.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    txn_type = Column(String(16), nullable=False)  # CREDIT | DEBIT
    amount = Column(Float, nullable=False)
    label = Column(String(200), nullable=False)
    reference_id = Column(String(80), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    wallet = relationship("Wallet", back_populates="transactions")


class CoinTransaction(Base):
    """Reward coins earned and spent."""

    __tablename__ = "coin_transactions"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    txn_type = Column(String(16), nullable=False)  # EARN | SPEND
    coins = Column(Integer, nullable=False)
    label = Column(String(200), nullable=False)
    reference_id = Column(String(80), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    user = relationship("User")


class Referral(Base):
    """Referral links and relationships."""

    __tablename__ = "referrals"

    id = Column(Integer, primary_key=True, autoincrement=True)
    referrer_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    referred_user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    referral_code = Column(String(32), nullable=False, index=True)
    status = Column(String(24), nullable=False, default="PENDING")  # PENDING | COMPLETED
    reward_coins = Column(Integer, nullable=False, default=100)
    reward_wallet_amount = Column(Float, nullable=False, default=100.0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    referrer = relationship("User", foreign_keys=[referrer_id])
    referred_user = relationship("User", foreign_keys=[referred_user_id])


class BrowsingEvent(Base):
    """User browsing intent events for smart product recommendations."""

    __tablename__ = "browsing_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    session_key = Column(String(80), nullable=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="CASCADE"), nullable=False, index=True)
    event_type = Column(String(32), nullable=False, default="inspect")  # view | inspect | click
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    product = relationship("Product")
    category = relationship("Category")
