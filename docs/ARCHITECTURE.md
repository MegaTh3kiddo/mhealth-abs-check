# Architecture Documentation

## 1. Architectural Style: Modular Monolith
The platform is structured as a **Modular Monolith** with strict domain boundaries inside `backend/src/modules/*` and a Next.js App Router frontend in `frontend/src/*`. Each backend module owns its service logic, DTO validation, RBAC permission metadata, and Swagger contract while sharing a unified PostgreSQL database via Prisma ORM.

## 2. Infrastructure Services
- **PostgreSQL 16**: Primary relational store (UTC timestamps, strict foreign keys, composite indexes, multi-tenant `tenantId` scoping).
- **Redis 7**: Background job queue (`notification:queue`) for SMTP email dispatch and deadline reminders, plus rate-limit/session caching.
- **MinIO (S3-compatible)**: Private object storage for manuscripts, cover letters, supplementary files, and review attachments. No public bucket policies; all downloads use short-lived pre-signed URLs after object-level & blind-mode authorization.

## 3. Security & Multi-Tenancy Controls
- **Authentication**: Argon2id password hashing, JWT Access Tokens (15m), HTTP-only Refresh Token rotation stored hashed in `Session`, TOTP 2FA (`otplib`), email verification, and login history.
- **Authorization**: `JwtAuthGuard` + `PermissionsGuard` + `TenantGuard` + object-level checks in services (e.g., an Author can only edit their own `DRAFT`/`REVISION` articles; a Reviewer can only access assigned articles; Double-Blind mode strips author identities from Reviewer payloads and blocks `MAIN_MANUSCRIPT` / `COVER_LETTER` downloads).
- **HTTP Hardening**: `helmet`, strict CORS with credentials, global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`, rate limiting via `@nestjs/throttler`, and `AuditLog` persistence for sensitive mutations.
