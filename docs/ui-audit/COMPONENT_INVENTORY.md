# MHealth Component Inventory

All shared UI primitives and layouts live in `frontend/src/design-system/` and are re-exported from `@/design-system` and `@/components/ui`.

## Primitives (`components/primitives.tsx`)
- `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`
- `Button` (`xs` | `sm` | `md` | `lg`; `primary` | `secondary` | `outline` | `ghost` | `danger`; `loading`, `disabled`)
- `IconButton`, `ButtonGroup`
- `Input`, `SearchInput`, `Textarea`, `Select`, `Checkbox`, `Switch`, `FieldLabel`, `FieldError`, `FormField`
- `Badge`, `StatusBadge`, `Avatar`, `Separator`

## Extended Controls (`components/extended.tsx`)
- `RadioGroup` (1–3 column accessible radio cards)
- `DropdownMenu` (keyboard Escape + outside-click dismissal)
- `Tooltip`
- `Timeline`
- `FileUploader` (drag-and-drop + click picker)

## Data Display & Overlays (`components/data-display.tsx`, `overlay.tsx`, `picker.tsx`, `feedback.tsx`)
- `StatCard`, `KeyValueList`, `ProgressIndicator`, `ScoreIndicator`, `Tabs`, `Stepper`, `Pagination`, `DataTable` (sorting, selection, sticky header, density, column visibility toggle)
- `Modal`, `ConfirmationDialog`, `Drawer`, `ItemPickerModal`, `PickerTrigger`
- `ToastProvider`, `useToast`, `Alert`, `Skeleton`, `LoadingState`, `EmptyState`, `ErrorState`, `FloatingActionBar`

## Shared Layouts (`layouts/PageHeader.tsx`, `layouts/Layouts.tsx`)
- `PageHeader`, `PageContainer`, `SectionHeader`, `DetailLayout`, `SettingsLayout`, `SplitWorkspace` (resizable desktop split + mobile tabs), `FilterToolbar`, `BulkActionBar`
