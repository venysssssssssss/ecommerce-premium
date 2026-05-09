from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any


class ErrorCode(StrEnum):
    NOT_FOUND = "not_found"
    INVALID_INPUT = "invalid_input"
    UNAUTHORIZED = "unauthorized"
    FORBIDDEN = "forbidden"
    CONFLICT = "conflict"
    INSUFFICIENT_STOCK = "insufficient_stock"
    PAYMENT_FAILED = "payment_failed"
    COUPON_INVALID = "coupon_invalid"
    COUPON_EXPIRED = "coupon_expired"
    CART_EXPIRED = "cart_expired"
    ORDER_NOT_CANCELABLE = "order_not_cancelable"
    INVALID_STATUS_TRANSITION = "invalid_status_transition"
    RATE_LIMITED = "rate_limited"
    INTERNAL_ERROR = "internal_error"


class AppException(Exception):
    def __init__(
        self,
        message: str,
        code: ErrorCode = ErrorCode.INTERNAL_ERROR,
        status_code: int = 500,
        details: dict[str, Any] | None = None,
    ) -> None:
        self.message = message
        self.code = code
        self.status_code = status_code
        self.details = details or {}
        super().__init__(message)


class NotFoundError(AppException):
    def __init__(self, entity: str, entity_id: str) -> None:
        super().__init__(
            message=f"{entity} with id '{entity_id}' not found",
            code=ErrorCode.NOT_FOUND,
            status_code=404,
        )


class InsufficientStockError(AppException):
    def __init__(self, variant_id: str, requested: int, available: int) -> None:
        super().__init__(
            message=f"Insufficient stock for variant {variant_id}: "
            f"requested {requested}, available {available}",
            code=ErrorCode.INSUFFICIENT_STOCK,
            status_code=409,
            details={"variant_id": variant_id, "requested": requested, "available": available},
        )


class InvalidStatusTransitionError(AppException):
    def __init__(self, current: str, target: str) -> None:
        super().__init__(
            message=f"Cannot transition from '{current}' to '{target}'",
            code=ErrorCode.INVALID_STATUS_TRANSITION,
            status_code=422,
        )
