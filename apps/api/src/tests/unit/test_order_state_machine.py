"""Tests for Order state machine."""

from __future__ import annotations

from apps.api.src.domain.orders.state_machine import (
    ORDER_TRANSITIONS,
    can_transition,
    is_terminal,
)


def test_valid_transitions() -> None:
    """Known valid transitions return True."""
    assert can_transition("pending_payment", "paid") is True
    assert can_transition("pending_payment", "canceled") is True
    assert can_transition("paid", "confirmed") is True
    assert can_transition("paid", "canceled") is True
    assert can_transition("confirmed", "picking") is True
    assert can_transition("confirmed", "canceled") is True
    assert can_transition("picking", "ready_for_pickup") is True
    assert can_transition("picking", "shipped") is True
    assert can_transition("picking", "canceled") is True
    assert can_transition("shipped", "out_for_delivery") is True
    assert can_transition("out_for_delivery", "delivered") is True
    assert can_transition("payment_under_review", "paid") is True
    assert can_transition("payment_under_review", "canceled") is True


def test_invalid_transitions() -> None:
    """Invalid transitions return False."""
    assert can_transition("delivered", "canceled") is False
    assert can_transition("canceled", "paid") is False
    assert can_transition("pending_payment", "delivered") is False
    assert can_transition("pending_payment", "picking") is False
    assert can_transition("shipped", "pending_payment") is False
    assert can_transition("ready_for_pickup", "shipped") is False


def test_invalid_status() -> None:
    """Unknown statuses return False."""
    assert can_transition("invalid_status", "paid") is False
    assert can_transition("pending_payment", "made_up_status") is False


def test_terminal_statuses() -> None:
    """Delivered and canceled are terminal."""
    assert is_terminal("delivered") is True
    assert is_terminal("canceled") is True


def test_non_terminal_statuses() -> None:
    """Active statuses are not terminal."""
    assert is_terminal("pending_payment") is False
    assert is_terminal("paid") is False
    assert is_terminal("confirmed") is False
    assert is_terminal("shipped") is False
    assert is_terminal("unknown") is False


def test_transitions_is_complete() -> None:
    """All defined transitions have valid keys."""
    valid_statuses = {
        "pending_payment",
        "payment_under_review",
        "paid",
        "confirmed",
        "processing",
        "ready_for_pickup",
        "shipped",
        "out_for_delivery",
        "delivered",
        "canceled",
        "picking",
    }
    for current, next_statuses in ORDER_TRANSITIONS.items():
        assert current in valid_statuses, f"Unknown status: {current}"
        for nxt in next_statuses:
            assert nxt in valid_statuses, f"Unknown next status: {nxt}"
