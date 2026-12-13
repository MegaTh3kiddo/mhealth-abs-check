# Final Acceptance Test Report

## 1. Role-Based User Acceptance Testing (7 Roles)
Executed via Playwright Chromium (`verify_all.mjs`):
- **Super Admin** (`superadmin@peerreview.local`): Verified login, full navigation (including `/admin`, `/decisions`, `/reviewer`), RBAC & system settings access.
- **Conference Admin** (`admin@peerreview.local`): Verified login, `/admin` access, MHealth checklist sync, 10-step Excel import wizard, reviewer account creation, and report exports.
- **Editor-in-Chief** (`eic@peerreview.local`): Verified login, `/decisions`, workflow transitions, editor assignment, reviewer invitation, minor revision & final acceptance decisions, and Persian PDF certificate issuance.
- **Associate Editor** (`editor@peerreview.local`): Verified login, assigned articles dashboard, and reviewer invitation capabilities.
- **Technical Editor** (`tech@peerreview.local`): Verified login, technical screening transitions, and restriction from `/admin` and `/reviewer`.
- **Reviewer** (`reviewer@peerreview.local` & newly created `rev.e2e.*`): Verified login, invitation acceptance, split-screen workspace, double-blind identity protection, inline PDF preview, autosave/draft recovery, and locked review submission.
- **Author** (`author@peerreview.local` & newly registered `author.e2e.*`): Verified registration, 4-step submission wizard + PDF upload, revision submission, decision notification visibility, and `403` block on `/rbac/roles`.

## 2. Persian PDF & 10-Step Excel Wizard UAT
- **Persian Certificate PDF**: Generated `MHEALTH7-CERT-2026-847427` (`26,464` bytes) with embedded `Vazirmatn-Regular.ttf` / `Vazirmatn-Bold.ttf`, RTL layout, Jalali + Gregorian dates, QR code, and signature block.
- **Persian Admin PDF Report**: Generated `report-fa.pdf` (`43,434` bytes) with RTL table and embedded Vazirmatn font.
- **10-Step Excel Import Wizard**: Tested in Chromium against `static-old/مهندس عباسپور.xlsx` (Upload → Inspect → Header Detection → Column Mapping → Preview → Duplicate Policy → Dry-Run → Execute → CSV Error Report → Import History).
