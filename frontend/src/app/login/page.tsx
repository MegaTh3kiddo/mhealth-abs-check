'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Globe, LogIn, Moon, Sun } from 'lucide-react';
import { apiFetch, setStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Alert, Button, Checkbox, FormField, Input } from '@/design-system';

export default function LoginPage() {
  const { t, lang, setLang, theme, toggleTheme, refreshMe } = useAuth();
  const router = useRouter();
  const fa = lang === 'fa';
  const [error, setError] = useState('');
  const [needs2fa, setNeeds2fa] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [publicLookupEnabled, setPublicLookupEnabled] = useState(false);

  const loginSchema = z.object({
    email: z
      .string()
      .trim()
      .email(fa ? 'لطفاً یک آدرس ایمیل معتبر وارد کنید' : 'Please enter a valid email address'),
    password: z
      .string()
      .min(6, fa ? 'رمز عبور باید حداقل ۶ کاراکتر باشد' : 'Password must be at least 6 characters'),
    rememberMe: z.boolean().optional(),
    totpCode: z.string().optional(),
  });

  type LoginForm = z.infer<typeof loginSchema>;

  useEffect(() => {
    apiFetch<{ anyEnabled: boolean }>('/public/result-check/config', { skipAuth: true })
      .then((res) => setPublicLookupEnabled(Boolean(res?.anyEnabled)))
      .catch(() => {});
  }, []);

  const {
    register,
    handleSubmit,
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
      setError(e.message || (fa ? 'ایمیل یا رمز عبور نادرست است' : 'Invalid email or password'));
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-between bg-gradient-to-b from-surface-muted/70 via-background to-background px-4 py-6 sm:px-6">
      {/* Top minimal utility bar */}
      <header className="flex w-full max-w-5xl items-center justify-end gap-2">
        <Button size="sm" variant="outline" onClick={() => setLang(fa ? 'en' : 'fa')}>
          <Globe className="h-3.5 w-3.5" />
          <span>{fa ? 'EN' : 'فا'}</span>
        </Button>
        <Button size="sm" variant="outline" onClick={toggleTheme} aria-label="Toggle Theme">
          {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        </Button>
      </header>

      {/* Centered Clean Login Card */}
      <main className="my-8 w-full max-w-[420px]">
        <div className="rounded-2xl border border-border bg-surface p-7 shadow-lg sm:p-8">
          <div className="mb-7 flex flex-col items-center text-center">
            <img
              src="/davar-logo.jpg"
              alt="Davar"
              className="mb-3.5 h-14 w-14 rounded-2xl object-cover shadow-sm ring-1 ring-border"
            />
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {fa ? 'ورود به سامانه داور' : 'Sign in to Davar'}
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {fa ? 'سامانه داوری مقالات کنگره سلامت همراه' : 'Academic Peer Review Portal'}
            </p>
          </div>

          {error && (
            <div className="mb-4">
              <Alert tone="error">{error}</Alert>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <FormField label={t.auth.email} required error={errors.email?.message}>
              <Input
                type="email"
                dir="ltr"
                autoComplete="email"
                placeholder="name@example.com"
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
                  placeholder="••••••••"
                  className="pl-3 pr-10"
                  aria-invalid={Boolean(errors.password)}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </FormField>

            {needs2fa && (
              <FormField label={t.auth.totpCode} required>
                <Input type="text" dir="ltr" inputMode="numeric" placeholder="123456" {...register('totpCode')} />
              </FormField>
            )}

            <div className="flex items-center justify-between pt-0.5">
              <Checkbox label={<span className="text-xs">{t.auth.rememberMe}</span>} {...register('rememberMe')} />
              <Link href="/register" className="text-xs font-medium text-primary hover:underline">
                {t.auth.noAccount}
              </Link>
            </div>

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
              <LogIn className="h-4 w-4" />
              <span>{t.auth.loginBtn}</span>
            </Button>

            {publicLookupEnabled && (
              <div className="border-t border-border pt-3 text-center">
                <Link href="/result-check" className="text-xs font-medium text-primary hover:underline">
                  {fa ? 'پیگیری نتیجه داوری مقاله با کد رهگیری' : 'Check Review Result by Tracking Code'}
                </Link>
              </div>
            )}
          </form>
        </div>
      </main>

      <footer className="text-center text-[11px] text-subtle-foreground">
        {fa ? 'نستور لبز — سامانه داوری علمی مقالات' : 'Nestor Labs — Academic Peer Review'}
      </footer>
    </div>
  );
}
