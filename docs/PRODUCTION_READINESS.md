# Production Readiness Checklist

- **Docker Compose Production**: `docker-compose.prod.yml` with pinned images (`caddy:2.8.4-alpine`, `postgres:15.10-alpine`, `redis:7.4.1-alpine`, `cgr.dev/chainguard/minio:latest`, `clamav/clamav:1.4`).
- **Network Isolation**: PostgreSQL, Redis, MinIO, ClamAV, Backend, and Frontend reside on `internal_net` (`internal: true`); only Caddy (`80`/`443`) is exposed externally.
- **No Dev Accounts in Production**: `backend/prisma/seed.ts` only creates test accounts when `NODE_ENV !== 'production'`.
- **Health Checks**: `GET /api/v1/health` actively verifies PostgreSQL, Redis, MinIO, and ClamAV.
- **Malware Scanning**: All uploads undergo magic-byte validation + asynchronous ClamAV scanning + quarantine isolation.
- **Backup & Restore**: Automated encrypted PostgreSQL + MinIO backup/restore scripts in `scripts/`.
