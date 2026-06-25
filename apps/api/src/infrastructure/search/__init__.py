"""Product search infrastructure (Meilisearch)."""

from apps.api.src.infrastructure.search.indexer import (
    INDEX_NAME,
    MeiliProductIndex,
    NullProductIndex,
    ProductIndex,
    build_product_document,
    get_product_index,
    index_product,
    reindex_all,
    remove_product,
)

__all__ = [
    "INDEX_NAME",
    "MeiliProductIndex",
    "NullProductIndex",
    "ProductIndex",
    "build_product_document",
    "get_product_index",
    "index_product",
    "reindex_all",
    "remove_product",
]
