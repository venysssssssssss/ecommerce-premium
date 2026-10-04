from __future__ import annotations

import json

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.domain.stores.schemas import PRESET_TOKENS
from apps.api.src.infrastructure.db.models import (
    Category,
    CustomerConsent,
    Order,
    Product,
    ProductImage,
    Promotion,
    Store,
    User,
)
from apps.api.src.scripts.seed import DEMO_STORE_SPECS, seed_demo_stores


async def test_seed_demo_stores_creates_three_ready_demo_stores(
    db_session: AsyncSession,
) -> None:
    admin = User(
        name="Seed Admin",
        email="seed-admin@example.com",
        hashed_password="not-used",
        is_active=True,
        is_platform_admin=True,
        role="admin",
    )
    db_session.add(admin)
    await db_session.flush()

    await seed_demo_stores(db_session, admin)
    await db_session.commit()

    for spec in DEMO_STORE_SPECS:
        store = (
            await db_session.execute(select(Store).where(Store.slug == spec["slug"]))
        ).scalar_one()
        settings = json.loads(store.settings)
        assert settings["theme"]["template"] == spec["template"]
        # Each store carries its template's canonical accent (visually distinct).
        assert (
            settings["theme"]["tokens"]["accent"]
            == PRESET_TOKENS[spec["template"]]["accent"]
        )
        assert settings["merch"]["whatsapp"] == {
            "enabled": True,
            "number": spec["whatsapp"],
        }

        category_count = await db_session.scalar(
            select(func.count(Category.id)).where(Category.store_id == store.id)
        )
        product_count = await db_session.scalar(
            select(func.count(Product.id)).where(Product.store_id == store.id)
        )
        image_count = await db_session.scalar(
            select(func.count(ProductImage.id))
            .join(Product, Product.id == ProductImage.product_id)
            .where(Product.store_id == store.id)
        )
        order_count = await db_session.scalar(
            select(func.count(Order.id)).where(Order.store_id == store.id)
        )
        opt_in_count = await db_session.scalar(
            select(func.count(CustomerConsent.id)).where(
                CustomerConsent.store_id == store.id,
                CustomerConsent.channel == "whatsapp",
                CustomerConsent.opted_in.is_(True),
            )
        )
        flash_pix = (
            await db_session.execute(
                select(Promotion).where(
                    Promotion.store_id == store.id,
                    Promotion.type == "flash_pix",
                    Promotion.is_active.is_(True),
                )
            )
        ).scalar_one()

        assert category_count == len(spec["categories"])
        assert product_count == len(spec["products"])
        # Images are best-effort (seed downloads real photos into MinIO when
        # reachable; environments without MinIO simply ship fewer images).
        assert image_count <= len(spec["products"])
        assert order_count == 3
        assert opt_in_count == 3
        assert flash_pix.eligible_product_ids

    # The three demo stores must not share an accent (multi-template differentiation).
    accents = set()
    for spec in DEMO_STORE_SPECS:
        store = (
            await db_session.execute(select(Store).where(Store.slug == spec["slug"]))
        ).scalar_one()
        accents.add(json.loads(store.settings)["theme"]["tokens"]["accent"])
    assert len(accents) == len(DEMO_STORE_SPECS)
