'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Button, Card, CardContent, CardHeader, Input } from '@/components/ui';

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
  const { t } = useAuth();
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <Card className="w-full max-w-md">
        <CardHeader>
          <h1 className="text-lg font-bold">{t.auth.registerTitle}</h1>
        </CardHeader>
        <CardContent>
          {error && <div className="mb-3 rounded bg-rose-50 p-2.5 text-xs text-rose-700">{error}</div>}
          {success && <div className="mb-3 rounded bg-emerald-50 p-2.5 text-xs text-emerald-700">{success}</div>}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.auth.firstName}</label>
                <Input {...register('firstName')} />
                {errors.firstName && <p className="text-xs text-rose-600">{errors.firstName.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.auth.lastName}</label>
                <Input {...register('lastName')} />
                {errors.lastName && <p className="text-xs text-rose-600">{errors.lastName.message}</p>}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.auth.email}</label>
              <Input type="email" dir="ltr" {...register('email')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.auth.password}</label>
              <Input type="password" dir="ltr" {...register('password')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.auth.university}</label>
              <Input {...register('university')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.auth.orcid}</label>
              <Input dir="ltr" placeholder="0000-0000-0000-0000" {...register('orcid')} />
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {t.auth.registerBtn}
            </Button>
          </form>
          <div className="mt-4 text-center text-xs">
            <Link href="/login" className="text-teal-700 hover:underline">
              {t.auth.hasAccount}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
