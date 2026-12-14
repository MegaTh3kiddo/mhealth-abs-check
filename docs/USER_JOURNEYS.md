# گزارش آزمون سرتاسری مسیرهای کاربری (End-to-End User Journeys)

تمامی مسیرهای زیر در مرورگر واقعی Chromium (Playwright) در دو نمای دسکتاپ (`1440×900`) و موبایل (`390×844`) با حساب‌های واقعی پایگاه داده اجرا و بررسی شده‌اند.

## خلاصه نتایج فنی
- **خطاهای کنسول (Console Errors)**: `0`
- **خطاهای صفحه (Page Errors)**: `0`
- **خطاهای سرور (HTTP 500)**: `0`
- **سرریز افقی (Horizontal Overflow)**: `false` در تمام ۲۲ بررسی دسکتاپ و موبایل
- **پوشه اسکرین‌شات‌ها**: `docs/ui-audit/ux-after/`

---

## مسیر A — راه‌اندازی و راهبری مدیر همایش (`admin@peerreview.local`)
- **نقطه ورود**: `/` (پیشخوان مدیر کنگره)
- **مسیر پیموده‌شده**: `/` ← `/inbox` ← `/admin?tab=tenants` ← `/admin?tab=forms` ← `/help` و نمای موبایل `/inbox`
- **وضعیت بررسی**: موفق (`h1`: «خوش آمدید، مدیر کنگره»، «کارتابل و وظایف من»، «پنل مدیریت و پیکربندی سامانه»، «راهنمای استفاده از سامانه»)
- **اسکرین‌شات‌ها**: `journeyA_admin_dashboard.png`, `journeyA_admin_inbox.png`, `journeyA_admin_admin_tenants.png`, `journeyA_admin_admin_forms.png`, `journeyA_admin_help.png`, `journeyA_admin_inbox_mobile.png`

## مسیر B — مدیریت علمی مقاله توسط سردبیر (`eic@peerreview.local`)
- **نقطه ورود**: `/` (پیشخوان سردبیر)
- **مسیر پیموده‌شده**: `/` ← `/inbox` ← `/articles` ← `/articles/[id]` ← `/assignments` ← `/decisions`
- **وضعیت بررسی**: موفق (`ArticleWorkflow` هفت‌مرحله‌ای، صف تخصیص داور، و مرکز تصمیم علمی بدون خطا رندر شدند)
- **اسکرین‌شات‌ها**: `journeyB_editor_dashboard.png`, `journeyB_editor_inbox.png`, `journeyB_editor_articles.png`, `journeyB_editor_article_detail.png`, `journeyB_editor_assignments.png`, `journeyB_editor_decisions.png`

## مسیر C — ارزیابی و داوری علمی (`reviewer@peerreview.local`)
- **نقطه ورود**: `/` (پیشخوان داور علمی)
- **مسیر پیموده‌شده**: `/` ← `/inbox` ← `/reviewer` و نمای موبایل `/inbox`
- **وضعیت بررسی**: موفق (`میز کار تخصصی داور` و کارتابل داور بدون خطا و بدون سرریز افقی)
- **اسکرین‌شات‌ها**: `journeyC_reviewer_dashboard.png`, `journeyC_reviewer_inbox.png`, `journeyC_reviewer_reviewer.png`, `journeyC_reviewer_inbox_mobile.png`

## مسیر D — ارسال و پیگیری مقاله توسط نویسنده (`author@peerreview.local`)
- **نقطه ورود**: `/` (پیشخوان نویسنده پژوهشگر)
- **مسیر پیموده‌شده**: `/` ← `/inbox` ← `/submit` ← `/articles` ← `/articles/[id]`
- **وضعیت بررسی**: موفق (`ارسال مقاله و چکیده علمی`، `مقالات ارسالی` و ردیابی ۷مرحله‌ای مقاله بدون خطا)
- **اسکرین‌شات‌ها**: `journeyD_author_dashboard.png`, `journeyD_author_inbox.png`, `journeyD_author_submit.png`, `journeyD_author_articles.png`, `journeyD_author_article_detail.png`, `journeyD_author_inbox_mobile.png`
