'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Download, ExternalLink, FileText, Scale } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { labelDecision } from '@/i18n/dictionaries';
import { apiFetch, getApiBaseUrl, getStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { TieBreakerModal } from '@/components/TieBreakerModal';
import {
  Alert,
  Badge,
  BulkActionBar,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmationDialog,
  DataColumn,
  DataTable,
  Drawer,
  FloatingActionBar,
  FormField,
  Input,
  KeyValueList,
  PageContainer,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
  Textarea,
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
  const [tieBreakerOpen, setTieBreakerOpen] = useState(false);
  const [tieBreakerIds, setTieBreakerIds] = useState<string[]>([]);
  const [studyFilter, setStudyFilter] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('');
  const [minScore, setMinScore] = useState('');
  const [maxScore, setMaxScore] = useState('');
  const [minDisagreement, setMinDisagreement] = useState('');
  const [sortBy, setSortBy] = useState<'normalized' | 'raw' | 'disagreement'>('normalized');
  const [bulkDecision, setBulkDecision] = useState('ACCEPT_ORAL');
  const [bulkRationale, setBulkRationale] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submittingBulk, setSubmittingBulk] = useState(false);
  const [activeRow, setActiveRow] = useState<any | null>(null);
  const [drawerDecision, setDrawerDecision] = useState('ACCEPT_ORAL');
  const [drawerRationale, setDrawerRationale] = useState('');
  const [savingDrawer, setSavingDrawer] = useState(false);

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

  const matchStudyFilter = (rawVal: string, filterKey: string) => {
    if (!filterKey) return true;
    const lower = String(rawVal || '').toLowerCase();
    if (filterKey === 'original') return lower.includes('original') || lower.includes('اصیل') || lower.includes('مشاهده') || lower.includes('مداخله');
    if (filterKey === 'interim_report') return lower.includes('interim') || lower.includes('preliminary') || lower.includes('اتمام') || lower.includes('مقدماتی') || lower.includes('پیشرفت');
    if (filterKey === 'meta_analysis') return lower.includes('meta') || lower.includes('فراتحلیل') || lower.includes('متاآنالیز') || lower.includes('متا آنالیز');
    if (filterKey === 'systematic_review') return lower.includes('systematic') || lower.includes('نظام') || lower.includes('سیستماتیک');
    if (filterKey === 'scoping_review') return lower.includes('scoping') || lower.includes('حوزه') || lower.includes('اسکوپینگ');
    if (filterKey === 'engineering_ai') return lower.includes('engineering') || lower.includes('مهندسی');
    return rawVal === filterKey;
  };

  const filtered = useMemo(() => {
    return rows
      .filter((r) => matchStudyFilter(r.studyType, studyFilter))
      .filter((r) =>
        !decisionFilter ||
        (decisionFilter === 'OUT_OF_SCOPE' ? r.isOutOfScope : r.committeeDecision === decisionFilter),
      )
      .filter((r) => minScore === '' || (typeof r.avgNormalizedScore === 'number' && r.avgNormalizedScore >= Number(minScore)))
      .filter((r) => maxScore === '' || (typeof r.avgNormalizedScore === 'number' && r.avgNormalizedScore <= Number(maxScore)))
      .filter((r) => minDisagreement === '' || (r.stats?.disagreement || 0) >= Number(minDisagreement))
      .sort((a, b) => {
        if (sortBy === 'raw') return (b.rawScoreAvg ?? -1) - (a.rawScoreAvg ?? -1);
        if (sortBy === 'disagreement') return (b.stats?.disagreement || 0) - (a.stats?.disagreement || 0);
        return (typeof b.avgNormalizedScore === 'number' ? b.avgNormalizedScore : -1) - (typeof a.avgNormalizedScore === 'number' ? a.avgNormalizedScore : -1);
      });
  }, [rows, studyFilter, decisionFilter, minScore, maxScore, minDisagreement, sortBy]);

  const exportFilteredCsv = () => {
    const header = ['TrackingCode', 'Title', 'StudyType', 'NormalizedAvg', 'RawAvg', 'Disagreement', 'Decision'];
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = [
      header.join(','),
      ...filtered.map((r) =>
        [
          esc(r.trackingCode),
          esc(fa ? r.titleFa || r.title : r.title),
          esc(r.studyType),
          esc(typeof r.avgNormalizedScore === 'number' ? r.normalizedScoreAvg : ''),
          esc(typeof r.avgNormalizedScore === 'number' ? r.rawScoreAvg : ''),
          esc(r.stats?.disagreement ?? 0),
          esc(r.committeeDecision),
        ].join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `decisions-filtered-${filtered.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = useMemo(() => {
    const pending = rows.filter((r) => r.committeeDecision === 'PENDING_COMMITTEE').length;
    const accepted = rows.filter((r) => r.committeeDecision.startsWith('ACCEPT')).length;
    const highDisagreement = rows.filter((r) => (r.stats?.disagreement || 0) >= 15).length;
    const outOfScope = rows.filter((r) => r.isOutOfScope).length;
    return { total: rows.length, pending, accepted, highDisagreement, outOfScope };
  }, [rows]);

  const columns: DataColumn<any>[] = [
    {
      key: 'trackingCode',
      header: fa ? 'کد رهگیری' : 'Tracking ID',
      sortable: true,
      sortValue: (r) => r.trackingCode,
      render: (r) => (
        <Link href={`/articles/${r.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap ds-code font-medium text-primary hover:underline">
          <span>{r.trackingCode}</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </Link>
      ),
    },
    {
      key: 'title',
      header: fa ? 'عنوان مقاله' : 'Title',
      sortable: true,
      sortValue: (r) => r.titleFa || r.title || '',
      render: (r) => (
        <div className="flex max-w-[240px] flex-wrap items-center gap-1.5">
          <Link href={`/articles/${r.id}`} dir="auto" className="line-clamp-2 break-words font-medium text-foreground hover:text-primary">
            {r.titleFa || r.title}
          </Link>
          {r.isOutOfScope && (
            <Badge tone="danger">{fa ? 'خارج از محور' : 'Out of Scope'}</Badge>
          )}
        </div>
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
      sortValue: (r) => (typeof r.avgNormalizedScore === 'number' ? r.rawScoreAvg : -1),
      render: (r) => (
        <span className="text-xs tabular-nums text-muted-foreground">
          {typeof r.avgNormalizedScore === 'number' ? r.rawScoreAvg : '—'}
        </span>
      ),
    },
    {
      key: 'normalized',
      header: fa ? 'نرمال (۱۰۰)' : 'Normalized / 100',
      align: 'center',
      sortable: true,
      sortValue: (r) => (typeof r.avgNormalizedScore === 'number' ? r.avgNormalizedScore : -1),
      render: (r) => (
        <span className="text-xs font-semibold tabular-nums text-primary">
          {typeof r.avgNormalizedScore === 'number' ? r.avgNormalizedScore : '—'}
        </span>
      ),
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
    {
      key: 'inspect',
      header: fa ? 'جزئیات' : 'Inspect',
      align: 'end',
      render: (r) => (
          <Button
            size="xs"
            variant="outline"
            className="whitespace-nowrap"
            onClick={(e) => {
              e.stopPropagation();
              setActiveRow(r);
              setDrawerDecision(r.committeeDecision || 'ACCEPT_ORAL');
              setDrawerRationale('');
            }}
          >
            {fa ? 'بررسی' : 'Inspect'}
          </Button>
      ),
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

  const exportFile = async (ext: 'csv' | 'xlsx') => {
    const { accessToken, tenantId } = getStoredTokens();
    const res = await fetch(`${getApiBaseUrl()}/reports/export/${ext}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'x-tenant-id': tenantId || activeTenantId,
      },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `articles-results-report.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title={fa ? 'مرکز رتبه‌بندی و تصمیم‌گیری کمیته علمی' : 'Scientific Committee Decision & Ranking Center'}
        description={
          fa
            ? 'رتبه‌بندی صرفاً مشورتی است؛ تصمیم نهایی پذیرش یا رد فقط با تایید عضو مجاز کمیته علمی ثبت می‌شود.'
            : 'Rankings are advisory only; final acceptance or rejection requires explicit human committee confirmation.'
        }
        actions={
          hasPermission('reports:view') ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={exportFilteredCsv}>
                <Download className="h-3.5 w-3.5" />
                {fa ? `خروجی فیلترشده (${filtered.length})` : `Export Filtered (${filtered.length})`}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void exportFile('xlsx')}>
                <Download className="h-3.5 w-3.5" />
                {fa ? 'خروجی Excel' : 'Export Excel'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void exportFile('csv')}>
                <Download className="h-3.5 w-3.5" />
                {fa ? 'خروجی CSV' : 'Export CSV'}
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label={fa ? 'کل مقالات' : 'Total Submissions'} value={summary.total} icon={<FileText className="h-4 w-4" />} />
        <StatCard label={fa ? 'در انتظار کمیته' : 'Pending Committee'} value={summary.pending} tone="warning" icon={<Scale className="h-4 w-4" />} />
        <StatCard label={fa ? 'پذیرفته‌شده' : 'Accepted'} value={summary.accepted} tone="success" icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard
          label={fa ? 'خارج از محور کنگره' : 'Out of Scope'}
          value={summary.outOfScope}
          tone={summary.outOfScope > 0 ? 'danger' : 'default'}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatCard
          label={fa ? 'اختلاف نمره بالا (≥۱۵)' : 'High Disagreement (≥15)'}
          value={summary.highDisagreement}
          tone={summary.highDisagreement > 0 ? 'danger' : 'default'}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
      </div>

      <Alert tone="info">
        {fa
          ? 'تمایز شاخص‌ها: «میانگین خام» بر اساس سقف هر چک‌لیست (پزشکی: ۱۰۰/۸۵/۸۰/۷۵/۷۰ • مهندسی و هوش مصنوعی: ۱۰۰) است و «نمره نرمال» برای مقایسه هم‌تراز در مقیاس ۱۰۰ محاسبه می‌شود.'
          : 'Raw averages reflect each checklist ceiling (Medical: 100/85/80/75/70; Engineering & AI: 100); normalized scores align comparisons to 100.'}
      </Alert>

      {filtered.some((r) => typeof r.avgNormalizedScore === 'number') && (() => {
        const scoredRows = filtered.filter((r) => typeof r.avgNormalizedScore === 'number');
        return (
        <Card>
          <CardHeader>
            <CardTitle>
              {fa
                ? `توزیع نمرات نرمال‌شده مقالات داوری‌شده (${scoredRows.length} مقاله)`
                : `Normalized Score Distribution (${scoredRows.length} reviewed)`}
            </CardTitle>
          </CardHeader>
          <CardContent className="h-52">
            <div dir="ltr" className="h-full w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { range: '0–49', count: scoredRows.filter((r) => r.avgNormalizedScore < 50).length },
                    { range: '50–69', count: scoredRows.filter((r) => r.avgNormalizedScore >= 50 && r.avgNormalizedScore < 70).length },
                    { range: '70–84', count: scoredRows.filter((r) => r.avgNormalizedScore >= 70 && r.avgNormalizedScore < 85).length },
                    { range: '85–100', count: scoredRows.filter((r) => r.avgNormalizedScore >= 85).length },
                  ]}
                  margin={{ top: 6, right: 8, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--chart-grid))" vertical={false} />
                  <XAxis dataKey="range" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--surface))', borderColor: 'hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }} />
                  <Bar name={fa ? 'تعداد مقاله' : 'Articles'} dataKey="count" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        );
      })()}

      <BulkActionBar
        count={hasPermission('article:decide') ? selectedIds.length : 0}
        label={fa ? `${selectedIds.length} مقاله انتخاب‌شده` : `${selectedIds.length} selected`}
        onClear={() => setSelectedIds([])}
        clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
        actions={
          <Button size="xs" onClick={() => setConfirmOpen(true)}>
            {fa ? 'ثبت تصمیم گروهی' : 'Apply Bulk Decision'}
          </Button>
        }
      />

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
        enableColumnToggle
        columnToggleLabel={fa ? 'ستون‌ها' : 'Columns'}
        onRowClick={(r) => {
          setActiveRow(r);
          setDrawerDecision(r.committeeDecision || 'ACCEPT_ORAL');
          setDrawerRationale('');
        }}
        emptyTitle={fa ? 'مقاله‌ای یافت نشد' : 'No matching records'}
        toolbar={
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <Input
              type="number"
              placeholder={fa ? 'حداقل نمره نرمال...' : 'Min Normalized Score'}
              value={minScore}
              onChange={(e) => setMinScore(e.target.value)}
            />
            <Input
              type="number"
              placeholder={fa ? 'حداکثر نمره نرمال...' : 'Max Normalized Score'}
              value={maxScore}
              onChange={(e) => setMaxScore(e.target.value)}
            />
            <Input
              type="number"
              placeholder={fa ? 'حداقل اختلاف امتیاز...' : 'Min Disagreement'}
              value={minDisagreement}
              onChange={(e) => setMinDisagreement(e.target.value)}
            />
            <Select value={studyFilter} onChange={(e) => setStudyFilter(e.target.value)}>
              <option value="">{fa ? 'همه انواع مطالعه' : 'All Study Types'}</option>
              <option value="original">{fa ? 'مقالات اصیل (۱۰۰)' : 'Original Article (100)'}</option>
              <option value="interim_report">{fa ? 'گزارش پیشرفت (۸۵)' : 'Interim Report (85)'}</option>
              <option value="meta_analysis">{fa ? 'فراتحلیل / متاآنالیز (۸۰)' : 'Meta-Analysis (80)'}</option>
              <option value="systematic_review">{fa ? 'مرور نظام‌مند (۷۵)' : 'Systematic Review (75)'}</option>
              <option value="scoping_review">{fa ? 'مرور حوزه‌ای (۷۰)' : 'Scoping Review (70)'}</option>
              <option value="engineering_ai">{fa ? 'مهندسی و هوش مصنوعی (۱۰۰)' : 'Engineering & AI (100)'}</option>
            </Select>
            <Select value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)}>
              <option value="">{fa ? 'همه تصمیم‌ها' : 'All Decisions'}</option>
              <option value="OUT_OF_SCOPE">{fa ? 'خارج از محور کنگره' : 'Out of Scope'}</option>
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

      <FloatingActionBar
        open={hasPermission('article:decide') && selectedIds.length > 0}
        countLabel={
          fa
            ? `${selectedIds.length} مقاله انتخاب‌شده`
            : `${selectedIds.length} selected`
        }
        onClear={() => setSelectedIds([])}
        clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
      >
        <Select className="h-control-sm w-48 text-xs" value={bulkDecision} onChange={(e) => setBulkDecision(e.target.value)}>
          <option value="ACCEPT_ORAL">{labelDecision('ACCEPT_ORAL', lang)}</option>
          <option value="ACCEPT_POSTER">{labelDecision('ACCEPT_POSTER', lang)}</option>
          <option value="ACCEPT_WITH_REVISION">{labelDecision('ACCEPT_WITH_REVISION', lang)}</option>
          <option value="REJECT">{labelDecision('REJECT', lang)}</option>
          <option value="PENDING_COMMITTEE">{labelDecision('PENDING_COMMITTEE', lang)}</option>
        </Select>
        <Input
          className="h-control-sm w-56 text-xs"
          placeholder={fa ? 'توضیحات کمیته علمی...' : 'Committee rationale...'}
          value={bulkRationale}
          onChange={(e) => setBulkRationale(e.target.value)}
        />
        <Button size="sm" onClick={() => setConfirmOpen(true)}>
          {fa ? 'تایید و ثبت تصمیم گروهی' : 'Confirm Bulk Decision'}
        </Button>
        {hasPermission('review:invite') && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setTieBreakerIds(selectedIds);
              setTieBreakerOpen(true);
            }}
          >
            <Scale className="h-3.5 w-3.5" />
            {fa ? 'ارسال به داور سوم / حل اختلاف' : 'Send to 3rd Reviewer'}
          </Button>
        )}
      </FloatingActionBar>

      <TieBreakerModal
        open={tieBreakerOpen}
        onClose={() => setTieBreakerOpen(false)}
        tenantId={activeTenantId}
        articleIds={tieBreakerIds}
        lang={lang}
        onSuccess={(text) => {
          toast({ tone: 'success', title: text });
          setSelectedIds([]);
          void load();
        }}
      />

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

      <Drawer
        open={Boolean(activeRow)}
        onClose={() => setActiveRow(null)}
        title={activeRow ? `${activeRow.trackingCode} — ${activeRow.titleFa || activeRow.title}` : ''}
        description={activeRow?.studyType}
      >
        {activeRow && (
          <div className="space-y-5">
            <KeyValueList
              columns={2}
              items={[
                {
                  label: fa ? 'نمره نرمال (۱۰۰)' : 'Normalized (100)',
                  value: (
                    <span className="font-bold tabular-nums text-primary">
                      {typeof activeRow.avgNormalizedScore === 'number' ? activeRow.normalizedScoreAvg : '—'}
                    </span>
                  ),
                },
                {
                  label: fa ? 'میانگین خام' : 'Raw Avg',
                  value: (
                    <span className="tabular-nums">
                      {typeof activeRow.avgNormalizedScore === 'number' ? activeRow.rawScoreAvg : '—'}
                    </span>
                  ),
                },
                { label: fa ? 'تعداد داوری' : 'Reviews', value: <span className="tabular-nums">{activeRow.completedReviewsCount} / {activeRow.assignedReviewersCount}</span> },
                { label: fa ? 'اختلاف نظر' : 'Disagreement', value: <span className="tabular-nums">{activeRow.stats?.disagreement ?? 0}</span> },
              ]}
            />

            {activeRow.isOutOfScope && (
              <Alert tone="error" title={fa ? 'اعلام عدم ارتباط با محور کنگره' : 'Flagged Out of Conference Scope'}>
                {activeRow.outOfScopeReason || (fa ? 'این مقاله به‌عنوان خارج از محور علمی کنگره ثبت شده است.' : 'Flagged as out of scope.')}
              </Alert>
            )}

            {(activeRow.stats?.disagreement ?? 0) >= 15 && (
              <Alert tone="warning" title={fa ? 'اختلاف نمره بالا بین داوران' : 'High Reviewer Disagreement'}>
                {fa ? 'توصیه می‌شود پیش از ثبت تصمیم نهایی، جزئیات نظرات داوران و داوری سوم بررسی شود.' : 'Inspect individual reviewer comments and tie-breaker status before deciding.'}
              </Alert>
            )}

            <div className="space-y-2">
              <div className="text-xs font-semibold text-foreground">{fa ? 'خلاصه نمرات و پیشنهادهای داوران' : 'Individual Reviewer Assessments'}</div>
              {(activeRow.reviews || []).length > 0 ? (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {(activeRow.reviews || []).map((rev: any, idx: number) => {
                    const revName =
                      rev.reviewerName ||
                      activeRow.assignedReviewers?.[idx] ||
                      (fa ? `داور ${idx + 1}` : `Reviewer ${idx + 1}`);
                    return (
                      <div key={rev.id || idx} className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-foreground">{revName}</span>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {rev.isInScope === false
                              ? (fa ? `رد به‌دلیل عدم ارتباط با محور${rev.outOfScopeReason ? `: ${rev.outOfScopeReason}` : ''}` : 'Out of scope')
                              : labelDecision(rev.recommendation, lang)}
                          </div>
                        </div>
                        {rev.isInScope === false ? (
                          <Badge tone="danger">{fa ? 'خارج از محور' : 'Out of Scope'}</Badge>
                        ) : (
                          <Badge tone="info" className="tabular-nums">
                            {typeof rev.normalizedScore === 'number' ? `${rev.normalizedScore}%` : '—'}
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">{fa ? 'داوری ثبت‌شده‌ای برای نمایش وجود ندارد.' : 'No completed reviews recorded yet.'}</p>
              )}
            </div>

            {hasPermission('article:decide') && (
              <div className="space-y-3 border-t border-border pt-4">
                <FormField label={fa ? 'تصمیم نهایی کمیته علمی' : 'Final Committee Decision'}>
                  <Select value={drawerDecision} onChange={(e) => setDrawerDecision(e.target.value)}>
                    <option value="PENDING_COMMITTEE">{labelDecision('PENDING_COMMITTEE', lang)}</option>
                    <option value="ACCEPT_ORAL">{labelDecision('ACCEPT_ORAL', lang)}</option>
                    <option value="ACCEPT_POSTER">{labelDecision('ACCEPT_POSTER', lang)}</option>
                    <option value="ACCEPT_WITH_REVISION">{labelDecision('ACCEPT_WITH_REVISION', lang)}</option>
                    <option value="REJECT">{labelDecision('REJECT', lang)}</option>
                  </Select>
                </FormField>
                <FormField label={fa ? 'استدلال کمیته علمی' : 'Committee Rationale'}>
                  <Textarea
                    rows={3}
                    placeholder={fa ? 'توضیحات تصمیم کمیته...' : 'Scientific committee rationale...'}
                    value={drawerRationale}
                    onChange={(e) => setDrawerRationale(e.target.value)}
                  />
                </FormField>
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/articles/${activeRow.id}`} className="text-xs font-medium text-primary hover:underline">
                    {fa ? 'باز کردن پرونده کامل مقاله' : 'Open Full Article Dossier'}
                  </Link>
                  <Button
                    size="sm"
                    loading={savingDrawer}
                    onClick={async () => {
                      setSavingDrawer(true);
                      try {
                        await apiFetch('/reviews/decision-center/bulk-decision', {
                          method: 'POST',
                          body: JSON.stringify({
                            articleIds: [activeRow.id],
                            decision: drawerDecision,
                            rationale: drawerRationale || 'Scientific committee decision',
                          }),
                        });
                        toast({ tone: 'success', title: fa ? 'تصمیم کمیته ثبت شد' : 'Committee decision saved' });
                        setActiveRow(null);
                        await load();
                      } catch (e: any) {
                        toast({ tone: 'error', title: e.message || 'Failed to save decision' });
                      } finally {
                        setSavingDrawer(false);
                      }
                    }}
                  >
                    {fa ? 'ثبت تصمیم' : 'Save Decision'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </PageContainer>
  );
}
