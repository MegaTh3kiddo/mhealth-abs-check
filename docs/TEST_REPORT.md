# Test Execution Report

## 1. Backend Unit Tests (`npm test`)
- `src/modules/articles/workflow.spec.ts`: **2/2 passed** (valid forward transitions & illegal transition blocking across 19 states).
- `src/modules/reviews/scoring.util.spec.ts`: **3/3 passed** (MHealth raw/percentage/normalized-100 scoring, optional/N/A criterion exclusion, incomplete form validation, and aggregate stats: mean, median, variance, stdDev, min, max, disagreement).
- `src/common/utils/security.util.spec.ts`: **3/3 passed** (CSV/Excel formula injection neutralization, PDF/DOCX magic-byte signature validation, unsafe filename sanitization).
- **Total**: **3 suites, 8 tests passed**.

## 2. Backend E2E Integration Tests (`npm run test:e2e`)
Executed against live PostgreSQL 15, Redis 7, MinIO S3, ClamAV 1.4, and Mailpit SMTP:
- RBAC enforcement (`403` for unauthorized `/rbac/roles` access).
- Tenant isolation (`403` for unknown tenant).
- Full article submission → technical check → editor assignment → reviewer invite/accept → double-blind redaction → review submission → editorial decision → production → publish lifecycle.
- Real ClamAV scanning: clean PDF (`CLEAN` → `200` signed download) and standard EICAR test file (`INFECTED: Eicar-Signature` → moved to MinIO `quarantine/` → `403` download blocked).
- Certificate issuance, public QR verification, revocation, and idempotent reminder sweep.
- **Total**: **1 suite, 5 tests passed**.

## 3. Backup & Isolated Restore Verification
- `./scripts/backup.sh` created encrypted PostgreSQL dump (`pg_peer_review_db_*.sql.gz.enc`) and MinIO volume archive (`minio_*.tar.gz`).
- `./scripts/restore.sh` decrypted and restored into isolated `peer_review_restore_test` (`restored_articles = 14`), then dropped the test database.

## 4. Playwright Browser E2E Verification
- Verified all 7 roles, registration, MHealth checklist sync & legacy Excel import, reviewer creation, 4-step submission + PDF upload, split-screen reviewer workspace, double-blind verification, PDF preview, decision center (`/decisions`), notifications, Mailpit SMTP delivery, dark/light & FA RTL / EN LTR / mobile responsive layouts, and `0` console/page errors.
