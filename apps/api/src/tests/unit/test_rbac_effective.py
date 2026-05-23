"""Tests for default permission resolution and override-merge logic."""

from __future__ import annotations

from apps.api.src.core.security import (
    ALL_PERMISSIONS,
    default_permissions_for_role,
    merge_role_overrides,
    normalize_permission,
)


class TestDefaultPermissions:
    def test_owner_has_all_permissions(self):
        perms = default_permissions_for_role("owner")
        assert perms == set(ALL_PERMISSIONS)

    def test_viewer_only_dashboard(self):
        perms = default_permissions_for_role("viewer")
        assert "view_dashboard" in perms
        assert "manage_products" not in perms

    def test_manager_no_billing(self):
        perms = default_permissions_for_role("manager")
        assert "manage_billing" not in perms
        assert "manage_products" in perms

    def test_unknown_role_returns_empty(self):
        assert default_permissions_for_role("not_a_role") == set()


class TestMergeOverrides:
    def test_no_overrides_returns_defaults(self):
        perms = merge_role_overrides("viewer", [])
        assert perms == default_permissions_for_role("viewer")

    def test_grant_adds_permission(self):
        perms = merge_role_overrides("viewer", [("manage_products", True)])
        assert "manage_products" in perms
        assert "view_dashboard" in perms  # default preserved

    def test_deny_removes_permission(self):
        perms = merge_role_overrides("manager", [("manage_products", False)])
        assert "manage_products" not in perms
        assert "manage_orders" in perms  # other defaults preserved

    def test_grant_then_deny_last_wins(self):
        perms = merge_role_overrides(
            "viewer", [("manage_orders", True), ("manage_orders", False)]
        )
        assert "manage_orders" not in perms

    def test_deny_then_grant_last_wins(self):
        perms = merge_role_overrides(
            "manager", [("manage_products", False), ("manage_products", True)]
        )
        assert "manage_products" in perms

    def test_alias_normalized(self):
        # 'dashboard' aliases to 'view_dashboard' per PERMISSION_ALIASES
        assert normalize_permission("dashboard") == "view_dashboard"
        perms = merge_role_overrides("viewer", [("dashboard", False)])
        assert "view_dashboard" not in perms

    def test_unknown_role_with_grant_returns_just_override(self):
        perms = merge_role_overrides("not_a_role", [("manage_products", True)])
        assert perms == {"manage_products"}
