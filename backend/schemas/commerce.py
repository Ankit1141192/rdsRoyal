"""Schemas for Cart, Coupons, Orders, and Payments."""

from typing import Literal
from pydantic import BaseModel, Field


class CartAddItemSchema(BaseModel):
    product_id: int
    variant_id: int | None = None
    customization_id: int | None = None
    quantity: int = Field(default=1, ge=1, le=99)


class CartUpdateItemSchema(BaseModel):
    quantity: int = Field(..., ge=0, le=99)


class ApplyCouponSchema(BaseModel):
    code: str = Field(..., min_length=1, max_length=40)


class CouponCreateSchema(BaseModel):
    code: str = Field(..., min_length=2, max_length=40)
    title: str = Field(..., min_length=2, max_length=140)
    description: str = Field(default="")
    discount_type: Literal["percent", "flat", "freeship"] = "percent"
    discount: float = Field(default=0, ge=0)
    min_order_amount: float = Field(default=0, ge=0)
    max_discount_amount: float = Field(default=0, ge=0)
    tag: str | None = Field(default=None, max_length=40)
    usage_limit: int | None = Field(default=None, ge=1)
    expiry_date: str | None = None
    is_active: bool = True


class CouponUpdateSchema(BaseModel):
    title: str | None = Field(default=None, max_length=140)
    description: str | None = None
    discount_type: Literal["percent", "flat", "freeship"] | None = None
    discount: float | None = Field(default=None, ge=0)
    min_order_amount: float | None = Field(default=None, ge=0)
    max_discount_amount: float | None = Field(default=None, ge=0)
    tag: str | None = None
    usage_limit: int | None = Field(default=None, ge=1)
    expiry_date: str | None = None
    is_active: bool | None = None


class CouponValidateSchema(BaseModel):
    code: str = Field(..., min_length=1, max_length=40)
    subtotal: float = Field(..., ge=0)


class CheckoutSchema(BaseModel):
    address_id: str | None = None
    payment_method: Literal["COD", "UPI", "CARD", "WALLET"] = "COD"
    use_wallet: bool = False
    coupon_code: str | None = None
    upi_id: str | None = None
    notes: str | None = Field(default="", max_length=500)


class OrderStatusUpdateSchema(BaseModel):
    status: Literal["PLACED", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]


class PaymentInitiateSchema(BaseModel):
    order_id: int
    method: Literal["COD", "UPI", "CARD", "WALLET"]
    upi_id: str | None = None


class PaymentVerifySchema(BaseModel):
    transaction_id: str = Field(..., min_length=3, max_length=80)
    gateway_reference: str | None = None
    status: Literal["SUCCESS", "FAILED"] = "SUCCESS"
