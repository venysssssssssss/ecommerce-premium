from __future__ import annotations

from uuid import uuid4

import bcrypt
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import get_current_user
from apps.api.src.core.database import get_db
from apps.api.src.core.security import create_access_token
from apps.api.src.infrastructure.db.models import User

router = APIRouter()


class LoginRequest(BaseModel):
    email: str
    password: str


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    is_admin: bool
    is_active: bool


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class MeResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    is_admin: bool
    is_active: bool


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))


def _user_to_response(user: User) -> UserResponse:
    return UserResponse(
        id=str(user.id),
        name=user.name,
        email=user.email,
        role=user.role,
        is_admin=user.is_admin,
        is_active=user.is_active,
    )


@router.post("/login", response_model=LoginResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)) -> LoginResponse:
    result = await db.execute(
        select(User).where(User.email == body.email, User.is_active.is_(True))
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    access_token = create_access_token(
        subject=str(user.id),
        extra_claims={"email": user.email, "is_admin": user.is_admin, "role": user.role},
    )

    return LoginResponse(
        access_token=access_token,
        user=_user_to_response(user),
    )


@router.get("/me", response_model=MeResponse)
async def me(current_user: User = Depends(get_current_user)) -> MeResponse:
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    return MeResponse(
        id=str(current_user.id),
        name=current_user.name,
        email=current_user.email,
        role=current_user.role,
        is_admin=current_user.is_admin,
        is_active=current_user.is_active,
    )


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: str = Field(pattern=r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")
    password: str = Field(min_length=8)
    phone: str = ""


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


@router.post("/register")
async def register(body: RegisterRequest, db: AsyncSession = Depends(get_db)) -> LoginResponse:
    # Check email uniqueness
    existing = (await db.execute(select(User).where(User.email == body.email))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        id=uuid4(),
        name=body.name,
        email=body.email,
        hashed_password=hash_password(body.password),
        role="customer",
        phone=body.phone,
        is_admin=False,
        is_active=True,
    )
    db.add(user)
    await db.commit()

    access_token = create_access_token(
        subject=str(user.id),
        extra_claims={"email": user.email, "is_admin": False, "role": "customer"},
    )

    return LoginResponse(
        access_token=access_token,
        user=_user_to_response(user),
    )
