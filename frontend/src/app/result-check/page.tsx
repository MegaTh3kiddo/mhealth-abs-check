'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, FileSearch, Globe, Lock, Moon, Search, Sun } from 'lucide-react';
import { labelDecision, labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  KeyValueList,
  StatusBadge,
} from '@/design-system';

export default function PublicResultCheckPage() {
  const { lang, setLang, theme, toggleTheme } = useAuth();
  const fa = lang === 'fa';

  const [configLoading, setConfigLoading] = useState(true);
  const [anyEnabled, setAnyEnabled] = useState(false);
  const [trackingCode, setTrackingCode] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    apiFetch<{ anyEnabled: boolean }>('/public/result-check/config', { skipAuth: true })
      .then((res) => setAnyEnabled(Boolean(res?.anyEnabled)))
      .catch(() => setAnyEnabled(false))
      .finally(() => setConfigLoading(false));
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setResult(null);
    if (!trackingCode.trim() || !email.trim()) {
      setErr(fa ? 'لطفاً کد رهگیری مقاله و ایمیل نویسنده را وارد کنید.' : 'Please enter both tracking code and author email.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<any>('/public/result-check', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ trackingCode: trackingCode.trim(), email: email.trim() }),
      });
      setResult(res);
    } catch (e: any) {
      setErr(e?.message || (fa ? 'مقاله‌ای با این مشخصات یافت نشد.' : 'No matching article found.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-background px-4 py-6 sm:px-8">
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between">
        <Link href="/login" className="flex items-center gap-2.5">
          <img src="/davar-logo.jpg" alt="Davar Logo" className="h-8 w-8 rounded-lg object-cover" />
          <div className="leading-tight">
            <div className="text-sm font-bold text-foreground">
              {fa ? 'داور | استعلام نتیجه داوری مقاله' : 'Davar | Final Result Check'}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {fa ? 'مشاهده وضعیت و نتیجه نهایی داوری توسط نویسندگان' : 'Read-only final decision lookup for authors'}
            </div>
          </div>
        </Link>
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

      {/* Main Content */}
      <main className="mx-auto my-8 w-full max-w-2xl space-y-5">
        {configLoading ? (
          <Card>
            <CardContent className="py-10 text-center text-xs text-muted-foreground">
              {fa ? 'در حال بررسی وضعیت سرویس استعلام...' : 'Checking lookup availability...'}
            </CardContent>
          </Card>
        ) : !anyEnabled ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-muted-foreground">
                <Lock className="h-6 w-6" />
              </div>
              <h1 className="text-base font-bold text-foreground">
                {fa ? 'استعلام عمومی نتیجه داوری در حال حاضر غیرفعال است' : 'Public Result Lookup Is Currently Disabled'}
              </h1>
              <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                {fa
                  ? 'امکان مشاهده نتیجه داوری با کد مقاله و ایمیل پس از اعلام رسمی نتایج توسط مدیر کل سامانه فعال خواهد شد.'
                  : 'Checking results via tracking code and email will become available once enabled by the conference administrator.'}
              </p>
              <Link href="/login">
                <Button size="sm" variant="outline">
                  <ArrowRight className="h-3.5 w-3.5" />
                  {fa ? 'بازگشت به صفحه ورود' : 'Back to Sign In'}
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <FileSearch className="h-4 w-4 text-primary" />
                  <CardTitle>{fa ? 'مشاهده نتیجه داوری نهایی مقاله' : 'Check Final Peer-Review Result'}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleLookup} className="space-y-4">
                  <p className="text-xs text-muted-foreground">
                    {fa
                      ? 'برای مشاهده وضعیت و نتیجه نهایی داوری، کد رهگیری مقاله و ایمیل نویسنده (ثبت‌شده هنگام ارسال مقاله) را وارد کنید.'
                      : 'Enter your article tracking code and the author email registered during submission to view the read-only final decision.'}
                  </p>
                  {err && <Alert tone="error">{err}</Alert>}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FormField label={fa ? 'کد رهگیری مقاله' : 'Article Tracking Code'} required>
                      <Input
                        dir="ltr"
                        placeholder="e.g. 10004000036"
                        value={trackingCode}
                        onChange={(e) => setTrackingCode(e.target.value)}
                      />
                    </FormField>
                    <FormField label={fa ? 'ایمیل نویسنده' : 'Author Email'} required>
                      <Input
                        type="email"
                        dir="ltr"
                        placeholder="author@university.edu"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </FormField>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Link href="/login" className="text-xs text-primary hover:underline">
                      {fa ? 'ورود به حساب کاربری' : 'Sign in to account'}
                    </Link>
                    <Button type="submit" loading={submitting}>
                      <Search className="h-4 w-4" />
                      {fa ? 'استعلام نتیجه داوری' : 'Check Result'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {result && (
              <Card className="border-primary/40">
                <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-muted-foreground">
                      {fa ? result.edition?.nameFa || result.edition?.name : result.edition?.name}
                    </div>
                    <CardTitle className="mt-0.5 text-base" dir="auto">
                      {fa ? result.titleFa || result.title : result.title}
                    </CardTitle>
                  </div>
                  <StatusBadge status={result.status} label={labelStatus(result.status, lang)} />
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <KeyValueList
                    columns={2}
                    items={[
                      { label: fa ? 'کد رهگیری' : 'Tracking Code', value: <span className="ds-code">{result.trackingCode}</span>, dir: 'ltr' },
                      { label: fa ? 'نوع مطالعه' : 'Study Type', value: result.articleType || '—' },
                      { label: fa ? 'محور تخصصی' : 'Track / Category', value: result.categoryName || '—' },
                      { label: fa ? 'آخرین بروزرسانی' : 'Last Updated', value: formatDate(result.updatedAt, lang) },
                    ]}
                  />

                  <div className="rounded-lg border border-border bg-surface-muted/35 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-bold text-foreground">
                        <CheckCircle2 className="h-4 w-4 text-primary" />
                        {fa ? 'نتیجه نهایی کمیته علمی' : 'Final Scientific Committee Decision'}
                      </span>
                      {result.finalDecision ? (
                        <Badge tone={result.finalDecision === 'REJECT' ? 'danger' : result.finalDecision.includes('ACCEPT') ? 'success' : 'warning'}>
                          {labelDecision(result.finalDecision, lang)}
                        </Badge>
                      ) : (
                        <Badge tone="info">{fa ? 'در دست بررسی / هنوز نهایی نشده' : 'Under Evaluation / Not Finalized Yet'}</Badge>
                      )}
                    </div>
                    {result.decisionRationale && (
                      <p className="leading-relaxed text-foreground">
                        <strong>{fa ? 'توضیحات کمیته علمی: ' : 'Committee Rationale: '}</strong>
                        {result.decisionRationale}
                      </p>
                    )}
                    {result.decidedAt && (
                      <div className="text-[11px] text-muted-foreground">
                        {fa ? 'تاریخ ثبت تصمیم: ' : 'Decided at: '}
                        {formatDate(result.decidedAt, lang)}
                      </div>
                    )}
                  </div>

                  {result.reviewerFeedback?.length > 0 && (
                    <div className="space-y-2">
                      <div className="font-bold text-foreground">
                        {fa ? 'نظرات قابل مشاهده داوران برای نویسنده' : 'Reviewer Feedback for Author'}
                      </div>
                      <div className="space-y-2">
                        {result.reviewerFeedback.map((fb: any, idx: number) => (
                          <div key={idx} className="rounded-lg border border-border bg-surface p-3 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-foreground">{fb.reviewerLabel}</span>
                              {fb.recommendation && (
                                <Badge tone="neutral">{labelDecision(fb.recommendation, lang)}</Badge>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap leading-relaxed text-muted-foreground">{fb.commentsForAuthor}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </main>

      <footer className="text-center text-xs text-subtle-foreground">
        {fa ? 'سامانه هوشمند داوری علمی داور (Davar) — طراحی‌شده توسط تیم نستور لبز (Designed by the Nestor Labs team.)' : 'Davar Academic Peer Review — Designed by the Nestor Labs team.'}
      </footer>
    </div>
  );
}
