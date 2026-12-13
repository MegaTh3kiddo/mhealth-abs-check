# Final Feature Completeness Matrix

Status legend:
- **Implemented and verified**: Code exists and passed real runtime/browser/integration tests.
- **Implemented but unverified**: Code exists; not yet exercised in a live runtime test.
- **Partially implemented**: Core exists, with remaining gaps being addressed in Phase 4.
- **Missing**: Not yet implemented.

| Domain | Feature | Status (Baseline `a6414fc`) | Notes / Phase 4 Action |
|---|---|---|---|
| **Auth & Security** | Login, Register, Logout, Refresh Token Rotation, Reuse Detection | Implemented and verified | Tested via E2E & Playwright |
| **Auth & Security** | 2FA (TOTP + QR), Sessions, Login History, Brute-Force Lockout | Implemented and verified | Tested via API & UI |
| **Auth & Security** | Password Recovery (Forgot + Reset via SMTP) | Implemented and verified | Tested via Mailpit SMTP |
| **Auth & Security** | Production Secret Validation (`validateProductionEnv`) | Implemented but unverified | Will verify in `docker-compose.prod.yml` staging |
| **RBAC & Tenants** | 7 Roles, Dynamic Permissions, Multi-Role, Multi-Tenant Isolation | Implemented and verified | Tested via E2E & Playwright |
| **Articles & Workflow** | 4-Step Submission Wizard, Drafts, Co-Authors, 19-State Workflow | Implemented and verified | Tested via E2E & Playwright |
| **Articles & Workflow** | Revisions, Versions, Author Point-by-Point Responses | Implemented and verified | Tested via E2E & Playwright |
| **Malware Scanning** | ClamAV 1.4 (`zINSTREAM`), Redis Async Queue, MinIO Quarantine, Magic Bytes | Implemented and verified | Tested with clean PDF & EICAR |
| **MHealth Scoring** | 4 Official Checklists (100/80/75/71), Raw/Normalized-100, Stats, Locking | Implemented and verified | Tested via unit & E2E tests |
| **Decision Center** | `/decisions` Sortable Table, Filters, Disagreement, Bulk Decisions | Implemented and verified | Tested in browser & API |
| **Reviewer Workspace** | Split-Screen, Inline PDF, Full-Screen, Autosave, Draft Recovery | Implemented and verified | Tested in browser |
| **Reminders** | Scheduled Sweep, Configurable Rules, Idempotency (`ReminderLog`) | Implemented and verified | Tested via API & E2E |
| **Certificates & PDFs** | QR Verification & Revocation | Implemented and verified | Tested via E2E |
| **Certificates & PDFs** | Persian Font Shaping, RTL, Jalali Dates, Tables, Signatures in PDFs | Implemented and verified | Chromium HTML-to-PDF (`HtmlPdfService`) + embedded Vazirmatn TTF |
| **Excel Import/Export** | CSV/XLSX/PDF Exports + Formula Injection Protection | Implemented and verified | Tested via API & unit tests |
| **Excel Import/Export** | 10-Step Interactive Excel Import Wizard + History + Error Report | Implemented and verified | Tested in browser (`verify_phase4.mjs`) |
| **Prod Infra & DR** | `docker-compose.prod.yml` Pinned Images & Config Validation | Implemented and verified | Validated with `docker compose config`; full live prod deploy not executed without domain/SMTP |
| **Prod Infra & DR** | Encrypted Backup & Isolated Restore (PG + MinIO) | Implemented and verified | Tested AES-256-CBC PG + MinIO backup & isolated restore |
| **CI/CD & CLI** | GitHub Actions CI Pipeline & Production Init CLI | Implemented and verified | `.github/workflows/ci.yml` & `backend/src/cli/init-prod.ts` |
