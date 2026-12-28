#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/root/mhealth-abs-check/backups}"
PG_CONTAINER="${PG_CONTAINER:-peer_review_prod_postgres}"
PG_USER="${POSTGRES_USER:-peer_review_prod}"
PG_DB="${POSTGRES_DB:-peer_review_prod_db}"
MINIO_VOLUME="${MINIO_VOLUME:-mhealth-abs-check_minio_prod_data}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
PASSPHRASE="${BACKUP_PASSPHRASE:-}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="$BACKUP_DIR/pg_${PG_DB}_${STAMP}.sql.gz"

echo "[Backup] Dumping PostgreSQL from $PG_CONTAINER ($PG_DB)..."
docker exec "$PG_CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" --clean --if-exists | gzip > "$DUMP_FILE"

if [ -n "$PASSPHRASE" ] && command -v openssl >/dev/null 2>&1; then
  openssl enc -aes-256-cbc -pbkdf2 -salt -in "$DUMP_FILE" -out "${DUMP_FILE}.enc" -pass pass:"$PASSPHRASE"
  rm -f "$DUMP_FILE"
  DUMP_FILE="${DUMP_FILE}.enc"
  echo "[Backup] Encrypted backup: $DUMP_FILE"
else
  echo "[Backup] Created backup: $DUMP_FILE"
fi

# MinIO volume snapshot archive
MINIO_ARCHIVE="$BACKUP_DIR/minio_${STAMP}.tar.gz"
docker run --rm -v "${MINIO_VOLUME}":/data:ro -v "$BACKUP_DIR":/backup alpine:3.20 \
  tar -czf "/backup/minio_${STAMP}.tar.gz" -C /data .
echo "[Backup] Created MinIO archive: $MINIO_ARCHIVE"

# Enforce retention policy
find "$BACKUP_DIR" -type f -mtime +"$RETENTION_DAYS" -delete
echo "[Backup] Completed successfully."
