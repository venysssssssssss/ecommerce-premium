"""Product search indexing (Meilisearch).

Keeps the ``products`` search index in sync with the catalog so newly created
or edited products are findable immediately. The indexer is provider-agnostic
behind :class:`ProductIndex`; the default implementation talks to Meilisearch,
and a :class:`NullProductIndex` no-ops when search is disabled or misconfigured
so catalog writes never fail because of search.

All write paths are best-effort: a search outage must not break product CRUD.
The Meilisearch client is synchronous, so calls are pushed to a worker thread
to avoid blocking the async event loop.
"""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Any, Protocol, runtime_checkable

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from apps.api.src.core.config import settings
from apps.api.src.core.logging import get_logger
from apps.api.src.infrastructure.db.models import Product

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

logger = get_logger(__name__)

INDEX_NAME = "products"

# Index configuration kept in one place so a full reindex and the runtime
# search endpoint agree on which attributes are filterable/searchable/sortable.
FILTERABLE_ATTRIBUTES = ["status", "store_id", "brand_id", "category_id", "is_featured"]
SEARCHABLE_ATTRIBUTES = ["name", "short_description", "description", "tags"]
SORTABLE_ATTRIBUTES = ["created_at_ts", "min_price"]


@runtime_checkable
class ProductIndex(Protocol):
    """Search index port for product documents."""

    def configure(self) -> None: ...
    def upsert(self, documents: list[dict[str, Any]]) -> None: ...
    def remove(self, product_id: str) -> None: ...


class NullProductIndex:
    """No-op index used when search is unavailable. Keeps CRUD resilient."""

    def configure(self) -> None:  # noqa: D102
        return None

    def upsert(self, documents: list[dict[str, Any]]) -> None:  # noqa: D102
        return None

    def remove(self, product_id: str) -> None:  # noqa: D102
        return None


class MeiliProductIndex:
    """Meilisearch-backed product index."""

    def __init__(self, host: str, master_key: str) -> None:
        from meilisearch import Client

        self._client = Client(host, master_key)

    def configure(self) -> None:
        index = self._client.index(INDEX_NAME)
        index.update_filterable_attributes(FILTERABLE_ATTRIBUTES)
        index.update_searchable_attributes(SEARCHABLE_ATTRIBUTES)
        index.update_sortable_attributes(SORTABLE_ATTRIBUTES)

    def upsert(self, documents: list[dict[str, Any]]) -> None:
        if not documents:
            return
        self._client.index(INDEX_NAME).add_documents(documents, primary_key="id")

    def remove(self, product_id: str) -> None:
        self._client.index(INDEX_NAME).delete_document(product_id)


def get_product_index() -> ProductIndex:
    """Resolve the active product index from configuration."""
    host = getattr(settings, "meili_host", "") or ""
    key = getattr(settings, "meili_master_key", "") or ""
    if not host or not key:
        return NullProductIndex()
    try:
        return MeiliProductIndex(host, key)
    except Exception:  # pragma: no cover - import/client failure
        logger.warning("search_index_unavailable", exc_info=True)
        return NullProductIndex()


def build_product_document(product: Product) -> dict[str, Any]:
    """Map a Product (with relations loaded) to a flat search document.

    Mirrors ``_product_to_list_item`` so search hits render with the same shape
    the storefront already expects for product cards.
    """
    active_prices = [v.price for v in (product.variants or []) if v.is_active and v.price]
    min_price = float(min(active_prices)) if active_prices else 0.0
    promo_prices = [
        v.promotional_price
        for v in (product.variants or [])
        if v.is_active and v.promotional_price
    ]
    min_promo = float(min(promo_prices)) if promo_prices else None
    primary_image = next(
        (
            img.url
            for img in sorted(product.images or [], key=lambda x: x.sort_order)
            if img.is_primary
        ),
        None,
    )
    created = product.created_at
    return {
        "id": str(product.id),
        "store_id": str(product.store_id) if product.store_id else "",
        "name": product.name,
        "slug": product.slug,
        "short_description": product.short_description,
        "description": product.description,
        "status": product.status,
        "is_featured": product.is_featured,
        "tags": product.tags.split(",") if product.tags else [],
        "brand_id": str(product.brand_id) if product.brand_id else "",
        "brand_name": product.brand.name if product.brand else None,
        "brand_slug": product.brand.slug if product.brand else None,
        "category_id": str(product.category_id) if product.category_id else "",
        "category_name": product.category.name if product.category else None,
        "category_slug": product.category.slug if product.category else None,
        "min_price": min_price,
        "min_promotional_price": min_promo,
        "primary_image": primary_image,
        "created_at": created.isoformat() if created else None,
        "created_at_ts": int(created.timestamp()) if created else 0,
    }


_PRODUCT_LOADERS = (
    selectinload(Product.variants),
    selectinload(Product.images),
    selectinload(Product.brand),
    selectinload(Product.category),
)


async def _load_product(session: AsyncSession, product_id: Any) -> Product | None:
    result = await session.execute(
        select(Product).options(*_PRODUCT_LOADERS).where(Product.id == product_id)
    )
    return result.scalar_one_or_none()


async def index_product(
    session: AsyncSession, product_id: Any, *, index: ProductIndex | None = None
) -> None:
    """Index (or remove, if deleted) a single product by id. Best-effort."""
    idx = index or get_product_index()
    try:
        product = await _load_product(session, product_id)
        if product is None:
            await asyncio.to_thread(idx.remove, str(product_id))
            return
        doc = build_product_document(product)
        await asyncio.to_thread(idx.upsert, [doc])
    except Exception:
        logger.warning("search_index_product_failed", product_id=str(product_id), exc_info=True)


async def remove_product(product_id: Any, *, index: ProductIndex | None = None) -> None:
    """Remove a product from the search index. Best-effort."""
    idx = index or get_product_index()
    try:
        await asyncio.to_thread(idx.remove, str(product_id))
    except Exception:
        logger.warning("search_remove_product_failed", product_id=str(product_id), exc_info=True)


async def reindex_all(
    session: AsyncSession,
    *,
    store_id: Any = None,
    index: ProductIndex | None = None,
    batch_size: int = 500,
) -> int:
    """Full reindex of all products (optionally scoped to a store).

    Returns the number of documents indexed. Configures the index settings
    first so filtering/sorting work even on a fresh Meilisearch instance.
    """
    idx = index or get_product_index()
    await asyncio.to_thread(idx.configure)

    query = select(Product).options(*_PRODUCT_LOADERS)
    if store_id is not None:
        query = query.where(Product.store_id == store_id)
    result = await session.execute(query)
    products = result.scalars().all()

    indexed = 0
    for start in range(0, len(products), batch_size):
        batch = products[start : start + batch_size]
        docs = [build_product_document(p) for p in batch]
        await asyncio.to_thread(idx.upsert, docs)
        indexed += len(docs)

    logger.info("search_reindex_all", count=indexed, store_id=str(store_id) if store_id else None)
    return indexed
