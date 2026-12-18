"""Schemas for Auth, User Profile, Preferences, and Addresses."""

from pydantic import BaseModel, Field, field_validator


class RegisterSchema(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    username: str | None = Field(default=None, min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=160)
    mobile: str | None = Field(default=None, min_length=6, max_length=32)
    password: str = Field(..., min_length=6, max_length=128)
    city: str | None = Field(default="Kanpur, Uttar Pradesh", max_length=120)
    referral_code: str | None = Field(default=None, max_length=32)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Invalid email address")
        return cleaned


class LoginSchema(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=160, description="Email, username, or mobile")
    password: str = Field(..., min_length=1, max_length=128)


class ChangePasswordSchema(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)


class UserProfileUpdateSchema(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    username: str | None = Field(default=None, min_length=2, max_length=80)
    mobile: str | None = Field(default=None, max_length=32)
    city: str | None = Field(default=None, max_length=120)
    profile_photo: str | None = Field(default=None)


class UserSettingsUpdateSchema(BaseModel):
    orderUpdatesSms: bool | None = None
    emailPromotions: bool | None = None
    codPreferred: bool | None = None
    compactView: bool | None = None


class AddressCreateSchema(BaseModel):
    label: str = Field(default="Home", max_length=40)
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=6, max_length=32)
    line1: str = Field(..., min_length=4, max_length=255)
    city: str = Field(..., min_length=2, max_length=100)
    state: str = Field(..., min_length=2, max_length=100)
    pincode: str = Field(..., min_length=4, max_length=12)
    is_default: bool = False
    is_billing: bool = False


class AddressUpdateSchema(BaseModel):
    label: str | None = Field(default=None, max_length=40)
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=6, max_length=32)
    line1: str | None = Field(default=None, min_length=4, max_length=255)
    city: str | None = Field(default=None, min_length=2, max_length=100)
    state: str | None = Field(default=None, min_length=2, max_length=100)
    pincode: str | None = Field(default=None, min_length=4, max_length=12)
    is_default: bool | None = None
    is_billing: bool | None = None
