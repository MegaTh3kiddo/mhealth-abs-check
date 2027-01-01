'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, RefreshCw, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/date';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  FormField,
  Input,
  SearchInput,
  Select,
  Switch,
} from '@/components/ui';

const EMAIL_EVENTS_META: Array<{ key: string; labelFa: string; labelEn: string; descFa: string; descEn: string }> = [
  {
    key: 'USER_CREATED',
    labelFa: 'ساخت حساب کاربری جدید (تکی و گروهی)',
    labelEn: 'New User Account Created (Single & Bulk)',
    descFa: 'ارسال ایمیل خوش‌آمدگویی همراه با نام کاربری، رمز عبور و لینک ورود هنگام ایجاد حساب',
    descEn: 'Send welcome email with login credentials when admin creates user(s)',
  },
  {
    key: 'ADMIN_PASSWORD_RESET',
    labelFa: 'بازنشانی رمز عبور توسط ادمین',
    labelEn: 'Admin Password Reset',
    descFa: 'ارسال رمز عبور جدید به ایمیل کاربر هنگام کلیک روی «ریست رمز و ارسال ایمیل»',
    descEn: 'Send new password when admin resets a user password with email',
  },
  {
    key: 'AUTH_PASSWORD_RESET',
    labelFa: 'فراموشی رمز عبور توسط کاربر',
    labelEn: 'Forgot Password Request',
    descFa: 'ارسال کد بازیابی رمز عبور در صفحه ورود',
    descEn: 'Send password reset token on forgot-password request',
  },
  {
    key: 'REVIEW_INVITATION',
    labelFa: 'دعوت‌نامه داوری مقاله',
    labelEn: 'Reviewer Invitation',
    descFa: 'ارسال ایمیل به داور هنگام تخصیص یا دعوت به داوری یک مقاله',
    descEn: 'Notify reviewer via email when invited to review a manuscript',
  },
  {
    key: 'REVIEW_REMINDER',
    labelFa: 'یادآور مهلت داوری (دستی و خودکار)',
    labelEn: 'Review Deadline Reminder',
    descFa: 'ارسال ایمیل یادآوری برای داوری‌های نزدیک به مهلت یا دارای تأخیر',
    descEn: 'Send deadline reminder emails for pending/overdue reviews',
  },
  {
    key: 'REVIEW_REOPENED',
    labelFa: 'بازگشایی داوری جهت اصلاح',
    labelEn: 'Review Reopened for Editing',
    descFa: 'اطلاع‌رسانی ایمیلی به داور وقتی دبیر داوری ثبت‌شده را برای اصلاح بازگشایی می‌کند',
    descEn: 'Notify reviewer when an editor reopens a locked review',
  },
  {
    key: 'EDITORIAL_DECISION',
    labelFa: 'اعلام تصمیم نهایی کمیته علمی',
    labelEn: 'Editorial Decision',
    descFa: 'ارسال نتیجه پذیرش/اصلاح/رد مقاله به ایمیل نویسنده',
    descEn: 'Notify author of final editorial decision',
  },
  {
    key: 'ARTICLE_SUBMITTED',
    labelFa: 'تایید دریافت مقاله جدید',
    labelEn: 'Article Submission Confirmation',
    descFa: 'ارسال کد رهگیری پس از ثبت نهایی مقاله توسط نویسنده',
    descEn: 'Send submission confirmation email to author',
  },
  {
    key: 'AUTH_VERIFICATION',
    labelFa: 'تایید ایمیل ثبت‌نام آزاد',
    labelEn: 'Self-Registration Verification',
    descFa: 'ارسال کد تایید ایمیل هنگام ثبت‌نام مستقیم در سامانه',
    descEn: 'Send verification token on self-registration',
  },
];

const EVENT_LABEL_MAP: Record<string, { fa: string; en: string }> = {
  ...Object.fromEntries(EMAIL_EVENTS_META.map((e) => [e.key, { fa: e.labelFa, en: e.labelEn }])),
  TEST_EMAIL: { fa: 'ایمیل تست اتصال', en: 'SMTP Test Email' },
  GENERIC: { fa: 'عمومی', en: 'Generic' },
};

