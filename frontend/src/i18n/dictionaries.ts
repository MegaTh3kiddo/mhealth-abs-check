export type Lang = 'fa' | 'en';

export const STATUS_LABELS: Record<string, { fa: string; en: string }> = {
  DRAFT: { fa: 'پیش‌نویس', en: 'Draft' },
  SUBMITTED: { fa: 'دریافت‌شده', en: 'Received' },
  TECHNICAL_CHECK: { fa: 'بررسی فنی', en: 'Technical Check' },
  INITIAL_SCREENING: { fa: 'غربالگری اولیه', en: 'Initial Screening' },
  AWAITING_EDITOR_ASSIGNMENT: { fa: 'در انتظار تخصیص دبیر', en: 'Awaiting Editor' },
  AWAITING_REVIEWER_ASSIGNMENT: { fa: 'در انتظار تخصیص داور', en: 'Awaiting Reviewer' },
  REVIEWER_INVITATION: { fa: 'دعوت داور ارسال شد', en: 'Reviewer Invited' },
  UNDER_REVIEW: { fa: 'در حال داوری', en: 'Under Review' },
  REVIEW_COMPLETED: { fa: 'داوری تکمیل‌شده', en: 'Review Completed' },
  AWAITING_DECISION: { fa: 'در انتظار تصمیم نهایی', en: 'Awaiting Decision' },
  MINOR_REVISION: { fa: 'نیازمند اصلاح جزئی', en: 'Minor Revision' },
  MAJOR_REVISION: { fa: 'نیازمند اصلاح کلی', en: 'Major Revision' },
  RESUBMITTED: { fa: 'ارسال مجدد نسخه اصلاحی', en: 'Resubmitted' },
  ACCEPTED: { fa: 'پذیرفته‌شده', en: 'Accepted' },
  REJECTED: { fa: 'ردشده', en: 'Rejected' },
  WITHDRAWN: { fa: 'انصراف داده‌شده', en: 'Withdrawn' },
  IN_PRODUCTION: { fa: 'در حال آماده‌سازی چاپ', en: 'In Production' },
  PUBLISHED: { fa: 'منتشرشده', en: 'Published' },
  ARCHIVED: { fa: 'بایگانی‌شده', en: 'Archived' },
};

export const DECISION_LABELS: Record<string, { fa: string; en: string }> = {
  ACCEPT: { fa: 'پذیرش نهایی', en: 'Accepted' },
  ACCEPT_ORAL: { fa: 'پذیرش جهت ارائه سخنرانی', en: 'Accepted (Oral)' },
  ACCEPT_POSTER: { fa: 'پذیرش جهت ارائه پوستر', en: 'Accepted (Poster)' },
  ACCEPT_WITH_REVISION: { fa: 'پذیرش مشروط به اصلاح', en: 'Accepted with Revision' },
  MINOR_REVISION: { fa: 'اصلاح جزئی', en: 'Minor Revision' },
  MAJOR_REVISION: { fa: 'اصلاح کلی', en: 'Major Revision' },
  REJECT: { fa: 'رد مقاله', en: 'Rejected' },
  PENDING_COMMITTEE: { fa: 'در انتظار کمیته علمی', en: 'Pending Committee' },
};

export function labelStatus(status: string, lang: Lang): string {
  return STATUS_LABELS[status]?.[lang] || status;
}

export function labelDecision(decision: string, lang: Lang): string {
  return DECISION_LABELS[decision]?.[lang] || decision;
}

export const REVIEW_MODE_LABELS: Record<string, { fa: string; en: string }> = {
  DOUBLE_BLIND: { fa: 'داوری دوسوکور', en: 'Double-Blind Review' },
  SINGLE_BLIND: { fa: 'داوری تک‌سوکور', en: 'Single-Blind Review' },
  OPEN: { fa: 'داوری باز', en: 'Open Review' },
};

export function labelReviewMode(mode: string, lang: Lang): string {
  return REVIEW_MODE_LABELS[mode]?.[lang] || mode;
}

export const INVITATION_STATUS_LABELS: Record<string, { fa: string; en: string }> = {
  PENDING: { fa: 'در انتظار پاسخ', en: 'Pending Response' },
  ACCEPTED: { fa: 'پذیرفته‌شده', en: 'Accepted' },
  DECLINED: { fa: 'ردشده', en: 'Declined' },
  EXPIRED: { fa: 'منقضی‌شده', en: 'Expired' },
  COMPLETED: { fa: 'تکمیل‌شده', en: 'Completed' },
};

export function labelInvitationStatus(status: string, lang: Lang): string {
  return INVITATION_STATUS_LABELS[status]?.[lang] || status;
}

export const ROLE_LABELS: Record<string, { fa: string; en: string }> = {
  'Super Admin': { fa: 'مدیر کل سامانه', en: 'Super Admin' },
  'Journal/Conf Admin': { fa: 'مدیر همایش / سردبیر', en: 'Conference Admin / EIC' },
  'Editor-in-Chief': { fa: 'سردبیر / مدیر همایش', en: 'Editor-in-Chief / Admin' },
  'Associate Editor': { fa: 'دبیر علمی', en: 'Associate Editor' },
  'Technical Editor': { fa: 'دبیر فنی', en: 'Technical Editor' },
  Reviewer: { fa: 'داور علمی', en: 'Reviewer' },
  Author: { fa: 'نویسنده', en: 'Author' },
  Translator: { fa: 'دبیر بررسی اولیه / مترجم', en: 'Screening / Translator' },
};

export function labelRole(roleName: string, lang: Lang): string {
  return ROLE_LABELS[roleName]?.[lang] || roleName;
}

