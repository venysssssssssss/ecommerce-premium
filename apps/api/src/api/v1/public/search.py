from __future__ import annotations

from fastapi import APIRouter, Query
from meilisearch import Client

from apps.api.src.core.config import settings

router = APIRouter()


@router.get("/search")
async def search_products(
    q: str = Query(..., min_length=1),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
) -> dict:
    try:
        client = Client(settings.meili_host, settings.meili_master_key)
        index = client.index("products")
        result = index.search(
            q,
            {
                "page": page,
                "hitsPerPage": per_page,
                "attributesToHighlight": ["name", "short_description"],
                "filter": "status = published",
            },
        )
        return {
            "data": result["hits"],
            "meta": {
                "page": page,
                "per_page": per_page,
                "total": result["estimatedTotalHits"],
                "query": q,
                "processing_time_ms": result.get("processingTimeMs", 0),
            },
        }
    except Exception:
        # If Meilisearch is unavailable, return empty results
        return {
            "data": [],
            "meta": {
                "page": page,
                "per_page": per_page,
                "total": 0,
                "query": q,
                "processing_time_ms": 0,
            },
        }
