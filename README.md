# Full-Stack Academic Article Submission & Peer Review Management System

Production-oriented, multi-tenant **Modular Monolith** platform for academic journals, conferences, universities, and research institutes.

> The previous static HTML abstract checker has been preserved in [`static-old/`](./static-old).

## Tech Stack
- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, React Hook Form, Zod, Recharts, Bilingual FA (RTL + Vazirmatn + Jalali) / EN (LTR + Inter + Gregorian)
- **Backend**: NestJS 10, TypeScript, Prisma ORM, Swagger/OpenAPI, Argon2id, JWT + Refresh Token Rotation, TOTP 2FA, Dynamic RBAC & Tenant Isolation
- **Infrastructure**: PostgreSQL 16, Redis 7, MinIO (S3-compatible private file storage), Docker & Docker Compose

## Documentation
- [Architecture Documentation](./docs/ARCHITECTURE.md)
- [ER Diagram](./docs/ER_DIAGRAM.md)
- [Role & Permission Matrix](./docs/RBAC_MATRIX.md)
- [Article Workflow (19 States)](./docs/WORKFLOW.md)
- [Installation & Deployment Guide](./docs/DEPLOYMENT.md)
