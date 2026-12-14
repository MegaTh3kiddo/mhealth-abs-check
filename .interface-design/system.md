# Interface Design — MHealth System Memory

Authoritative specification lives in `/root/mhealth-abs-check/DESIGN.md` and `frontend/src/styles/tokens.css`.

## Established Decisions
- **Domain**: Academic peer-review & editorial management (double-blind / single-blind workflows, normalized 100-point scoring).
- **Tokens**: Use semantic CSS variables (`bg-background`, `bg-surface`, `text-foreground`, `text-muted-foreground`, `border-border`, `text-primary`, `bg-primary-soft`) — never raw Tailwind grays or hardcoded hex values.
- **Density**: `14px` body base, `16px–20px` card padding, `tabular-nums` on all numeric columns and KPIs.
- **Depth**: Crisp `1px` borders (`border-border`) with subtle `--shadow-xs`/`--shadow-sm`; reserve `--shadow-md`/`--shadow-lg` for modals and popovers.
- **Bilingual RTL/LTR**: Logical properties (`ps-`, `pe-`, `ms-`, `me-`, `text-start`, `border-e`), `.ds-code` for tracking IDs/emails, `dir="auto"` for manuscript titles/abstracts, and `dir="ltr"` wrappers around Recharts SVGs.
