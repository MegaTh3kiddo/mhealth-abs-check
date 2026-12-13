# Information Architecture

## Role-Aware Navigation Groups (`AppShell.tsx`)

1. **Overview (`نمای کلی`)**
   - Dashboard (`/`) — Role-tailored metrics & recent activity
   - Submit Article (`/submit`, `article:create`)
   - Articles (`/articles`)
2. **Scientific Review (`فرآیند داوری علمی`)**
   - Reviewer Assignments (`/assignments`, `review:invite`)
   - Review Events & Visibility (`/review-events`, `forms:manage`)
   - AI Evaluation Dashboard (`/ai-dashboard`, `ai:use`)
   - Translator Workspace (`/translator`, `stage:check`)
   - Reviewer Workspace (`/reviewer`, `review:submit`)
   - Decision & Ranking Center (`/decisions`, `article:view_all`)
3. **Administration (`مدیریت و پیکربندی`)**
   - Admin & Automations (`/admin`, `rbac:manage | users:manage | tenant:manage`)
   - Account & Security (`/settings`)
   - Design System (`/design-system`, `tenant:manage | rbac:manage`)

## In-Page Tab Architecture

- `/articles/[id]`: `Overview & Abstract` | `Manuscript & Files` | `Peer Reviews` | `Editorial Actions` | `Status History`
- `/admin`: `Users & Roles` | `RBAC & Permissions` | `Conferences & Categories` | `Review Forms & MHealth Import` | `Automations & Reminders` | `Email Templates` | `Reports & Audit Logs` | `System Settings`
