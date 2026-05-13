from __future__ import annotations

from typing import TypeVar
from uuid import UUID

from sqlalchemy import Select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.infrastructure.db.models import Base

Model = TypeVar("Model", bound=Base)


class TenantAwareRepository:
    """Base repository that filters queries by store_id."""

    def __init__(self, session: AsyncSession, store_id: UUID | None = None) -> None:
        self.session = session
        self.store_id = store_id

    def _tenant_filter(
        self, query: Select[tuple[Model]], model: type[Model]
    ) -> Select[tuple[Model]]:
        """Apply tenant filter if model has store_id attribute."""
        if self.store_id and hasattr(model, "store_id"):
            return query.where(model.store_id == self.store_id)  # type: ignore[attr-defined]
        return query
