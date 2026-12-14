'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Globe, Moon, ShieldCheck, Sun } from 'lucide-react';
import { apiFetch, setStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Checkbox, FormField, Input } from '@/design-system';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  rememberMe: z.boolean().optional(),
  totpCode: z.string().optional(),
});

type LoginForm = z.infer<typeof loginSchema>;

const DEV_ACCOUNTS = [
  { label: 'Super Admin', email: 'superadmin@peerreview.local' },
  { label: 'Tenant Admin', email: 'admin@peerreview.local' },
  { label: 'Editor-in-Chief', email: 'eic@peerreview.local' },
  { label: 'Associate Editor', email: 'editor@peerreview.local' },
  { label: 'Technical Editor', email: 'tech@peerreview.local' },
  { label: 'Reviewer', email: 'reviewer@peerreview.local' },
  { label: 'Translator', email: 'translator@peerreview.local' },
  { label: 'Author', email: 'author@peerreview.local' },
];

export default function LoginPage() {
  const { t, lang, setLang, theme, toggleTheme, refreshMe } = useAuth();
  const router = useRouter();
  const fa = lang === 'fa';

  const [needs2fa, setNeeds2fa] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { rememberMe: true },
  });

  const onSubmit = async (data: LoginForm) => {
    setError('');
    try {
      const res = await apiFetch<any>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(data),
      });
      if (res.requiresTwoFactor) {
        setNeeds2fa(true);
        return;
      }
      setStoredTokens(res.accessToken, res.refreshToken);
      await refreshMe();
      router.push('/');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-background p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            P
          </span>
          <span className="text-sm font-bold text-foreground">
            {fa ? 'سامانه جامع داوری علمی' : 'Scientific PeerReview'}
          </span>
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
      </div>

      <div className="mx-auto my-8 w-full max-w-md">
        <Card className="shadow-md">
          <CardHeader className="flex-col items-start gap-1">
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="h-4 w-4" />
              <span className="text-xs font-semibold">{fa ? 'احراز هویت امن' : 'Secure Academic Sign-In'}</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">{t.auth.loginTitle}</h1>
            <p className="text-xs text-muted-foreground">{t.appName}</p>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && <Alert tone="error">{error}</Alert>}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <FormField label={t.auth.email} required error={errors.email?.message}>
                <Input type="email" dir="ltr" autoComplete="email" error={Boolean(errors.email)} {...register('email')} />
              </FormField>

              <FormField label={t.auth.password} required error={errors.password?.message}>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="current-password"
                    className="pe-10"
                    error={Boolean(errors.password)}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-subtle-foreground hover:text-foreground"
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

              <Checkbox label={<span className="text-xs">{t.auth.rememberMe}</span>} {...register('rememberMe')} />

              <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                {t.auth.loginBtn}
              </Button>
            </form>

            <div className="text-center text-xs">
              <Link href="/register" className="font-medium text-primary hover:underline">
                {t.auth.noAccount}
              </Link>
            </div>

            {process.env.NODE_ENV !== 'production' && (
              <div className="border-t border-border pt-4">
                <p className="mb-2 text-xs font-medium text-muted-foreground">{t.auth.devQuickLogin}</p>
                <div className="flex flex-wrap gap-1.5">
                  {DEV_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setValue('email', acc.email);
                        setValue('password', 'PeerReview@2026!');
                      }}
                      className="rounded-md border border-border bg-surface-muted/50 px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary hover:bg-primary-soft"
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <footer className="text-center text-xs text-subtle-foreground">
        {fa ? 'سامانه جامع مدیریت همایش‌ها و داوری علمی' : 'Academic Peer Review & Conference Management Platform'}
      </footer>
    </div>
  );
}
