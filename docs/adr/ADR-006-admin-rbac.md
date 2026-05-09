# ADR-006: Admin RBAC

**Status**: Accepted
**Date**: 2026-05-09

## Context

Admin users have different roles (super admin, manager, sales, stock, support, viewer) with granular permissions.

## Decision

Implement Role-Based Access Control (RBAC):

- Roles: SUPER_ADMIN, ADMIN, MANAGER, SALES, STOCK, SUPPORT, VIEWER
- Permissions: granular (e.g., `products:create`, `orders:update_status`, `inventory:adjust`)
- Roles map to sets of permissions
- Each admin endpoint checks required permissions

## Permission Structure

```
products:* (create, update, delete, read)
orders:* (read, update_status, cancel, notify)
promotions:* (create, update, delete, read)
inventory:* (adjust, read)
settings:* (update, read)
users:* (manage, read)
audit:* (read)
```

## Consequences

- **Positive**: Principle of least privilege
- **Positive**: Audit trail for all admin actions
- **Negative**: Added complexity in admin middleware
- **Negative**: Need UI to manage roles (Phase 5+)
