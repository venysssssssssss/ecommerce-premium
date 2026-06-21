from __future__ import annotations

from datetime import UTC, date, datetime

from apps.api.src.api.v1.admin import dashboard


class FixedDatetime(datetime):
    @classmethod
    def now(cls, tz=None):
        return cls(2026, 6, 20, tzinfo=tz or UTC)


def test_resolve_dashboard_window_defaults_to_last_30_days(monkeypatch):
    monkeypatch.setattr(dashboard, "datetime", FixedDatetime)

    current_start, current_end, previous_start, previous_end = dashboard._resolve_dashboard_window(
        "30",
        None,
        None,
    )

    assert current_start == date(2026, 5, 22)
    assert current_end == date(2026, 6, 20)
    assert previous_start == date(2026, 4, 22)
    assert previous_end == date(2026, 5, 21)


def test_resolve_dashboard_window_custom_dates_are_normalized():
    current_start, current_end, previous_start, previous_end = dashboard._resolve_dashboard_window(
        "custom",
        date(2026, 6, 12),
        date(2026, 6, 10),
    )

    assert current_start == date(2026, 6, 10)
    assert current_end == date(2026, 6, 12)
    assert previous_start == date(2026, 6, 7)
    assert previous_end == date(2026, 6, 9)


def test_build_revenue_series_fills_missing_days():
    series = dashboard._build_revenue_series(
        date(2026, 6, 10),
        date(2026, 6, 12),
        {
            date(2026, 6, 10): (100.0, 2),
            date(2026, 6, 12): (300.0, 4),
        },
    )

    assert [point["date"] for point in series] == [
        "2026-06-10",
        "2026-06-11",
        "2026-06-12",
    ]
    assert [point["revenue"] for point in series] == [100.0, 0.0, 300.0]


def test_build_revenue_series_aligns_previous_period():
    series = dashboard._build_revenue_series(
        date(2026, 6, 10),
        date(2026, 6, 12),
        {
            date(2026, 6, 7): (80.0, 1),
            date(2026, 6, 9): (250.0, 3),
        },
        align_to_current_window=True,
        offset_days=3,
    )

    assert [point["date"] for point in series] == [
        "2026-06-10",
        "2026-06-11",
        "2026-06-12",
    ]
    assert [point["revenue"] for point in series] == [80.0, 0.0, 250.0]
