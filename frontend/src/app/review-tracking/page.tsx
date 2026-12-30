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
        .map((r: any) => r.normalizedScore ?? r.rawScore)
        .filter((v: any) => typeof v === 'number');
      const spread = scores.length >= 2 ? Math.max(...scores) - Math.min(...scores) : 0;
      const hasDiscrepancy = spread >= 15;

      return {
        ...a,
        reviews,
        invitations,
        aiScore,
        avgScore: dec?.avgNormalizedScore ?? null,
        hasDiscrepancy,
        spread,
        stageInfo,
      };
    });
  }, [articles, decisionMap, lang]);

  const stats = useMemo(() => {
    const waitingAssign = trackedRows.filter((r) =>
      ['SUBMITTED', 'TECHNICAL_CHECK', 'INITIAL_SCREENING', 'AWAITING_EDITOR_ASSIGNMENT', 'AWAITING_REVIEWER_ASSIGNMENT'].includes(r.status)
    ).length;
    const inReview = trackedRows.filter((r) => ['REVIEWER_INVITATION', 'UNDER_REVIEW'].includes(r.status)).length;
    const discrepancy = trackedRows.filter((r) => r.hasDiscrepancy).length;
    const readyDecision = trackedRows.filter((r) => ['REVIEW_COMPLETED', 'AWAITING_DECISION'].includes(r.status)).length;
    return { waitingAssign, inReview, discrepancy, readyDecision };
  }, [trackedRows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trackedRows.filter((r) => {
      if (tab === 'waiting' && !['SUBMITTED', 'TECHNICAL_CHECK', 'INITIAL_SCREENING', 'AWAITING_EDITOR_ASSIGNMENT', 'AWAITING_REVIEWER_ASSIGNMENT'].includes(r.status)) return false;
      if (tab === 'in_review' && !['REVIEWER_INVITATION', 'UNDER_REVIEW'].includes(r.status)) return false;
      if (tab === 'discrepancy' && !r.hasDiscrepancy) return false;
      if (tab === 'ready' && !['REVIEW_COMPLETED', 'AWAITING_DECISION'].includes(r.status)) return false;
      if (!q) return true;
      return (
        (r.trackingCode || '').toLowerCase().includes(q) ||
        (r.title || '').toLowerCase().includes(q) ||
        (r.titleFa || '').toLowerCase().includes(q)
      );
    });
  }, [trackedRows, tab, search]);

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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
          label={fa ? 'آماده تصمیم‌گیری نهایی' : 'Ready for Final Decision'}
          value={stats.readyDecision}
          tone="success"
          icon={<Scale className="h-4 w-4" />}
          href="/decisions"
        />
      </div>

      {!loading && trackedRows.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="mb-2 text-xs font-semibold text-foreground">
              {fa ? `نمودار وضعیت مراحل داوری (کل: ${trackedRows.length} مقاله)` : `Review Pipeline Breakdown (Total: ${trackedRows.length})`}
            </div>
            <div dir="ltr" className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { name: fa ? 'منتظر داور' : 'Waiting', count: stats.waitingAssign, fill: '#94a3b8' },
                    { name: fa ? 'در حال داوری' : 'In Review', count: stats.inReview, fill: '#0ea5e9' },
                    { name: fa ? 'اختلاف رأی' : 'Discrepancy', count: stats.discrepancy, fill: '#f59e0b' },
                    { name: fa ? 'آماده تصمیم' : 'Ready', count: stats.readyDecision, fill: '#10b981' },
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
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                    {['#94a3b8', '#0ea5e9', '#f59e0b', '#10b981'].map((color, idx) => (
                      <Cell key={idx} fill={color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          items={[
            { key: 'all', label: `${fa ? 'همه' : 'All'} (${trackedRows.length})` },
            { key: 'waiting', label: `${fa ? 'منتظر داور' : 'Waiting'} (${stats.waitingAssign})` },
            { key: 'in_review', label: `${fa ? 'در حال داوری' : 'In Review'} (${stats.inReview})` },
            { key: 'discrepancy', label: `${fa ? 'اختلاف رأی' : 'Discrepancy'} (${stats.discrepancy})` },
            { key: 'ready', label: `${fa ? 'آماده تصمیم' : 'Ready'} (${stats.readyDecision})` },
          ]}
          activeKey={tab}
          onChange={setTab}
        />
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={fa ? 'جستجو کد رهگیری یا عنوان...' : 'Search tracking ID or title...'}
          className="sm:w-72"
        />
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
                        row.reviews.map((rev: any, idx: number) => (
                          <Badge key={rev.id || idx} tone="success">
                            <CheckCircle2 className="h-3 w-3 me-1" />
                            {fa ? `داور ${idx + 1}: ` : `Pass ${idx + 1}: `}
                            {rev.normalizedScore ?? rev.rawScore ?? '—'}% ({labelDecision(rev.recommendation, lang)})
                          </Badge>
                        ))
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
