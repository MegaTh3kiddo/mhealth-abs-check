import { AlertTriangle, CheckCircle2, Clock, Mail, RotateCcw, Scale } from 'lucide-react';
import type React from 'react';

export interface AppNotification {
  id: string;
  title: string;
  titleFa?: string | null;
  body?: string | null;
  bodyFa?: string | null;
  message?: string | null;
  link?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export type NotificationCategory = 'overdue' | 'reminder' | 'invitation' | 'reopened' | 'decision' | 'other';

export function getNotificationCategory(n: AppNotification): NotificationCategory {
  const combined = `${n.title || ''} ${n.titleFa || ''}`.toLowerCase();
  if (combined.includes('overdue') || combined.includes('گذشتن از مهلت')) return 'overdue';
  if (combined.includes('approaching') || combined.includes('reminder') || combined.includes('نزدیک') || combined.includes('یادآوری')) return 'reminder';
  if (combined.includes('reopen') || combined.includes('بازگشایی')) return 'reopened';
  if (combined.includes('decision') || combined.includes('تصمیم')) return 'decision';
  if (combined.includes('invitation') || combined.includes('دعوت')) return 'invitation';
  return 'other';
}

export function getNotificationVisual(category: NotificationCategory): {
  Icon: React.ComponentType<{ className?: string }>;
  cls: string;
  bar: string;
  labelFa: string;
  labelEn: string;
} {
  switch (category) {
    case 'overdue':
      return {
        Icon: AlertTriangle,
        cls: 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300',
        bar: 'border-s-2 border-s-rose-500',
        labelFa: 'گذشته از مهلت',
        labelEn: 'Overdue',
      };
    case 'reminder':
      return {
        Icon: Clock,
        cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
        bar: 'border-s-2 border-s-amber-500',
        labelFa: 'یادآوری / نزدیک به مهلت',
        labelEn: 'Reminder / Due Soon',
      };
    case 'reopened':
      return {
        Icon: RotateCcw,
        cls: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
        bar: 'border-s-2 border-s-violet-500',
        labelFa: 'بازگشایی داوری',
        labelEn: 'Review Reopened',
      };
    case 'decision':
      return {
        Icon: Scale,
        cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
        bar: 'border-s-2 border-s-emerald-500',
        labelFa: 'تصمیم هیئت تحریریه',
        labelEn: 'Editorial Decision',
      };
    case 'invitation':
      return {
        Icon: Mail,
        cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
        bar: 'border-s-2 border-s-sky-500',
        labelFa: 'دعوت به داوری',
        labelEn: 'Review Invitation',
      };
    default:
      return {
        Icon: CheckCircle2,
        cls: 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
        bar: 'border-s-2 border-s-teal-500',
        labelFa: 'سایر اعلان‌ها',
        labelEn: 'General',
      };
  }
}

export function localizeNotificationTitle(n: AppNotification, fa: boolean): string {
  const rawTitle = n.title || '';
  const rawFa = n.titleFa || '';
  if (!fa) return rawTitle;
  if (rawFa && !/^(Review |Pending |Editorial |Article |Status )/i.test(rawFa)) return rawFa;
  const t = rawTitle;
  if (/^Review deadline approaching:\s*/i.test(t)) return `نزدیک شدن به مهلت داوری مقاله ${t.replace(/^Review deadline approaching:\s*/i, '')}`;
  if (/^Review overdue:\s*/i.test(t)) return `گذشتن از مهلت داوری مقاله ${t.replace(/^Review overdue:\s*/i, '')}`;
  if (/^Pending review invitation:\s*/i.test(t)) return `دعوت‌نامه داوری در انتظار پاسخ: ${t.replace(/^Pending review invitation:\s*/i, '')}`;
  if (/^Review Invitation:\s*/i.test(t)) return `دعوت به داوری مقاله ${t.replace(/^Review Invitation:\s*/i, '')}`;
  if (/^Review Reminder:\s*/i.test(t)) return `یادآوری مهلت داوری مقاله ${t.replace(/^Review Reminder:\s*/i, '')}`;
  if (/^Review Reopened:\s*/i.test(t)) return `بازگشایی داوری مقاله ${t.replace(/^Review Reopened:\s*/i, '')} جهت اصلاح`;
  if (/^Editorial decision pending:\s*/i.test(t)) return `تصمیم نهایی در انتظار ثبت: ${t.replace(/^Editorial decision pending:\s*/i, '')}`;
  if (/^Editorial Decision:\s*/i.test(t)) return `تصمیم نهایی هیئت تحریریه: ${t.replace(/^Editorial Decision:\s*/i, '')}`;
  return rawFa || rawTitle;
}

export function localizeNotificationBody(n: AppNotification, fa: boolean): string {
  if (!fa) return n.body || n.message || '';
  if (n.bodyFa) return n.bodyFa;
  const b = n.body || n.message || '';
  if (!b) return '';
  const mDue = b.match(/^Your review for "(.+)" is due on ([0-9-]+)\.?$/i);
  if (mDue) return `مهلت داوری مقاله «${mDue[1]}» نزدیک است (سررسید: ${mDue[2]}).`;
  const mOver = b.match(/^Your review for "(.+)" was due on ([0-9-]+)\.?$/i);
  if (mOver) return `مهلت داوری مقاله «${mOver[1]}» به پایان رسیده است (سررسید: ${mOver[2]}).`;
  const mPend = b.match(/^Please accept or decline the review invitation for "(.+)"\.?$/i);
  if (mPend) return `لطفاً به دعوت‌نامه داوری مقاله «${mPend[1]}» پاسخ دهید.`;
  const mInv = b.match(/^You have been invited to review "(.+)"\.?$/i);
  if (mInv) return `شما به داوری مقاله «${mInv[1]}» دعوت شده‌اید.`;
  const mRem = b.match(/^Your review is due on ([0-9-]+)\.?$/i);
  if (mRem) return `یادآوری تکمیل داوری (مهلت: ${mRem[1]}).`;
  const mDec = b.match(/^Reviews are complete for "(.+)"\. Please record an editorial decision\.?$/i);
  if (mDec) return `داوری‌های مقاله «${mDec[1]}» تکمیل شده است؛ لطفاً تصمیم نهایی را ثبت کنید.`;
  return b;
}

export function resolveNotificationLink(n: AppNotification): string {
  if (n.link) return n.link;
  const cat = getNotificationCategory(n);
  if (cat === 'decision') return '/decisions';
  if (cat === 'overdue' || cat === 'reminder' || cat === 'invitation' || cat === 'reopened') return '/reviewer';
  return '/inbox';
}
