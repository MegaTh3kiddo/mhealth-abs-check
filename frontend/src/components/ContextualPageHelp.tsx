'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Badge, cn } from '@/design-system';

interface HelpEntry {
  titleFa: string;
  titleEn: string;
  purposeFa: string;
  purposeEn: string;
  actionsFa: string[];
  actionsEn: string[];
  howItWorksFa: string;
  howItWorksEn: string;
}

function resolvePageHelp(pathname: string, roleCode: string): HelpEntry | null {
  const isReviewer = roleCode === 'REVIEWER';
  const isSuperAdmin = roleCode === 'SUPER_ADMIN';
  const isTenantAdmin = roleCode === 'TENANT_ADMIN';

  if (pathname === '/') {
    if (isReviewer) {
      return {
        titleFa: 'راهنمای پیشخوان داور علمی',
        titleEn: 'Reviewer Dashboard Guide',
        purposeFa: 'نمای کلی دعوت‌نامه‌های جدید، داوری‌های در حال انجام و مهلت‌های پیش‌رو.',
        purposeEn: 'Overview of pending invitations, active reviews, and upcoming deadlines.',
        actionsFa: [
          'پاسخ به دعوت‌نامه‌های جدید در بخش «میز کار داوری علمی»',
          'مشاهده کارهای فوری در «کارتابل و وظایف من»',
          'ادامه پیش‌نویس‌های ذخیره‌شده داوری',
        ],
        actionsEn: [
          'Respond to invitations in Reviewer Workspace',
          'Check urgent items in Task Inbox',
          'Continue saved evaluation drafts',
        ],
        howItWorksFa: 'پس از پذیرش دعوت‌نامه، فرم ارزیابی برای شما باز می‌شود؛ می‌توانید پیش‌نویس ذخیره کنید و در نهایت رأی نهایی خود را ثبت نمایید.',
        howItWorksEn: 'Accept an invitation to unlock the evaluation form, save drafts anytime, and submit your final recommendation.',
      };
    }
    return {
      titleFa: isSuperAdmin ? 'راهنمای پیشخوان مدیر کل سامانه' : 'راهنمای پیشخوان مدیر همایش',
      titleEn: isSuperAdmin ? 'Super Admin Dashboard Guide' : 'Conference Admin Dashboard Guide',
      purposeFa: 'مرکز فرماندهی همایش برای پایش فوری تعداد مقالات، موارد بدون داور و گلوگاه‌های فرآیند.',
      purposeEn: 'Operational command center for monitoring submissions, unassigned articles, and workflow bottlenecks.',
      actionsFa: [
        'استفاده از «چک‌لیست شروع سریع» برای راه‌اندازی کامل دوره همایش',
        'کلیک روی کارت‌های «اقدامات فوری» برای ورود مستقیم به صف مقالات منتظر داور یا تصمیم',
        'انتخاب یا ایجاد همایش جدید از صفحه «کنگره‌ها و رویدادها»',
      ],
      actionsEn: [
        'Follow the Quick-Start Checklist to configure your conference',
        'Click Action Required cards to jump straight to pending queues',
        'Switch or create conferences in Conferences & Events',
      ],
      howItWorksFa: 'تمامی اعداد این صفحه زنده و متصل به پایگاه داده دوره انتخاب‌شده در منوی بالای صفحه هستند.',
      howItWorksEn: 'All metrics update live from the database for the conference selected in the topbar.',
    };
  }

  if (pathname.startsWith('/conferences')) {
    return {
      titleFa: 'راهنمای صفحه کنگره‌ها و رویدادها',
      titleEn: 'Conferences & Events Guide',
      purposeFa: 'مدیریت، انتخاب و پیکربندی کنگره‌ها و نشریات مختلف بدون محدودیت به یک رویداد.',
      purposeEn: 'Switch between conferences/journals, create new events, and set deadlines and review policies.',
      actionsFa: [
        'انتخاب هر کنگره با دکمه «انتخاب و ورود» برای تغییر محیط کاری کل سامانه',
        'تنظیم مهلت ارسال مقاله، مهلت داوری، نحوه تخصیص و سقف داوری در «تنظیمات و مهلت‌ها»',
        'ایجاد همایش یا نشریه جدید با دکمه «افزودن کنگره / رویداد جدید»',
      ],
      actionsEn: [
        'Click Enter Event to switch the active conference across the platform',
        'Configure submission deadline, review window, and reviewer caps in Settings',
        'Create new conferences or journals via New Conference / Event',
      ],
      howItWorksFa: 'هر تنظیم در این صفحه فقط بر دوره انتخاب‌شده اعمال می‌شود و مقالات و کاربران هر دوره کاملاً ایزوله هستند.',
      howItWorksEn: 'Each conference maintains isolated submissions, forms, and policies.',
    };
  }

  if (pathname.startsWith('/inbox')) {
    return {
      titleFa: 'راهنمای کارتابل و وظایف من',
      titleEn: 'Task Inbox Guide',
      purposeFa: 'تجمیع تمام کارهای نیازمند اقدام شما بر اساس نقش و وضعیت واقعی مقالات در یک صف مرتب.',
      purposeEn: 'Aggregates all actionable tasks derived from live manuscript states and your permissions.',
      actionsFa: [
        'فیلتر کردن وظایف بر اساس دسته‌بندی (داوری، تخصیص داور، تصمیم علمی)',
        'کلیک روی دکمه اقدام هر ردیف برای رفتن مستقیم به صفحه انجام کار',
      ],
      actionsEn: [
        'Filter tasks by category (Reviews, Assignments, Decisions)',
        'Click the direct action button on any row to complete the task',
      ],
      howItWorksFa: 'به محض انجام هر کار (مثلاً تخصیص داور یا ثبت داوری)، آن مورد به طور خودکار از کارتابل پاک می‌شود.',
      howItWorksEn: 'Once a workflow action is completed, the task automatically clears from your inbox.',
    };
  }

  if (pathname.startsWith('/articles/')) {
    return {
      titleFa: 'راهنمای صفحه جزئیات مقاله',
      titleEn: 'Article Detail Guide',
      purposeFa: 'مشاهده کامل مشخصات علمی، فایل‌ها، وضعیت ۷مرحله‌ای، گزارش داوران و انجام اقدام مرحله فعلی.',
      purposeEn: 'Inspect manuscript metadata, files, 7-stage workflow progress, reviews, and perform permitted actions.',
      actionsFa: [
        'مشاهده نوار ۷مرحله‌ای در بالا برای فهمیدن وضعیت فعلی، نقش مسئول و اقدام بعدی',
        'بررسی فایل‌های پیوست و پیش‌نمایش امن PDF در تب «فایل‌ها و نسخه خطی»',
        isReviewer ? 'شروع یا ادامه داوری از دکمه بالای صفحه' : 'تغییر وضعیت، تخصیص داور یا ثبت تصمیم در تب «اقدامات تحریریه»',
      ],
      actionsEn: [
        'Check the 7-stage workflow bar for current stage, responsible role, and next step',
        'Download or preview PDFs in the Files tab',
        isReviewer ? 'Open Reviewer Workspace from the top action button' : 'Advance status, invite reviewers, or record decisions in Editorial Actions',
      ],
      howItWorksFa: 'دکمه‌ها و تب‌های این صفحه بر اساس وضعیت مقاله و مجوزهای نقش شما به صورت هوشمند نمایش داده می‌شوند.',
      howItWorksEn: 'Available actions are dynamically gated by the manuscript state machine and your role permissions.',
    };
  }

  if (pathname.startsWith('/articles')) {
    return {
      titleFa: 'راهنمای لیست مقالات ارسالی',
      titleEn: 'Submissions List Guide',
      purposeFa: 'جستجو، فیلتر و مدیریت تمام مقالات ثبت‌شده در دوره فعال.',
      purposeEn: 'Search, filter, and manage all manuscripts in the active conference.',
      actionsFa: [
        'استفاده از تب‌های وضعیت یا جعبه جستجو برای یافتن سریع مقاله با کد رهگیری یا عنوان',
        'کلیک روی عنوان مقاله برای مشاهده جزئیات، فایل‌ها و مسیر داوری',
        'تنظیم ستون‌های قابل نمایش و تراکم جدول',
      ],
      actionsEn: [
        'Filter by status tabs or search by tracking code/title',
        'Click any article title to open its detail and workflow page',
        'Toggle table columns or density',
      ],
      howItWorksFa: 'در حالت داوری دوسوکور، نام نویسندگان برای داوران مخفی می‌ماند اما مدیر همایش و سردبیر دید کامل دارند.',
      howItWorksEn: 'In Double-Blind mode, author identities are hidden from reviewers while admins retain full visibility.',
    };
  }

  if (pathname.startsWith('/assignments')) {
    return {
      titleFa: 'راهنمای تخصیص داور',
      titleEn: 'Reviewer Assignment Guide',
      purposeFa: 'انتخاب مقالات آماده داوری و ارسال دعوت‌نامه رسمی برای داوران متخصص با مشاهده بار کاری هر داور.',
      purposeEn: 'Select manuscripts awaiting review and invite domain reviewers while monitoring reviewer workload.',
      actionsFa: [
        'انتخاب یک یا چند مقاله از ستون مقالات',
        'انتخاب داوران مورد نظر از لیست داوران (با توجه به تعداد داوری فعال هر داور)',
        'تعیین مهلت پاسخ و ارسال دعوت‌نامه',
      ],
      actionsEn: [
        'Select one or more manuscripts from the left list',
        'Pick qualified reviewers while checking their active workload',
        'Set a due date and send invitations',
      ],
      howItWorksFa: 'پس از ارسال دعوت‌نامه، داور در کارتابل و میز کار خود دعوت را می‌بیند و با پذیرش آن، مقاله وارد مرحله داوری می‌شود.',
      howItWorksEn: 'Invited reviewers see the invitation in their workspace; accepting it starts the peer review.',
    };
  }

  if (pathname.startsWith('/review-tracking')) {
    return {
      titleFa: 'راهنمای پیگیری وضعیت داوری‌ها',
      titleEn: 'Review Tracking Guide',
      purposeFa: 'پایش لحظه‌ای وضعیت داوری تمام مقالات (تکمیل‌شده، در انتظار پاسخ داور یا آماده تصمیم نهایی).',
      purposeEn: 'Track live review completion, pending invitations, and score summaries across all manuscripts.',
      actionsFa: [
        'فیلتر مقالات منتظر داور، در حال داوری یا آماده تصمیم',
        'مشاهده امتیازهای ثبت‌شده و پیشنهادهای مشورتی داوران برای هر مقاله',
        'ورود مستقیم به صفحه تصمیم‌گیری علمی برای مقالات تکمیل‌شده',
      ],
      actionsEn: [
        'Filter by waiting, in-review, or ready-for-decision',
        'Inspect submitted reviewer scores and recommendations',
        'Jump straight to the Decision Center for completed reviews',
      ],
      howItWorksFa: 'به محض ثبت داوری توسط داوران، نمره نرمال‌شده و وضعیت مقاله در این جدول به‌روزرسانی می‌شود.',
      howItWorksEn: 'As reviewers submit evaluations, normalized scores and progress update here automatically.',
    };
  }

  if (pathname.startsWith('/decisions')) {
    return {
      titleFa: 'راهنمای مرکز تصمیم علمی و رتبه‌بندی',
      titleEn: 'Scientific Decision Center Guide',
      purposeFa: 'جمع‌بندی امتیازهای نرمال‌شده داوران و ثبت تصمیم نهایی کمیته علمی (پذیرش، اصلاح یا رد).',
      purposeEn: 'Compare normalized scores across submissions and record final scientific decisions.',
      actionsFa: [
        'بررسی میانگین امتیاز نرمال‌شده (مقیاس ۰ تا ۱۰۰) و نظرات داوران',
        'باز کردن پنل تصمیم‌گیری برای انتخاب نوع پذیرش (سخنرانی/پوستر)، درخواست اصلاح یا رد مقاله',
      ],
      actionsEn: [
        'Compare normalized scores (0–100) and reviewer recommendations',
        'Open the decision drawer to record acceptance, revision, or rejection',
      ],
      howItWorksFa: 'پیشنهاد داور صرفاً مشورتی است؛ تصمیم نهایی پس از ثبت توسط شما به نویسنده اعلام می‌شود.',
      howItWorksEn: 'Reviewer recommendations are advisory; the final status updates only after your official decision.',
    };
  }

  if (pathname.startsWith('/reviewer')) {
    return {
      titleFa: 'راهنمای میز کار تخصصی داور',
      titleEn: 'Reviewer Workspace Guide',
      purposeFa: 'محیط اختصاصی مطالعه مقاله، پاسخ به دعوت‌نامه‌ها و تکمیل فرم امتیازدهی علمی.',
      purposeEn: 'Dedicated split-screen workspace to accept invitations, read manuscripts, and submit rubric evaluations.',
      actionsFa: [
        'پذیرش یا رد دعوت‌نامه‌های جدید در بخش دعوت‌نامه‌ها',
        'مطالعه چکیده و پیش‌نمایش فایل PDF در پنل سمت راست/چپ',
        'تکمیل معیارها، ذخیره پیش‌نویس در هر لحظه و ثبت نهایی داوری',
      ],
      actionsEn: [
        'Accept or decline pending invitations',
        'Inspect the abstract and PDF viewer side-by-side',
        'Score rubric criteria, save drafts anytime, and submit your final review',
      ],
      howItWorksFa: 'امتیاز کل و امتیاز نرمال‌شده به صورت خودکار محاسبه می‌شود. پس از ثبت نهایی، امکان ویرایش وجود ندارد.',
      howItWorksEn: 'Raw and normalized scores calculate automatically. Final submission locks the review.',
    };
  }

  if (pathname.startsWith('/admin')) {
    return {
      titleFa: 'راهنمای پنل مدیریت و پیکربندی',
      titleEn: 'Administration Panel Guide',
      purposeFa: 'تنظیم کامل کاربران، سطوح دسترسی، دوره‌های همایش، فرم‌های داوری، یادآورها و خروجی‌های اکسل.',
      purposeEn: 'Configure users, RBAC permissions, conference editions, evaluation forms, automations, and exports.',
      actionsFa: [
        'ایجاد حساب داور یا دبیر جدید و تغییر نقش‌ها در تب «کاربران و نقش‌ها»',
        isSuperAdmin ? 'تنظیم مجوز دقیق هر نقش در تب «سطوح دسترسی (RBAC)»' : 'تعریف محورهای علمی و تنظیمات دوره در تب «دوره‌ها و محورها»',
        'ساخت یا ویرایش فرم‌های داوری و ورود اکسل مقالات در تب «فرم‌های داوری»',
      ],
      actionsEn: [
        'Create reviewer/editor accounts and assign roles in Users & Roles',
        isSuperAdmin ? 'Configure granular permissions in RBAC' : 'Manage categories and conference settings in Conferences',
        'Customize scoring rubrics or import Excel in Review Forms',
      ],
      howItWorksFa: 'تغییرات در فرم‌های داوری و محورها بلافاصله برای مقالات و داوران دوره فعال اعمال می‌شود.',
      howItWorksEn: 'Changes to forms and categories take effect immediately for the active conference.',
    };
  }

  if (pathname.startsWith('/ai-dashboard')) {
    return {
      titleFa: 'راهنمای داشبورد ارزیابی هوشمند (AI)',
      titleEn: 'AI Evaluation Guide',
      purposeFa: 'پیکربندی کلید API هوش مصنوعی و اجرای ارزیابی کمکی بر اساس معیارهای چک‌لیست رسمی.',
      purposeEn: 'Configure AI API keys and run assistive rubric evaluations on manuscripts.',
      actionsFa: [
        'ثبت یا آزمایش کلید API مدل هوش مصنوعی',
        'انتخاب یک مقاله و اجرای ارزیابی جریانی چک‌لیست',
      ],
      actionsEn: [
        'Configure and test your AI provider key',
        'Select a manuscript to run streaming checklist evaluation',
      ],
      howItWorksFa: 'خروجی هوش مصنوعی به عنوان دستیار نمایش داده می‌شود و جایگزین رأی نهایی انسان نیست.',
      howItWorksEn: 'AI output serves as an assistive scorecard and never overrides human decisions.',
    };
  }

  if (pathname.startsWith('/settings')) {
    return {
      titleFa: 'راهنمای تنظیمات حساب و امنیت',
      titleEn: 'Account & Security Guide',
      purposeFa: 'به‌روزرسانی اطلاعات پروفایل، تغییر رمز عبور و فعال‌سازی ورود دومرحله‌ای (2FA).',
      purposeEn: 'Update profile details, change password, and manage Two-Factor Authentication (2FA).',
      actionsFa: [
        'ویرایش نام و نام خانوادگی فارسی/انگلیسی و وابستگی دانشگاهی',
        'فعال‌سازی کد احراز هویت دومرحله‌ای (TOTP) برای امنیت بیشتر',
      ],
      actionsEn: [
        'Update bilingual profile and affiliation',
        'Enable TOTP Two-Factor Authentication for account security',
      ],
      howItWorksFa: 'تغییرات پروفایل بلافاصله در گواهی‌ها و نامه‌های سامانه اعمال می‌شوند.',
      howItWorksEn: 'Profile updates reflect across certificates and system records.',
    };
  }

  return null;
}

