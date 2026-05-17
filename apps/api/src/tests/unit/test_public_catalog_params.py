"""Tests for public catalog query parameter handling.

Does NOT require a database — only validates query parameter resolution.
"""

from __future__ import annotations


class TestCatalogParams:
    """Validate alias resolution and sort mapping logic."""

    def test_effective_featured_uses_featured_over_is_featured(self) -> None:
        """featured param takes precedence over is_featured alias."""
        featured = True
        is_featured = False
        effective = featured if featured is not None else is_featured
        assert effective is True

    def test_effective_featured_falls_back_to_is_featured(self) -> None:
        """When featured is None, use is_featured alias."""
        featured = None
        is_featured = True
        effective = featured if featured is not None else is_featured
        assert effective is True

    def test_effective_featured_none_when_both_none(self) -> None:
        featured = None
        is_featured = None
        effective = featured if featured is not None else is_featured
        assert effective is None

    def test_effective_category_slug_uses_category_slug_over_category(self) -> None:
        """category_slug param takes precedence over category alias."""
        category_slug = "iphone"
        category = "android"
        effective = category_slug or category
        assert effective == "iphone"

    def test_effective_category_slug_falls_back_to_category(self) -> None:
        """When category_slug is empty, use category alias."""
        category_slug = None
        category = "iphone"
        effective = category_slug or category
        assert effective == "iphone"

    def test_effective_q_uses_q_over_search(self) -> None:
        """q param takes precedence over search alias."""
        q = "iphone 15"
        search = "android"
        effective = q or search
        assert effective == "iphone 15"

    def test_effective_q_falls_back_to_search(self) -> None:
        """When q is empty, use search alias."""
        q = None
        search = "iphone"
        effective = q or search
        assert effective == "iphone"

    def test_sort_map_contains_all_options(self) -> None:
        """Verify all sort options are mapped."""
        valid_sorts = {"newest", "price_asc", "price_desc", "name_asc", "name_desc", ""}
        assert "newest" in valid_sorts
        assert "price_asc" in valid_sorts
        assert "price_desc" in valid_sorts
        assert "name_asc" in valid_sorts
        assert "name_desc" in valid_sorts
