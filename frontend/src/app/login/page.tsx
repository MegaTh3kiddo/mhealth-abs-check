'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiFetch, setStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Button, Card, CardContent, CardHeader, Input } from '@/components/ui';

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
  const { t, refreshMe } = useAuth();
  const router = useRouter();
  const [needs2fa, setNeeds2fa] = useState(false);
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <Card className="w-full max-w-md">
        <CardHeader>
          <h1 className="text-lg font-bold">{t.auth.loginTitle}</h1>
          <p className="text-xs text-slate-500">{t.appName}</p>
        </CardHeader>
        <CardContent>
          {error && <div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.auth.email}</label>
              <Input type="email" dir="ltr" {...register('email')} />
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t.auth.password}</label>
              <Input type="password" dir="ltr" {...register('password')} />
              {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
            </div>

            {needs2fa && (
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.auth.totpCode}</label>
                <Input type="text" dir="ltr" placeholder="123456" {...register('totpCode')} />
              </div>
            )}

            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" {...register('rememberMe')} />
              <span>{t.auth.rememberMe}</span>
            </label>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? t.common.loading : t.auth.loginBtn}
            </Button>
          </form>

          <div className="mt-4 text-center text-xs">
            <Link href="/register" className="text-teal-700 hover:underline dark:text-teal-400">
              {t.auth.noAccount}
            </Link>
          </div>

          {process.env.NODE_ENV !== 'production' && (
            <div className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
              <p className="mb-2 text-[11px] font-semibold text-slate-500">{t.auth.devQuickLogin}</p>
              <div className="flex flex-wrap gap-1.5">
                {DEV_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setValue('email', acc.email);
                      setValue('password', 'PeerReview@2026!');
                    }}
                    className="rounded border border-slate-200 px-2 py-1 text-[11px] hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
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
  );
}
