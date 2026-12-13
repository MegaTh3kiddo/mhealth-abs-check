# Changelog

## [1.1.0] - Phase 3 Production Hardening & Scientific Review Management
- **Real Malware Scanning**: Replaced stubbed scanning with Dockerized ClamAV 1.4 (`zINSTREAM` TCP), Redis-backed async scan queue with 3x retry, MinIO quarantine isolation, magic-byte signature validation, and `FileScanLog` audit trail.
- **Advanced MHealth Scoring Engine**: Preserved official checklists (Original 100, Meta-Analysis 80, Systematic Review 75, Scoping Review 71), added raw/percentage/normalized-100 scoring, optional/N/A criterion handling, incomplete form validation, and aggregate stats (mean, median, variance, stdDev, min, max, disagreement).
- **Scientific Decision & Ranking Center**: Added `/decisions` with multi-criteria filtering, sorting, advisory ranking, configurable decision categories (`ACCEPT_ORAL`, `ACCEPT_POSTER`, `ACCEPT_WITH_REVISION`, `REJECT`, `PENDING_COMMITTEE`), and bulk decisions with audit logs.
- **Automated Reminders & Certificates**: Added Redis/scheduler-backed idempotent reminder sweeps (`ReminderRule`, `ReminderLog`) and QR-verifiable PDF certificates/letters (`Certificate`) with revocation support.
- **Security & Production Infra**: Fixed cross-tenant IDORs, privilege escalation in RBAC/users, double-blind `statusHistory` & filename leakage, CSV/Excel formula injection (CWE-1236), production secret validation, `docker-compose.prod.yml` with Caddy TLS + isolated internal networks, and encrypted backup/restore scripts.

## [1.0.0] - Initial Full-Stack Platform
- Migrated legacy static HTML checker to `static-old/` and launched NestJS + Next.js + PostgreSQL + Prisma + Redis + MinIO + Mailpit platform.
