"""Order, OrderItem, Payment, and DeliveryPartner ORM models."""

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from config.database import Base
from utils.helpers import new_uuid, utcnow


class DeliveryPartner(Base):
    """Delivery riders and logistics partners fulfilling orders."""

    __tablename__ = "delivery_partners"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(120), nullable=False)
    phone = Column(String(32), nullable=False, unique=True)
    email = Column(String(160), nullable=True)
    vehicle_type = Column(String(60), nullable=False, default="Bike Express")
    vehicle_number = Column(String(40), nullable=True)
    hub_city = Column(String(100), nullable=False, default="Kanpur, UP")
    status = Column(String(24), nullable=False, default="ACTIVE")  # ACTIVE | ON_DELIVERY | INACTIVE
    rating = Column(Float, nullable=False, default=4.8)
    completed_deliveries = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    orders = relationship("Order", back_populates="delivery_partner")


class Order(Base):
    """Customer orders placed on the system."""

    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, autoincrement=True)
    order_number = Column(String(40), unique=True, nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    address_id = Column(String(36), ForeignKey("addresses.id", ondelete="SET NULL"), nullable=True)
    delivery_partner_id = Column(Integer, ForeignKey("delivery_partners.id", ondelete="SET NULL"), nullable=True, index=True)
    shipping_address_snapshot_json = Column(Text, nullable=False, default="{}")

    subtotal = Column(Float, nullable=False, default=0.0)
    product_discount = Column(Float, nullable=False, default=0.0)
    coupon_code = Column(String(40), nullable=True)
    coupon_discount = Column(Float, nullable=False, default=0.0)
    shipping_fee = Column(Float, nullable=False, default=0.0)
    cod_fee = Column(Float, nullable=False, default=0.0)
    wallet_used = Column(Float, nullable=False, default=0.0)
    gst_included = Column(Float, nullable=False, default=0.0)
    total_amount = Column(Float, nullable=False, default=0.0)
    net_payable = Column(Float, nullable=False, default=0.0)
    loyalty_reward = Column(Integer, nullable=False, default=0)

    status = Column(String(32), nullable=False, default="PLACED", index=True)
    payment_method = Column(String(32), nullable=False, default="COD")
    payment_status = Column(String(64), nullable=False, default="Cash on Delivery (Pending)")
    notes = Column(Text, nullable=True)
    estimated_delivery = Column(String(80), nullable=True)

    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="orders")
    address = relationship("Address")
    delivery_partner = relationship("DeliveryPartner", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="order", cascade="all, delete-orphan")

    @property
    def order_id(self) -> int:
        return self.id


class OrderItem(Base):
    """Specific purchased items per order."""

    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True, index=True)
    variant_id = Column(Integer, ForeignKey("product_variants.id", ondelete="SET NULL"), nullable=True)
    customization_id = Column(Integer, ForeignKey("customizations.id", ondelete="SET NULL"), nullable=True)
    product_title = Column(String(220), nullable=False)
    variant_label = Column(String(120), nullable=False, default="Standard")
    image = Column(Text, nullable=True)
    quantity = Column(Integer, nullable=False, default=1)
    price = Column(Float, nullable=False)
    mrp = Column(Float, nullable=False)

    order = relationship("Order", back_populates="items")
    product = relationship("Product")
    variant = relationship("ProductVariant")

    @property
    def order_item_id(self) -> int:
        return self.id


class Payment(Base):
    """Payment transaction logs."""

    __tablename__ = "payments"

    id = Column(String(36), primary_key=True, default=new_uuid)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    transaction_id = Column(String(80), unique=True, nullable=False, index=True)
    method = Column(String(32), nullable=False, default="COD")  # COD | UPI | CARD | WALLET
    amount = Column(Float, nullable=False, default=0.0)
    status = Column(String(32), nullable=False, default="PENDING")  # PENDING | INITIATED | SUCCESS | FAILED | REFUNDED
    upi_id = Column(String(120), nullable=True)
    gateway_reference = Column(String(120), nullable=True)
    gateway_payload_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    verified_at = Column(DateTime(timezone=True), nullable=True)

    order = relationship("Order", back_populates="payments")

    @property
    def payment_id(self) -> str:
        return self.id
