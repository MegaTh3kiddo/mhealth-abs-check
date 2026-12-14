# MHealth Navigation Map & IA Audit

## 1. Identified Navigation Problems (Before)
- **Unclear & technical labels**: `داشبورد` instead of `پیشخوان`, `رویدادهای بررسی و دسترسی‌ها` without explaining purpose, `پنل مدیریت و اتوماسیون` hiding 8 distinct admin areas inside one screen.
- **Missing task hub**: Users had no single `کارتابل و وظایف من` (`/inbox`) to answer *"What should I do next?"*.
- **No direct entry to filtered queues**: Editors and admins had to open `/articles` and manually filter for `بررسی اولیه`, `تخصیص داور`, or `نتایج نهایی`.
- **No in-app help**: Users had no `راهنمای استفاده` (`/help`) explaining review rounds, double-blind rules, or normalized scores.
- **Overloaded `/admin`**: Users, RBAC, conference editions, review forms, Excel import, audit logs, and system settings had no direct sidebar links.

## 2. Redesigned Role-Aware Navigation Architecture

Every menu group and item is permission-gated in `AppShell.tsx` and points only to implemented routes or filtered views:

### فضای کاری من (My Workspace)
- **پیشخوان** (`/`) — All authenticated roles
- **کارتابل و وظایف من** (`/inbox`) — All authenticated roles
- **اعلان‌ها و امنیت حساب** (`/settings`) — All authenticated roles

### مدیریت فرآیند علمی (Scientific Workflow)
- **ارسال مقاله جدید** (`/submit`) — `article:create`
- **تمام مقالات** (`/articles`) — All authenticated roles (scoped by role)
- **بررسی اولیه** (`/translator` or `/articles?status=TECHNICAL_CHECK`) — `stage:check` or `article:technical_check`
- **تخصیص داوران** (`/assignments`) — `review:invite`
- **میز کار داور** (`/reviewer`) — `review:submit`
- **تصمیم‌گیری علمی** (`/decisions`) — `article:view_all`
- **نتایج نهایی** (`/articles?status=ACCEPTED`) — `article:view_all`

### مدیریت همایش و فرم‌ها (Conference & Forms)
- **دوره‌های همایش** (`/admin?tab=tenants`) — `tenant:manage`
- **فرم‌های داوری** (`/admin?tab=forms`) — `forms:manage`
- **رویدادهای بررسی** (`/review-events`) — `forms:manage`
- **ارزیابی هوش مصنوعی** (`/ai-dashboard`) — `ai:use`

### مدیریت سامانه و گزارش‌ها (System & Reports)
- **گزارش‌ها و خروجی‌ها** (`/admin?tab=reports`) — `reports:view`
- **ورود و خروج اکسل** (`/admin?tab=forms`) — `tenant:manage`
- **کاربران** (`/admin?tab=users`) — `users:manage`
- **نقش‌ها و دسترسی‌ها** (`/admin?tab=rbac`) — `rbac:manage`
- **تاریخچه فعالیت‌ها** (`/admin?tab=reports`) — `audit:read`
- **تنظیمات سامانه** (`/admin?tab=system`) — `system:manage`

### راهنما (Help)
- **راهنمای استفاده** (`/help`) — All authenticated roles
- **سیستم طراحی (UI)** (`/design-system`) — `rbac:manage` or `users:manage`
