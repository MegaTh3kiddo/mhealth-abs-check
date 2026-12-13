'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { labelDecision } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Badge, Button, Card, CardContent, CardHeader, Input, Select } from '@/components/ui';

export default function DecisionCenterPage() {
  const { activeTenantId, hasPermission, lang } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [studyFilter, setStudyFilter] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('');
  const [minScore, setMinScore] = useState('');
  const [sortBy, setSortBy] = useState<'normalized' | 'raw' | 'disagreement'>('normalized');
  const [bulkDecision, setBulkDecision] = useState('ACCEPT_ORAL');
  const [bulkRationale, setBulkRationale] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    if (!activeTenantId || !hasPermission('article:view_all')) return;
    try {
      const data = await apiFetch<any[]>('/reviews/decision-center', { tenantId: activeTenantId });
      setRows(data);
    } catch (e: any) {
      setErr(e.message || 'Failed to load decision center');
    }
  };

  useEffect(() => {
    void load();
  }, [activeTenantId]);

  const filtered = useMemo(() => {
    return rows
      .filter((r) => (!studyFilter || r.studyType === studyFilter))
      .filter((r) => (!decisionFilter || r.committeeDecision === decisionFilter))
      .filter((r) => (!minScore || r.normalizedScoreAvg >= Number(minScore)))
      .sort((a, b) => {
        if (sortBy === 'raw') return b.rawScoreAvg - a.rawScoreAvg;
        if (sortBy === 'disagreement') return (b.stats?.disagreement || 0) - (a.stats?.disagreement || 0);
        return b.normalizedScoreAvg - a.normalizedScoreAvg;
      });
  }, [rows, studyFilter, decisionFilter, minScore, sortBy]);

  return (
    <div className="space-y-4">
      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{err}</div>}

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-bold">
              {lang === 'fa' ? 'مرکز رتبه‌بندی و تصمیم‌گیری کمیته علمی' : 'Scientific Committee Decision & Ranking Center'}
            </h1>
            <p className="text-xs text-slate-500">
              {lang === 'fa'
                ? 'رتبه‌بندی صرفاً مشورتی است؛ تصمیم نهایی باید توسط عضو مجاز ثبت شود.'
                : 'Rankings are advisory only; final decisions require authorized human confirmation.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input className="w-36" type="number" placeholder="Min Norm Score" value={minScore} onChange={(e) => setMinScore(e.target.value)} />
            <Select className="w-44" value={studyFilter} onChange={(e) => setStudyFilter(e.target.value)}>
              <option value="">All Study Types</option>
              <option value="Original Article">Original Article</option>
              <option value="Systematic Review">Systematic Review</option>
              <option value="Meta-Analysis">Meta-Analysis</option>
              <option value="Scoping Review">Scoping Review</option>
            </Select>
            <Select className="w-44" value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)}>
              <option value="">{lang === 'fa' ? 'همه تصمیم‌ها' : 'All Decisions'}</option>
              <option value="PENDING_COMMITTEE">{labelDecision('PENDING_COMMITTEE', lang)}</option>
              <option value="ACCEPT_ORAL">{labelDecision('ACCEPT_ORAL', lang)}</option>
              <option value="ACCEPT_POSTER">{labelDecision('ACCEPT_POSTER', lang)}</option>
              <option value="ACCEPT_WITH_REVISION">{labelDecision('ACCEPT_WITH_REVISION', lang)}</option>
              <option value="REJECT">{labelDecision('REJECT', lang)}</option>
            </Select>
            <Select className="w-44" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)}>
              <option value="normalized">{lang === 'fa' ? 'مرتب‌سازی: نمره نرمال (۱۰۰)' : 'Sort: Normalized (100)'}</option>
              <option value="raw">{lang === 'fa' ? 'مرتب‌سازی: نمره خام' : 'Sort: Raw Score'}</option>
              <option value="disagreement">{lang === 'fa' ? 'مرتب‌سازی: اختلاف نظر' : 'Sort: Disagreement'}</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2 text-start">{lang === 'fa' ? 'انتخاب' : 'Sel'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'کد رهگیری' : 'Tracking ID'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'عنوان مقاله' : 'Title'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'نوع مطالعه' : 'Study Type'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'داوری‌ها' : 'Reviews'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'میانگین خام' : 'Raw Avg'}</th>
                <th className="py-2 text-start">Normalized / 100</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'اختلاف نظر' : 'Disagreement'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'تصمیم نهایی' : 'Decision'}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(r.id)}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id],
                        )
                      }
                    />
                  </td>
                  <td className="py-2 font-mono">
                    <Link href={`/articles/${r.id}`} className="text-teal-700 hover:underline dark:text-teal-400">
                      {r.trackingCode}
                    </Link>
                  </td>
                  <td className="py-2 font-medium">{r.titleFa || r.title}</td>
                  <td className="py-2">{r.studyType}</td>
                  <td className="py-2">{r.completedReviewsCount} / {r.assignedReviewersCount}</td>
                  <td className="py-2 font-mono">{r.rawScoreAvg}</td>
                  <td className="py-2 font-mono font-bold text-teal-700 dark:text-teal-400">{r.normalizedScoreAvg}</td>
                  <td className="py-2 font-mono">{r.stats?.disagreement ?? 0}</td>
                  <td className="py-2">
                    <Badge tone={r.committeeDecision.startsWith('ACCEPT') ? 'success' : r.committeeDecision === 'REJECT' ? 'danger' : 'info'}>
                      {labelDecision(r.committeeDecision, lang)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {hasPermission('article:decide') && selectedIds.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">
              {lang === 'fa'
                ? `ثبت تصمیم گروهی کمیته علمی (${selectedIds.length} مقاله انتخاب‌شده)`
                : `Bulk Scientific Committee Decision (${selectedIds.length} selected)`}
            </h2>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Select className="w-56" value={bulkDecision} onChange={(e) => setBulkDecision(e.target.value)}>
              <option value="ACCEPT_ORAL">{labelDecision('ACCEPT_ORAL', lang)}</option>
              <option value="ACCEPT_POSTER">{labelDecision('ACCEPT_POSTER', lang)}</option>
              <option value="ACCEPT_WITH_REVISION">{labelDecision('ACCEPT_WITH_REVISION', lang)}</option>
              <option value="REJECT">{labelDecision('REJECT', lang)}</option>
              <option value="PENDING_COMMITTEE">{labelDecision('PENDING_COMMITTEE', lang)}</option>
            </Select>
            <Input
              className="w-72"
              placeholder={lang === 'fa' ? 'توضیحات کمیته علمی...' : 'Committee rationale...'}
              value={bulkRationale}
              onChange={(e) => setBulkRationale(e.target.value)}
            />
            <Button
              onClick={async () => {
                if (!window.confirm(lang === 'fa' ? `آیا تصمیم ${labelDecision(bulkDecision, 'fa')} برای ${selectedIds.length} مقاله تایید می‌شود؟` : `Confirm ${bulkDecision} for ${selectedIds.length} articles?`)) return;
                await apiFetch('/reviews/decision-center/bulk-decision', {
                  method: 'POST',
                  body: JSON.stringify({
                    articleIds: selectedIds,
                    decision: bulkDecision,
                    rationale: bulkRationale || 'Scientific committee bulk decision',
                  }),
                });
                setMsg(lang === 'fa' ? `تصمیم برای ${selectedIds.length} مقاله ثبت شد` : `Recorded ${bulkDecision} for ${selectedIds.length} articles`);
                setSelectedIds([]);
                await load();
              }}
            >
              {lang === 'fa' ? 'تایید و ثبت تصمیم گروهی' : 'Confirm Bulk Decision'}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
