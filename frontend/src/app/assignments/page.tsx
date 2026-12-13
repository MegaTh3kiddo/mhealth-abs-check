'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import { Badge, Button, Card, CardContent, CardHeader, Input } from '@/components/ui';

export default function AssignmentsPage() {
  const { activeTenantId, lang, hasPermission } = useAuth();
  const [matrix, setMatrix] = useState<{ articles: any[]; reviewers: any[] }>({ articles: [], reviewers: [] });
  const [selectedArticles, setSelectedArticles] = useState<string[]>([]);
  const [selectedReviewers, setSelectedReviewers] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    if (!activeTenantId || !hasPermission('review:invite')) return;
    try {
      const data = await apiFetch<{ articles: any[]; reviewers: any[] }>('/reviews/assignment-matrix', {
        tenantId: activeTenantId,
      });
      setMatrix(data);
    } catch (e: any) {
      setErr(e.message || 'Failed to load assignment matrix');
    }
  };

  useEffect(() => {
    void load();
  }, [activeTenantId]);

  const toggle = (list: string[], setList: (v: string[]) => void, id: string) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleBulkAssign = async () => {
    setErr('');
    setMsg('');
    try {
      const res = await apiFetch<any>('/reviews/assignments/bulk', {
        method: 'POST',
        body: JSON.stringify({
          articleIds: selectedArticles,
          reviewerIds: selectedReviewers,
          dueDate: new Date(dueDate).toISOString(),
        }),
      });
      setMsg(
        lang === 'fa'
          ? `${res.total} تخصیص داور با موفقیت ثبت و دعوت‌نامه ارسال شد.`
          : `Processed ${res.total} reviewer assignments and sent invitations.`,
      );
      setSelectedArticles([]);
      setSelectedReviewers([]);
      await load();
    } catch (e: any) {
      setErr(e.message || 'Bulk assignment failed');
    }
  };

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{err}</div>}

      {/* Bulk Assignment Controls */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-bold">
              {lang === 'fa' ? 'تخصیص داوران و ماتریس بار کاری' : 'Reviewer Assignment & Workload Matrix'}
            </h1>
            <p className="text-xs text-slate-500">
              {lang === 'fa'
                ? 'مقالات و داوران مورد نظر را انتخاب کرده و دعوت‌نامه داوری را به‌صورت تکی یا گروهی ارسال کنید.'
                : 'Select one or more manuscripts and reviewers to send invitations with balanced workload.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold">{lang === 'fa' ? 'مهلت داوری:' : 'Due Date:'}</span>
            <Input type="date" className="w-40" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            <Button
              disabled={!selectedArticles.length || !selectedReviewers.length}
              onClick={() => void handleBulkAssign()}
            >
              {lang === 'fa'
                ? `تخصیص (${selectedArticles.length} مقاله × ${selectedReviewers.length} داور)`
                : `Assign (${selectedArticles.length} articles × ${selectedReviewers.length} reviewers)`}
            </Button>
          </div>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 cols: Articles & Assigned Judges */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="text-sm font-bold">
              {lang === 'fa' ? `فهرست مقالات (${matrix.articles.length})` : `Manuscripts (${matrix.articles.length})`}
            </h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {matrix.articles.map((a) => {
              const assignments = a.reviewRounds?.[0]?.assignments || [];
              return (
                <div
                  key={a.id}
                  className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2 font-bold">
                      <input
                        type="checkbox"
                        checked={selectedArticles.includes(a.id)}
                        onChange={() => toggle(selectedArticles, setSelectedArticles, a.id)}
                      />
                      <Link href={`/articles/${a.id}`} className="text-teal-700 hover:underline dark:text-teal-400">
                        <span dir="ltr" className="font-mono">{a.trackingCode}</span> — {a.title}
                      </Link>
                    </label>
                    <Badge tone="info">{labelStatus(a.status, lang)}</Badge>
                  </div>

                  {assignments.length > 0 ? (
                    <div className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                      {assignments.map((as: any) => (
                        <div key={as.id} className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            {lang === 'fa' ? 'داور:' : 'Judge:'}{' '}
                            <strong>{as.reviewer.firstName} {as.reviewer.lastName}</strong> •{' '}
                            {lang === 'fa' ? 'مهلت:' : 'Due:'} {formatDate(as.dueDate, lang)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Badge tone={as.review ? 'success' : 'warning'}>
                              {as.review
                                ? (lang === 'fa' ? 'داوری ثبت شد' : 'Completed')
                                : (lang === 'fa' ? 'در انتظار داوری' : 'Pending')}
                            </Badge>
                            {!as.review && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={async () => {
                                    await apiFetch(`/reviews/assignments/${as.id}/remind`, { method: 'POST' });
                                    setMsg(lang === 'fa' ? 'یادآوری برای داور ارسال شد.' : 'Reminder sent to reviewer.');
                                  }}
                                >
                                  {lang === 'fa' ? 'یادآوری' : 'Remind'}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={async () => {
                                    const nextDue = new Date(new Date(as.dueDate).getTime() + 7 * 86400000).toISOString();
                                    await apiFetch(`/reviews/assignments/${as.id}/extend`, {
                                      method: 'POST',
                                      body: JSON.stringify({ dueDate: nextDue }),
                                    });
                                    setMsg(lang === 'fa' ? 'مهلت داوری ۷ روز تمدید شد.' : 'Due date extended by 7 days.');
                                    await load();
                                  }}
                                >
                                  {lang === 'fa' ? '+۷ روز تمدید' : '+7d Extend'}
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-2 text-[11px] text-slate-400">
                      {lang === 'fa' ? 'هنوز داوری برای این مقاله تخصیص داده نشده است.' : 'No reviewers assigned yet.'}
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Right col: Reviewers & Workload */}
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">
              {lang === 'fa' ? `داوران و ظرفیت کاری (${matrix.reviewers.length})` : `Reviewers & Workload (${matrix.reviewers.length})`}
            </h2>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {matrix.reviewers.map((r) => {
              const full = r.activeWorkload >= r.maxConcurrent;
              return (
                <label
                  key={r.id}
                  className="flex cursor-pointer items-start justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40"
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={selectedReviewers.includes(r.id)}
                      onChange={() => toggle(selectedReviewers, setSelectedReviewers, r.id)}
                    />
                    <div>
                      <div className="font-bold">{r.firstName} {r.lastName}</div>
                      <div className="text-[11px] text-slate-500">{r.discipline || r.email}</div>
                    </div>
                  </div>
                  <Badge tone={full ? 'danger' : 'success'}>
                    {r.activeWorkload} / {r.maxConcurrent}
                  </Badge>
                </label>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
