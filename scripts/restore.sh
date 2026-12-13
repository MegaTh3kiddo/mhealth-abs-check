#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <path-to-pg-dump.sql.gz[.enc]> [target_db_name]"
  exit 1
fi

DUMP_FILE="$1"
PG_CONTAINER="${PG_CONTAINER:-peer_review_postgres}"
PG_USER="${POSTGRES_USER:-peer_review}"
TARGET_DB="${2:-${POSTGRES_DB:-peer_review_db}}"
PASSPHRASE="${BACKUP_PASSPHRASE:-}"

TMP_SQL="$(mktemp /tmp/restore_XXXXXX.sql.gz)"
trap 'rm -f "$TMP_SQL"' EXIT

if [[ "$DUMP_FILE" == *.enc ]]; then
  if [ -z "$PASSPHRASE" ]; then
    echo "BACKUP_PASSPHRASE is required to decrypt $DUMP_FILE"
    exit 1
  fi
  openssl enc -d -aes-256-cbc -pbkdf2 -in "$DUMP_FILE" -out "$TMP_SQL" -pass pass:"$PASSPHRASE"
else
  cp "$DUMP_FILE" "$TMP_SQL"
fi

echo "[Restore] Restoring into $PG_CONTAINER database '$TARGET_DB'..."
gunzip -c "$TMP_SQL" | docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d "$TARGET_DB"
echo "[Restore] Completed successfully."
