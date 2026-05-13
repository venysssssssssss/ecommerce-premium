from __future__ import annotations

ORDER_TRANSITIONS: dict[str, list[str]] = {
    "pending_payment": ["paid", "canceled"],
    "payment_under_review": ["paid", "canceled"],
    "paid": ["confirmed", "canceled"],
    "confirmed": ["picking", "canceled"],
    "picking": ["ready_for_pickup", "shipped", "canceled"],
    "ready_for_pickup": ["delivered", "canceled"],
    "shipped": ["out_for_delivery"],
    "out_for_delivery": ["delivered"],
    "delivered": [],
    "canceled": [],
}

VALID_STATUSES: list[str] = list(ORDER_TRANSITIONS.keys())


def can_transition(current: str, target: str) -> bool:
    return target in ORDER_TRANSITIONS.get(current, [])


def is_terminal(status: str) -> bool:
    return status in ("delivered", "canceled")
