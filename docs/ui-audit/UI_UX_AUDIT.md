# UI/UX Audit Report (`before` vs `after`)

## Methodology

- Audited the live running application at `http://localhost:3000` across 4 roles (`superadmin`, `reviewer`, `author`, `translator`), Persian RTL Light, English LTR Dark, and `390x844` mobile viewports.
- Captured 41 `before/` screenshots in `docs/ui-audit/before/` and 41 `after/` screenshots in `docs/ui-audit/after/`.

## Key Issues Identified & Resolved

| Severity | Area | Before Issue | Resolution |
|---|---|---|---|
| **Critical** | Mobile Layout (`390px`) | Fixed `w-64` sidebar remained open on mobile, squishing dashboard content into a ~120px column (`before/superadmin-dashboard-fa-mobile.png`). | Replaced with off-canvas mobile drawer + hamburger toggle (`AppShell.tsx`); 0 horizontal overflow across `360px`–`1440px`. |
| **High** | Design System & Tokens | Ad-hoc Tailwind `slate`/`teal` classes and hardcoded colors scattered across pages; no central token layer. | Created `tokens.css`, `typography.css`, semantic Tailwind mapping, and consolidated `@/design-system`. |
| **High** | Dashboard Composition | Generic gradient hero card and identical KPI cards regardless of user role. | Role-specific `StatCard` grids, `PageHeader`, semantic Recharts `BarChart`, and clean recent activity feed. |
| **High** | Data Tables | Raw `<table>` elements with inconsistent padding, no sorting, no loading/error states, and `window.confirm()` dialogs. | Built enterprise `DataTable` with sortable columns, `StatusBadge`, `Pagination`, `LoadingState`, `EmptyState`, and `ConfirmationDialog`. |
| **High** | Reviewer Workspace | Stacked long cards on mobile; lacked sticky score summary and autosave status indicator. | Desktop split-screen with sticky `ScoreIndicator` + `ProgressIndicator`, mobile `Manuscript`/`Evaluation` tab switcher, and `ConfirmationDialog` before lock. |
| **Medium** | Article Detail & Admin | Single long scrolling page on `/articles/[id]`; flat button row on `/admin`. | Structured `Tabs` workspace on `/articles/[id]` and unified `PageHeader` + `Tabs` on `/admin`. |
| **Medium** | Navigation | Flat sidebar list without grouping or keyboard jump. | Grouped sidebar (`Overview`, `Scientific Review`, `Administration`), collapsed tooltips, and `⌘K` Command Palette. |
