# Performance Report

Measured via Next.js 15.5.29 production build (`npm run build`) and Playwright Navigation Timing (`audit_a11y_perf.mjs`) on the running production server (`http://localhost:3000`).

| Route | First Load JS | Network-Idle Nav (ms) | DOMContentLoaded (ms) | Load Event (ms) |
|---|---|---|---|---|
| `/` | 235 kB | 730 | 53 | 54 |
| `/articles` | 127 kB | 637 | 16 | 17 |
| `/decisions` | 128 kB | 659 | 37 | 38 |
| `/reviewer` | 131 kB | 610 | 34 | 35 |
| `/admin` | 135 kB | 625 | 22 | 22 |
| `/design-system` | 129 kB | 629 | 38 | 39 |

- Shared JS bundle across routes: `102 kB`.
- Fonts (`Inter`, `Vazirmatn`) loaded with `display: 'swap'` via `next/font/google`.
