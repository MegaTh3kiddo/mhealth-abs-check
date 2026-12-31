'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Download,
  ExternalLink,
  RefreshCw,
  Scale,
  Shuffle,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { TieBreakerModal } from '@/components/TieBreakerModal';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { apiFetch } from '@/lib/api';
import { formatDateOnly } from '@/lib/date';
import { useAuth } from '@/lib/auth-context';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  FloatingActionBar,
  FormField,
  Input,
  Modal,
  PageContainer,
  PageHeader,
  SearchInput,
  Select,
  StatCard,
} from '@/components/ui';

const STUDY_TYPE_LABELS: Record<string, string> = {
  original_research: 'پژوهش اصیل (۱۰۰)',
  original: 'پژوهش اصیل (۱۰۰)',
  interim_report: 'گزارش پیشرفت / مقدماتی (۸۵)',
  meta_analysis: 'فراتحلیل (۸۰)',
  systematic_review: 'مرور نظام‌مند (۷۵)',
  scoping_review: 'مرور حوزه‌ای (۷۰)',
  engineering_ai: 'مهندسی و هوش مصنوعی (۱۰۰)',
  unspecified: 'نامشخص',
};

const PIE_COLORS = ['#0d9488', '#3b82f6', '#f59e0b', '#94a3b8', '#8b5cf6', '#ef4444'];

