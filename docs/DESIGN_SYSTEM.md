# MHealth Enterprise Design System

Live interactive showcase route: `/design-system` (RBAC-protected for administrators).
Single authoritative specification: `DESIGN.md` (paired with `PRODUCT.md`, `.interface-design/system.md`, `design-system/mhealth-peer-review/MASTER.md`, `.impeccable/config.json`, and `.gemini/rules/design-system.md`).

## 1. Architecture

```text
frontend/src/
  styles/
    tokens.css          # Primitive HSL channels + semantic Light/Dark tokens
    typography.css      # Vazirmatn (fa) & Inter (en) scales, tabular numerals, RTL rules
  design-system/
    utilities/cn.ts     # clsx + tailwind-merge helper
    components/
      primitives.tsx    # Card, Button (xs/sm/md/lg), IconButton, ButtonGroup, Input, SearchInput, Textarea, Select, Checkbox, Switch, FormField, Badge, StatusBadge, Avatar, Separator
      feedback.tsx      # ToastProvider, useToast, Alert, Skeleton, LoadingState, EmptyState, ErrorState, FloatingActionBar
      overlay.tsx       # Modal, ConfirmationDialog, Drawer
      picker.tsx        # ItemPickerModal, PickerTrigger
      data-display.tsx  # StatCard, KeyValueList, ProgressIndicator, ScoreIndicator, Tabs, Stepper, Pagination, DataTable (with column toggle)
      extended.tsx      # RadioGroup, DropdownMenu, Tooltip, Timeline, FileUploader
    layouts/
      PageHeader.tsx    # Standard page header with breadcrumbs, title, status & actions
      Layouts.tsx       # PageContainer, SectionHeader, DetailLayout, SettingsLayout, SplitWorkspace, FilterToolbar, BulkActionBar
    index.ts            # Barrel exports
  components/ui.tsx     # Consolidated re-export of @/design-system
```

## 2. Token & Bilingual Rules

- **Primary**: Medical Teal `--primary` (`hsl(183 72% 27%)`); Surfaces: `--background` (`#F8F9FB` light / `#090E1A` dark), `--surface`.
- **Persian (`fa`, `dir="rtl"`)**: `Vazirmatn`, `14px` base, `1.75` line-height, `.ds-title` `1.5rem` (`24px`).
- **English (`en`, `dir="ltr"`)**: `Inter`, `14px` base, `1.6` line-height.
- **Identifiers & Charts**: `.ds-code` (`ltr` isolated) for tracking IDs/emails; `dir="auto"` on manuscript titles/abstracts; Recharts wrapped in `<div dir="ltr">` with `isAnimationActive={false}` and custom flex-wrap legends.