export function AdminSmtpPanel({
  lang,
  onNotify,
}: {
  lang: 'fa' | 'en';
  onNotify: (msg: string) => void;
}) {
  const fa = lang === 'fa';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [err, setErr] = useState('');
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  const [enabled, setEnabled] = useState(false);
  const [host, setHost] = useState('');
  const [port, setPort] = useState(587);
  const [secure, setSecure] = useState(false);
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [hasPassword, setHasPassword] = useState(false);
  const [fromName, setFromName] = useState('سامانه داوری مقالات کنگره سلامت همراه');
  const [fromEmail, setFromEmail] = useState('');
  const [source, setSource] = useState<'db' | 'env' | 'none'>('none');
  const [events, setEvents] = useState<Record<string, boolean>>({});
  const [testTo, setTestTo] = useState('');

  const [logs, setLogs] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [logStatusFilter, setLogStatusFilter] = useState('');
  const [logEventFilter, setLogEventFilter] = useState('');
  const [logSearch, setLogSearch] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadConfig = async () => {
    setLoading(true);
    setErr('');
    try {
      const cfg = await apiFetch<any>('/notifications/smtp/config');
      setEnabled(Boolean(cfg.enabled));
      setHost(cfg.host || '');
      setPort(Number(cfg.port) || 587);
      setSecure(Boolean(cfg.secure));
      setUser(cfg.user || '');
      setHasPassword(Boolean(cfg.hasPassword));
      setPass('');
      setFromName(cfg.fromName || 'سامانه داوری مقالات کنگره سلامت همراه');
      setFromEmail(cfg.fromEmail || '');
      setSource(cfg.source || 'none');
      setEvents(cfg.events || {});
    } catch (e: any) {
      setErr(e.message || 'Failed to load SMTP config');
    } finally {
      setLoading(false);
    }
  };

  const loadLogs = async () => {
    setLoadingLogs(true);
    try {
      const qs = new URLSearchParams();
      if (logStatusFilter) qs.set('status', logStatusFilter);
      if (logEventFilter) qs.set('eventType', logEventFilter);
      if (logSearch.trim()) qs.set('search', logSearch.trim());
      qs.set('limit', '150');
      const res = await apiFetch<{ items: any[]; counts: Record<string, number> }>(`/notifications/smtp/logs?${qs.toString()}`);
      setLogs(res.items || []);
      setCounts(res.counts || {});
    } catch {
      // ignore
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    void loadConfig();
    void loadLogs();
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [logStatusFilter, logEventFilter]);

  const handleSave = async () => {
    setSaving(true);
    setErr('');
    try {
      const payload: any = {
        enabled,
        host: host.trim(),
        port: Number(port) || 587,
        secure,
        user: user.trim(),
        fromName: fromName.trim(),
        fromEmail: fromEmail.trim(),
        events,
      };
      if (pass.length > 0) {
        payload.pass = pass;
      }
      const res = await apiFetch<any>('/notifications/smtp/config', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setHasPassword(Boolean(res.hasPassword));
      setPass('');
      setSource(res.source || 'db');
      onNotify(fa ? 'تنظیمات SMTP و رویدادهای ایمیل با موفقیت ذخیره و فعال شد' : 'SMTP configuration saved');
    } catch (e: any) {
      setErr(e.message || 'Failed to save SMTP config');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!testTo.trim()) return;
    setTesting(true);
    setTestResult(null);
    setErr('');
    try {
      const res = await apiFetch<{ ok: boolean; messageId?: string; error?: string }>('/notifications/smtp/test', {
        method: 'POST',
        body: JSON.stringify({ to: testTo.trim() }),
      });
      if (res.ok) {
        setTestResult({
          ok: true,
          text: fa
            ? `ایمیل آزمایشی با موفقیت ارسال شد (شناسه: ${res.messageId || 'OK'})`
            : `Test email sent successfully (${res.messageId || 'OK'})`,
        });
      } else {
        setTestResult({
          ok: false,
          text: fa ? `خطا در ارسال ایمیل تست: ${res.error}` : `SMTP test failed: ${res.error}`,
        });
      }
      await loadLogs();
    } catch (e: any) {
      setTestResult({ ok: false, text: e.message || 'SMTP test failed' });
    } finally {
      setTesting(false);
    }
  };

  const handleRetry = async (id: string) => {
    try {
      await apiFetch(`/notifications/smtp/logs/${id}/retry`, { method: 'POST' });
      onNotify(fa ? 'ایمیل مجدداً در صف ارسال قرار گرفت' : 'Email re-queued for delivery');
      setTimeout(() => void loadLogs(), 1500);
    } catch (e: any) {
      setErr(e.message || 'Retry failed');
    }
  };

  const statusBadge = (status: string) => {
    if (status === 'SENT') return <Badge tone="success">{fa ? 'ارسال‌شده' : 'Sent'}</Badge>;
    if (status === 'QUEUED') return <Badge tone="info">{fa ? 'در صف ارسال' : 'Queued'}</Badge>;
    if (status === 'FAILED') return <Badge tone="danger">{fa ? 'ناموفق' : 'Failed'}</Badge>;
    if (status === 'SKIPPED_DISABLED') return <Badge tone="neutral">{fa ? 'غیرفعال (ردشده)' : 'Skipped (Disabled)'}</Badge>;
    if (status === 'SKIPPED_NO_SMTP') return <Badge tone="warning">{fa ? 'بدون SMTP' : 'No SMTP'}</Badge>;
    return <Badge tone="neutral">{status}</Badge>;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            {fa
              ? 'امنیت: دسترسی این بخش فقط برای مدیر کل سامانه (SUPER_ADMIN) است. رمز SMTP با رمزنگاری AES-256-GCM ذخیره می‌شود و رمز کاربران هرگز در لاگ ایمیل ثبت نمی‌گردد.'
              : 'Security: Restricted to SUPER_ADMIN. SMTP password is encrypted with AES-256-GCM and user credentials are never stored in EmailLog.'}
          </span>
        </div>
        <Badge tone={source === 'db' ? 'success' : source === 'env' ? 'info' : 'warning'}>
          {source === 'db' ? (fa ? 'منبع: پنل مدیریت' : 'Source: DB') : source === 'env' ? (fa ? 'منبع: ENV' : 'Source: ENV') : (fa ? 'پیکربندی نشده' : 'Not Configured')}
        </Badge>
      </div>

      {err && <Alert tone="error">{err}</Alert>}

      {/* 1. SMTP Server Settings */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-bold">{fa ? 'تنظیمات سرور ایمیل (SMTP)' : 'SMTP Server Configuration'}</h2>
          </div>
          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
            label={fa ? (enabled ? 'ارسال ایمیل فعال است' : 'ارسال ایمیل خاموش است') : enabled ? 'Email Enabled' : 'Email Disabled'}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label={fa ? 'آدرس سرور (SMTP Host)' : 'SMTP Host'} required>
              <Input
                dir="ltr"
                placeholder="smtp-relay.brevo.com / smtp.resend.com"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                disabled={loading}
              />
            </FormField>
            <FormField label={fa ? 'پورت (Port)' : 'Port'} required>
              <Input
                dir="ltr"
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(e) => {
                  const p = Number(e.target.value) || 587;
                  setPort(p);
                  if (p === 465) setSecure(true);
                  else if (p === 587) setSecure(false);
                }}
                disabled={loading}
              />
            </FormField>
            <div className="flex items-end pb-2">
              <Switch
                checked={secure}
                onCheckedChange={setSecure}
                label={fa ? 'اتصال SSL/TLS مستقیم (پورت ۴۶۵)' : 'Direct SSL/TLS (Port 465)'}
              />
            </div>
            <FormField label={fa ? 'نام کاربری SMTP (Username)' : 'SMTP Username'}>
              <Input
                dir="ltr"
                placeholder="user@domain.com / resend"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                disabled={loading}
              />
            </FormField>
            <FormField
              label={fa ? 'رمز عبور / کلید API سرور SMTP' : 'SMTP Password / API Key'}
              hint={hasPassword ? (fa ? 'رمز قبلی به‌صورت رمزنگاری‌شده ذخیره شده؛ فقط در صورت تغییر مقدار جدید وارد کنید.' : 'Password stored encrypted; leave blank to keep.') : undefined}
            >
              <Input
                dir="ltr"
                type="password"
                autoComplete="new-password"
                placeholder={hasPassword ? '•••••••••••• (ذخیره‌شده)' : 'SMTP Password / API Key'}
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                disabled={loading}
              />
            </FormField>
            <FormField label={fa ? 'ایمیل فرستنده (From Email)' : 'From Email'} required>
              <Input
                dir="ltr"
                placeholder="noreply@davar.nestorlabs.ir"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                disabled={loading}
              />
            </FormField>
            <FormField label={fa ? 'نام نمایشی فرستنده (From Name)' : 'From Name'} className="sm:col-span-2">
              <Input
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
                disabled={loading}
              />
            </FormField>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                dir="ltr"
                className="w-64"
                placeholder={fa ? 'ایمیل مقصد برای تست...' : 'Test recipient email...'}
                value={testTo}
                onChange={(e) => setTestTo(e.target.value)}
              />
              <Button size="sm" variant="outline" loading={testing} disabled={!testTo.trim()} onClick={() => void handleTest()}>
                <Send className="h-3.5 w-3.5" />
                {fa ? 'تست اتصال و ارسال ایمیل' : 'Send Test Email'}
              </Button>
            </div>
            <Button size="sm" loading={saving} onClick={() => void handleSave()}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {fa ? 'ذخیره تنظیمات SMTP و رویدادها' : 'Save SMTP & Event Settings'}
            </Button>
          </div>

          {testResult && (
            <Alert tone={testResult.ok ? 'success' : 'error'}>{testResult.text}</Alert>
          )}
        </CardContent>
      </Card>

      {/* 2. Event Triggers Control */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">{fa ? 'کنترل رویدادهای ارسال ایمیل (در چه فرآیندهایی ایمیل برود؟)' : 'Email Event Triggers'}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {fa
                ? 'برای هر فرآیند جداگانه مشخص کنید ایمیل ارسال شود یا خیر. پس از تغییر، دکمه «ذخیره تنظیمات» را بزنید.'
                : 'Enable or disable emails per workflow event, then click Save.'}
            </p>
          </div>
          <Button size="sm" variant="outline" loading={saving} onClick={() => void handleSave()}>
            {fa ? 'ذخیره رویدادها' : 'Save Triggers'}
          </Button>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {EMAIL_EVENTS_META.map((ev) => {
            const on = Boolean(events[ev.key]);
            return (
              <div
                key={ev.key}
                className={`flex flex-col justify-between gap-2 rounded-lg border p-3 text-xs transition-colors ${
                  on ? 'border-primary/40 bg-primary/5' : 'border-border bg-surface-muted/30'
                }`}
              >
                <div>
                  <div className="font-semibold text-foreground">{fa ? ev.labelFa : ev.labelEn}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{fa ? ev.descFa : ev.descEn}</p>
                </div>
                <div className="flex items-center justify-between border-t border-border/60 pt-2">
                  <span className="ds-code text-[10px] text-muted-foreground">{ev.key}</span>
                  <Switch
                    checked={on}
                    onCheckedChange={(v) => setEvents((prev) => ({ ...prev, [ev.key]: v }))}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* 3. Email Delivery History / Logs */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold">{fa ? 'گزارش و تاریخچه ایمیل‌های ارسالی' : 'Email Delivery History'}</h2>
            <Badge tone="success">{fa ? `ارسال‌شده: ${counts.SENT || 0}` : `Sent: ${counts.SENT || 0}`}</Badge>
            <Badge tone="info">{fa ? `در صف: ${counts.QUEUED || 0}` : `Queued: ${counts.QUEUED || 0}`}</Badge>
            <Badge tone="danger">{fa ? `ناموفق: ${counts.FAILED || 0}` : `Failed: ${counts.FAILED || 0}`}</Badge>
            <Badge tone="neutral">{fa ? `ردشده/خاموش: ${(counts.SKIPPED_DISABLED || 0) + (counts.SKIPPED_NO_SMTP || 0)}` : `Skipped: ${(counts.SKIPPED_DISABLED || 0) + (counts.SKIPPED_NO_SMTP || 0)}`}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select className="w-36 text-xs" value={logStatusFilter} onChange={(e) => setLogStatusFilter(e.target.value)}>
              <option value="">{fa ? 'همه وضعیت‌ها' : 'All Statuses'}</option>
              <option value="SENT">{fa ? 'ارسال‌شده' : 'Sent'}</option>
              <option value="QUEUED">{fa ? 'در صف' : 'Queued'}</option>
              <option value="FAILED">{fa ? 'ناموفق' : 'Failed'}</option>
              <option value="SKIPPED_DISABLED">{fa ? 'غیرفعال' : 'Disabled'}</option>
              <option value="SKIPPED_NO_SMTP">{fa ? 'بدون SMTP' : 'No SMTP'}</option>
            </Select>
            <Select className="w-44 text-xs" value={logEventFilter} onChange={(e) => setLogEventFilter(e.target.value)}>
              <option value="">{fa ? 'همه رویدادها' : 'All Events'}</option>
              {Object.entries(EVENT_LABEL_MAP).map(([k, v]) => (
                <option key={k} value={k}>{fa ? v.fa : v.en}</option>
              ))}
            </Select>
            <SearchInput
              className="w-48"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              onClear={() => setLogSearch('')}
              placeholder={fa ? 'جستجو ایمیل یا موضوع...' : 'Search recipient/subject...'}
            />
            <Button size="sm" variant="outline" loading={loadingLogs} onClick={() => void loadLogs()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {fa ? 'بروزرسانی' : 'Refresh'}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-xs">
            <thead className="border-b border-border bg-surface-muted/40 text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-start">{fa ? 'گیرنده' : 'Recipient'}</th>
                <th className="px-3 py-2.5 text-start">{fa ? 'رویداد' : 'Event'}</th>
                <th className="px-3 py-2.5 text-start">{fa ? 'موضوع' : 'Subject'}</th>
                <th className="px-3 py-2.5 text-center">{fa ? 'وضعیت' : 'Status'}</th>
                <th className="px-3 py-2.5 text-start">{fa ? 'زمان' : 'Time'}</th>
                <th className="px-3 py-2.5 text-end">{fa ? 'عملیات' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {logs.map((item) => (
                <tr key={item.id} className="hover:bg-surface-muted/20">
                  <td className="px-3 py-2.5 font-mono text-[11px]" dir="ltr">{item.to}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <Badge tone="neutral">{fa ? EVENT_LABEL_MAP[item.eventType]?.fa || item.eventType : EVENT_LABEL_MAP[item.eventType]?.en || item.eventType}</Badge>
                  </td>
                  <td className="px-3 py-2.5 max-w-xs">
                    <div className="line-clamp-1 font-medium text-foreground">{item.subject}</div>
                    {item.errorMessage && (
                      <div className="mt-0.5 line-clamp-1 text-[11px] text-rose-600 dark:text-rose-400" title={item.errorMessage}>
                        {item.errorMessage}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-center whitespace-nowrap">{statusBadge(item.status)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground tabular-nums">
                    {formatDate(item.sentAt || item.createdAt, lang)}
                  </td>
                  <td className="px-3 py-2.5 text-end whitespace-nowrap">
                    {item.status === 'FAILED' && !item.isSensitive && (
                      <Button size="xs" variant="outline" onClick={() => void handleRetry(item.id)}>
                        <RotateCcw className="h-3 w-3" />
                        {fa ? 'تلاش مجدد' : 'Retry'}
                      </Button>
                    )}
                    {item.status === 'FAILED' && item.isSensitive && (
                      <span className="text-[10px] text-muted-foreground">{fa ? 'از پروفایل ریست کنید' : 'Reset via user profile'}</span>
                    )}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-muted-foreground">
                    {fa ? 'هنوز هیچ ایمیلی ثبت نشده است.' : 'No email logs yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
