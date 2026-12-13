# Security Audit Report

## Findings & Remediations

| # | Severity | Area | Finding | Remediation Applied |
|---|---|---|---|---|
| 1 | Critical | File Upload / Malware | `ArticlesService.uploadFile` marked files `isScanned: true, scanClean: true` without scanning | Replaced with `PENDING` status, magic-byte validation (`validateMagicBytes`), Redis async scan queue, real ClamAV 1.4 `zINSTREAM` scanning, MinIO quarantine on `INFECTED`, and `403` download/preview block until `CLEAN`. |
| 2 | High | Privilege Escalation | `RbacService.assignRoleToUser` & `UsersService.setUserActive` allowed non-SuperAdmins to assign `SUPER_ADMIN` or deactivate SuperAdmin | Restricted `SUPER_ADMIN` / global role assignment, revocation, and SuperAdmin status changes exclusively to `isSuperAdmin`. |
| 3 | High | Cross-Tenant IDOR | `ReviewsService.respondToInvitation`, `declareCoi`, `extendAssignmentDueDate`, `sendReviewerReminder` lacked `tenantId` scoping | Enforced `TenantGuard` and verified `article.tenantId === tenantId` in all 4 service methods. |
| 4 | High | Double-Blind Leakage | `statusHistory.changedBy` and `originalName` in signed URLs could expose author identity to reviewers | Redacted `changedBy` in `statusHistory`, anonymized download/preview filenames (`${trackingCode}-${kind}`), and added `doubleBlindNotice` warning regarding embedded document content. |
| 5 | Medium | Mass Assignment | `UsersController.updateMyProfile` accepted `Record<string, unknown>` | Replaced with strict `class-validator` `UpdateProfileDto`. |
| 6 | Medium | Formula Injection (CWE-1236) | CSV/Excel exports did not neutralize `=`, `+`, `-`, `@` prefixes | Added `sanitizeSpreadsheetCell` across all CSV and ExcelJS exports. |
| 7 | High | Production Secrets & Swagger | Fallback JWT secrets and Swagger enabled in production | Added `validateProductionEnv()` startup check (fails fast on missing/default secrets) and disabled Swagger in production unless `ENABLE_SWAGGER=true`. |
| 8 | Medium | Brute Force | Login lacked failure rate lockout | Added 15-minute failed-attempt lockout check (`LoginHistory` >= 10 failures) alongside `@nestjs/throttler`. |