export function ContextualPageHelp({ pathname }: { pathname: string }) {
  const { user, lang } = useAuth();
  const fa = lang === 'fa';
  const [expanded, setExpanded] = useState(false);

  const primaryRoleCode = user?.roles?.[0]?.code || '';
  const isTargetRole = ['SUPER_ADMIN', 'TENANT_ADMIN', 'REVIEWER'].includes(primaryRoleCode);

  if (!isTargetRole || pathname.startsWith('/help')) return null;

  const entry = resolvePageHelp(pathname, primaryRoleCode);
  if (!entry) return null;

  return (
    <div className="border-b border-border bg-primary-soft/20 px-4 py-2 sm:px-6">
      <div className="mx-auto max-w-screen-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-2 text-start text-xs font-medium text-foreground hover:text-primary"
          >
            <HelpCircle className="h-4 w-4 shrink-0 text-primary" />
            <span className="font-semibold">{fa ? entry.titleFa : entry.titleEn}</span>
            <span className="hidden text-muted-foreground sm:inline">— {fa ? entry.purposeFa : entry.purposeEn}</span>
          </button>
          <div className="flex items-center gap-2">
            <Badge tone="primary">{fa ? user?.roles?.[0]?.nameFa : user?.roles?.[0]?.name}</Badge>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              <span>{expanded ? (fa ? 'بستن راهنما' : 'Hide Guide') : fa ? 'چطور کار می‌کند؟' : 'How it works'}</span>
              {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {expanded && (
          <div className={cn('mt-3 grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface p-3 text-xs md:grid-cols-2')}>
            <div className="space-y-1.5">
              <div className="font-semibold text-foreground">
                {fa ? 'چه کارهایی در این صفحه انجام می‌شود؟' : 'What you can do on this page:'}
              </div>
              <ul className="list-disc space-y-1 ps-4 text-muted-foreground">
                {(fa ? entry.actionsFa : entry.actionsEn).map((act, i) => (
                  <li key={i}>{act}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-foreground">
                {fa ? 'نحوه عملکرد و مرحله بعد:' : 'How it works:'}
              </div>
              <p className="leading-relaxed text-muted-foreground">
                {fa ? entry.howItWorksFa : entry.howItWorksEn}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