export const dictionaries = {
  fa: {
    appName: 'سامانه جامع مدیریت و داوری مقالات علمی',
    nav: {
      dashboard: 'پیشخوان',
      inbox: 'کارتابل و وظایف من',
      submit: 'ارسال مقاله جدید',
      articles: 'مقالات دریافتی',
      assignments: 'تخصیص داور',
      reviewEvents: 'استایل‌های داوری و محرمانگی',
      aiDashboard: 'ارزیابی هوشمند',
      translator: 'بررسی اولیه و فنی',
      decisions: 'تصمیم علمی و رتبه‌بندی',
      reviewer: 'میز کار داوری علمی',
      admin: 'مدیریت و تنظیمات سامانه',
      settings: 'تنظیمات حساب و امنیت',
      help: 'راهنمای استفاده',
      logout: 'خروج',
    },
    auth: {
      loginTitle: 'ورود به سامانه داوری مقالات',
      registerTitle: 'ثبت‌نام پژوهشگر / نویسنده',
      email: 'پست الکترونیک',
      password: 'رمز عبور',
      rememberMe: 'مرا به خاطر بسپار',
      totpCode: 'کد تایید دو مرحله‌ای (2FA)',
      loginBtn: 'ورود به سامانه',
      registerBtn: 'ایجاد حساب کاربری',
      firstName: 'نام',
      lastName: 'نام خانوادگی',
      university: 'دانشگاه / مؤسسه',
      orcid: 'شناسه ORCID',
      noAccount: 'حساب کاربری ندارید؟ ثبت‌نام کنید',
      hasAccount: 'حساب دارید؟ وارد شوید',
      devQuickLogin: 'ورود سریع آزمایشی (محیط توسعه)',
    },
    dashboard: {
      welcome: 'خوش آمدید',
      subtitle: 'نمای کلی وضعیت مقالات، داوری‌ها و اقدامات فوری شما در دوره فعال کنگره',
      totalUsers: 'اعضای فعال',
      totalArticles: 'کل مقالات',
      underReview: 'در حال داوری',
      accepted: 'پذیرفته‌شده',
      overdueReviews: 'داوری‌های تأخیردار',
      acceptanceRate: 'نرخ پذیرش',
      myArticles: 'مقالات من',
      pendingInvitations: 'دعوت‌نامه‌های در انتظار',
      pendingReviews: 'داوری‌های تکمیل‌نشده',
      statusChart: 'توزیع وضعیت مقالات',
      recentArticles: 'آخرین مقالات و اقدامات',
      quickActions: 'دسترسی سریع',
    },
    common: {
      loading: 'در حال بارگذاری...',
      save: 'ذخیره',
      submit: 'ارسال نهایی',
      cancel: 'انصراف',
      search: 'جست‌وجو بر اساس کد یا عنوان...',
      allStatuses: 'همه وضعیت‌ها',
      noData: 'موردی یافت نشد.',
      actions: 'عملیات',
      trackingId: 'کد رهگیری',
      title: 'عنوان مقاله',
      studyType: 'نوع مطالعه',
      status: 'وضعیت',
      updatedAt: 'آخرین بروزرسانی',
      prev: 'قبلی',
      next: 'بعدی',
      total: 'تعداد کل',
    },
  },
  en: {
    appName: 'Academic Article Submission & Peer Review Platform',
    nav: {
      dashboard: 'Dashboard',
      inbox: 'Task Inbox',
      submit: 'Submit Article',
      articles: 'Submissions',
      assignments: 'Reviewer Assignment',
      reviewEvents: 'Review Styles & Visibility',
      aiDashboard: 'AI Evaluation',
      translator: 'Initial Screening',
      decisions: 'Scientific Decision Center',
      reviewer: 'Peer Review Workspace',
      admin: 'System & Conference Admin',
      settings: 'Account & Security',
      help: 'User Guide',
      logout: 'Logout',
    },
    auth: {
      loginTitle: 'Sign in to Peer Review Platform',
      registerTitle: 'Create Researcher Account',
      email: 'Email Address',
      password: 'Password',
      rememberMe: 'Remember me',
      totpCode: 'Two-Factor Code (2FA)',
      loginBtn: 'Sign In',
      registerBtn: 'Create Account',
      firstName: 'First Name',
      lastName: 'Last Name',
      university: 'University / Institution',
      orcid: 'ORCID iD',
      noAccount: 'Need an account? Register',
      hasAccount: 'Already registered? Sign in',
      devQuickLogin: 'Quick Dev Login (Development Only)',
    },
    dashboard: {
      welcome: 'Welcome back',
      subtitle: 'Overview of manuscript pipeline, peer reviews, and pending actions for the active edition',
      totalUsers: 'Active Members',
      totalArticles: 'Total Articles',
      underReview: 'Under Review',
      accepted: 'Accepted',
      overdueReviews: 'Overdue Reviews',
      acceptanceRate: 'Acceptance Rate',
      myArticles: 'My Articles',
      pendingInvitations: 'Review Invitations',
      pendingReviews: 'Pending Reviews',
      statusChart: 'Article Status Distribution',
      recentArticles: 'Recent Manuscripts & Action Queue',
      quickActions: 'Quick Actions',
    },
    common: {
      loading: 'Loading...',
      save: 'Save',
      submit: 'Final Submit',
      cancel: 'Cancel',
      search: 'Search by tracking ID or title...',
      allStatuses: 'All Statuses',
      noData: 'No records found.',
      actions: 'Actions',
      trackingId: 'Tracking ID',
      title: 'Title',
      studyType: 'Study Type',
      status: 'Status',
      updatedAt: 'Updated',
      prev: 'Prev',
      next: 'Next',
      total: 'Total',
    },
  },
} as const;
