'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Globe, Moon, Sun, UserPlus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Alert, Button, Card, CardContent, CardHeader, CardTitle, FormField, Input } from '@/design-system';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  university: z.string().optional(),
  orcid: z.string().optional(),
});

type RegForm = z.infer<typeof schema>;

export default function RegisterPage() {
  const { t, lang, setLang, theme, toggleTheme } = useAuth();
  const fa = lang === 'fa';
  const router = useRouter();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegForm>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: RegForm) => {
    setError('');
    try {
      const res = await apiFetch<any>('/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(data),
      });
      setSuccess(res.message || 'Registered successfully.');
      setTimeout(() => router.push('/login'), 1500);
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-background p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/davar-logo.jpg" alt="Davar Logo" className="h-8 w-8 rounded-md" />
          <span className="text-sm font-bold text-foreground">
            {fa ? 'داور | سامانه هوشمند داوری علمی' : 'Davar | Academic Peer Review'}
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
              <UserPlus className="h-4 w-4" />
              <span className="text-xs font-semibold">{fa ? 'حساب پژوهشی جدید' : 'New Researcher Account'}</span>
            </div>
            <CardTitle className="text-lg">{t.auth.registerTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && <Alert tone="error">{error}</Alert>}
            {success && <Alert tone="success">{success}</Alert>}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label={t.auth.firstName} required error={errors.firstName?.message}>
                  <Input error={Boolean(errors.firstName)} {...register('firstName')} />
                </FormField>
                <FormField label={t.auth.lastName} required error={errors.lastName?.message}>
                  <Input error={Boolean(errors.lastName)} {...register('lastName')} />
                </FormField>
              </div>
              <FormField label={t.auth.email} required error={errors.email?.message}>
                <Input type="email" dir="ltr" error={Boolean(errors.email)} {...register('email')} />
              </FormField>
              <FormField label={t.auth.password} required error={errors.password?.message}>
                <Input type="password" dir="ltr" error={Boolean(errors.password)} {...register('password')} />
              </FormField>
              <FormField label={t.auth.university}>
                <Input {...register('university')} />
              </FormField>
              <FormField label={t.auth.orcid}>
                <Input dir="ltr" placeholder="0000-0000-0000-0000" {...register('orcid')} />
              </FormField>
              <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                {t.auth.registerBtn}
              </Button>
            </form>

            <div className="text-center text-xs">
              <Link href="/login" className="font-medium text-primary hover:underline">
                {t.auth.hasAccount}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <footer className="text-center text-xs text-subtle-foreground">
        {fa ? 'سامانه هوشمند داوری علمی داور (Davar) — طراحی‌شده توسط تیم نستور لبز (Designed by the Nestor Labs team.)' : 'Davar Academic Peer Review — Designed by the Nestor Labs team.'}
      </footer>
    </div>
  );
}
