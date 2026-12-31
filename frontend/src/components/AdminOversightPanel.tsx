'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, Copy, Download, ExternalLink, RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/date';
import { labelDecision } from '@/i18n/dictionaries';
import { Badge, Button, Card, CardContent, CardHeader, SearchInput, StatusBadge } from '@/components/ui';

function escCsv(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const content = [headers.join(','), ...rows.map((r) => r.map(escCsv).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminOversightPanel({
  tenantId,
  lang,
  onNotify,
}: {
  tenantId: string;
  lang: 'fa' | 'en';
  onNotify: (msg: string) => void;
}) {
  const fa = lang === 'fa';
  const [subTab, setSubTab] = useState<'reviewers' | 'articles'>('reviewers');
  const [loading, setLoading] = useState(false);
  const [reviewers, setReviewers] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [revSearch, setRevSearch] = useState('');
  const [revFilter, setRevFilter] = useState<'all' | 'never_login' | 'stale_draft' | 'has_pending' | 'has_overdue'>('all');
  const [expandedReviewerId, setExpandedReviewerId] = useState<string | null>(null);
  const [artSearch, setArtSearch] = useState('');
  const [onlyReviewed, setOnlyReviewed] = useState(true);
  const [onlyOutOfScope, setOnlyOutOfScope] = useState(false);

  const load = async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      const [revRes, decRes] = await Promise.all([
        apiFetch<any[]>('/reviews/reviewer-activity', { tenantId }),
        apiFetch<any[]>('/reviews/decision-center', { tenantId }),
      ]);
      setReviewers(Array.isArray(revRes) ? revRes : []);
      setArticles(Array.isArray(decRes) ? decRes : []);
    } catch (e: any) {
      onNotify(e.message || 'Failed to load oversight data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [tenantId]);

  const filteredReviewers = useMemo(() => {
    const q = revSearch.trim().toLowerCase();
    return reviewers.filter((r) => {
      if (revFilter === 'never_login' && !r.neverLoggedIn) return false;
      if (revFilter === 'stale_draft' && (r.staleDraftsCount || 0) === 0) return false;
      if (revFilter === 'has_pending' && (r.pendingCount || 0) === 0) return false;
      if (revFilter === 'has_overdue' && (r.overdueActiveCount || 0) + (r.overduePendingCount || 0) === 0) return false;
      if (!q) return true;
      return (
        (r.name || '').toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.discipline || '').toLowerCase().includes(q) ||
        (r.completedArticles || []).some((a: any) => (a.trackingCode || '').toLowerCase().includes(q) || (a.title || '').toLowerCase().includes(q)) ||
        (r.activeArticles || []).some((a: any) => (a.trackingCode || '').toLowerCase().includes(q) || (a.title || '').toLowerCase().includes(q))
      );
    });
  }, [reviewers, revSearch, revFilter]);

  const filteredArticles = useMemo(() => {
    const q = artSearch.trim().toLowerCase();
    return articles.filter((a) => {
      if (onlyReviewed && (a.reviews || []).length === 0) return false;
      if (onlyOutOfScope && !a.isOutOfScope) return false;
      if (!q) return true;
      const revText = (a.reviews || []).map((r: any) => r.reviewerName || '').join(' ').toLowerCase();
      return (
        (a.trackingCode || '').toLowerCase().includes(q) ||
        (a.titleFa || '').toLowerCase().includes(q) ||
        (a.title || '').toLowerCase().includes(q) ||
        revText.includes(q)
      );
    });
  }, [articles, artSearch, onlyReviewed, onlyOutOfScope]);

  const copyReminder = (r: any) => {
    const activeCodes = (r.activeArticles || []).slice(0, 12).map((a: any) => `${a.trackingCode}${a.isStaleDraft ? ' (پیش‌نویس)' : ''}${a.isOverdue ? ' (تأخیر)' : ''}`);
    const pendingCodes = (r.pendingArticles || []).slice(0, 12).map((a: any) => `${a.trackingCode}${a.isOverdue ? ' (تأخیر)' : ''}`);
    const lines = [
      `با سلام و احترام، جناب/سرکار ${r.name}`,
      'یادآوری دوستانه جهت پیگیری داوری مقالات کنگره سلامت همراه:',
    ];
    if (r.activeCount > 0) {
      lines.push(`• داوری‌های پذیرفته‌شده در انتظار ثبت نهایی (${r.activeCount} مورد): ${activeCodes.join('، ')}${r.activeCount > 12 ? ' و ...' : ''}`);
    }
    if (r.pendingCount > 0) {
      lines.push(`• دعوت‌نامه‌های در انتظار پاسخ (${r.pendingCount} مورد): ${pendingCodes.join('، ')}${r.pendingCount > 12 ? ' و ...' : ''}`);
    }
    if (r.reopenedCount > 0) {
      lines.push(`• داوری‌های بازگشایی‌شده جهت اصلاح (${r.reopenedCount} مورد)`);
    }
    lines.push('لینک ورود به میز کار داوری: https://davar.nestorlabs.ir/reviewer');
    lines.push('سپاس از همراهی ارزشمند شما.');
    const msg = lines.join('\n');
    navigator.clipboard?.writeText(msg).then(
      () => onNotify(fa ? `پیام یادآوری برای «${r.name}» کپی شد` : `Reminder copied for ${r.name}`),
      () => onNotify(fa ? 'خطا در کپی کردن متن' : 'Copy failed'),
    );
  };

  const exportReviewersCsv = () => {
    const rows: unknown[][] = [];
    for (const r of filteredReviewers) {
      const lastLogin = r.lastLoginAt ? r.lastLoginAt.slice(0, 10) : 'NEVER';
      for (const a of r.completedArticles || []) {
        rows.push([r.name, r.email, lastLogin, 'COMPLETED', a.trackingCode, a.title, a.formName, a.isInScope === false ? 'NO' : 'YES', a.rawScore ?? '', a.maxPossibleScore ?? '', a.normalizedScore ?? '', a.recommendation]);
      }
      for (const a of r.activeArticles || []) {
        rows.push([r.name, r.email, lastLogin, a.isReopened ? 'REOPENED' : 'ACTIVE', a.trackingCode, a.title, '', '', '', '', '', a.isStaleDraft ? 'STALE_DRAFT' : '']);
      }
      for (const p of r.pendingArticles || []) {
        rows.push([r.name, r.email, lastLogin, 'PENDING', p.trackingCode, p.title, '', '', '', '', '', p.isOverdue ? 'OVERDUE' : '']);
      }
    }
    downloadCsv(
      `reviewer-articles-report-${filteredReviewers.length}.csv`,
      ['Reviewer', 'Email', 'LastLogin', 'State', 'TrackingCode', 'Title', 'Checklist', 'InScope', 'RawScore', 'MaxScore', 'NormalizedPct', 'Note'],
      rows,
    );
  };

  const exportArticlesScoresCsv = () => {
    const rows: unknown[][] = [];
    for (const a of filteredArticles) {
      for (const rev of a.reviews || []) {
        rows.push([
          a.trackingCode,
          a.titleFa || a.title,
          a.studyType,
          rev.reviewerName || '',
          rev.formName || '',
          rev.isInScope === false ? 'NO' : 'YES',
          rev.rawScore ?? '',
          rev.maxPossibleScore ?? '',
          rev.normalizedScore ?? '',
          rev.recommendation,
          rev.outOfScopeReason || '',
          typeof a.avgNormalizedScore === 'number' ? a.normalizedScoreAvg : '',
        ]);
      }
    }
    downloadCsv(
      `articles-scores-detailed-${filteredArticles.length}.csv`,
      ['TrackingCode', 'Title', 'StudyType', 'Reviewer', 'Checklist', 'InScope', 'RawScore', 'MaxScore', 'NormalizedPct', 'Recommendation', 'OutOfScopeReason', 'ArticleAvgPct'],
      rows,
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-border bg-surface-muted/40 p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('reviewers')}
            className={`rounded-md px-3 py-1.5 font-medium transition-colors ${subTab === 'reviewers' ? 'bg-surface text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {fa ? `داور به داور: عناوین و وضعیت (${reviewers.length})` : `By Reviewer (${reviewers.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('articles')}
            className={`rounded-md px-3 py-1.5 font-medium transition-colors ${subTab === 'articles' ? 'bg-surface text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {fa ? `مقاله به مقاله: نمرات ثبت‌شده` : 'By Article Scores'}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => (subTab === 'reviewers' ? exportReviewersCsv() : exportArticlesScoresCsv())}>
            <Download className="h-3.5 w-3.5" />
            {fa ? 'خروجی CSV' : 'Export CSV'}
          </Button>
          <Button size="sm" variant="outline" loading={loading} onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {fa ? 'بروزرسانی' : 'Refresh'}
          </Button>
        </div>
      </div>

      {subTab === 'reviewers' && (
        <Card>
          <CardHeader className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { k: 'all', l: fa ? `همه (${reviewers.length})` : `All (${reviewers.length})` },
                { k: 'never_login', l: fa ? `هرگز وارد نشده (${reviewers.filter((r) => r.neverLoggedIn).length})` : 'Never Logged In' },
                { k: 'stale_draft', l: fa ? `پیش‌نویس رهاشده (${reviewers.filter((r) => r.staleDraftsCount > 0).length})` : 'Stale Drafts' },
                { k: 'has_pending', l: fa ? `دعوت در انتظار (${reviewers.filter((r) => r.pendingCount > 0).length})` : 'Has Pending' },
                { k: 'has_overdue', l: fa ? `دارای تأخیر (${reviewers.filter((r) => r.overdueActiveCount + r.overduePendingCount > 0).length})` : 'Overdue' },
              ].map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setRevFilter(f.k as any)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${revFilter === f.k ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-surface text-muted-foreground hover:text-foreground'}`}
                >
                  {f.l}
                </button>
              ))}
            </div>
            <SearchInput
              value={revSearch}
              onChange={(e) => setRevSearch(e.target.value)}
              placeholder={fa ? 'جستجوی داور، ایمیل، تخصص یا کد/عنوان مقاله...' : 'Search reviewer, email, or article...'}
            />
          </CardHeader>
          <CardContent className="divide-y divide-border/70 p-0 text-xs">
            {filteredReviewers.map((r) => {
              const isOpen = expandedReviewerId === r.reviewerId;
              return (
                <div key={r.reviewerId}>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-surface-muted/30">
                    <button
                      type="button"
                      onClick={() => setExpandedReviewerId(isOpen ? null : r.reviewerId)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-start"
                    >
                      {isOpen ? <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold text-foreground">
                          <span>{r.name}</span>
                          {r.neverLoggedIn && <Badge tone="danger">{fa ? 'هرگز وارد نشده' : 'Never Logged In'}</Badge>}
                          {r.staleDraftsCount > 0 && <Badge tone="warning">{fa ? `${r.staleDraftsCount} پیش‌نویس رهاشده` : `${r.staleDraftsCount} stale draft`}</Badge>}
                          {r.reopenedCount > 0 && <Badge tone="info">{fa ? `${r.reopenedCount} بازگشایی` : `${r.reopenedCount} reopened`}</Badge>}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span dir="ltr">{r.email}</span>
                          {r.discipline && <span>• {r.discipline}</span>}
                          <span>• {fa ? 'آخرین ورود:' : 'Last login:'} {r.lastLoginAt ? formatDate(r.lastLoginAt, lang) : (fa ? 'ندارد' : 'Never')}</span>
                        </div>
                      </div>
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                      <Badge tone="success">{fa ? `تکمیل: ${r.completedCount}` : `Done: ${r.completedCount}`}</Badge>
                      <Badge tone="info">{fa ? `فعال: ${r.activeCount}` : `Active: ${r.activeCount}`}</Badge>
                      <Badge tone="warning">{fa ? `انتظار: ${r.pendingCount}` : `Pending: ${r.pendingCount}`}</Badge>
                      <Badge tone="neutral">{fa ? `سقف: ${r.maxConcurrent}` : `Cap: ${r.maxConcurrent}`}</Badge>
                      {(r.activeCount > 0 || r.pendingCount > 0 || r.reopenedCount > 0) && (
                        <Button size="xs" variant="outline" onClick={() => copyReminder(r)}>
                          <Copy className="h-3 w-3" />
                          {fa ? 'کپی یادآور' : 'Copy Reminder'}
                        </Button>
                      )}
                      {r.pendingCount > 0 && (
                        <Link href="/assignments">
                          <Button size="xs" variant="ghost">{fa ? 'بازتخصیص' : 'Reassign'}</Button>
                        </Link>
                      )}
                    </div>
                  </div>
                  {isOpen && (
                    <div className="space-y-3 border-t border-border/60 bg-surface-muted/20 px-5 py-3.5">
                      {(r.completedArticles || []).length > 0 && (
                        <div className="space-y-1.5">
                          <div className="font-semibold text-emerald-700 dark:text-emerald-300">{fa ? `تکمیل‌شده (${r.completedArticles.length})` : `Completed (${r.completedArticles.length})`}</div>
                          {r.completedArticles.map((a: any) => (
                            <div key={a.reviewId} className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-200/80 bg-surface px-3 py-2">
                              <div className="min-w-0 flex-1">
                                <span className="ds-code text-primary">{a.trackingCode}</span>{' '}
                                <span dir="auto" className="text-foreground">{a.title}</span>
                                <div className="mt-0.5 text-[11px] text-muted-foreground">{a.formName}</div>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {a.isInScope === false ? (
                                  <Badge tone="danger">{fa ? 'رد (عدم ارتباط)' : 'Out of Scope'}</Badge>
                                ) : (
                                  <Badge tone="success" className="tabular-nums">
                                    {a.rawScore ?? '—'}/{a.maxPossibleScore ?? '—'} | {a.normalizedScore ?? '—'}%
                                  </Badge>
                                )}
                                <StatusBadge status={a.recommendation} label={labelDecision(a.recommendation, lang)} />
                                <Link href={`/articles/${a.articleId}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {(r.activeArticles || []).length > 0 && (
                        <div className="space-y-1.5">
                          <div className="font-semibold text-sky-700 dark:text-sky-300">{fa ? `پذیرفته‌شده / در انتظار ثبت (${r.activeArticles.length})` : `Active (${r.activeArticles.length})`}</div>
                          {r.activeArticles.map((a: any) => (
                            <div key={a.assignmentId} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sky-200/80 bg-surface px-3 py-2">
                              <div className="min-w-0 flex-1">
                                <span className="ds-code text-primary">{a.trackingCode}</span>{' '}
                                <span dir="auto" className="text-foreground">{a.title}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {a.isReopened && <Badge tone="warning">{fa ? 'بازگشایی‌شده' : 'Reopened'}</Badge>}
                                {a.isStaleDraft && <Badge tone="warning">{fa ? 'پیش‌نویس >۳ روز' : 'Stale Draft'}</Badge>}
                                {a.hasDraft && !a.isStaleDraft && <Badge tone="neutral">{fa ? 'دارای پیش‌نویس' : 'Has Draft'}</Badge>}
                                {a.isOverdue && <Badge tone="danger">{fa ? 'گذشته از مهلت' : 'Overdue'}</Badge>}
                                <Link href={`/articles/${a.articleId}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {(r.pendingArticles || []).length > 0 && (
                        <div className="space-y-1.5">
                          <div className="font-semibold text-amber-700 dark:text-amber-300">{fa ? `دعوت‌نامه‌های در انتظار پاسخ (${r.pendingArticles.length})` : `Pending Invitations (${r.pendingArticles.length})`}</div>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {r.pendingArticles.map((p: any) => (
                              <div key={p.invitationId} className="flex items-center justify-between gap-2 rounded border border-amber-200/80 bg-surface px-2.5 py-1.5">
                                <div className="min-w-0">
                                  <span className="ds-code text-primary">{p.trackingCode}</span>{' '}
                                  <span dir="auto" className="line-clamp-1 text-foreground">{p.title}</span>
                                </div>
                                {p.isOverdue && <Badge tone="danger">{fa ? 'تأخیر' : 'Late'}</Badge>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {r.completedCount === 0 && r.activeCount === 0 && r.pendingCount === 0 && (
                        <p className="text-muted-foreground">{fa ? 'مقاله‌ای به این داور تخصیص داده نشده است.' : 'No articles assigned.'}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {filteredReviewers.length === 0 && (
              <p className="p-6 text-center text-muted-foreground">{fa ? 'داوری با این فیلتر یافت نشد.' : 'No reviewers match.'}</p>
            )}
          </CardContent>
        </Card>
      )}

      {subTab === 'articles' && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              className="sm:w-80"
              value={artSearch}
              onChange={(e) => setArtSearch(e.target.value)}
              placeholder={fa ? 'جستجوی کد، عنوان یا نام داور...' : 'Search code, title, or reviewer...'}
            />
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input type="checkbox" checked={onlyReviewed} onChange={(e) => setOnlyReviewed(e.target.checked)} />
                <span>{fa ? 'فقط مقالات دارای داوری ثبت‌شده' : 'Reviewed only'}</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input type="checkbox" checked={onlyOutOfScope} onChange={(e) => setOnlyOutOfScope(e.target.checked)} />
                <span>{fa ? 'فقط خارج از محور' : 'Out of scope only'}</span>
              </label>
              <Badge tone="neutral">{filteredArticles.length}</Badge>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-xs">
              <thead className="border-b border-border bg-surface-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 text-start">{fa ? 'کد' : 'Code'}</th>
                  <th className="px-3 py-2.5 text-start">{fa ? 'عنوان مقاله' : 'Title'}</th>
                  <th className="px-3 py-2.5 text-start">{fa ? 'داوری‌ها و نمرات ثبت‌شده' : 'Submitted Scores'}</th>
                  <th className="px-3 py-2.5 text-center">{fa ? 'میانگین نرمال' : 'Avg %'}</th>
                  <th className="px-3 py-2.5 text-center">{fa ? 'اختلاف' : 'Spread'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredArticles.map((a) => (
                  <tr key={a.id} className="hover:bg-surface-muted/20">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Link href={`/articles/${a.id}`} target="_blank" rel="noopener noreferrer" className="ds-code font-medium text-primary hover:underline">
                        {a.trackingCode}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 max-w-xs">
                      <div dir="auto" className="line-clamp-2 break-words font-medium text-foreground">{a.titleFa || a.title}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                        <span>{a.studyType}</span>
                        {a.isOutOfScope && <Badge tone="danger">{fa ? 'خارج از محور' : 'Out of Scope'}</Badge>}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {(a.reviews || []).map((rev: any) => (
                          <span
                            key={rev.id}
                            title={rev.outOfScopeReason || rev.formName || ''}
                            className={`inline-flex flex-wrap items-center gap-1 rounded border px-2 py-0.5 text-[11px] ${
                              rev.isInScope === false
                                ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
                            }`}
                          >
                            <strong>{rev.reviewerName || (fa ? 'داور' : 'Reviewer')}:</strong>
                            {rev.isInScope === false
                              ? (fa ? 'رد (عدم ارتباط)' : 'Out of Scope')
                              : `${rev.rawScore ?? '—'}/${rev.maxPossibleScore ?? '—'} (${rev.normalizedScore ?? '—'}%)`}
                          </span>
                        ))}
                        {(a.reviews || []).length === 0 && <span className="text-muted-foreground">—</span>}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-center font-semibold tabular-nums text-primary">
                      {typeof a.avgNormalizedScore === 'number' ? `${a.normalizedScoreAvg}%` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-center tabular-nums">
                      {(a.stats?.disagreement || 0) >= 15
                        ? <Badge tone="warning">{a.stats.disagreement}</Badge>
                        : <span className="text-muted-foreground">{a.stats?.disagreement ?? 0}</span>}
                    </td>
                  </tr>
                ))}
                {filteredArticles.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-muted-foreground">{fa ? 'موردی یافت نشد.' : 'No articles found.'}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
