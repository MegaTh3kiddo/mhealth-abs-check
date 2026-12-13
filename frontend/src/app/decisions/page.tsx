'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, ExternalLink, FileText, Scale } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { labelDecision } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmationDialog,
  DataColumn,
  DataTable,
  Input,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
  useToast,
} from '@/design-system';

export default function DecisionCenterPage() {
  const { activeTenantId, hasPermission, lang } = useAuth();
  const fa = lang === 'fa';
  const { toast } = useToast();

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [studyFilter, setStudyFilter] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('');
  const [minScore, setMinScore] = useState('');
  const [sortBy, setSortBy] = useState<'normalized' | 'raw' | 'disagreement'>('normalized');
  const [bulkDecision, setBulkDecision] = useState('ACCEPT_ORAL');
  const [bulkRationale, setBulkRationale] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submittingBulk, setSubmittingBulk] = useState(false);

  const load = async () => {
    if (!activeTenantId || !hasPermission('article:view_all')) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<any[]>('/reviews/decision-center', { tenantId: activeTenantId });
      setRows(data);
    } catch (e: any) {
      setError(e.message || 'Failed to load decision center');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [activeTenantId]);

  const filtered = useMemo(() => {
    return rows
      .filter((r) => !studyFilter || r.studyType === studyFilter)
      .filter((r) => !decisionFilter || r.committeeDecision === decisionFilter)
      .filter((r) => !minScore || r.normalizedScoreAvg >= Number(minScore))
      .sort((a, b) => {
        if (sortBy === 'raw') return b.rawScoreAvg - a.rawScoreAvg;
        if (sortBy === 'disagreement') return (b.stats?.disagreement || 0) - (a.stats?.disagreement || 0);
        return b.normalizedScoreAvg - a.normalizedScoreAvg;
      });
  }, [rows, studyFilter, decisionFilter, minScore, sortBy]);

  const summary = useMemo(() => {
    const pending = rows.filter((r) => r.committeeDecision === 'PENDING_COMMITTEE').length;
    const accepted = rows.filter((r) => r.committeeDecision.startsWith('ACCEPT')).length;
    const highDisagreement = rows.filter((r) => (r.stats?.disagreement || 0) >= 15).length;
    return { total: rows.length, pending, accepted, highDisagreement };
  }, [rows]);

  const columns: DataColumn<any>[] = [
    {
      key: 'trackingCode',
      header: fa ? 'کد رهگیری' : 'Tracking ID',
      sortable: true,
      sortValue: (r) => r.trackingCode,
      render: (r) => (
        <Link href={`/articles/${r.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 ds-code font-medium text-primary hover:underline">
          <span>{r.trackingCode}</span>
          <ExternalLink className="h-3 w-3" />
        </Link>
      ),
    },
    {
      key: 'title',
      header: fa ? 'عنوان مقاله' : 'Title',
      sortable: true,
      sortValue: (r) => r.titleFa || r.title || '',
      render: (r) => (
        <Link href={`/articles/${r.id}`} className="block max-w-sm truncate font-medium text-foreground hover:text-primary">
          {r.titleFa || r.title}
        </Link>
      ),
    },
    {
      key: 'studyType',
      header: fa ? 'نوع مطالعه' : 'Study Type',
      render: (r) => <span className="text-xs text-muted-foreground">{r.studyType}</span>,
    },
    {
      key: 'reviews',
      header: fa ? 'داوری‌ها' : 'Reviews',
      align: 'center',
      render: (r) => (
        <span className="text-xs tabular-nums text-foreground">
          {r.completedReviewsCount} / {r.assignedReviewersCount}
        </span>
      ),
    },
    {
      key: 'raw',
      header: fa ? 'میانگین خام' : 'Raw Avg',
      align: 'center',
      sortable: true,
      sortValue: (r) => r.rawScoreAvg,
      render: (r) => <span className="text-xs tabular-nums text-muted-foreground">{r.rawScoreAvg}</span>,
    },
    {
      key: 'normalized',
      header: fa ? 'نرمال (۱۰۰)' : 'Normalized / 100',
      align: 'center',
      sortable: true,
      sortValue: (r) => r.normalizedScoreAvg,
      render: (r) => <span className="text-xs font-semibold tabular-nums text-primary">{r.normalizedScoreAvg}</span>,
    },
    {
      key: 'disagreement',
      header: fa ? 'اختلاف نظر' : 'Disagreement',
      align: 'center',
      sortable: true,
      sortValue: (r) => r.stats?.disagreement ?? 0,
      render: (r) => {
        const d = r.stats?.disagreement ?? 0;
        return <span className={`text-xs tabular-nums ${d >= 15 ? 'font-semibold text-warning' : 'text-muted-foreground'}`}>{d}</span>;
      },
    },
    {
      key: 'decision',
      header: fa ? 'تصمیم کمیته' : 'Decision',
      render: (r) => <StatusBadge status={r.committeeDecision} label={labelDecision(r.committeeDecision, lang)} />,
    },
  ];

  const confirmBulk = async () => {
    setSubmittingBulk(true);
    try {
      await apiFetch('/reviews/decision-center/bulk-decision', {
        method: 'POST',
        body: JSON.stringify({
          articleIds: selectedIds,
          decision: bulkDecision,
          rationale: bulkRationale || 'Scientific committee bulk decision',
        }),
      });
      toast({
        tone: 'success',
        title: fa ? `تصمیم برای ${selectedIds.length} مقاله ثبت شد` : `Decision saved for ${selectedIds.length} articles`,
      });
      setSelectedIds([]);
      setBulkRationale('');
      setConfirmOpen(false);
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Bulk decision failed' });
    } finally {
      setSubmittingBulk(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={fa ? 'مرکز رتبه‌بندی و تصمیم‌گیری کمیته علمی' : 'Scientific Committee Decision & Ranking Center'}
        description={
          fa
            ? 'رتبه‌بندی صرفاً مشورتی است؛ تصمیم نهایی پذیرش یا رد فقط با تایید عضو مجاز کمیته علمی ثبت می‌شود.'
            : 'Rankings are advisory only; final acceptance or rejection requires explicit human committee confirmation.'
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={fa ? 'کل مقالات' : 'Total Submissions'} value={summary.total} icon={<FileText className="h-4 w-4" />} />
        <StatCard label={fa ? 'در انتظار کمیته' : 'Pending Committee'} value={summary.pending} tone="warning" icon={<Scale className="h-4 w-4" />} />
        <StatCard label={fa ? 'پذیرفته‌شده' : 'Accepted'} value={summary.accepted} tone="success" icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard
          label={fa ? 'اختلاف نمره بالا (≥۱۵)' : 'High Disagreement (≥15)'}
          value={summary.highDisagreement}
          tone={summary.highDisagreement > 0 ? 'danger' : 'default'}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
      </div>

      <Alert tone="info">
        {fa
          ? 'تمایز شاخص‌ها: «میانگین خام» بر اساس سقف هر نوع مطالعه (۱۰۰/۸۰/۷۵/۷۱) است و «نمره نرمال» برای مقایسه هم‌تراز در مقیاس ۱۰۰ محاسبه می‌شود.'
          : 'Raw averages reflect each study checklist ceiling (100/80/75/71); normalized scores align comparisons to 100.'}
      </Alert>

      {filtered.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{fa ? 'توزیع نمرات نرمال‌شده مقالات' : 'Normalized Score Distribution'}</CardTitle>
          </CardHeader>
          <CardContent className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { range: '0–49', count: filtered.filter((r) => (r.normalizedScoreAvg || 0) < 50).length },
                  { range: '50–69', count: filtered.filter((r) => (r.normalizedScoreAvg || 0) >= 50 && (r.normalizedScoreAvg || 0) < 70).length },
                  { range: '70–84', count: filtered.filter((r) => (r.normalizedScoreAvg || 0) >= 70 && (r.normalizedScoreAvg || 0) < 85).length },
                  { range: '85–100', count: filtered.filter((r) => (r.normalizedScoreAvg || 0) >= 85).length },
                ]}
                margin={{ top: 6, right: 8, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--chart-grid))" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--surface))', borderColor: 'hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }} />
                <Bar name={fa ? 'تعداد مقاله' : 'Articles'} dataKey="count" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={() => void load()}
        selectable={hasPermission('article:decide')}
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        density="compact"
        emptyTitle={fa ? 'مقاله‌ای یافت نشد' : 'No matching records'}
        toolbar={
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              type="number"
              placeholder={fa ? 'حداقل نمره نرمال...' : 'Min Normalized Score'}
              value={minScore}
              onChange={(e) => setMinScore(e.target.value)}
            />
            <Select value={studyFilter} onChange={(e) => setStudyFilter(e.target.value)}>
              <option value="">{fa ? 'همه انواع مطالعه' : 'All Study Types'}</option>
              <option value="Original Article">Original Article</option>
              <option value="Systematic Review">Systematic Review</option>
              <option value="Meta-Analysis">Meta-Analysis</option>
              <option value="Scoping Review">Scoping Review</option>
            </Select>
            <Select value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)}>
              <option value="">{fa ? 'همه تصمیم‌ها' : 'All Decisions'}</option>
              <option value="PENDING_COMMITTEE">{labelDecision('PENDING_COMMITTEE', lang)}</option>
              <option value="ACCEPT_ORAL">{labelDecision('ACCEPT_ORAL', lang)}</option>
              <option value="ACCEPT_POSTER">{labelDecision('ACCEPT_POSTER', lang)}</option>
              <option value="ACCEPT_WITH_REVISION">{labelDecision('ACCEPT_WITH_REVISION', lang)}</option>
              <option value="REJECT">{labelDecision('REJECT', lang)}</option>
            </Select>
            <Select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)}>
              <option value="normalized">{fa ? 'مرتب‌سازی: نمره نرمال (۱۰۰)' : 'Sort: Normalized (100)'}</option>
              <option value="raw">{fa ? 'مرتب‌سازی: نمره خام' : 'Sort: Raw Score'}</option>
              <option value="disagreement">{fa ? 'مرتب‌سازی: اختلاف نظر' : 'Sort: Disagreement'}</option>
            </Select>
          </div>
        }
      />

      {hasPermission('article:decide') && selectedIds.length > 0 && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle>
              {fa
                ? `ثبت تصمیم گروهی کمیته علمی (${selectedIds.length} مقاله انتخاب‌شده)`
                : `Bulk Scientific Committee Decision (${selectedIds.length} selected)`}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Select className="w-full sm:w-56" value={bulkDecision} onChange={(e) => setBulkDecision(e.target.value)}>
              <option value="ACCEPT_ORAL">{labelDecision('ACCEPT_ORAL', lang)}</option>
              <option value="ACCEPT_POSTER">{labelDecision('ACCEPT_POSTER', lang)}</option>
              <option value="ACCEPT_WITH_REVISION">{labelDecision('ACCEPT_WITH_REVISION', lang)}</option>
              <option value="REJECT">{labelDecision('REJECT', lang)}</option>
              <option value="PENDING_COMMITTEE">{labelDecision('PENDING_COMMITTEE', lang)}</option>
            </Select>
            <Input
              className="w-full sm:w-72"
              placeholder={fa ? 'توضیحات کمیته علمی...' : 'Committee rationale...'}
              value={bulkRationale}
              onChange={(e) => setBulkRationale(e.target.value)}
            />
            <Button onClick={() => setConfirmOpen(true)}>
              {fa ? 'تایید و ثبت تصمیم گروهی' : 'Confirm Bulk Decision'}
            </Button>
          </CardContent>
        </Card>
      )}

      <ConfirmationDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmBulk}
        loading={submittingBulk}
        variant={bulkDecision === 'REJECT' ? 'danger' : 'primary'}
        title={fa ? 'تایید ثبت تصمیم کمیته علمی' : 'Confirm Scientific Committee Decision'}
        description={
          fa
            ? `آیا تصمیم «${labelDecision(bulkDecision, 'fa')}» برای ${selectedIds.length} مقاله انتخاب‌شده ثبت شود؟ این اقدام در گزارش ممیزی ثبت خواهد شد.`
            : `Record "${labelDecision(bulkDecision, 'en')}" for ${selectedIds.length} selected article(s)? This action is audit-logged.`
        }
        confirmLabel={fa ? 'ثبت نهایی' : 'Confirm'}
        cancelLabel={fa ? 'انصراف' : 'Cancel'}
      />
    </div>
  );
}
