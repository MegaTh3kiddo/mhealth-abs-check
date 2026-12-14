# MHealth Peer Review — Design System Master

> Aligned with `/root/mhealth-abs-check/DESIGN.md` and `frontend/src/styles/tokens.css` (single authoritative design system).

## Pattern & Style
- **Style**: Swiss Modernism / Clinical-Academic Editorial SaaS (Light & Dark modes supported).
- **Layout**: Persistent sidebar (`w-64` / `w-16`) + sticky topbar + `PageHeader` + 12-column responsive grid.

## Authoritative Palette
- **Primary**: Medical Teal `hsl(183 72% 27%)` (`--primary`)
- **Background (Light / Dark)**: `hsl(220 30% 98%)` / `hsl(222 47% 7%)` (`--background`)
- **Surface (Light / Dark)**: `hsl(0 0% 100%)` / `hsl(222 40% 11%)` (`--surface`)
- **Foreground (Light / Dark)**: `hsl(222 40% 11%)` / `hsl(210 40% 96%)` (`--foreground`)
- **Border (Light / Dark)**: `hsl(220 20% 88%)` / `hsl(221 26% 20%)` (`--border`)

## Typography
- **Persian (RTL)**: `Vazirmatn` (`14px` base, `1.75` line-height, no letter-spacing)
- **English (LTR)**: `Inter` (`14px` base, `1.6` line-height)
- **Page H1 (`.ds-title`)**: `1.5rem` (`24px`), `700` weight
- **Identifiers (`.ds-code`)**: `ui-monospace`, `direction: ltr; unicode-bidi: isolate`

## Anti-Patterns (Enforced)
- Do NOT introduce unrequested palettes or fonts that conflict with `tokens.css` / `DESIGN.md`.
- Do NOT render Recharts `<Legend />` inside `dir="rtl"` without a `dir="ltr"` wrapper and custom flex-wrap legend.
- Do NOT wrap tracking codes (`MHEALT-YYYY-XXXXXX`) or clip table status badges.
