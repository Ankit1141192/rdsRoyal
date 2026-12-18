"""Schemas for Categories, Products, ProductVariants, and Inventory."""

from typing import Any
from pydantic import BaseModel, Field


class CategoryCreateSchema(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    slug: str | None = Field(default=None, max_length=100)
    description: str | None = None
    parent_id: int | None = None
    image: str | None = None
    display_order: int = 0
    is_active: bool = True


class CategoryUpdateSchema(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    slug: str | None = Field(default=None, max_length=100)
    description: str | None = None
    parent_id: int | None = None
    image: str | None = None
    display_order: int | None = None
    is_active: bool | None = None


class ProductVariantCreateSchema(BaseModel):
    sku: str = Field(..., min_length=2, max_length=80)
    size: str | None = Field(default=None, max_length=60)
    color: str | None = Field(default=None, max_length=60)
    label: str | None = Field(default=None, max_length=120)
    price_override: float | None = Field(default=None, gt=0)
    stock: int = Field(default=10, ge=0)
    is_active: bool = True


class ProductVariantUpdateSchema(BaseModel):
    sku: str | None = Field(default=None, min_length=2, max_length=80)
    size: str | None = Field(default=None, max_length=60)
    color: str | None = Field(default=None, max_length=60)
    label: str | None = Field(default=None, max_length=120)
    price_override: float | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)
    is_active: bool | None = None


class ProductCreateSchema(BaseModel):
    category_id: int
    name: str = Field(..., min_length=2, max_length=220)
    slug: str | None = Field(default=None, max_length=240)
    brand: str = Field(default="RdsRoyal", max_length=120)
    price: float = Field(..., gt=0)
    mrp: float | None = Field(default=None, gt=0)
    discount_percent: int | None = Field(default=None, ge=0, le=95)
    description: str = Field(default="")
    image: str = Field(default="")
    images: list[str] = Field(default_factory=list)
    allow_design_upload: bool = False
    design_template_image: str | None = None
    design_instructions: str | None = None
    customization_price: float = Field(default=0.0, ge=0)
    customization_options: dict[str, Any] = Field(default_factory=dict)
    stock: int = Field(default=10, ge=0)
    low_stock_threshold: int = Field(default=5, ge=0)
    cod_eligible: bool = True
    is_featured: bool = False
    is_new_arrival: bool = False
    variants: list[ProductVariantCreateSchema] = Field(default_factory=list)


class ProductUpdateSchema(BaseModel):
    category_id: int | None = None
    name: str | None = Field(default=None, min_length=2, max_length=220)
    brand: str | None = Field(default=None, max_length=120)
    price: float | None = Field(default=None, gt=0)
    mrp: float | None = Field(default=None, gt=0)
    discount_percent: int | None = Field(default=None, ge=0, le=95)
    description: str | None = None
    image: str | None = None
    images: list[str] | None = None
    allow_design_upload: bool | None = None
    design_template_image: str | None = None
    design_instructions: str | None = None
    customization_price: float | None = Field(default=None, ge=0)
    customization_options: dict[str, Any] | None = None
    stock: int | None = Field(default=None, ge=0)
    low_stock_threshold: int | None = Field(default=None, ge=0)
    cod_eligible: bool | None = None
    is_featured: bool | None = None
    is_new_arrival: bool | None = None
    is_active: bool | None = None


class ProductCustomizationConfigSchema(BaseModel):
    allow_design_upload: bool = True
    design_template_image: str | None = None
    design_instructions: str | None = None
    customization_price: float = Field(default=0.0, ge=0)
    customization_options: dict[str, Any] = Field(default_factory=dict)


class StockUpdateSchema(BaseModel):
    stock: int = Field(..., ge=0)
    low_stock_threshold: int | None = Field(default=None, ge=0)
