"""Store Pydantic schemas."""
from __future__ import annotations

from pydantic import BaseModel, Field


class StoreCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    slug: str = Field("", max_length=255, pattern=r'^[a-z0-9-]*$')
    domain: str = Field("", max_length=255)
    currency: str = Field("BRL", max_length=3)
    timezone: str = Field("America/Sao_Paulo", max_length=50)


class StoreUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=255)
    slug: str | None = Field(None, max_length=255, pattern=r'^[a-z0-9-]*$')
    domain: str | None = None
    currency: str | None = Field(None, max_length=3)
    timezone: str | None = Field(None, max_length=50)


class StoreDetail(BaseModel):
    id: str
    tenant_id: str
    name: str
    slug: str
    domain: str
    currency: str
    timezone: str
    is_active: bool
    created_at: str
    products_count: int = 0
    orders_count: int = 0
    last_order_at: str | None = None
