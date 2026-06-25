from __future__ import annotations

import asyncio

# Override settings for test database
import os
from collections.abc import AsyncGenerator

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

db_host = "localhost"
try:
    import socket
    socket.gethostbyname("fastshopping-postgres")
    db_host = "fastshopping-postgres"
except socket.gaierror:
    db_host = "localhost"

os.environ["ENVIRONMENT"] = "test"
os.environ.setdefault(
    "DATABASE_URL",
    f"postgresql+asyncpg://fastshopping:fastshopping_secret_2026@{db_host}:5432/fastshopping_ci_rebrand",
)
os.environ.setdefault("API_SECRET_KEY", "test-secret-key-for-unit-tests-32chars")


@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture
async def async_client() -> AsyncGenerator[AsyncClient, None]:
    from apps.api.src.main import app

    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"X-Requested-With": "XMLHttpRequest"},
    ) as client:
        yield client


@pytest_asyncio.fixture
async def test_store(db_session: AsyncSession) -> str:
    """Seed a test store and return its slug. Uses db_session for idempotency."""
    from uuid import uuid4

    from apps.api.src.infrastructure.db.models import Store, Tenant

    # Check if test store already exists (from previous fixture call in same session)
    result = await db_session.execute(select(Store).where(Store.slug == "test-store"))
    store = result.scalar_one_or_none()
    if store:
        return "test-store"

    # Create tenant
    tenant = Tenant(
        id=uuid4(),
        name="Test Tenant",
        slug="test-tenant",
    )
    db_session.add(tenant)
    await db_session.flush()

    # Create store
    store = Store(
        id=uuid4(),
        name="Test Store",
        slug="test-store",
        tenant_id=tenant.id,
        is_active=True,
    )
    db_session.add(store)
    await db_session.commit()
    return "test-store"


@pytest_asyncio.fixture
async def async_client_with_store(
    test_store: str,
) -> AsyncGenerator[AsyncClient, None]:
    """AsyncClient with X-Store-Slug header pre-set."""
    from apps.api.src.main import app

    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"X-Store-Slug": test_store, "X-Requested-With": "XMLHttpRequest"},
    ) as client:
        yield client


@pytest_asyncio.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    from apps.api.src.core.config import settings

    engine = create_async_engine(settings.database_url, echo=False)
    async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    # Create all tables
    from apps.api.src.infrastructure.db.models import Base

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session() as session:
        yield session

    # Drop all tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

    await engine.dispose()
