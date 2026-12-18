"""Schemas for Reviews, Designs, Customizations, Wallet, Coins, Referrals, and Recommendations."""

from typing import Any, Literal
from pydantic import BaseModel, Field


class ReviewCreateSchema(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(..., min_length=2, max_length=2000)


class ReviewModerationSchema(BaseModel):
    status: Literal["PENDING", "APPROVED", "REJECTED"]
    moderation_note: str | None = Field(default=None, max_length=255)


class DesignCreateSchema(BaseModel):
    product_id: int | None = None
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    category: str = Field(default="Corporate Gift Hampers", max_length=120)
    quantity: int = Field(default=1, ge=1, le=100000)
    city_address: str = Field(default="", max_length=255)
    pincode: str = Field(default="", max_length=12)
    notes: str = Field(default="", max_length=3000)
    file_name: str | None = Field(default=None, max_length=255)
    file_size_kb: int | None = Field(default=None, ge=0)
    preview_url: str | None = None
    file_data_base64: str | None = None


class DesignStatusUpdateSchema(BaseModel):
    status: Literal["SUBMITTED", "MOCKUP_READY", "APPROVED", "REJECTED"]


class CustomizationCreateSchema(BaseModel):
    design_id: int | None = None
    product_id: int
    variant_id: int | None = None
    engraving_text: str | None = Field(default=None, max_length=160)
    color_spec: str | None = Field(default=None, max_length=60)
    placement: str | None = Field(default=None, max_length=80)
    config: dict[str, Any] = Field(default_factory=dict)
    unit_price_adjustment: float = Field(default=0.0, ge=0)


class WalletTopUpSchema(BaseModel):
    amount: float = Field(..., gt=0, le=100000)
    label: str = Field(default="Instant Royal Wallet Top-Up", max_length=200)


class CoinRedeemSchema(BaseModel):
    coins: int = Field(..., ge=10, le=100000)


class ReferralApplySchema(BaseModel):
    referral_code: str = Field(..., min_length=3, max_length=32)


class BrowsingEventCreateSchema(BaseModel):
    product_id: int
    event_type: Literal["view", "inspect", "click"] = "inspect"
    session_key: str | None = Field(default=None, max_length=80)
