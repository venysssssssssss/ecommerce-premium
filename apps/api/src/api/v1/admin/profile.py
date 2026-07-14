"""Admin self-profile management (name, email, avatar, password)."""

from __future__ import annotations

from uuid import UUID

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import User

router = APIRouter(dependencies=[Depends(require_auth)])


class ProfileResponse(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    avatar_url: str | None = None
    is_active: bool


class UpdateProfileBody(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None


class ChangePasswordBody(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8)


@router.get("/profile")
async def get_profile(
    current_user: User = Depends(require_auth),
) -> dict:
    return {
        "data": {
            "id": str(current_user.id),
            "name": current_user.name,
            "email": current_user.email,
            "phone": current_user.phone,
            "avatar_url": current_user.avatar_url,
            "is_active": current_user.is_active,
        }
    }


@router.patch("/profile")
async def update_profile(
    body: UpdateProfileBody,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_auth),
) -> dict:
    if body.name is not None:
        current_user.name = body.name
    if body.email is not None and body.email != current_user.email:
        current_user.email = body.email
        current_user.email_verified_at = None
    if body.phone is not None:
        current_user.phone = body.phone
    await db.commit()
    await db.refresh(current_user)
    return {
        "data": {
            "id": str(current_user.id),
            "name": current_user.name,
            "email": current_user.email,
            "phone": current_user.phone,
            "avatar_url": current_user.avatar_url,
            "is_active": current_user.is_active,
        }
    }


@router.post("/profile/change-password")
async def change_password(
    body: ChangePasswordBody,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_auth),
) -> dict:
    if not bcrypt.checkpw(
        body.current_password.encode("utf-8"),
        current_user.hashed_password.encode("utf-8"),
    ):
        raise HTTPException(status_code=400, detail="Senha atual incorreta.")

    current_user.hashed_password = bcrypt.hashpw(
        body.new_password.encode("utf-8"), bcrypt.gensalt()
    ).decode("utf-8")
    await db.commit()
    return {"message": "Senha alterada com sucesso."}


@router.post("/profile/avatar")
async def upload_avatar(
    file: UploadFile,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_auth),
) -> dict:
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="O arquivo deve ser uma imagem.")

    from apps.api.src.infrastructure.services.minio_client import minio_storage

    ext = file.filename.split(".")[-1] if file.filename else "png"
    object_name = f"{current_user.id}.{ext}"

    content = await file.read()
    url = await minio_storage.upload(content, object_name=object_name, content_type=file.content_type, prefix="avatars")

    current_user.avatar_url = url
    await db.commit()
    await db.refresh(current_user)

    return {"data": {"avatar_url": current_user.avatar_url}}
