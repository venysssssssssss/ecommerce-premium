"""Tenant Pydantic schemas."""
from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class TenantCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    slug: str = Field("", max_length=255, pattern=r'^[a-z0-9-]*$')  # empty = auto-generate


class TenantUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=255)
    slug: str | None = Field(None, max_length=255, pattern=r'^[a-z0-9-]*$')
    settings: dict[str, Any] | None = None


class TenantListItem(BaseModel):
    id: str
    name: str
    slug: str
    is_active: bool
    created_at: str
    stores_count: int = 0
    members_count: int = 0


class TenantDetail(TenantListItem):
    settings: dict[str, Any] = {}
    stripe_customer_id: str | None = None
    subscription: dict[str, Any] | None = None
    stores: list[dict[str, Any]] = []
    members: list[dict[str, Any]] = []
    usage: dict[str, Any] = {}