function csvSafe(val: unknown): string {
  const s = String(val ?? '');
  const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export default function AiComparisonPage() {
  const { activeTenantId, lang } = useAuth();
  const fa = lang === 'fa';

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  // Filters
  const [threshold, setThreshold] = useState<number>(15);
  const [minGapFilter, setMinGapFilter] = useState<string>('');
  const [onlyWithBoth, setOnlyWithBoth] = useState<boolean>(false);
  const [studyTypeFilter, setStudyTypeFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Random blind assignment modal
  const [randomModalOpen, setRandomModalOpen] = useState(false);
  const [tieBreakerOpen, setTieBreakerOpen] = useState(false);
  const [reviewers, setReviewers] = useState<any[]>([]);
  const [selectedReviewerIds, setSelectedReviewerIds] = useState<string[]>([]);
  const [reviewersPerArticle, setReviewersPerArticle] = useState<number>(1);
  const [onlyUnassigned, setOnlyUnassigned] = useState<boolean>(true);
  const [dueDate, setDueDate] = useState<string>('');
  const [assigningRandom, setAssigningRandom] = useState(false);

  const loadComparison = useCallback(async () => {
    if (!activeTenantId) return;
    setLoading(true);
    setErr('');
    try {
      const qs = new URLSearchParams();
      qs.set('threshold', String(threshold));
      if (minGapFilter !== '') qs.set('minGap', minGapFilter);
      if (onlyWithBoth) qs.set('onlyWithBoth', 'true');
      if (studyTypeFilter) qs.set('studyType', studyTypeFilter);
      if (categoryFilter) qs.set('categoryId', categoryFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiFetch<any>(`/ai-evaluation/comparison?${qs.toString()}`, { tenantId: activeTenantId });
      setData(res);
    } catch (e: any) {
      setErr(e?.message || 'Failed to load AI vs Human comparison');
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, threshold, minGapFilter, onlyWithBoth, studyTypeFilter, categoryFilter, search]);

  useEffect(() => {
    void loadComparison();
  }, [loadComparison]);

  const openRandomModal = async () => {
    setRandomModalOpen(true);
    try {
      const matrix = await apiFetch<any>('/reviews/assignment-matrix', { tenantId: activeTenantId });
      const list = matrix?.reviewers || [];
      setReviewers(list);
      if (selectedReviewerIds.length === 0 && list.length > 0) {
        setSelectedReviewerIds(list.map((r: any) => r.id));
      }
    } catch {
      // ignore
    }
  };

  const runRandomAssignment = async () => {
    if (selectedReviewerIds.length === 0) {
      setErr(fa ? 'حداقل یک داور برای توزیع تصادفی انتخاب کنید.' : 'Select at least one reviewer.');
      return;
    }
    setAssigningRandom(true);
    setErr('');
    setMsg('');
    try {
      const res = await apiFetch<any>('/reviews/assignments/auto-random', {
        method: 'POST',
        tenantId: activeTenantId,
        body: JSON.stringify({
          articleIds: selectedIds.length > 0 ? selectedIds : undefined,
          reviewerIds: selectedReviewerIds,
          reviewersPerArticle,
          onlyUnassigned,
          dueDate: dueDate || undefined,
        }),
      });
      setMsg(
        fa
          ? `توزیع تصادفی انجام شد: ${res.assignedCount} تخصیص موفق بین ${res.reviewersUsed} داور (نتیجه AI کاملاً مخفی برای داوران).`
          : `Random distribution complete: ${res.assignedCount} assignments across ${res.reviewersUsed} reviewers (AI hidden).`,
      );
      setRandomModalOpen(false);
      setSelectedIds([]);
      await loadComparison();
    } catch (e: any) {
      setErr(e?.message || 'Random assignment failed');
    } finally {
      setAssigningRandom(false);
    }
  };

  const exportCsv = () => {
    const items = data?.items || [];
    const headers = [
      'Tracking Code',
      'Title',
      'Category',
      'Study Type',
      'AI Score (%)',
      'Human Score (%)',
      'Abs Gap (%)',
      'Signed Diff (AI - Human)',
      'Exceeds Threshold',
      'Reviewers',
      'AI Decision',
    ];
    const rows = items.map((it: any) => [
      it.trackingCode,
      it.title,
      it.categoryName,
      it.studyType,
      it.aiPercent ?? '',
      it.humanPercent ?? '',
      it.scoreGap ?? '',
      it.signedDiff ?? '',
      it.exceedsThreshold ? 'YES' : 'NO',
      (it.assignedReviewers || []).join(' | '),
      it.aiDecision ?? '',
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(csvSafe).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-vs-human-comparison-gap-${minGapFilter || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = data?.summary;
  const charts = data?.charts;
  const items: any[] = data?.items || [];

  const studyTypes = useMemo(() => {
    const list: string[] = (charts?.byStudyType || []).map((x: any) => x.studyType);
    return Array.from(new Set(list));
  }, [charts]);

  const scatterNormal = useMemo(() => (charts?.scatter || []).filter((p: any) => !p.exceedsThreshold), [charts]);
  const scatterOutliers = useMemo(() => (charts?.scatter || []).filter((p: any) => p.exceedsThreshold), [charts]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title={fa ? 'مقایسه نمره هوش مصنوعی و داوران انسانی' : 'AI vs. Human Reviewer Comparison & Analytics'}
        description={
          fa
            ? 'تحلیل اختلاف نمره بین ارزیابی ذخیره‌شده AI و داوری کور انسانی، فیلتر مقالات با اختلاف بالا، نمودارهای تحلیلی و توزیع تصادفی داوران'
            : 'Compare saved AI scores against blind human reviews, filter high-discrepancy articles, inspect charts, and randomly distribute reviewers.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" size="sm" onClick={openRandomModal}>
              <Shuffle className="h-4 w-4" />
              {fa ? 'توزیع تصادفی داوران (کور)' : 'Random Blind Assignment'}
            </Button>
            <Link href="/ai-dashboard">
              <Button variant="outline" size="sm">
                <Bot className="h-4 w-4" />
                {fa ? 'داشبورد ارزیابی AI' : 'AI Dashboard'}
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={items.length === 0}>
              <Download className="h-4 w-4" />
              {fa ? 'خروجی CSV' : 'Export CSV'}
            </Button>
            <Button variant="outline" size="sm" onClick={loadComparison} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {fa ? 'بروزرسانی' : 'Refresh'}
            </Button>
          </div>
        }
      />

      {err && <Alert tone="error">{err}</Alert>}
      {msg && <Alert tone="success">{msg}</Alert>}

      {/* KPI Summary Bar */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard
            label={fa ? 'کل مقالات' : 'Total Articles'}
            value={summary.totalArticles}
            hint={fa ? `${summary.unassignedCount} بدون داور` : `${summary.unassignedCount} unassigned`}
          />
          <StatCard
            label={fa ? 'ارزیابی AI ذخیره شده' : 'AI Evaluated'}
            value={summary.aiEvaluatedCount}
            hint={summary.avgAiPercent !== null ? `${fa ? 'میانگین' : 'Avg'}: ${summary.avgAiPercent}%` : '—'}
          />
          <StatCard
            label={fa ? 'داوری انسانی تکمیل‌شده' : 'Human Reviewed'}
            value={summary.humanReviewedCount}
            hint={summary.avgHumanPercent !== null ? `${fa ? 'میانگین' : 'Avg'}: ${summary.avgHumanPercent}%` : '—'}
          />
          <StatCard
            label={fa ? 'دارای هر دو نمره' : 'Comparable (Both)'}
            value={summary.bothEvaluatedCount}
            hint={
              summary.agreementWithin10Pct !== null
                ? `${fa ? 'توافق ±۱۰٪' : 'Within ±10%'}: ${summary.agreementWithin10Pct}%`
                : '—'
            }
          />
          <StatCard
            label={fa ? `اختلاف ≥ ${threshold}%` : `Gap ≥ ${threshold}%`}
            value={summary.exceedingGapCount}
            tone={summary.exceedingGapCount > 0 ? 'warning' : 'success'}
            hint={summary.maxGap !== null ? `${fa ? 'بیشترین اختلاف' : 'Max'}: ${summary.maxGap}%` : '—'}
          />
          <StatCard
            label={fa ? 'میانگین اختلاف مطلق' : 'Avg Abs Gap'}
            value={summary.avgAbsGap !== null ? `${summary.avgAbsGap}%` : '—'}
            hint={fa ? 'بین AI و داور' : 'AI vs Human'}
          />
        </div>
      )}

      {/* Discrepancy Filter & Controls */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            <span>{fa ? 'فیلتر اختلاف نمره (AI در برابر داور) و جستجو' : 'Discrepancy Threshold & Filters'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">{fa ? 'فیلتر سریع اختلاف:' : 'Quick Gap Filter:'}</span>
            {[
              { label: fa ? 'همه' : 'All', val: '' },
              { label: '≥ 10%', val: '10' },
              { label: '≥ 15%', val: '15' },
              { label: '≥ 20%', val: '20' },
              { label: '≥ 25%', val: '25' },
            ].map((p) => (
              <Button
                key={p.label}
                size="sm"
                variant={minGapFilter === p.val ? 'primary' : 'outline'}
                onClick={() => {
                  setMinGapFilter(p.val);
                  if (p.val) {
                    setThreshold(Number(p.val));
                    setOnlyWithBoth(true);
                  }
                }}
              >
                {p.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={fa ? 'جستجو کد، عنوان، داور...' : 'Search code, title, reviewer...'}
          />
          <FormField label={fa ? 'حداقل اختلاف نمره (%)' : 'Min Score Gap (%)'}>
            <Input
              type="number"
              min={0}
              max={100}
              placeholder={fa ? 'مثلاً 15' : 'e.g. 15'}
              value={minGapFilter}
              onChange={(e) => {
                setMinGapFilter(e.target.value);
                if (e.target.value !== '') setThreshold(Number(e.target.value));
              }}
            />
          </FormField>
          <FormField label={fa ? 'نوع مطالعه' : 'Study Type'}>
            <Select value={studyTypeFilter} onChange={(e) => setStudyTypeFilter(e.target.value)}>
              <option value="">{fa ? 'همه انواع مطالعه' : 'All Study Types'}</option>
              {studyTypes.map((st) => (
                <option key={st} value={st}>
                  {STUDY_TYPE_LABELS[st] || st}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label={fa ? 'آستانه هشدار نمودار (%)' : 'Alert Threshold (%)'}>
            <Input
              type="number"
              min={1}
              max={100}
              value={threshold}
              onChange={(e) => setThreshold(Math.max(1, Number(e.target.value) || 15))}
            />
          </FormField>
          <div className="flex items-end pb-1">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={onlyWithBoth}
                onChange={(e) => setOnlyWithBoth(e.target.checked)}
              />
              <span>{fa ? 'فقط مقالات با هر دو نمره' : 'Only articles with both scores'}</span>
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Analytics Charts Grid */}
      {charts && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Chart 1: Scatter AI vs Human */}
          <Card>
            <CardHeader className="py-3">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <BarChart3 className="h-4 w-4 text-primary" />
                {fa ? `نمودار پراکندگی نمره AI در برابر داور انسانی (آستانه ${threshold}%)` : `AI vs. Human Score Scatter (Threshold ${threshold}%)`}
              </h3>
            </CardHeader>
            <CardContent className="h-72">
              {charts.scatter.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  {fa
                    ? 'هنوز مقاله‌ای دارای هم‌زمان نمره AI و نمره داور انسانی نیست.'
                    : 'No articles have both AI and Human scores yet.'}
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 16, bottom: 16, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis type="number" dataKey="aiPercent" name="AI %" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                    <YAxis type="number" dataKey="humanPercent" name={fa ? 'داور %' : 'Human %'} domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                    <ZAxis dataKey="gap" range={[60, 180]} name={fa ? 'اختلاف' : 'Gap'} />
                    <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 100, y: 100 }]} stroke="#94a3b8" strokeDasharray="4 4" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      formatter={(val: any, name: any) => [`${val}%`, name]}
                      labelFormatter={(_l, payload: any) => payload?.[0]?.payload?.trackingCode || ''}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Scatter name={fa ? `توافق (< ${threshold}%)` : `Within ${threshold}%`} data={scatterNormal} fill="#0d9488" />
                    <Scatter name={fa ? `اختلاف بالا (≥ ${threshold}%)` : `High Gap (≥ ${threshold}%)`} data={scatterOutliers} fill="#ef4444" />
                  </ScatterChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Chart 2: Gap Distribution Histogram */}
          <Card>
            <CardHeader className="py-3">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                {fa ? 'توزیع میزان اختلاف نمره بین AI و داوران' : 'Score Discrepancy Distribution'}
              </h3>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.gapBuckets} margin={{ top: 10, right: 16, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name={fa ? 'تعداد مقاله' : 'Articles'} radius={[6, 6, 0, 0]}>
                    {charts.gapBuckets.map((entry: any, idx: number) => (
                      <Cell key={entry.bucket} fill={idx >= 3 ? '#ef4444' : idx === 2 ? '#f59e0b' : '#0d9488'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Chart 3: Study Type Avg AI vs Avg Human */}
          <Card>
            <CardHeader className="py-3">
              <h3 className="text-sm font-bold">
                {fa ? 'میانگین نمره AI در برابر داور به تفکیک نوع مطالعه' : 'Average AI vs. Human Score by Study Type'}
              </h3>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={(charts.byStudyType || []).map((x: any) => ({
                    ...x,
                    label: STUDY_TYPE_LABELS[x.studyType] || x.studyType,
                  }))}
                  margin={{ top: 10, right: 16, bottom: 8, left: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="avgAi" name={fa ? 'میانگین AI %' : 'Avg AI %'} fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="avgHuman" name={fa ? 'میانگین داور %' : 'Avg Human %'} fill="#0d9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Chart 4: Evaluation Coverage & Category Breakdown */}
          <Card>
            <CardHeader className="py-3">
              <h3 className="text-sm font-bold">
                {fa ? 'وضعیت پوشش ارزیابی مقالات (AI و داوری انسانی)' : 'Evaluation Coverage Breakdown'}
              </h3>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={(charts.coverageBreakdown || []).filter((x: any) => x.count > 0)}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {(charts.coverageBreakdown || []).map((entry: any, idx: number) => (
                      <Cell key={entry.key} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Comparison Table */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div>
            <h3 className="text-sm font-bold">
              {fa ? `جدول مقایسه نمره مقالات (${items.length} مقاله)` : `Article Score Comparison Table (${items.length})`}
            </h3>
            <p className="text-xs text-muted-foreground">
              {fa
                ? 'مرتب‌شده بر اساس بیشترین اختلاف نمره بین هوش مصنوعی و داور انسانی'
                : 'Sorted by largest score discrepancy between AI and human reviewers'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const highGapIds = items.filter((it) => it.exceedsThreshold).map((it) => it.articleId);
                setSelectedIds(highGapIds);
              }}
            >
              {fa ? `انتخاب همه اختلاف ≥ ${threshold}%` : `Select All Gap ≥ ${threshold}%`}
            </Button>
            {selectedIds.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                {fa ? 'پاک کردن انتخاب' : 'Clear'}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-xs">
            <thead className="border-y border-border bg-muted/40 text-muted-foreground">
              <tr>
                <th className="w-10 px-3 py-2.5 text-center">
                  <input
                    type="checkbox"
                    checked={items.length > 0 && selectedIds.length === items.length}
                    onChange={(e) => setSelectedIds(e.target.checked ? items.map((x) => x.articleId) : [])}
                  />
                </th>
                <th className="px-3 py-2.5 text-start">{fa ? 'کد مقاله' : 'Code'}</th>
                <th className="px-3 py-2.5 text-start">{fa ? 'عنوان و محور' : 'Title & Track'}</th>
                <th className="px-3 py-2.5 text-start">{fa ? 'نوع مطالعه' : 'Study Type'}</th>
                <th className="px-3 py-2.5 text-center">{fa ? 'نمره AI' : 'AI Score'}</th>
                <th className="px-3 py-2.5 text-center">{fa ? 'نمره داور' : 'Human Score'}</th>
                <th className="px-3 py-2.5 text-center">{fa ? 'اختلاف نمره' : 'Gap'}</th>
                <th className="px-3 py-2.5 text-start">{fa ? 'داوران' : 'Reviewers'}</th>
                <th className="px-3 py-2.5 text-center">{fa ? 'عملیات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((it) => {
                const gapTone =
                  it.scoreGap === null
                    ? 'neutral'
                    : it.scoreGap >= threshold
                      ? 'danger'
                      : it.scoreGap >= 10
                        ? 'warning'
                        : 'success';
                return (
                  <tr
                    key={it.articleId}
                    className={`transition-colors hover:bg-muted/30 ${it.exceedsThreshold ? 'bg-destructive/5' : ''}`}
                  >
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(it.articleId)}
                        onChange={() => toggleSelect(it.articleId)}
                      />
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-primary whitespace-nowrap">
                      {it.trackingCode}
                    </td>
                    <td className="px-3 py-2.5 max-w-xs">
                      <div className="font-medium text-foreground line-clamp-1">{it.title}</div>
                      <div className="text-[11px] text-muted-foreground line-clamp-1">{it.categoryName}</div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Badge tone="neutral">{STUDY_TYPE_LABELS[it.studyType] || it.studyType}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono">
                      {it.aiPercent !== null ? (
                        <div>
                          <span className="font-bold text-blue-600 dark:text-blue-400">{it.aiPercent}%</span>
                          <div className="text-[10px] text-muted-foreground">
                            {it.aiRawScore}/{it.aiCeilingScore}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono">
                      {it.humanPercent !== null ? (
                        <div>
                          <span className="font-bold text-teal-600 dark:text-teal-400">{it.humanPercent}%</span>
                          <div className="text-[10px] text-muted-foreground">
                            ({it.humanReviewedCount} {fa ? 'داور' : 'rev'})
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center whitespace-nowrap">
                      {it.scoreGap !== null ? (
                        <div className="inline-flex flex-col items-center gap-0.5">
                          <Badge tone={gapTone}>{it.scoreGap}%</Badge>
                          <span className="text-[10px] text-muted-foreground">
                            {it.signedDiff > 0
                              ? fa ? 'AI بالاتر' : 'AI higher'
                              : it.signedDiff < 0
                                ? fa ? 'داور بالاتر' : 'Human higher'
                                : fa ? 'برابر' : 'Equal'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 max-w-[180px]">
                      {it.assignedReviewers.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {it.assignedReviewers.map((rn: string, idx: number) => (
                            <span key={idx} className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                              {rn}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-amber-600 dark:text-amber-400">
                          {fa ? 'تخصیص‌نیافته' : 'Unassigned'}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center whitespace-nowrap">
                      <Link
                        href={`/articles/${it.articleId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <span>{fa ? 'مشاهده' : 'Open'}</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-muted-foreground">
                    {fa ? 'مقاله‌ای مطابق فیلترهای انتخاب‌شده یافت نشد.' : 'No articles match the current filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Floating Bulk Action Bar */}
      <FloatingActionBar
        open={selectedIds.length > 0}
        countLabel={fa ? `${selectedIds.length} مقاله انتخاب شده` : `${selectedIds.length} articles selected`}
        onClear={() => setSelectedIds([])}
      >
        <Button size="sm" variant="primary" onClick={() => setTieBreakerOpen(true)}>
          <Scale className="h-3.5 w-3.5" />
          {fa ? 'ارسال به داور سوم / حل اختلاف' : 'Send to 3rd Reviewer'}
        </Button>
        <Button size="sm" variant="outline" onClick={openRandomModal}>
          <Shuffle className="h-3.5 w-3.5" />
          {fa ? 'توزیع تصادفی (کور)' : 'Random Blind Assign'}
        </Button>
      </FloatingActionBar>

      <TieBreakerModal
        open={tieBreakerOpen}
        onClose={() => setTieBreakerOpen(false)}
        tenantId={activeTenantId}
        articleIds={selectedIds}
        lang={lang}
        onSuccess={(text) => {
          setMsg(text);
          setSelectedIds([]);
          void loadComparison();
        }}
      />

      {/* Random Blind Reviewer Distribution Modal */}
      <Modal
        open={randomModalOpen}
        onClose={() => setRandomModalOpen(false)}
        title={fa ? 'توزیع تصادفی و متعادل داوران (بدون نمایش نتیجه AI)' : 'Random Balanced Reviewer Distribution (Blind / AI Hidden)'}
      >
        <div className="space-y-4 text-xs">
          <Alert tone="info">
            {fa
              ? 'داوران در پنل داوری خود هرگز نمره یا تحلیل هوش مصنوعی را نمی‌بینند. الگوریتم به‌صورت تصادفی و با توازن بار کاری و رعایت عدم تعارض منافع، مقالات را بین داوران انتخاب‌شده پخش می‌کند.'
              : 'Reviewers never see AI scores or reasoning in their workspace. The distributor randomly balances articles across selected reviewers while skipping conflicts of interest and authors.'}
          </Alert>

          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <strong>{fa ? 'محدوده مقالات:' : 'Target Articles:'}</strong>{' '}
            {selectedIds.length > 0
              ? fa
                ? `${selectedIds.length} مقاله انتخاب‌شده در جدول`
                : `${selectedIds.length} selected articles from table`
              : fa
                ? 'تمامی مقالات تخصیص‌نیافته این دوره'
                : 'All unassigned articles in this edition'}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label={fa ? 'تعداد داور برای هر مقاله' : 'Reviewers per Article'}>
              <Input
                type="number"
                min={1}
                max={5}
                value={reviewersPerArticle}
                onChange={(e) => setReviewersPerArticle(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
              />
            </FormField>
            <FormField label={fa ? 'مهلت داوری (اختیاری)' : 'Review Deadline (optional)'} hint={fa && dueDate ? `تاریخ شمسی: ${formatDateOnly(dueDate, 'fa')}` : undefined}>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </FormField>
          </div>

          <label className="flex cursor-pointer items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={onlyUnassigned}
              onChange={(e) => setOnlyUnassigned(e.target.checked)}
            />
            <span>
              {fa
                ? 'فقط برای مقالاتی که هنوز به تعداد کافی داور ندارند تخصیص انجام شود'
                : 'Only assign articles that have fewer than the target number of reviewers'}
            </span>
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold">
                <Users className="h-3.5 w-3.5 text-primary" />
                {fa ? `انتخاب استخر داوران (${selectedReviewerIds.length} از ${reviewers.length})` : `Reviewer Pool (${selectedReviewerIds.length}/${reviewers.length})`}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="text-primary hover:underline"
                  onClick={() => setSelectedReviewerIds(reviewers.map((r) => r.id))}
                >
                  {fa ? 'انتخاب همه' : 'All'}
                </button>
                <button
                  type="button"
                  className="text-muted-foreground hover:underline"
                  onClick={() => setSelectedReviewerIds([])}
                >
                  {fa ? 'هیچ‌کدام' : 'None'}
                </button>
              </div>
            </div>
            <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-border p-2">
              {reviewers.map((r) => {
                const checked = selectedReviewerIds.includes(r.id);
                return (
                  <label
                    key={r.id}
                    className="flex cursor-pointer items-center justify-between rounded px-2 py-1.5 hover:bg-muted/40"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedReviewerIds((prev) =>
                            e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id),
                          )
                        }
                      />
                      <span className="font-medium">
                        {`${r.firstNameFa || r.firstName || ''} ${r.lastNameFa || r.lastName || ''}`.trim() || r.email}
                      </span>
                    </div>
                    <Badge tone="neutral">
                      {fa ? `بار فعلی: ${r._count?.reviewAssignments ?? 0}` : `Load: ${r._count?.reviewAssignments ?? 0}`}
                    </Badge>
                  </label>
                );
              })}
              {reviewers.length === 0 && (
                <p className="py-3 text-center text-muted-foreground">
                  {fa ? 'داوری در این دوره یافت نشد.' : 'No reviewers found in this edition.'}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setRandomModalOpen(false)}>
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button variant="primary" size="sm" onClick={runRandomAssignment} disabled={assigningRandom || selectedReviewerIds.length === 0}>
              <Shuffle className="h-3.5 w-3.5" />
              {assigningRandom
                ? fa ? 'در حال توزیع...' : 'Distributing...'
                : fa ? 'اجرای توزیع تصادفی' : 'Run Random Distribution'}
            </Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
