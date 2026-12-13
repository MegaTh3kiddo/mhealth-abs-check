# Backup & Disaster Recovery Guide

## 1. Automated Backups (`scripts/backup.sh`)
- Dumps PostgreSQL via `pg_dump --clean --if-exists | gzip`.
- Optionally encrypts with AES-256-CBC + PBKDF2 (`BACKUP_PASSPHRASE`).
- Archives the MinIO object storage volume (`mhealth-abs-check_minio_data`).
- Enforces configurable retention (`BACKUP_RETENTION_DAYS`, default 30 days).

```bash
BACKUP_PASSPHRASE="your-strong-passphrase" ./scripts/backup.sh
```

## 2. Restoration (`scripts/restore.sh`)
```bash
# Restore into an isolated verification database first (never test destructively on active DB)
BACKUP_PASSPHRASE="your-strong-passphrase" ./scripts/restore.sh backups/pg_peer_review_db_YYYYMMDDTHHMMSSZ.sql.gz.enc peer_review_restore_test
```

## 3. MinIO Object Storage Restore
```bash
docker run --rm -v mhealth-abs-check_minio_data:/data -v /root/mhealth-abs-check/backups:/backup alpine:3.20 \
  tar -xzf /backup/minio_YYYYMMDDTHHMMSSZ.tar.gz -C /data
```
