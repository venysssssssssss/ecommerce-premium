from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "api" / "openapi.json"


def main() -> int:
    """Generate a deterministic OpenAPI document from the FastAPI app."""
    os.environ.setdefault("ENVIRONMENT", "development")
    os.environ.setdefault("API_SECRET_KEY", "docs-openapi-secret-key-32-chars!!")
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))

    try:
        from apps.api.src.main import app
    except Exception as exc:  # noqa: BLE001 - CLI must print actionable import failure.
        print(f"Failed to import FastAPI app for OpenAPI generation: {exc}", file=sys.stderr)
        return 1

    schema: dict[str, Any] = app.openapi()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(schema, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    print(f"Generated {OUT.relative_to(ROOT)} with {len(schema.get('paths', {}))} paths")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
