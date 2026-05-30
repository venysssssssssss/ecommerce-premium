from __future__ import annotations

import json

from apps.api.src.scripts.seed import DEMO_STORE_SPECS, build_demo_store_settings


def test_demo_store_specs_cover_three_verticals() -> None:
    assert [spec["template"] for spec in DEMO_STORE_SPECS] == ["hangar", "obra", "bossa"]
    assert [spec["slug"] for spec in DEMO_STORE_SPECS] == [
        "demo-celulares-assistencia",
        "demo-materiais-obra",
        "demo-bossa-presentes",
    ]

    for spec in DEMO_STORE_SPECS:
        assert len(spec["categories"]) >= 3
        assert len(spec["products"]) >= 4
        assert len(spec["customers"]) == 3
        assert len(spec["orders"]) == 3
        assert spec["flash_pix"]["discount_percent"] > 0
        assert spec["flash_pix"]["duration_days"] >= 1
        settings = json.loads(build_demo_store_settings(spec))
        assert settings["theme"]["template"] == spec["template"]
        assert settings["merch"]["whatsapp"] == {
            "enabled": True,
            "number": spec["whatsapp"],
        }
