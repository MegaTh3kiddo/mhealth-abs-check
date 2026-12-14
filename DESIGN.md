---
name: MHealth PeerReview
description: Clinical-academic editorial & peer-review design system (FA RTL / EN LTR).
colors:
  teal-primary: "hsl(183, 72%, 27%)"
  teal-hover: "hsl(184, 68%, 21%)"
  ink-bg: "hsl(220, 30%, 98%)"
  ink-text: "hsl(222, 40%, 11%)"
  ink-muted: "hsl(219, 17%, 38%)"
  ink-border: "hsl(220, 20%, 88%)"
  surface: "hsl(0, 0%, 100%)"
typography:
  title:
    fontFamily: "Vazirmatn, Inter, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.35
  body:
    fontFamily: "Vazirmatn, Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.75
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.teal-primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
---

## Overview

Authoritative system for Impeccable, UI/UX Pro Max, and Interface Design (`frontend/src/styles/tokens.css`, `typography.css`).

## Colors

- Primary: Medical Teal `--primary` (`hsl(183 72% 27%)`), `--primary-soft`.
- Surfaces: `--background` (`#F8F9FB` / `#090E1A`), `--surface` (`#FFFFFF` / `#111827`), `--border`.
- Status: `--success`, `--warning`, `--danger`, `--info`.

## Typography

- `Vazirmatn` (`fa`, `14px`, `1.75`) and `Inter` (`en`, `14px`, `1.6`).
- `.ds-title` (`1.5rem`) for `<h1>`, `tabular-nums` for KPIs, `.ds-code` (`ltr`) for IDs, `dir="auto"` for abstracts.

## Components

- `src/design-system/`: `Button`, `Card`, `Badge`, `StatusBadge`, `DataTable`, `StatCard`, `PageHeader`, `Modal`, `Tabs`.
- Recharts: `<div dir="ltr">`, `isAnimationActive={false}`, custom flex-wrap legends.

## Do's and Don'ts

- Keep `PageHeader` to 1 primary + 1 secondary CTA and `whitespace-nowrap` on tracking codes.
- Never use Recharts `<Legend />` in `dir="rtl"` or unrequested palettes.
