'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Eye, EyeOff, Globe, Lock, Moon, Scale, ShieldCheck, Sun } from 'lucide-react';
import { apiFetch, setStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Alert, Button, Checkbox, FormField, Input } from '@/design-system';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  rememberMe: z.boolean().optional(),
  totpCode: z.string().optional(),
});

type LoginForm = z.infer<typeof loginSchema>;

const DEV_ACCOUNTS = [
  { labelFa: 'مدیر کل سامانه', labelEn: 'Super Admin', email: 'superadmin@peerreview.local' },
  { labelFa: 'مدیر همایش', labelEn: 'Conference Admin', email: 'admin@peerreview.local' },
  { labelFa: 'سردبیر', labelEn: 'Editor-in-Chief', email: 'eic@peerreview.local' },
  { labelFa: 'داور علمی', labelEn: 'Reviewer', email: 'reviewer@peerreview.local' },
  { labelFa: 'نویسنده', labelEn: 'Author', email: 'author@peerreview.local' },
];

export default function LoginPage() {
  const { t, lang, setLang, theme, toggleTheme, refreshMe } = useAuth();
  const router = useRouter();
  const fa = lang === 'fa';
  const [error, setError] = useState('');
  const [needs2fa, setNeeds2fa] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [publicLookupEnabled, setPublicLookupEnabled] = useState(false);

  useEffect(() => {
    apiFetch<{ anyEnabled: boolean }>('/public/result-check/config', { skipAuth: true })
      .then((res) => setPublicLookupEnabled(Boolean(res?.anyEnabled)))
      .catch(() => {});
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: true, totpCode: '' },
  });

  const onSubmit = async (values: LoginForm) => {
    setError('');
    try {
      const res = await apiFetch<any>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      if (res.requiresTwoFactor) {
        setNeeds2fa(true);
        return;
      }
      setStoredTokens(res.accessToken, res.refreshToken);
      await refreshMe();
      router.push('/');
    } catch (e: any) {
      setError(e.message || (fa ? 'ورود ناموفق بود' : 'Sign in failed'));
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-background lg:grid-cols-12">
      {/* Main Form Column */}
      <div className="flex flex-col justify-between px-6 py-6 sm:px-12 lg:col-span-7 lg:px-16">
        {/* Top Utility Bar */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/davar-logo.jpg" alt="Davar Logo" className="h-8 w-8 rounded-lg shadow-xs" />
            <div className="leading-tight">
              <div className="text-sm font-bold text-foreground">
                {fa ? 'داور | سامانه هوشمند داوری علمی' : 'Davar | Academic Peer Review'}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {fa ? 'مدیریت همایش‌ها، ارزیابی AI و داوری همتا' : 'Conferences, AI Evaluation & Peer Review'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setLang(fa ? 'en' : 'fa')}>
              <Globe className="h-3.5 w-3.5" />
              {fa ? 'EN' : 'فا'}
            </Button>
            <Button size="sm" variant="outline" onClick={toggleTheme} aria-label="Toggle Theme">
              {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </header>

        {/* Centered Form */}
        <main className="mx-auto my-10 w-full max-w-md space-y-6">
          <div className="space-y-1.5">
            <h1 className="ds-title text-foreground">{t.auth.loginTitle}</h1>
            <p className="text-sm text-muted-foreground">
              {fa
                ? 'برای ورود به فضای کاری کنگره یا نشریه، ایمیل و رمز عبور خود را وارد کنید.'
                : 'Enter your credentials to access your conference or journal workspace.'}
            </p>
          </div>

          {error && <Alert tone="error">{error}</Alert>}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <FormField label={t.auth.email} required error={errors.email?.message}>
              <Input
                type="email"
                dir="ltr"
                autoComplete="email"
                placeholder="name@university.edu"
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
            </FormField>

            <FormField label={t.auth.password} required error={errors.password?.message}>
              <div className="relative" dir="ltr">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="current-password"
                  className="pr-10 pl-3"
                  aria-invalid={Boolean(errors.password)}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </FormField>

            {needs2fa && (
              <FormField label={t.auth.totpCode} required>
                <Input type="text" dir="ltr" placeholder="123456" {...register('totpCode')} />
              </FormField>
            )}

            <div className="flex items-center justify-between pt-0.5">
              <Checkbox label={<span className="text-xs">{t.auth.rememberMe}</span>} {...register('rememberMe')} />
              <Link href="/register" className="text-xs font-medium text-primary hover:underline">
                {t.auth.noAccount}
              </Link>
            </div>

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
              {t.auth.loginBtn}
            </Button>
            {publicLookupEnabled && (
              <div className="pt-1 text-center">
                <Link href="/result-check" className="text-xs font-semibold text-primary hover:underline">
                  {fa ? 'مشاهده نتیجه داوری نهایی مقاله (با کد رهگیری و ایمیل)' : 'Check Final Review Result (Tracking Code & Email)'}
                </Link>
              </div>
            )}
          </form>

          {process.env.NODE_ENV !== 'production' && (
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">{t.auth.devQuickLogin}</span>
                <span dir="ltr" className="font-mono text-[11px] text-muted-foreground">PeerReview@2026!</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {DEV_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setValue('email', acc.email);
                      setValue('password', 'PeerReview@2026!');
                    }}
                    className="rounded-lg border border-border bg-surface-muted/40 px-2.5 py-2 text-start transition-all hover:border-primary hover:bg-primary-soft/50"
                  >
                    <div className="text-xs font-semibold text-foreground">{fa ? acc.labelFa : acc.labelEn}</div>
                    <div dir="ltr" className="truncate font-mono text-[10px] text-muted-foreground">
                      {acc.email.split('@')[0]}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </main>

        <footer className="text-xs text-subtle-foreground">
          {fa ? 'سامانه جامع مدیریت همایش‌ها و داوری علمی' : 'Academic Peer Review & Conference Management Platform'}
        </footer>
      </div>

      {/* Editorial Showcase Column */}
      <aside className="hidden flex-col justify-between border-s border-border bg-[hsl(222_44%_10%)] p-12 text-slate-100 lg:col-span-5 lg:flex">
        <div className="flex items-center gap-2 text-xs font-medium text-teal-300">
          <ShieldCheck className="h-4 w-4" />
          <span>{fa ? 'زیرساخت استاندارد داوری همتا' : 'Enterprise Academic Infrastructure'}</span>
        </div>

        <div className="space-y-8">
          <div className="space-y-3">
            <h2 className="text-2xl font-bold leading-snug text-white">
              {fa
                ? 'مدیریت دقیق و شفاف مقالات علمی از ثبت تا تصمیم نهایی کمیته'
                : 'Precision peer review from manuscript submission to final scientific decision'}
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              {fa
                ? 'طراحی‌شده برای کنگره‌ها، همایش‌های تخصصی و نشریات پژوهشی با پشتیبانی کامل از چندرویدادی، داوری دوسوکور و ردیابی لحظه‌ای مراحل.'
                : 'Built for scientific congresses and academic journals with multi-conference isolation, double-blind protection, and transparent workflow tracking.'}
            </p>
          </div>

          <div className="space-y-4 border-t border-slate-800 pt-6">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-300">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  {fa ? 'داوری دوسوکور و کنترل دسترسی دقیق' : 'Double-Blind & Granular RBAC'}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  {fa
                    ? 'تفکیک کامل دسترسی نویسنده، داور، سردبیر و مدیر همایش با حفاظت از محرمانگی فایل‌ها.'
                    : 'Strict identity isolation between authors and reviewers with role-based permissions.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-300">
                <Scale className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  {fa ? 'امتیازدهی نرمال‌شده و تصمیم‌گیری مستند' : 'Normalized Rubric Scoring'}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  {fa
                    ? 'محاسبه خودکار امتیاز در مقیاس ۱۰۰ برای مقایسه عادلانه مقالات در رتبه‌بندی کمیته علمی.'
                    : 'Automatic 0–100 score normalization across study types for fair committee decisions.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-300">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  {fa ? 'چندکنگره‌ای و قابل سفارشی‌سازی' : 'Multi-Conference Workspace'}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  {fa
                    ? 'تعریف همزمان چندین همایش و نشریه با مهلت ارسال، فرم داوری و سیاست‌های مستقل.'
                    : 'Run multiple independent conferences and journals with dedicated deadlines and policies.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
          <span>{fa ? 'طراحی‌شده توسط تیم نستور لبز — Designed by the Nestor Labs team.' : 'Designed by the Nestor Labs team.'}</span>
          <span dir="ltr" className="font-mono text-slate-500">Davar v2.0</span>
        </div>
      </aside>
    </div>
  );
}
