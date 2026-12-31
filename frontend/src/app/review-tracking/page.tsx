'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  Scale,
  Sliders,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
  SearchInput,
  StatCard,
  StatusBadge,
  Tabs,
} from '@/design-system';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { labelDecision, labelStatus } from '@/i18n/dictionaries';
import { getWorkflowStageInfo } from '@/components/ArticleWorkflow';

export default function ReviewTrackingPage() {
  const { activeTenantId, lang, hasPermission } = useAuth();
  const fa = lang === 'fa';

  const [loading, setLoading] = useState(true);
  const [articles, setArticles] = useState<any[]>([]);
  const [decisionRows, setDecisionRows] = useState<any[]>([]);
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [studyFilter, setStudyFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [minScore, setMinScore] = useState('');
  const [maxScore, setMaxScore] = useState('');

  useEffect(() => {
    if (!activeTenantId) return;
    setLoading(true);
    Promise.all([
      apiFetch<any>('/articles?limit=1000', { tenantId: activeTenantId }).catch(() => ({ items: [] })),
      apiFetch<any[]>('/reviews/decision-center', { tenantId: activeTenantId }).catch(() => []),
    ])
      .then(([artRes, decRes]) => {
        setArticles(artRes?.items || []);
        setDecisionRows(Array.isArray(decRes) ? decRes : []);
      })
      .finally(() => setLoading(false));
  }, [activeTenantId]);

  const decisionMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const row of decisionRows) {
      map.set(row.id, row);
    }
    return map;
  }, [decisionRows]);

  const trackedRows = useMemo(() => {
    return articles.map((a) => {
      const dec = decisionMap.get(a.id);
      const reviews = dec?.reviews || [];
      const invitations = dec?.invitations || [];
      const aiScore = dec?.aiScore ?? a.aiEvaluations?.[0]?.percentage ?? null;
      const stageInfo = getWorkflowStageInfo(a.status, lang, {
        completedReviewsCount: reviews.length,
        finalDecision: a.finalDecision,
      });

      const scores = reviews
        .filter((r: any) => r.isInScope !== false)
        .map((r: any) => r.normalizedScore ?? r.rawScore)
        .filter((v: any) => typeof v === 'number');
      const spread = scores.length >= 2 ? Math.max(...scores) - Math.min(...scores) : 0;
      const hasDiscrepancy = spread >= 15;
      const isOutOfScope = Boolean(
        a.isOutOfScope ||
        dec?.isOutOfScope ||
        reviews.some((r: any) => r.isInScope === false) ||
        invitations.some((i: any) => i.isOutOfScope),
      );
      const outOfScopeReason =
        a.outOfScopeReason ||
        dec?.outOfScopeReason ||
        reviews.find((r: any) => r.isInScope === false)?.outOfScopeReason ||
        null;

      return {
        ...a,
        reviews,
        invitations,
        aiScore,
        avgScore: dec?.avgNormalizedScore ?? null,
        hasDiscrepancy,
        spread,
        isOutOfScope,
        outOfScopeReason,
        stageInfo,
      };
    });
  }, [articles, decisionMap, lang]);

  const normalizeStudyLabel = (rawVal: string) => {
    const raw = String(rawVal || 'نامشخص').trim();
    const lower = raw.toLowerCase();
    if (lower.includes('systematic') || lower.includes('نظام') || lower.includes('سیستماتیک')) return fa ? 'مروری نظام‌مند' : 'Systematic Review';
    if (lower.includes('scoping') || lower.includes('حوزه') || lower.includes('اسکوپینگ')) return fa ? 'مرور حوزه‌ای' : 'Scoping Review';
    if (lower.includes('meta') || lower.includes('فراتحلیل') || lower.includes('متاآنالیز') || lower.includes('متا آنالیز')) return fa ? 'فراتحلیل' : 'Meta-Analysis';
    if (lower.includes('engineering') || lower.includes('مهندسی')) return fa ? 'مهندسی و هوش مصنوعی' : 'Engineering & AI';
    if (lower.includes('observational') || lower.includes('مشاهده')) return fa ? 'اصیل مشاهده‌ای' : 'Observational';
    if (lower.includes('interventional') || lower.includes('مداخله')) return fa ? 'اصیل مداخله‌ای' : 'Interventional';
    if (lower.includes('interim') || lower.includes('preliminary') || lower.includes('اتمام') || lower.includes('مقدماتی') || lower.includes('پیشرفت')) return fa ? 'گزارش مقدماتی' : 'Interim Report';
    return fa ? raw.split('(')[0].trim() : raw;
  };

  const studyTypes = useMemo(() => {
    const set = new Set<string>();
    for (const r of trackedRows) {
      set.add(normalizeStudyLabel(r.articleType));
    }
    return Array.from(set).sort();
  }, [trackedRows, fa]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const r of trackedRows) {
      const cName = fa ? r.category?.nameFa || r.category?.name : r.category?.name || r.category?.nameFa;
      if (cName) set.add(cName);
    }
    return Array.from(set).sort();
  }, [trackedRows, fa]);

  const studyBreakdown = useMemo(() => {
    const map = new Map<string, { label: string; total: number; unassigned: number; pending: number; active: number; completed: number; discrepancy: number }>();
    for (const r of trackedRows) {
      const label = normalizeStudyLabel(r.articleType);
      const cur = map.get(label) || { label, total: 0, unassigned: 0, pending: 0, active: 0, completed: 0, discrepancy: 0 };
      cur.total += 1;
      const revSummary: any[] = r.reviewerSummary || [];
      const hasCompleted = r.reviews.length > 0 || revSummary.some((x) => x.state === 'COMPLETED');
      const hasActive = revSummary.some((x) => x.state === 'ACTIVE');
      const hasPending = revSummary.some((x) => x.state === 'PENDING') || r.invitations.some((i: any) => i.status === 'PENDING');
      if (hasCompleted) cur.completed += 1;
      else if (hasActive) cur.active += 1;
      else if (hasPending) cur.pending += 1;
      else cur.unassigned += 1;
      if (r.hasDiscrepancy) cur.discrepancy += 1;
      map.set(label, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [trackedRows, fa]);

  const stats = useMemo(() => {
    const waitingAssign = trackedRows.filter((r) =>
      ['SUBMITTED', 'TECHNICAL_CHECK', 'INITIAL_SCREENING', 'AWAITING_EDITOR_ASSIGNMENT', 'AWAITING_REVIEWER_ASSIGNMENT'].includes(r.status)
    ).length;
    const inReview = trackedRows.filter((r) => ['REVIEWER_INVITATION', 'UNDER_REVIEW'].includes(r.status)).length;
    const discrepancy = trackedRows.filter((r) => r.hasDiscrepancy).length;
    const readyDecision = trackedRows.filter((r) => ['REVIEW_COMPLETED', 'AWAITING_DECISION'].includes(r.status)).length;
    const outOfScope = trackedRows.filter((r) => r.isOutOfScope).length;
    return { waitingAssign, inReview, discrepancy, readyDecision, outOfScope };
  }, [trackedRows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trackedRows.filter((r) => {
      if (tab === 'waiting' && !['SUBMITTED', 'TECHNICAL_CHECK', 'INITIAL_SCREENING', 'AWAITING_EDITOR_ASSIGNMENT', 'AWAITING_REVIEWER_ASSIGNMENT'].includes(r.status)) return false;
      if (tab === 'in_review' && !['REVIEWER_INVITATION', 'UNDER_REVIEW'].includes(r.status)) return false;
      if (tab === 'discrepancy' && !r.hasDiscrepancy) return false;
      if (tab === 'ready' && !['REVIEW_COMPLETED', 'AWAITING_DECISION'].includes(r.status)) return false;
      if (tab === 'out_of_scope' && !r.isOutOfScope) return false;
      if (tab === 'unassigned') {
        const revSummary: any[] = r.reviewerSummary || [];
        if (revSummary.length > 0 || r.reviews.length > 0 || r.invitations.some((i: any) => i.status === 'PENDING')) return false;
      }
      if (studyFilter && normalizeStudyLabel(r.articleType) !== studyFilter) return false;
      if (categoryFilter) {
        const cName = fa ? r.category?.nameFa || r.category?.name : r.category?.name || r.category?.nameFa;
        if (cName !== categoryFilter) return false;
      }
      const effectiveScore = typeof r.avgScore === 'number' ? r.avgScore : r.aiScore;
      if (minScore !== '' && (typeof effectiveScore !== 'number' || effectiveScore < Number(minScore))) return false;
      if (maxScore !== '' && (typeof effectiveScore !== 'number' || effectiveScore > Number(maxScore))) return false;
      if (!q) return true;
      const authorText = (r.authors || []).map((a: any) => `${a.firstName} ${a.lastName} ${a.email}`).join(' ').toLowerCase();
      const revText = (r.reviewerSummary || []).map((rv: any) => `${rv.name} ${rv.nameFa}`).join(' ').toLowerCase();
      return (
        (r.trackingCode || '').toLowerCase().includes(q) ||
        (r.title || '').toLowerCase().includes(q) ||
        (r.titleFa || '').toLowerCase().includes(q) ||
        authorText.includes(q) ||
        revText.includes(q)
      );
    });
  }, [trackedRows, tab, search, studyFilter, categoryFilter, minScore, maxScore, fa]);

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title={fa ? 'پنل پیگیری وضعیت داوری‌ها و مراحل' : 'Peer Review Progress & Tracking'}
        description={
          fa
            ? 'مشاهده وضعیت لحظه‌ای داوری دست اول، دست دوم، داور سوم حل اختلاف، ارزیابی هوش مصنوعی و اختلاف امتیازها'
            : 'Monitor Pass 1, Pass 2, Pass 3 tie-breaker, AI evaluation status, and score discrepancies across manuscripts'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {hasPermission('review:invite') && (
              <Link href="/assignments">
                <Button size="sm">
                  <Users className="h-4 w-4 me-1.5" />
                  {fa ? 'تخصیص داور' : 'Assign Reviewers'}
                </Button>
              </Link>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label={fa ? 'منتظر تخصیص / بررسی اولیه' : 'Awaiting Screening / Reviewer'}
          value={stats.waitingAssign}
          tone="info"
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          label={fa ? 'در حال داوری علمی' : 'Currently Under Review'}
          value={stats.inReview}
          tone="primary"
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label={fa ? 'دارای اختلاف امتیاز (نیازمند داور سوم)' : 'Score Discrepancy (Pass 3)'}
          value={stats.discrepancy}
          tone={stats.discrepancy > 0 ? 'warning' : 'default'}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatCard
          label={fa ? 'خارج از محور کنگره' : 'Out of Scope'}
          value={stats.outOfScope}
          tone={stats.outOfScope > 0 ? 'danger' : 'default'}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatCard
          label={fa ? 'آماده تصمیم‌گیری نهایی' : 'Ready for Final Decision'}
          value={stats.readyDecision}
          tone="success"
          icon={<Scale className="h-4 w-4" />}
          href="/decisions"
        />
      </div>

      {!loading && trackedRows.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardContent className="p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  {fa ? `نمودار وضعیت مراحل داوری (کل: ${trackedRows.length} مقاله)` : `Review Pipeline (Total: ${trackedRows.length})`}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {fa ? 'کلیک روی ستون = فیلتر' : 'Click bar to filter'}
                </span>
              </div>
              <div dir="ltr" className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      { key: 'waiting', name: fa ? 'منتظر داور' : 'Waiting', count: stats.waitingAssign, fill: '#94a3b8' },
                      { key: 'in_review', name: fa ? 'در حال داوری' : 'In Review', count: stats.inReview, fill: '#0ea5e9' },
                      { key: 'discrepancy', name: fa ? 'اختلاف رأی' : 'Discrepancy', count: stats.discrepancy, fill: '#f59e0b' },
                      { key: 'out_of_scope', name: fa ? 'خارج از محور' : 'Out of Scope', count: stats.outOfScope, fill: '#ef4444' },
                      { key: 'ready', name: fa ? 'آماده تصمیم' : 'Ready', count: stats.readyDecision, fill: '#10b981' },
                    ]}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--surface))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="count"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={false}
                      className="cursor-pointer"
                      onClick={(barData: any) => {
                        if (barData?.key) setTab(tab === barData.key ? 'all' : barData.key);
                      }}
                    >
                      {['#94a3b8', '#0ea5e9', '#f59e0b', '#ef4444', '#10b981'].map((color, idx) => (
                        <Cell key={idx} fill={color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardContent className="p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  {fa ? 'پیشرفت داوری به تفکیک نوع مطالعه' : 'Progress by Study Type'}
                </span>
                {studyFilter && (
                  <button type="button" onClick={() => setStudyFilter('')} className="text-[11px] text-primary hover:underline">
                    {fa ? 'حذف فیلتر' : 'Clear filter'}
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-2 text-start">{fa ? 'نوع مطالعه' : 'Study Type'}</th>
                      <th className="py-2 text-center">{fa ? 'کل' : 'Total'}</th>
                      <th className="py-2 text-center">{fa ? 'بدون داور' : 'None'}</th>
                      <th className="py-2 text-center">{fa ? 'انتظار' : 'Pending'}</th>
                      <th className="py-2 text-center">{fa ? 'فعال' : 'Active'}</th>
                      <th className="py-2 text-center">{fa ? 'تکمیل' : 'Done'}</th>
                      <th className="py-2 text-center">{fa ? 'درصد تکمیل' : '%'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {studyBreakdown.map((sb) => {
                      const pct = sb.total > 0 ? Math.round((sb.completed / sb.total) * 100) : 0;
                      const active = studyFilter === sb.label;
                      return (
                        <tr
                          key={sb.label}
                          onClick={() => setStudyFilter(active ? '' : sb.label)}
                          className={`cursor-pointer transition-colors ${active ? 'bg-primary-soft/40' : 'hover:bg-surface-muted/40'}`}
                        >
                          <td className="py-2 font-medium text-foreground">{sb.label}</td>
                          <td className="py-2 text-center tabular-nums font-semibold">{sb.total}</td>
                          <td className="py-2 text-center tabular-nums text-muted-foreground">{sb.unassigned}</td>
                          <td className="py-2 text-center tabular-nums text-amber-700">{sb.pending}</td>
                          <td className="py-2 text-center tabular-nums text-sky-700">{sb.active}</td>
                          <td className="py-2 text-center tabular-nums text-emerald-700">{sb.completed}</td>
                          <td className="py-2 text-center tabular-nums">
                            <Badge tone={pct >= 80 ? 'success' : pct > 0 ? 'info' : 'neutral'}>{pct}%</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            items={[
              { key: 'all', label: `${fa ? 'همه' : 'All'} (${trackedRows.length})` },
              { key: 'unassigned', label: fa ? 'بدون داور' : 'Unassigned' },
              { key: 'waiting', label: `${fa ? 'منتظر داور' : 'Waiting'} (${stats.waitingAssign})` },
              { key: 'in_review', label: `${fa ? 'در حال داوری' : 'In Review'} (${stats.inReview})` },
              { key: 'discrepancy', label: `${fa ? 'اختلاف رأی' : 'Discrepancy'} (${stats.discrepancy})` },
              { key: 'out_of_scope', label: `${fa ? 'خارج از محور' : 'Out of Scope'} (${stats.outOfScope})` },
              { key: 'ready', label: `${fa ? 'آماده تصمیم' : 'Ready'} (${stats.readyDecision})` },
            ]}
            activeKey={tab}
            onChange={setTab}
          />
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={fa ? 'جستجو کد، عنوان، نویسنده یا داور...' : 'Search code, title, author, reviewer...'}
            className="sm:w-72"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={studyFilter}
            onChange={(e) => setStudyFilter(e.target.value)}
            className="h-control-sm rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="">{fa ? 'همه انواع مطالعه' : 'All study types'}</option>
            {studyTypes.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-control-sm rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="">{fa ? 'همه محورها' : 'All tracks'}</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={100}
            value={minScore}
            onChange={(e) => setMinScore(e.target.value)}
            placeholder={fa ? 'حداقل نمره (۰–۱۰۰)' : 'Min score'}
            className="h-control-sm rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
          />
          <input
            type="number"
            min={0}
            max={100}
            value={maxScore}
            onChange={(e) => setMaxScore(e.target.value)}
            placeholder={fa ? 'حداکثر نمره (۰–۱۰۰)' : 'Max score'}
            className="h-control-sm rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
          />
          <div className="flex items-center justify-between rounded-md border border-border/70 bg-surface-muted/40 px-3 text-xs">
            <span className="text-muted-foreground">{fa ? 'نتیجه:' : 'Matches:'}</span>
            <span className="font-semibold tabular-nums text-foreground">{filtered.length}</span>
            {(studyFilter || categoryFilter || minScore || maxScore || search || tab !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setStudyFilter('');
                  setCategoryFilter('');
                  setMinScore('');
                  setMaxScore('');
                  setSearch('');
                  setTab('all');
                }}
                className="text-primary hover:underline"
              >
                {fa ? 'پاک‌کردن' : 'Reset'}
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={fa ? 'مقاله‌ای در این وضعیت یافت نشد' : 'No manuscripts match this filter'}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((row) => (
            <Card key={row.id}>
              <CardContent className="p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="font-mono text-xs font-semibold text-primary">
                        {row.trackingCode}
                      </span>
                      <StatusBadge status={row.status} label={labelStatus(row.status, lang)} />
                      {row.hasDiscrepancy && (
                        <Badge tone="warning">
                          <AlertTriangle className="h-3 w-3 me-1" />
                          {fa ? `اختلاف امتیاز (${Math.round(row.spread)}٪)` : `Discrepancy (${Math.round(row.spread)}%)`}
                        </Badge>
                      )}
                      {row.isOutOfScope && (
                        <Badge tone="danger">
                          <AlertTriangle className="h-3 w-3 me-1" />
                          {fa ? 'عدم ارتباط با محور کنگره' : 'Out of Scope'}
                        </Badge>
                      )}
                      {row.aiScore !== null && (
                        <Badge tone="info">
                          <Bot className="h-3 w-3 me-1" />
                          {fa ? `امتیاز AI: ${Math.round(row.aiScore)}%` : `AI: ${Math.round(row.aiScore)}%`}
                        </Badge>
                      )}
                    </div>

                    <div dir="auto" className="text-sm font-semibold text-foreground line-clamp-2 break-words leading-snug">
                      {fa ? row.titleFa || row.title : row.title}
                    </div>

                    {/* Pass 1 / Pass 2 / Pass 3 Breakdown */}
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                      <span className="text-muted-foreground">
                        {fa ? 'مرحله: ' : 'Stage: '}
                        <strong className="text-foreground">{row.stageInfo.stageLabel}</strong>
                      </span>
                      <span className="text-border">|</span>
                      {row.reviews.length > 0 ? (
                        row.reviews.map((rev: any, idx: number) =>
                          rev.isInScope === false ? (
                            <Badge key={rev.id || idx} tone="danger">
                              <AlertTriangle className="h-3 w-3 me-1" />
                              {fa ? `داور ${idx + 1}: رد (عدم ارتباط با محور)` : `Pass ${idx + 1}: Out of Scope`}
                            </Badge>
                          ) : (
                            <Badge key={rev.id || idx} tone="success">
                              <CheckCircle2 className="h-3 w-3 me-1" />
                              {fa ? `داور ${idx + 1}: ` : `Pass ${idx + 1}: `}
                              {rev.normalizedScore ?? rev.rawScore ?? '—'}% ({labelDecision(rev.recommendation, lang)})
                            </Badge>
                          ),
                        )
                      ) : (
                        <Badge tone="neutral">
                          {fa ? 'هنوز داوری تکمیل‌شده‌ای ثبت نشده' : 'No completed reviews yet'}
                        </Badge>
                      )}
                      {row.invitations.filter((i: any) => i.status === 'PENDING').length > 0 && (
                        <Badge tone="warning">
                          {fa
                            ? `${row.invitations.filter((i: any) => i.status === 'PENDING').length} دعوت در انتظار پاسخ`
                            : `${row.invitations.filter((i: any) => i.status === 'PENDING').length} pending invitations`}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link href={`/articles/${row.id}`}>
                      <Button variant="outline" size="sm">
                        <ExternalLink className="h-3.5 w-3.5 me-1" />
                        {fa ? 'جزئیات پرونده' : 'Details'}
                      </Button>
                    </Link>
                    {['REVIEW_COMPLETED', 'AWAITING_DECISION'].includes(row.status) && (
                      <Link href="/decisions">
                        <Button size="sm">{fa ? 'ثبت تصمیم' : 'Decide'}</Button>
                      </Link>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
