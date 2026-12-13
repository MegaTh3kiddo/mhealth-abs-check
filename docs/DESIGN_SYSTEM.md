# MHealth Enterprise Design System

Live interactive showcase route: `/design-system` (accessible to authenticated admins/RBAC managers).

## 1. Architecture

```text
frontend/src/
  styles/
    tokens.css          # Primitive HSL channels + semantic Light/Dark tokens
    typography.css      # Vazirmatn (fa) & Inter (en) scales, tabular numerals, RTL rules
  design-system/
    utilities/cn.ts     # clsx + tailwind-merge helper
    components/
      primitives.tsx    # Card, Button, IconButton, ButtonGroup, Input, SearchInput, Textarea, Select, Checkbox, Switch, FormField, Badge, StatusBadge, Avatar, Separator
      feedback.tsx      # ToastProvider, useToast, Alert, Skeleton, LoadingState, EmptyState, ErrorState
      overlay.tsx       # Modal, ConfirmationDialog, Drawer
      data-display.tsx  # StatCard, KeyValueList, ProgressIndicator, ScoreIndicator, Tabs, Stepper, Pagination, DataTable
    layouts/
      PageHeader.tsx    # Standard page header with breadcrumbs, title, status & actions
    index.ts            # Barrel exports
  components/ui.tsx     # Consolidated re-export of @/design-system
```

## 2. Token Layers

- **Primitive Palette**: `--p-ink-*` (deep navy/slate), `--p-teal-*` (medical teal accent), `--p-green-*`, `--p-amber-*`, `--p-red-*`, `--p-blue-*`.
- **Semantic Tokens**: `--background`, `--foreground`, `--surface`, `--surface-elevated`, `--surface-muted`, `--surface-sunken`, `--sidebar`, `--primary`, `--secondary`, `--accent`, `--border`, `--input`, `--ring`, `--success`, `--warning`, `--danger`, `--info`, `--chart-1..6`.
- **Theme Boot**: `layout.tsx` injects a pre-paint script reading `pr_theme` (`light`/`dark`) and `pr_lang` (`fa`/`en`) before hydration to prevent theme/direction flash.

## 3. Bilingual Typography & RTL Rules

- **Persian (`html[lang="fa"]`, `dir="rtl"`)**: `Vazirmatn` primary font, `line-height: 1.75`, no Latin letter-spacing.
- **English (`html[lang="en"]`, `dir="ltr"`)**: `Inter` primary font, `-0.015em` display tightening.
- **Identifiers & Metrics**: `.ds-code` enforces `direction: ltr; unicode-bidi: isolate` for tracking codes, emails, and URLs; `.tabular-nums` aligns numerical columns.
