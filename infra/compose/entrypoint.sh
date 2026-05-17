#!/bin/bash
# ============================================================
# Default Entrypoint — redirects to dev-safe entrypoint
# ============================================================
# This file kept for backward compatibility.
# For production: use entrypoint.prod.sh
# For custom dev:  use entrypoint.dev.sh directly
set -e

echo "Using development entrypoint (backward-compatible)."
echo "Set RESET_DB=true to reset database on boot."
echo "For production, use entrypoint.prod.sh."

exec /app/infra/compose/entrypoint.dev.sh "$@"
