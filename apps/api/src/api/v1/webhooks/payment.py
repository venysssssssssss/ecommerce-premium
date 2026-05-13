from __future__ import annotations

from fastapi import APIRouter, Header, HTTPException, Request

from apps.api.src.core.security import verify_webhook_json

router = APIRouter()


@router.post("/payment/{provider}")
async def payment_webhook(
    provider: str,
    request: Request,
    x_signature: str | None = Header(None, alias="X-Signature"),
) -> dict:
    payload = await request.json()

    if x_signature and not verify_webhook_json(payload, x_signature):
        raise HTTPException(status_code=400, detail="Invalid signature")

    return {"status": "received", "provider": provider}
