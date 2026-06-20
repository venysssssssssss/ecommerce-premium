from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

REQUIRED_DOCS = [
    Path("README.md"),
    Path("docs/README.md"),
    Path("docs/api/overview.md"),
    Path("docs/api/openapi.json"),
    Path("docs/architecture/overview.md"),
    Path("docs/database/schema.md"),
    Path("docs/development/getting-started.md"),
    Path("docs/development/testing.md"),
    Path("docs/development/contributing.md"),
    Path("docs/qa/strategy.md"),
]

DOCS_WITH_LINKS = [path for path in REQUIRED_DOCS if path.suffix == ".md"]
LINK_RE = re.compile(r"(?<!!)\[[^\]]+\]\(([^)]+)\)")


def _is_external(target: str) -> bool:
    return target.startswith(("http://", "https://", "mailto:", "tel:"))


def _clean_target(target: str) -> str:
    return target.split("#", 1)[0].strip()


def validate_required_files(errors: list[str]) -> None:
    for rel_path in REQUIRED_DOCS:
        if not (ROOT / rel_path).exists():
            errors.append(f"Missing required documentation file: {rel_path}")


def validate_markdown_links(errors: list[str]) -> None:
    for rel_path in DOCS_WITH_LINKS:
        full_path = ROOT / rel_path
        if not full_path.exists():
            continue
        text = full_path.read_text(encoding="utf-8")
        for line_no, line in enumerate(text.splitlines(), start=1):
            for match in LINK_RE.finditer(line):
                raw_target = match.group(1).strip()
                if not raw_target or raw_target.startswith("#") or _is_external(raw_target):
                    continue
                target = _clean_target(raw_target)
                if not target:
                    continue
                if target.startswith("/"):
                    candidate = ROOT / target.lstrip("/")
                else:
                    candidate = full_path.parent / target
                if not candidate.exists():
                    errors.append(f"Broken link in {rel_path}:{line_no}: {raw_target}")


def validate_fences(errors: list[str]) -> None:
    for rel_path in DOCS_WITH_LINKS:
        full_path = ROOT / rel_path
        if not full_path.exists():
            continue
        in_fence = False
        fence_lang = ""
        fence_start = 0
        for line_no, line in enumerate(full_path.read_text(encoding="utf-8").splitlines(), start=1):
            stripped = line.strip()
            if not stripped.startswith("```"):
                continue
            if not in_fence:
                in_fence = True
                fence_lang = stripped[3:].strip().lower()
                fence_start = line_no
            else:
                in_fence = False
                fence_lang = ""
        if in_fence:
            errors.append(f"Unclosed fenced code block in {rel_path}:{fence_start} ({fence_lang or 'plain'})")


def validate_openapi(errors: list[str]) -> None:
    openapi_path = ROOT / "docs/api/openapi.json"
    if not openapi_path.exists():
        errors.append("Missing generated OpenAPI file: docs/api/openapi.json")
        return
    try:
        data = json.loads(openapi_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        errors.append(f"Invalid JSON in docs/api/openapi.json: {exc}")
        return
    paths = data.get("paths", {})
    if not isinstance(paths, dict) or not paths:
        errors.append("OpenAPI schema has no paths")
        return
    if not any(path.startswith("/api/v1") for path in paths):
        errors.append("OpenAPI schema has no /api/v1 paths")

    operation_ids: dict[str, list[str]] = {}
    for route_path, operations in paths.items():
        if not isinstance(operations, dict):
            continue
        for method, operation in operations.items():
            if not isinstance(operation, dict):
                continue
            operation_id = operation.get("operationId")
            if isinstance(operation_id, str):
                operation_ids.setdefault(operation_id, []).append(f"{method.upper()} {route_path}")

    duplicates = {key: value for key, value in operation_ids.items() if len(value) > 1}
    for operation_id, locations in sorted(duplicates.items()):
        joined = ", ".join(locations)
        errors.append(f"Duplicate OpenAPI operationId {operation_id}: {joined}")


def main() -> int:
    errors: list[str] = []
    validate_required_files(errors)
    validate_markdown_links(errors)
    validate_fences(errors)
    validate_openapi(errors)

    if errors:
        for error in errors:
            print(f"docs-check: {error}", file=sys.stderr)
        return 1
    print("docs-check: ok")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
