# Component Inventory (`frontend/src/design-system`)

All components are exported from `@/design-system` and re-exported by `@/components/ui` as a single source of truth.

- **Primitives (`primitives.tsx`)**: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `Button` (`primary|secondary|outline|ghost|danger`, `sm|md|lg`, `loading`), `IconButton`, `ButtonGroup`, `Input`, `SearchInput`, `Textarea`, `Select`, `Checkbox`, `Switch`, `FieldLabel`, `FieldError`, `FormField`, `Badge`, `StatusBadge`, `Avatar`, `Separator`
- **Feedback (`feedback.tsx`)**: `ToastProvider`, `useToast`, `Alert`, `Skeleton`, `LoadingState`, `EmptyState`, `ErrorState`
- **Overlays (`overlay.tsx`)**: `Modal` (Escape + backdrop + `aria-modal`), `ConfirmationDialog`, `Drawer`
- **Data Display (`data-display.tsx`)**: `StatCard`, `KeyValueList`, `ProgressIndicator`, `ScoreIndicator`, `Tabs` (`underline|pills`), `Stepper`, `Pagination`, `DataTable` (sorting, selection, density, sticky header, RTL)
- **Layouts (`PageHeader.tsx`)**: `PageHeader` (breadcrumbs, title, status, actions)
