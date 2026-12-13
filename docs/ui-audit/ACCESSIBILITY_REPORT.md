# Accessibility Report

Executed automated Playwright DOM & ARIA verification (`/tmp/pw-runner/audit_a11y_perf.mjs`) after the final production build across `/login`, `/`, `/articles`, `/decisions`, `/reviewer`, `/admin`, and `/design-system`.

## Observed Results

| Route | Semantic `<main>` | Semantic `<nav>` | Single `<h1>` | Unlabeled Buttons | Images Missing `alt` |
|---|---|---|---|---|---|
| `/login` | Form landmark | N/A | Yes | 0 | 0 |
| `/` | Yes | Yes | Yes | 0 | 0 |
| `/articles` | Yes | Yes | Yes | 0 | 0 |
| `/decisions` | Yes | Yes | Yes | 0 | 0 |
| `/reviewer` | Yes | Yes | Yes | 0 | 0 |
| `/admin` | Yes | Yes | Yes | 0 | 0 |
| `/design-system` | Yes | Yes | Yes | 0 | 0 |

## Implemented Accessibility Controls

- Global `:focus-visible` 2px ring (`--ring`) and `prefers-reduced-motion: reduce` support in `globals.css`.
- `role="dialog"` and `aria-modal="true"` with `Escape` key dismissal on `Modal`, `ConfirmationDialog`, and `Drawer`.
- `role="tablist"` / `aria-selected` on `Tabs`; `role="switch"` / `aria-checked` on `Switch`; `aria-invalid` and `role="alert"` on `FormField` / `FieldError`.
- `StatusBadge` pairs color with a dot indicator and explicit text label so status never relies on color alone.
- **Remaining limitation**: Automated `axe-core` npm package was not installed in the offline container; checks above were performed via Playwright DOM/ARIA assertions.
