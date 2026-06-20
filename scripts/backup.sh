#!/usr/bin/env bash
# Backup PostgreSQL + MinIO for FAST SHOPPING.
# Usage: ./scripts/backup.sh [dest_dir]   (default: ./backups)
set -euo pipefail

DEST="${1:-./backups}"
TS="$(date +%Y%m%d-%H%M%S)"
OUT="${DEST}/${TS}"
mkdir -p "${OUT}"

PG_CONTAINER="${PG_CONTAINER:-fastshopping-postgres}"
MINIO_CONTAINER="${MINIO_CONTAINER:-fastshopping-minio}"
POSTGRES_USER="${POSTGRES_USER:-fastshopping}"
POSTGRES_DB="${POSTGRES_DB:-fastshopping}"
MINIO_BUCKET="${MINIO_BUCKET:-fastshopping-media}"
MINIO_ROOT_USER="${MINIO_ROOT_USER:-minioadmin}"
MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-minioadmin_secret_2026}"

echo "==> PostgreSQL dump (${POSTGRES_DB})"
docker exec -t "${PG_CONTAINER}" pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -Fc \
  > "${OUT}/postgres-${POSTGRES_DB}.dump"

echo "==> MinIO bucket mirror (${MINIO_BUCKET})"
docker exec "${MINIO_CONTAINER}" sh -c "
  mc alias set local http://localhost:9000 '${MINIO_ROOT_USER}' '${MINIO_ROOT_PASSWORD}' >/dev/null 2>&1 || true
  mc mirror --overwrite --quiet local/${MINIO_BUCKET} /tmp/minio-backup
"
docker cp "${MINIO_CONTAINER}:/tmp/minio-backup" "${OUT}/minio-${MINIO_BUCKET}"
docker exec "${MINIO_CONTAINER}" rm -rf /tmp/minio-backup || true

echo "==> Done: ${OUT}"
echo "    Restore PG:  docker exec -i ${PG_CONTAINER} pg_restore -U ${POSTGRES_USER} -d ${POSTGRES_DB} --clean < <dump>"
echo "    Restore S3:  mc mirror ${OUT}/minio-${MINIO_BUCKET} local/${MINIO_BUCKET}"
