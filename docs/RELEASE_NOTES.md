# Release Notes — v1.0.0

**Release Date**: 2026-12-13  
**Tag**: `v1.0.0`

## Highlights
- Multi-tenant Academic Article Submission & Peer Review Platform (NestJS + Next.js + PostgreSQL + Prisma + Redis + MinIO + ClamAV).
- Official MHealth 4-type evaluation checklists (Original 100, Meta-Analysis 80, Systematic Review 75, Scoping Review 71) with raw & normalized-100 scoring and aggregate statistics.
- Native Persian RTL & Bilingual HTML-to-PDF rendering with embedded `Vazirmatn` fonts, Jalali/Gregorian dates, and QR-verified certificates.
- 10-step Excel Import Wizard with dry-run, column mapping, duplicate policies, and import history.
- Real ClamAV 1.4 malware scanning + MinIO quarantine + Redis async workers + automated idempotent deadline reminders.
- Production Docker Compose (`docker-compose.prod.yml`) with Caddy TLS, isolated internal networks, encrypted backup/restore scripts, and GitHub Actions CI pipeline.
