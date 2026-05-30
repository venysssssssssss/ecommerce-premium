"""Admin custom design requests — tenant "pedido sob demanda" (S3.1.3).

A tenant submits a request for a custom storefront design. The request is
persisted and an outbox event is emitted so the worker notifies the SaaS
operator by email.
"""

from __future__ import annotations

import json
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_store
from apps.api.src.core.config import settings
from apps.api.src.core.database import get_db
from apps.api.src.domain.events.outbox import emit_event
from apps.api.src.infrastructure.db.models import CustomDesignRequest, Store, User

router = APIRouter(dependencies=[Depends(require_auth)])


class CustomDesignBody(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    description: str = ""
    references: list[str] = Field(default_factory=list)
    budget_range: str = ""
    deadline: str = ""


def _to_out(req: CustomDesignRequest) -> dict[str, Any]:
    try:
        references = json.loads(req.references) if req.references else []
    except (json.JSONDecodeError, TypeError):
        references = []
    return {
        "id": str(req.id),
        "title": req.title,
        "description": req.description,
        "references": references,
        "budget_range": req.budget_range,
        "deadline": req.deadline,
        "status": req.status,
        "created_at": req.created_at.isoformat() if req.created_at else "",
    }


@router.post("/custom-design-request", status_code=201)
async def create_custom_design_request(
    body: CustomDesignBody,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    user: User = Depends(require_auth),
) -> dict[str, Any]:
    req = CustomDesignRequest(
        store_id=store.id,
        created_by=user.id,
        title=body.title,
        description=body.description,
        references=json.dumps(body.references),
        budget_range=body.budget_range,
        deadline=body.deadline,
        status="open",
    )
    db.add(req)
    await db.flush()

    # Notify the SaaS operator via the outbox/worker email pipeline.
    await emit_event(
        session=db,
        aggregate_type="custom_design_request",
        aggregate_id=str(req.id),
        event_type="custom_design_requested",
        payload={
            "request_id": str(req.id),
            "store_id": str(store.id),
            "store_name": store.name,
            "title": body.title,
            "description": body.description,
            "budget_range": body.budget_range,
            "deadline": body.deadline,
            "requested_by": user.email,
            # Route the email to the SaaS operator, not the tenant customer.
            "recipient": settings.admin_email,
        },
    )

    await db.commit()
    return {"data": _to_out(req)}


@router.get("/custom-design-requests")
async def list_custom_design_requests(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    base = select(CustomDesignRequest).where(CustomDesignRequest.store_id == store.id)
    total = (
        await db.execute(
            select(func.count(CustomDesignRequest.id)).where(
                CustomDesignRequest.store_id == store.id
            )
        )
    ).scalar() or 0

    offset = (page - 1) * per_page
    rows = (
        await db.execute(
            base.order_by(CustomDesignRequest.created_at.desc()).offset(offset).limit(per_page)
        )
    ).scalars().all()

    return {
        "data": [_to_out(r) for r in rows],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }
