# MHealth Design System Rules (Authoritative)

- Single source of truth: `DESIGN.md`, `PRODUCT.md`, `docs/DESIGN_SYSTEM.md`, `frontend/src/styles/tokens.css`, `frontend/src/styles/typography.css`.
- Use semantic tokens (`bg-background`, `bg-surface`, `text-foreground`, `text-muted-foreground`, `border-border`, `text-primary`) and shared `@/design-system` primitives/layouts (`PageHeader`, `PageContainer`, `SectionHeader`, `SplitWorkspace`, `FilterToolbar`, `BulkActionBar`, `DataTable`).
- Maintain bilingual parity: Persian (`fa`, `dir="rtl"`, `Vazirmatn`) and English (`en`, `dir="ltr"`, `Inter`), `tabular-nums` for numbers/scores, `.ds-code` for tracking IDs/emails, `dir="auto"` for user-authored titles/abstracts.
- Wrap Recharts charts in `<div dir="ltr">`, disable initial animation (`isAnimationActive={false}`), and use custom flex-wrap legends instead of Recharts `<Legend />`.
- Never alter backend scoring, 19-state workflow rules, RBAC permissions, or tenant isolation.
