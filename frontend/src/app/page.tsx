'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  Files,
  Inbox,
  Languages,
  Scale,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  LoadingState,
  Modal,
  PageContainer,
  PageHeader,
  SectionHeader,
  StatCard,
  StatusBadge,
} from '@/design-system';

const CHART_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
  'hsl(var(--chart-6))',
];

export default function DashboardPage() {
  const { user, tenants, activeTenantId, lang, t, hasPermission } = useAuth();
  const fa = lang === 'fa';
  const [data, setData] = useState<any>(null);
  const [recentArticles, setRecentArticles] = useState<any[]>([]);
  const [formsCount, setFormsCount] = useState<number | null>(null);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revSort, setRevSort] = useState<'pending' | 'active' | 'completed' | 'total' | 'lowest_pct'>('pending');
  const [revSearch, setRevSearch] = useState('');
  const [selectedReviewerId, setSelectedReviewerId] = useState<string | null>(null);
  const [reviewerDetail, setReviewerDetail] = useState<any>(null);
  const [loadingReviewerDetail, setLoadingReviewerDetail] = useState(false);
  const profileSeqRef = useRef(0);

  const openReviewerProfile = async (reviewerId: string) => {
    const seq = ++profileSeqRef.current;
    setSelectedReviewerId(reviewerId);
    setReviewerDetail(null);
    setLoadingReviewerDetail(true);
    try {
      const ov = await apiFetch<any>(`/users/${reviewerId}/overview`, { tenantId: activeTenantId });
      if (profileSeqRef.current === seq) setReviewerDetail(ov);
    } catch {
      if (profileSeqRef.current === seq) setReviewerDetail(null);
    } finally {
      if (profileSeqRef.current === seq) setLoadingReviewerDetail(false);
    }
  };

  useEffect(() => {
    if (!user?.id) return;
    try {
      setOnboardingDismissed(localStorage.getItem(`mhealth_onboarding_dismissed_${user.id}`) === '1');
    } catch {}
  }, [user?.id]);

  useEffect(() => {
    if (!activeTenantId) return;
    setLoading(true);
    const reqs: Promise<any>[] = [
      apiFetch('/reports/dashboard', { tenantId: activeTenantId }).then(setData).catch(() => {}),
      apiFetch<any>('/articles?page=1&limit=7', { tenantId: activeTenantId })
        .then((res) => setRecentArticles(res.items || []))
        .catch(() => {}),
    ];
    if (hasPermission('tenant:manage') || hasPermission('forms:manage')) {
      reqs.push(
        apiFetch<any[]>('/reviews/forms', { tenantId: activeTenantId })
          .then((res) => setFormsCount(Array.isArray(res) ? res.length : 0))
          .catch(() => setFormsCount(null))
      );
    }
    Promise.all(reqs).finally(() => setLoading(false));
  }, [activeTenantId, hasPermission]);

  const admin = data?.adminMetrics || {};
  const author = data?.authorMetrics || {};
  const reviewer = data?.reviewerMetrics || {};
  const activeTenant = tenants.find((tn) => tn.id === activeTenantId);

  const isAdminOrEditor = hasPermission('reports:view') || hasPermission('article:view_all');
  const isReviewerOnly = !isAdminOrEditor && hasPermission('review:submit');
  const isTranslatorOnly = !isAdminOrEditor && !isReviewerOnly && hasPermission('stage:check');

  const displayName = fa
    ? `${user?.firstNameFa || user?.firstName} ${user?.lastNameFa || user?.lastName}`
    : `${user?.firstName} ${user?.lastName}`;

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const row of data?.statusBreakdown || []) {
      map[row.status] = row.count || 0;
    }
    return map;
  }, [data]);

  const chartData = useMemo(
    () =>
      (data?.statusBreakdown || []).map((item: any) => ({
        name: labelStatus(item.status, lang),
        count: item.count,
      })),
    [data, lang],
  );

  const studyTypeData = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of data?.studyTypeBreakdown || []) {
      const raw = String(item.studyType || 'Unknown').trim();
      const lower = raw.toLowerCase();
      let label = fa ? raw.split('(')[0].trim() : raw;
      if (lower.includes('systematic') || lower.includes('نظام') || lower.includes('سیستماتیک')) label = fa ? 'مروری نظام‌مند' : 'Systematic Review';
      else if (lower.includes('scoping') || lower.includes('حوزه') || lower.includes('اسکوپینگ')) label = fa ? 'مرور حوزه‌ای' : 'Scoping Review';
      else if (lower.includes('meta') || lower.includes('فراتحلیل') || lower.includes('متاآنالیز') || lower.includes('متا آنالیز')) label = fa ? 'فراتحلیل' : 'Meta-Analysis';
      else if (lower.includes('engineering') || lower.includes('مهندسی')) label = fa ? 'مهندسی و هوش مصنوعی' : 'Engineering & AI';
      else if (lower.includes('observational') || lower.includes('مشاهده')) label = fa ? 'اصیل مشاهده‌ای' : 'Observational';
      else if (lower.includes('interventional') || lower.includes('مداخله')) label = fa ? 'اصیل مداخله‌ای' : 'Interventional';
      else if (lower.includes('interim') || lower.includes('preliminary') || lower.includes('اتمام') || lower.includes('مقدماتی') || lower.includes('پیشرفت')) label = fa ? 'گزارش مقدماتی' : 'Interim Report';
      map.set(label, (map.get(label) || 0) + (Number(item.count) || 0));
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [data, fa]);

  const workloadData = data?.reviewerWorkload || [];

  const actionItems = useMemo(() => {
    const submittedCount = (statusCounts.SUBMITTED || 0) + (statusCounts.AWAITING_REVIEWER_ASSIGNMENT || 0);
    const awaitingDecisionCount = (statusCounts.AWAITING_DECISION || 0) + (statusCounts.REVIEW_COMPLETED || 0);
    const overdueCount = admin.overdueReviews || 0;
    const items = [
      {
        key: 'unassigned',
        count: submittedCount,
        title: fa ? 'ارسالی‌های منتظر تخصیص داور' : 'Submitted Awaiting Reviewers',
        hint: fa ? 'چکیده‌های جدید بدون داور تخصیص‌یافته' : 'New submissions pending reviewer assignment',
        href: '/assignments',
        cta: fa ? 'تخصیص داور' : 'Assign Reviewers',
        tone: submittedCount > 0 ? ('info' as const) : ('neutral' as const),
        icon: Inbox,
      },
      {
        key: 'awaiting_decision',
        count: awaitingDecisionCount,
        title: fa ? 'آماده تصمیم‌گیری کمیته علمی' : 'Awaiting Committee Decision',
        hint: fa ? 'مقالات با داوری تکمیل‌شده که منتظر رای نهایی هستند' : 'Completed reviews ready for final editorial decision',
        href: '/decisions',
        cta: fa ? 'بررسی و تصمیم' : 'Open Decisions',
        tone: awaitingDecisionCount > 0 ? ('warning' as const) : ('neutral' as const),
        icon: Scale,
      },
      {
        key: 'overdue',
        count: overdueCount,
        title: fa ? 'داوری‌های دارای تأخیر' : 'Overdue Peer Reviews',
        hint: fa ? 'دعوت‌نامه‌ها یا داوری‌هایی که از مهلت مقرر گذشته‌اند' : 'Assignments past their scheduled review deadline',
        href: '/review-tracking',
        cta: fa ? 'پیگیری داوری‌ها' : 'Track Reviews',
        tone: overdueCount > 0 ? ('danger' as const) : ('neutral' as const),
        icon: AlertTriangle,
      },
      {
        key: 'out_of_scope',
        count: admin.outOfScopeArticles || 0,
        title: fa ? 'اعلام عدم ارتباط با محور کنگره' : 'Flagged Out of Scope',
        hint: fa
          ? `${admin.outOfScopeReviews || 0} مورد در داوری • ${admin.outOfScopeInvitations || 0} مورد در دعوت‌نامه`
          : `${admin.outOfScopeReviews || 0} in review • ${admin.outOfScopeInvitations || 0} in invitation`,
        href: '/articles?outOfScope=true',
        cta: fa ? 'مشاهده موارد' : 'View Flagged',
        tone: (admin.outOfScopeArticles || 0) > 0 ? ('danger' as const) : ('neutral' as const),
        icon: AlertTriangle,
      },
    ];
    return items;
  }, [statusCounts, admin.overdueReviews, admin.outOfScopeArticles, admin.outOfScopeReviews, admin.outOfScopeInvitations, fa]);

  const onboardingSteps = useMemo(() => {
    if (hasPermission('tenant:manage')) {
      return [
        {
          id: 'tenant',
          done: tenants.length > 0,
          label: fa ? 'تنظیم دوره فعال همایش و حالت داوری' : 'Configure active conference edition & review mode',
          href: '/admin?tab=tenants',
        },
        {
          id: 'forms',
          done: (formsCount ?? 0) > 0,
          label: fa ? 'تأیید فرم داوری علمی و معیارهای امتیازدهی' : 'Verify peer-review evaluation form & rubrics',
          href: '/admin?tab=forms',
        },
        {
          id: 'reviewers',
          done: (workloadData?.length ?? 0) > 0 || (admin.underReview ?? 0) > 0,
          label: fa ? 'معرفی داوران و دبیران علمی' : 'Add reviewers and scientific editors',
          href: '/admin?tab=users',
        },
        {
          id: 'articles',
          done: (admin.totalArticles ?? 0) > 0,
          label: fa ? 'دریافت یا ورود گروهی مقالات ارسالی' : 'Receive or import manuscript submissions',
          href: '/articles',
        },
      ];
    }
    if (isReviewerOnly) {
      return [
        {
          id: 'inv',
          done: (reviewer.myPendingInvitations ?? 0) === 0,
          label: fa ? 'پاسخ به دعوت‌نامه‌های داوری در انتظار' : 'Respond to pending review invitations',
          href: '/reviewer',
        },
        {
          id: 'rev',
          done: (reviewer.myPendingReviews ?? 0) === 0 && (reviewer.myCompletedReviews ?? 0) > 0,
          label: fa ? 'تکمیل و ثبت نهایی ارزیابی‌های علمی' : 'Complete and submit assigned peer reviews',
          href: '/reviewer',
        },
        {
          id: 'prof',
          done: Boolean(user?.discipline),
          label: fa ? 'تکمیل رشته / تخصص و تغییر رمز عبور اولیه در تنظیمات حساب' : 'Add your discipline/expertise & update password in Settings',
          href: '/settings',
        },
      ];
    }
    if (!isAdminOrEditor && !isTranslatorOnly) {
      return [
        {
          id: 'sub',
          done: (author.myArticles ?? 0) > 0,
          label: fa ? 'ارسال اولین مقاله یا چکیده علمی' : 'Submit your first manuscript or abstract',
          href: '/submit',
        },
        {
          id: 'track',
          done: false,
          label: fa ? 'پیگیری وضعیت مراحل ۷گانه در کارتابل' : 'Track 7-stage progress in Task Inbox',
          href: '/inbox',
        },
      ];
    }
    return [];
  }, [hasPermission, tenants.length, formsCount, workloadData, admin, isReviewerOnly, reviewer, isAdminOrEditor, isTranslatorOnly, author, fa]);

  const showOnboarding = !onboardingDismissed && onboardingSteps.length > 0 && onboardingSteps.some((s) => !s.done);

  return (
    <PageContainer>
      <PageHeader
        title={`${t.dashboard.welcome}، ${displayName}`}
        description={`${t.dashboard.subtitle} — ${fa ? activeTenant?.nameFa || activeTenant?.name : activeTenant?.name}`}
        status={
          user?.roles?.[0] ? (
            <Badge tone="primary">{fa ? user.roles[0].nameFa : user.roles[0].name}</Badge>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/inbox">
              <Button size="sm" variant="outline">
                <Inbox className="h-4 w-4" />
                {t.nav.inbox}
              </Button>
            </Link>
            {hasPermission('article:create') && (
              <Link href="/submit">
                <Button size="sm">
                  <FilePlus2 className="h-4 w-4" />
                  {t.nav.submit}
                </Button>
              </Link>
            )}
            {isAdminOrEditor && hasPermission('article:view_all') && (
              <Link href="/decisions">
                <Button size="sm" variant="outline">
                  <Scale className="h-4 w-4" />
                  {t.nav.decisions}
                </Button>
              </Link>
            )}
            {!isAdminOrEditor && hasPermission('review:submit') && (
              <Link href="/reviewer">
                <Button size="sm" variant="outline">
                  <UserCheck className="h-4 w-4" />
                  {t.nav.reviewer}
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {!loading && showOnboarding && (
        <Card className="mb-5 border-primary/30 bg-primary-soft/20">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  {fa ? 'چک‌لیست شروع سریع نقش شما' : 'Quick-Start Checklist for Your Role'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {fa
                    ? 'بر اساس وضعیت واقعی سامانه، گام‌های زیر برای تکمیل راه‌اندازی یا شروع کار پیشنهاد می‌شود:'
                    : 'Recommended next steps derived from your live conference state:'}
                </p>
              </div>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  setOnboardingDismissed(true);
                  try {
                    if (user?.id) localStorage.setItem(`mhealth_onboarding_dismissed_${user.id}`, '1');
                  } catch {}
                }}
              >
                {fa ? 'بستن راهنما' : 'Dismiss'}
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {onboardingSteps.map((step) => (
                <Link
                  key={step.id}
                  href={step.href}
                  className={`flex items-center justify-between gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs transition-all ${
                    step.done
                      ? 'border-success/35 bg-success/5 hover:border-success/60'
                      : 'border-border bg-surface hover:border-primary/50 hover:bg-surface-muted/40'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                        step.done ? 'bg-success text-white' : 'border border-border-strong bg-surface-muted text-transparent'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    <span className={step.done ? 'font-medium text-foreground/85' : 'font-semibold text-foreground'}>
                      {step.label}
                    </span>
                  </div>
                  {step.done && (
                    <Badge tone="success" className="shrink-0 text-[10px]">
                      {fa ? 'تکمیل‌شده' : 'Done'}
                    </Badge>
                  )}
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <LoadingState rows={4} />
      ) : (
        <>
          {isAdminOrEditor && (
            <>
              {/* Compact 4-Metric Executive Strip (Equal Height) */}
              <section aria-label={fa ? 'شاخص‌های کلیدی' : 'Executive Metrics'} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label={t.dashboard.totalArticles}
                  value={admin.totalArticles ?? 0}
                  hint={fa ? 'کل پرونده‌های ثبت‌شده در دوره فعال' : 'All submissions in active edition'}
                  tone="primary"
                  icon={<Files className="h-4 w-4" />}
                  href="/articles"
                />
                <StatCard
                  label={t.dashboard.underReview}
                  value={admin.underReview ?? 0}
                  hint={fa ? 'پرونده‌های در دست داوران علمی' : 'Currently with peer reviewers'}
                  tone="info"
                  icon={<Clock className="h-4 w-4" />}
                  href="/review-tracking"
                />
                <StatCard
                  label={t.dashboard.overdueReviews}
                  value={admin.overdueReviews ?? 0}
                  hint={fa ? 'داوری‌های نیازمند پیگیری مهلت' : 'Assignments past due date'}
                  tone={(admin.overdueReviews ?? 0) > 0 ? 'danger' : 'default'}
                  icon={<AlertTriangle className="h-4 w-4" />}
                  href="/review-tracking"
                />
                <StatCard
                  label={t.dashboard.acceptanceRate}
                  value={`${admin.acceptanceRate ?? 0}%`}
                  hint={fa ? `${admin.accepted ?? 0} مقاله پذیرفته‌شده` : `${admin.accepted ?? 0} accepted`}
                  tone="success"
                  icon={<TrendingUp className="h-4 w-4" />}
                  href="/decisions"
                />
              </section>

              {/* Visual Pipeline Strip */}
              <section aria-label={fa ? 'نوار پیشرفت چرخه علمی' : 'Scientific Pipeline'}>
                <Card>
                  <CardContent className="p-3.5">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                      {[
                        { label: fa ? 'دریافت‌شده' : 'Received', count: statusCounts.SUBMITTED || 0, href: '/articles?status=SUBMITTED', tone: 'text-info' },
                        { label: fa ? 'در حال داوری' : 'Under Review', count: (statusCounts.UNDER_REVIEW || 0) + (statusCounts.REVIEWER_INVITATION || 0), href: '/articles?status=UNDER_REVIEW', tone: 'text-primary' },
                        { label: fa ? 'نیازمند اصلاح' : 'Revisions', count: (statusCounts.MINOR_REVISION || 0) + (statusCounts.MAJOR_REVISION || 0), href: '/articles?status=MINOR_REVISION', tone: 'text-warning' },
                        { label: fa ? 'آماده تصمیم' : 'Awaiting Decision', count: (statusCounts.AWAITING_DECISION || 0) + (statusCounts.REVIEW_COMPLETED || 0), href: '/decisions', tone: 'text-foreground' },
                        { label: fa ? 'پذیرفته‌شده' : 'Accepted', count: (statusCounts.ACCEPTED || 0) + (statusCounts.PUBLISHED || 0), href: '/articles?status=ACCEPTED', tone: 'text-success' },
                        { label: fa ? 'خارج از محور' : 'Out of Scope', count: admin.outOfScopeArticles || 0, href: '/articles?outOfScope=true', tone: 'text-rose-600 dark:text-rose-400' },
                      ].map((stage) => (
                        <Link
                          key={stage.label}
                          href={stage.href}
                          className="group flex items-center justify-between rounded-lg border border-border/80 bg-surface-muted/35 px-3 py-2.5 transition-all hover:border-primary/40 hover:bg-surface"
                        >
                          <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground">
                            {stage.label}
                          </span>
                          <span className={`text-base font-bold tabular-nums ${stage.tone}`}>{stage.count}</span>
                        </Link>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </section>

              {data?.reviewProgress && (
                <section aria-label={fa ? 'پیشرفت داوری' : 'Review Progress'} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <Card className="lg:col-span-5">
                    <CardHeader>
                      <CardTitle>{fa ? 'پیشرفت کلی داوری مقالات' : 'Overall Review Progress'}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">{fa ? 'درصد پوشش تخصیص مقالات' : 'Article Coverage'}</span>
                          <span className="font-semibold tabular-nums text-foreground">
                            {data.reviewProgress.coveragePct}% ({data.reviewProgress.totalArticles - data.reviewProgress.articlesUnassigned}/{data.reviewProgress.totalArticles})
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-sky-500 transition-all"
                            style={{ width: `${Math.min(100, data.reviewProgress.coveragePct)}%` }}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">{fa ? 'درصد تکمیل کل دعوت‌نامه‌ها و داوری‌ها' : 'Review Completion'}</span>
                          <span className="font-semibold tabular-nums text-foreground">
                            {data.reviewProgress.completionPct}% ({data.reviewProgress.completedAssignments}/{data.reviewProgress.completedAssignments + data.reviewProgress.activeAssignments + data.reviewProgress.pendingInvitations})
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${Math.min(100, data.reviewProgress.completionPct)}%` }}
                          />
                        </div>
                      </div>

                      <div dir="ltr" className="h-44">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={[
                              { name: fa ? 'تکمیل‌شده' : 'Done', count: data.reviewProgress.completedAssignments, fill: '#10b981' },
                              { name: fa ? 'فعال' : 'Active', count: data.reviewProgress.activeAssignments, fill: '#0ea5e9' },
                              { name: fa ? 'در انتظار' : 'Pending', count: data.reviewProgress.pendingInvitations, fill: '#f59e0b' },
                              { name: fa ? 'بدون داور' : 'Unassigned', count: data.reviewProgress.articlesUnassigned, fill: '#94a3b8' },
                            ]}
                            margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'hsl(var(--surface))',
                                borderColor: 'hsl(var(--border))',
                                borderRadius: '8px',
                                fontSize: '12px',
                              }}
                            />
                            <Bar dataKey="count" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                              {[
                                '#10b981',
                                '#0ea5e9',
                                '#f59e0b',
                                '#94a3b8',
                              ].map((color, idx) => (
                                <Cell key={idx} fill={color} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="lg:col-span-7">
                    <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <CardTitle>{fa ? `پیشرفت داوری به تفکیک داور (${(data.reviewerProgress || []).length})` : `Progress by Reviewer (${(data.reviewerProgress || []).length})`}</CardTitle>
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          className="h-control-sm w-40 text-xs"
                          value={revSearch}
                          onChange={(e) => setRevSearch(e.target.value)}
                          placeholder={fa ? 'جستجوی داور...' : 'Search reviewer...'}
                        />
                        <select
                          value={revSort}
                          onChange={(e) => setRevSort(e.target.value as any)}
                          className="h-control-sm rounded-md border border-border bg-surface px-2 text-xs text-foreground"
                        >
                          <option value="pending">{fa ? 'بیشترین دعوت در انتظار' : 'Most Pending Invites'}</option>
                          <option value="active">{fa ? 'بیشترین تکمیل‌نشده (فعال)' : 'Most Incomplete (Active)'}</option>
                          <option value="completed">{fa ? 'بیشترین تکمیل‌شده' : 'Most Completed'}</option>
                          <option value="total">{fa ? 'بیشترین کل بار کاری' : 'Highest Total Load'}</option>
                          <option value="lowest_pct">{fa ? 'کمترین درصد پیشرفت' : 'Lowest Completion %'}</option>
                        </select>
                        <Link href="/assignments" className="text-xs font-medium text-primary hover:underline">
                          {fa ? 'مدیریت ←' : 'Manage →'}
                        </Link>
                      </div>
                    </CardHeader>
                    <CardContent className="max-h-80 space-y-2.5 overflow-y-auto">
                      {[...(data.reviewerProgress || [])]
                        .filter((rv: any) => {
                          const q = revSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (rv.name || '').toLowerCase().includes(q) || (rv.email || '').toLowerCase().includes(q);
                        })
                        .sort((a: any, b: any) => {
                          if (revSort === 'pending') return b.pending - a.pending || b.active - a.active;
                          if (revSort === 'active') return b.active - a.active || b.pending - a.pending;
                          if (revSort === 'completed') return b.completed - a.completed || b.total - a.total;
                          if (revSort === 'total') return b.total - a.total;
                          const pctA = a.total > 0 ? a.completed / a.total : 1;
                          const pctB = b.total > 0 ? b.completed / b.total : 1;
                          return pctA - pctB || b.total - a.total;
                        })
                        .map((rv: any) => {
                          const pct = rv.total > 0 ? Math.round((rv.completed / rv.total) * 100) : 0;
                          return (
                            <button
                              key={rv.id}
                              type="button"
                              onClick={() => void openReviewerProfile(rv.id)}
                              className="block w-full space-y-1 rounded-md border border-border/60 bg-surface-muted/20 px-3 py-2 text-start transition-colors hover:border-primary/50 hover:bg-surface-muted/50"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-foreground underline-offset-2 hover:underline">{rv.name}</span>
                                <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                                  <Badge tone="success">{fa ? `تکمیل: ${rv.completed}` : `Done: ${rv.completed}`}</Badge>
                                  <Badge tone="info">{fa ? `فعال: ${rv.active}` : `Active: ${rv.active}`}</Badge>
                                  <Badge tone="warning">{fa ? `انتظار: ${rv.pending}` : `Pending: ${rv.pending}`}</Badge>
                                  <span className="text-[11px] font-semibold text-muted-foreground">{pct}%</span>
                                </div>
                              </div>
                              <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                                {rv.completed > 0 && (
                                  <div className="h-full bg-emerald-500" style={{ width: `${(rv.completed / Math.max(1, rv.total)) * 100}%` }} />
                                )}
                                {rv.active > 0 && (
                                  <div className="h-full bg-sky-500" style={{ width: `${(rv.active / Math.max(1, rv.total)) * 100}%` }} />
                                )}
                                {rv.pending > 0 && (
                                  <div className="h-full bg-amber-400" style={{ width: `${(rv.pending / Math.max(1, rv.total)) * 100}%` }} />
                                )}
                              </div>
                            </button>
                          );
                        })}
                    </CardContent>
                  </Card>
                </section>
              )}

              {/* Operational Command Center: Action Required + Recent Queue */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-5">
                  <SectionHeader
                    title={fa ? 'اقدامات فوری و صف عملیات' : 'Action Required'}
                    description={fa ? 'اولویت‌های اجرایی دوره فعال بر اساس وضعیت واقعی پایگاه داده' : 'Live editorial bottlenecks requiring attention'}
                  />
                  <Card>
                    <CardContent className="divide-y divide-border/70 p-0">
                      {actionItems.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div key={item.key} className="flex items-center justify-between gap-3 px-4 py-3.5">
                            <div className="flex min-w-0 items-start gap-3">
                              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-foreground">
                                <Icon className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold text-foreground">{item.title}</span>
                                  <Badge tone={item.tone} className="tabular-nums">{item.count}</Badge>
                                </div>
                                <p className="mt-0.5 text-[11px] text-muted-foreground">{item.hint}</p>
                              </div>
                            </div>
                            <Link href={item.href} className="shrink-0">
                              <Button size="xs" variant={item.count > 0 ? 'primary' : 'outline'}>
                                {item.cta}
                              </Button>
                            </Link>
                          </div>
                        );
                      })}
                      <div className="flex items-center justify-between gap-3 bg-surface-muted/40 px-4 py-3 text-xs">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Users className="h-3.5 w-3.5" />
                          <span>{fa ? 'اعضای فعال سامانه:' : 'Active members:'}</span>
                          <strong className="tabular-nums text-foreground">{admin.totalUsers ?? 0}</strong>
                        </div>
                        <Link href="/admin" className="font-medium text-primary hover:underline">
                          {fa ? 'مدیریت کاربران' : 'Manage Users'}
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="space-y-4 lg:col-span-7">
                  <SectionHeader
                    title={t.dashboard.recentArticles}
                    actions={
                      <Link href="/articles" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                        <span>{t.nav.articles}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    }
                  />
                  <Card>
                    <CardContent className="divide-y divide-border/70 p-0">
                      {recentArticles.map((a) => (
                        <Link
                          key={a.id}
                          href={`/articles/${a.id}`}
                          className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-muted/50"
                        >
                          <div className="min-w-0">
                            <div dir="auto" className="truncate text-sm font-medium text-foreground">
                              {fa ? a.titleFa || a.title : a.title}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                              <span className="ds-code">{a.trackingCode}</span>
                              <span>•</span>
                              <span>{formatDate(a.updatedAt, lang)}</span>
                            </div>
                          </div>
                          <StatusBadge status={a.status} label={labelStatus(a.status, lang)} />
                        </Link>
                      ))}
                      {!recentArticles.length && (
                        <div className="p-6">
                          <EmptyState title={t.common.noData} />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>

              {/* Analytical Charts: Status Bar + Study Type (top row 6+6), Full-Row Reviewer Workload below */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-6">
                  <CardHeader>
                    <CardTitle>{t.dashboard.statusChart}</CardTitle>
                  </CardHeader>
                  <CardContent className="h-72">
                    {chartData.length ? (
                      <div dir="ltr" className="h-full w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart layout="vertical" data={chartData} margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--chart-grid))" horizontal={false} />
                            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                            <YAxis
                              type="category"
                              dataKey="name"
                              width={126}
                              tick={{ fontSize: 11, fill: 'hsl(var(--foreground))' }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'hsl(var(--surface))',
                                borderColor: 'hsl(var(--border))',
                                borderRadius: '8px',
                                fontSize: '12px',
                              }}
                            />
                            <Bar dataKey="count" name={fa ? 'تعداد' : 'Count'} fill="hsl(var(--chart-1))" radius={[0, 4, 4, 0]} barSize={18} isAnimationActive={false} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <EmptyState title={t.common.noData} className="h-full border-0 bg-transparent" />
                    )}
                  </CardContent>
                </Card>

                <Card className="lg:col-span-6">
                  <CardHeader>
                    <CardTitle>{fa ? 'نوع مطالعه' : 'Study Types'}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {studyTypeData.length ? (
                      <>
                        <div dir="ltr" className="h-48 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={studyTypeData}
                                dataKey="value"
                                nameKey="name"
                                cx="50%"
                                cy="50%"
                                innerRadius={42}
                                outerRadius={72}
                                paddingAngle={2}
                                isAnimationActive={false}
                              >
                                {studyTypeData.map((_: any, idx: number) => (
                                  <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                                ))}
                              </Pie>
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: 'hsl(var(--surface))',
                                  borderColor: 'hsl(var(--border))',
                                  borderRadius: '8px',
                                  fontSize: '12px',
                                }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <ul className="space-y-1.5 text-xs text-muted-foreground">
                          {studyTypeData.map((item: any, idx: number) => {
                            const total = studyTypeData.reduce((s, x) => s + x.value, 0) || 1;
                            const pct = Math.round((item.value / total) * 100);
                            return (
                              <li key={idx} className="flex items-center justify-between gap-2">
                                <span className="inline-flex min-w-0 items-center gap-1.5">
                                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                                  <span className="truncate text-foreground">{item.name}</span>
                                </span>
                                <span className="shrink-0 font-semibold tabular-nums text-foreground">
                                  {item.value} ({pct}%)
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    ) : (
                      <EmptyState title={t.common.noData} className="h-48 border-0 bg-transparent" />
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Full-Row Reviewer Workload vs Capacity Chart (HTML/CSS columns for crisp horizontal Persian labels) */}
              <section aria-label={fa ? 'بار کاری داوران در برابر ظرفیت' : 'Reviewer Workload vs Capacity'} className="w-full min-w-0">
                <Card className="w-full">
                  <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle>{fa ? 'بار کاری داوران در برابر ظرفیت' : 'Reviewer Workload vs Capacity'}</CardTitle>
                      {(data?.reviewerProgress || []).length > 0 && (() => {
                        const list = data.reviewerProgress || [];
                        const totalLoad = list.reduce((s: number, r: any) => s + (r.completed || 0) + (r.active || 0) + (r.pending || 0), 0);
                        const totalCap = list.reduce((s: number, r: any) => s + (r.capacity || 22), 0);
                        const overCount = list.filter((r: any) => ((r.completed || 0) + (r.active || 0) + (r.pending || 0)) > (r.capacity || 22)).length;
                        return (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {fa
                              ? `مجموع تخصیص: ${totalLoad} از ظرفیت کل ${totalCap} (${list.length} داور)${overCount > 0 ? ` • ${overCount} داور بالای سقف ظرفیت` : ''}`
                              : `Total load: ${totalLoad} / ${totalCap} (${list.length} reviewers)${overCount > 0 ? ` • ${overCount} over capacity` : ''}`}
                          </p>
                        );
                      })()}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />{fa ? 'تکمیل‌شده' : 'Done'}</span>
                      <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sky-500" />{fa ? 'فعال' : 'Active'}</span>
                      <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />{fa ? 'در انتظار' : 'Pending'}</span>
                      <span className="inline-flex items-center gap-1.5"><span className="inline-block w-3.5 border-t-2 border-dashed border-slate-600 dark:border-slate-300" />{fa ? 'سقف ظرفیت' : 'Capacity'}</span>
                    </div>
                  </CardHeader>
                  <CardContent className="w-full min-w-0">
                    {(data?.reviewerProgress || []).length ? (
                      (() => {
                        const rows = [...(data.reviewerProgress || [])]
                          .map((r: any) => {
                            const completed = r.completed || 0;
                            const active = r.active || 0;
                            const pending = r.pending || 0;
                            const total = completed + active + pending;
                            const capacity = r.capacity || 22;
                            return { id: r.id, name: r.name, completed, active, pending, total, capacity };
                          })
                          .sort((a, b) => b.total - a.total || b.capacity - a.capacity);
                        const rawMax = Math.max(
                          10,
                          ...rows.map((r) => Math.max(r.total, r.capacity))
                        );
                        const step = rawMax <= 20 ? 5 : rawMax <= 50 ? 10 : Math.ceil(rawMax / 5 / 5) * 5;
                        const chartMax = Math.ceil(rawMax / step) * step;
                        const ticks = [chartMax, Math.round(chartMax * 0.75), Math.round(chartMax * 0.5), Math.round(chartMax * 0.25), 0];
                        return (
                          <div className="w-full overflow-x-auto pb-2 pt-2">
                            <div className="flex min-w-max gap-3 sm:min-w-full">
                              {/* Y-axis labels */}
                              <div className="flex h-64 w-8 shrink-0 flex-col justify-between pb-0.5 text-end text-[11px] tabular-nums text-muted-foreground">
                                {ticks.map((tk) => (
                                  <span key={tk} className="leading-none">{tk}</span>
                                ))}
                              </div>

                              {/* Plot area + bottom name labels */}
                              <div className="relative flex flex-1 flex-col min-w-0">
                                <div className="relative h-64 w-full border-b border-border">
                                  {/* Horizontal gridlines */}
                                  <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                                    {ticks.map((tk) => (
                                      <div key={tk} className="w-full border-t border-dashed border-border/60 first:border-t-0" />
                                    ))}
                                  </div>

                                  {/* Columns */}
                                  <div className="relative z-10 flex h-full w-full items-end justify-around gap-2 px-1">
                                    {rows.map((r) => {
                                      const over = r.total > r.capacity;
                                      const capPct = Math.min(100, (r.capacity / chartMax) * 100);
                                      const donePct = (r.completed / chartMax) * 100;
                                      const actPct = (r.active / chartMax) * 100;
                                      const pendPct = (r.pending / chartMax) * 100;
                                      const barTopPct = Math.min(100, donePct + actPct + pendPct);
                                      const tip = `${r.name}\n${fa ? 'تکمیل‌شده' : 'Done'}: ${r.completed}\n${fa ? 'فعال' : 'Active'}: ${r.active}\n${fa ? 'در انتظار' : 'Pending'}: ${r.pending}\n${fa ? 'کل / ظرفیت' : 'Total / Cap'}: ${r.total} / ${r.capacity}`;
                                      return (
                                        <button
                                          key={r.id}
                                          type="button"
                                          onClick={() => void openReviewerProfile(r.id)}
                                          title={tip}
                                          className="group relative flex h-full min-w-[54px] max-w-[92px] flex-1 flex-col items-center justify-end focus:outline-none"
                                        >
                                          {/* Capacity dashed marker across column */}
                                          <div
                                            className="pointer-events-none absolute inset-x-0.5 z-20 border-t-2 border-dashed border-slate-600/80 dark:border-slate-300/75"
                                            style={{ bottom: `${capPct}%` }}
                                          />
                                          {/* Count label above bar */}
                                          <span
                                            className={`pointer-events-none absolute z-20 whitespace-nowrap rounded px-1 py-0.5 text-[10px] font-semibold tabular-nums transition-transform group-hover:scale-110 ${
                                              over ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'
                                            }`}
                                            style={{ bottom: `calc(${Math.min(92, barTopPct)}% + 4px)` }}
                                          >
                                            {r.total}/{r.capacity}
                                          </span>
                                          {/* Stacked bar */}
                                          <div className="flex w-7 sm:w-9 flex-col-reverse overflow-hidden rounded-t-md bg-surface-muted/40 transition-opacity group-hover:opacity-90" style={{ height: `${Math.max(r.total > 0 ? 2 : 0, barTopPct)}%` }}>
                                            {r.completed > 0 && (
                                              <div
                                                className="w-full bg-emerald-500"
                                                style={{ height: `${(r.completed / Math.max(1, r.total)) * 100}%` }}
                                              />
                                            )}
                                            {r.active > 0 && (
                                              <div
                                                className="w-full bg-sky-500"
                                                style={{ height: `${(r.active / Math.max(1, r.total)) * 100}%` }}
                                              />
                                            )}
                                            {r.pending > 0 && (
                                              <div
                                                className="w-full bg-amber-400"
                                                style={{ height: `${(r.pending / Math.max(1, r.total)) * 100}%` }}
                                              />
                                            )}
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* Horizontal bottom reviewer names (crisp, non-rotated, clickable) */}
                                <div className="flex w-full items-start justify-around gap-2 px-1 pt-2.5">
                                  {rows.map((r) => (
                                    <button
                                      key={r.id}
                                      type="button"
                                      onClick={() => void openReviewerProfile(r.id)}
                                      title={r.name}
                                      className="min-w-[54px] max-w-[92px] flex-1 text-center text-[11px] font-medium leading-snug text-foreground hover:text-primary transition-colors"
                                    >
                                      <span dir="auto" className="line-clamp-2 break-words">
                                        {r.name}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <EmptyState title={t.common.noData} className="h-48 border-0 bg-transparent" />
                    )}
                  </CardContent>
                </Card>
              </section>
            </>
          )}

          {isReviewerOnly && (
            <div className="space-y-4">
              <section aria-label={fa ? 'شاخص‌های داور' : 'Reviewer Metrics'} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatCard
                  label={fa ? 'دعوت‌نامه‌های منتظر پاسخ' : 'Pending Invitations'}
                  value={reviewer.myPendingInvitations ?? 0}
                  tone={(reviewer.myPendingInvitations ?? 0) > 0 ? 'warning' : 'default'}
                  icon={<UserCheck className="h-4 w-4" />}
                  href="/reviewer"
                />
                <StatCard
                  label={fa ? 'مقالات پذیرش‌شده در انتظار داوری' : 'Accepted Awaiting Review'}
                  value={reviewer.myPendingReviews ?? 0}
                  tone="primary"
                  icon={<Clock className="h-4 w-4" />}
                  href="/reviewer"
                />
                <StatCard
                  label={fa ? 'داوری‌های تکمیل‌شده من' : 'My Completed Reviews'}
                  value={reviewer.myCompletedReviews ?? 0}
                  tone="success"
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  href="/reviewer"
                />
              </section>

              <Card>
                <CardHeader>
                  <CardTitle>{fa ? 'مسیر سریع داوری علمی' : 'Quick Reviewer Actions'}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-3 text-xs">
                  <Link href="/reviewer">
                    <Button size="sm">
                      <UserCheck className="h-4 w-4" />
                      {fa ? 'شروع / ادامه داوری در میز کار داور' : 'Open Reviewer Workspace'}
                    </Button>
                  </Link>
                  <Link href="/inbox">
                    <Button size="sm" variant="outline">
                      <Inbox className="h-4 w-4" />
                      {fa ? 'مشاهده کارتابل و مهلت‌ها' : 'View Task Inbox'}
                    </Button>
                  </Link>
                  <Link href="/settings">
                    <Button size="sm" variant="outline">
                      {fa ? 'تکمیل رشته / تخصص و تغییر رمز عبور' : 'Profile & Change Password'}
                    </Button>
                  </Link>
                  <Link href="/help">
                    <Button size="sm" variant="ghost">
                      {fa ? 'راهنمای داوران' : 'Reviewer Guide'}
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </div>
          )}

          {!isAdminOrEditor && !isReviewerOnly && (
            <section aria-label={fa ? 'شاخص‌های پژوهشگر' : 'Researcher Metrics'} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard
                label={t.dashboard.myArticles}
                value={author.myArticles ?? 0}
                tone="primary"
                icon={<Files className="h-4 w-4" />}
                href="/articles"
              />
              {isTranslatorOnly && (
                <StatCard
                  label={fa ? 'میز کار بررسی اولیه' : 'First-Pass Tasks'}
                  value={fa ? 'مشاهده وظایف' : 'Open Queue'}
                  tone="info"
                  icon={<Languages className="h-4 w-4" />}
                  href="/translator"
                />
              )}
              <StatCard
                label={t.dashboard.accepted}
                value={author.myAccepted ?? 0}
                tone="success"
                icon={<CheckCircle2 className="h-4 w-4" />}
                href="/articles"
              />
            </section>
          )}
        </>
      )}
      <Modal
        open={Boolean(selectedReviewerId)}
        onClose={() => {
          setSelectedReviewerId(null);
          setReviewerDetail(null);
        }}
        title={
          reviewerDetail
            ? `${reviewerDetail.firstNameFa || reviewerDetail.firstName} ${reviewerDetail.lastNameFa || reviewerDetail.lastName}`
            : fa
              ? 'پروفایل و مقالات داور'
              : 'Reviewer Profile & Articles'
        }
        size="lg"
        footer={
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSelectedReviewerId(null);
              setReviewerDetail(null);
            }}
          >
            {fa ? 'بستن' : 'Close'}
          </Button>
        }
      >
        {loadingReviewerDetail ? (
          <LoadingState rows={4} />
        ) : reviewerDetail ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-surface-muted/40 p-3 sm:grid-cols-2">
              <div><span className="text-muted-foreground">{fa ? 'ایمیل: ' : 'Email: '}</span><span className="font-mono" dir="ltr">{reviewerDetail.email}</span></div>
              <div><span className="text-muted-foreground">{fa ? 'تخصص: ' : 'Discipline: '}</span><span>{reviewerDetail.discipline || '—'}</span></div>
              <div><span className="text-muted-foreground">{fa ? 'دانشگاه: ' : 'University: '}</span><span>{reviewerDetail.university || '—'}</span></div>
              <div><span className="text-muted-foreground">{fa ? 'سقف ظرفیت: ' : 'Capacity: '}</span><span className="font-semibold tabular-nums">{reviewerDetail.reviewerProfile?.maxConcurrent ?? 22}</span></div>
              <div className="sm:col-span-2 flex flex-wrap gap-1.5">
                {(reviewerDetail.userRoles || []).map((ur: any) => (
                  <Badge key={ur.id} tone="info">{fa ? ur.role?.nameFa || ur.role?.code : ur.role?.code}</Badge>
                ))}
              </div>
            </div>

            {(() => {
              const assigns: any[] = (reviewerDetail.reviewAssignments || []).filter((a: any) => !a.isReplaced);
              const completed = assigns.filter((a: any) => (a.review ? a.review.isLocked !== false : Boolean(a.completedAt)));
              const active = assigns.filter((a: any) => (a.review ? a.review.isLocked === false : !a.completedAt));
              const pending: any[] = (reviewerDetail.reviewerInvitations || []).filter((inv: any) => inv.status === 'PENDING');
              const outOfScopeDeclined: any[] = (reviewerDetail.reviewerInvitations || []).filter((inv: any) => inv.status === 'DECLINED' && inv.isOutOfScope);
              const total = completed.length + active.length + pending.length;
              const pct = total > 0 ? Math.round((completed.length / total) * 100) : 0;
              return (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="success">{fa ? `تکمیل‌شده: ${completed.length}` : `Completed: ${completed.length}`}</Badge>
                    <Badge tone="info">{fa ? `در حال داوری: ${active.length}` : `Active: ${active.length}`}</Badge>
                    <Badge tone="warning">{fa ? `دعوت در انتظار: ${pending.length}` : `Pending: ${pending.length}`}</Badge>
                    {outOfScopeDeclined.length > 0 && (
                      <Badge tone="danger">{fa ? `اعلام عدم ارتباط: ${outOfScopeDeclined.length}` : `Out-of-Scope Declined: ${outOfScopeDeclined.length}`}</Badge>
                    )}
                    <span className="font-semibold tabular-nums text-foreground">{fa ? `پیشرفت: ${pct}%` : `Progress: ${pct}%`}</span>
                  </div>

                  <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-md border border-border p-2">
                    {completed.map((a: any) => (
                      <Link
                        key={`c-${a.id}`}
                        href={`/articles/${a.round?.article?.id}`}
                        className="flex items-center justify-between gap-2 rounded border border-emerald-200 bg-emerald-50/50 px-2.5 py-2 hover:bg-emerald-50"
                      >
                        <div className="min-w-0">
                          <span className="ds-code font-medium text-primary">{a.round?.article?.trackingCode}</span>{' '}
                          <span dir="auto" className="line-clamp-2 break-words text-foreground">{fa ? a.round?.article?.titleFa || a.round?.article?.title : a.round?.article?.title}</span>
                        </div>
                        {a.review?.isInScope === false ? (
                          <Badge tone="danger">{fa ? 'رد (عدم ارتباط)' : 'Out of Scope'}</Badge>
                        ) : (
                          <Badge tone="success">
                            {fa
                              ? `تکمیل (${a.review?.normalizedScore ?? '—'}%)`
                              : `Done (${a.review?.normalizedScore ?? '—'}%)`}
                          </Badge>
                        )}
                      </Link>
                    ))}
                    {active.map((a: any) => (
                      <Link
                        key={`a-${a.id}`}
                        href={`/articles/${a.round?.article?.id}`}
                        className="flex items-center justify-between gap-2 rounded border border-sky-200 bg-sky-50/50 px-2.5 py-2 hover:bg-sky-50"
                      >
                        <div className="min-w-0">
                          <span className="ds-code font-medium text-primary">{a.round?.article?.trackingCode}</span>{' '}
                          <span dir="auto" className="line-clamp-2 break-words text-foreground">{fa ? a.round?.article?.titleFa || a.round?.article?.title : a.round?.article?.title}</span>
                        </div>
                        <Badge tone="info">{fa ? 'فعال' : 'Active'}</Badge>
                      </Link>
                    ))}
                    {pending.map((inv: any) => (
                      <Link
                        key={`p-${inv.id}`}
                        href={`/articles/${inv.round?.article?.id}`}
                        className="flex items-center justify-between gap-2 rounded border border-amber-200 bg-amber-50/50 px-2.5 py-2 hover:bg-amber-50"
                      >
                        <div className="min-w-0">
                          <span className="ds-code font-medium text-primary">{inv.round?.article?.trackingCode}</span>{' '}
                          <span dir="auto" className="line-clamp-2 break-words text-foreground">{fa ? inv.round?.article?.titleFa || inv.round?.article?.title : inv.round?.article?.title}</span>
                        </div>
                        <Badge tone="warning">{fa ? 'در انتظار' : 'Pending'}</Badge>
                      </Link>
                    ))}
                    {outOfScopeDeclined.map((inv: any) => (
                      <Link
                        key={`o-${inv.id}`}
                        href={`/articles/${inv.round?.article?.id}`}
                        className="flex items-center justify-between gap-2 rounded border border-rose-200 bg-rose-50/50 px-2.5 py-2 hover:bg-rose-50"
                      >
                        <div className="min-w-0">
                          <span className="ds-code font-medium text-primary">{inv.round?.article?.trackingCode}</span>{' '}
                          <span dir="auto" className="line-clamp-2 break-words text-foreground">{fa ? inv.round?.article?.titleFa || inv.round?.article?.title : inv.round?.article?.title}</span>
                        </div>
                        <Badge tone="danger">{fa ? 'خارج از محور' : 'Out of Scope'}</Badge>
                      </Link>
                    ))}
                    {total === 0 && outOfScopeDeclined.length === 0 && (
                      <div className="py-4 text-center text-muted-foreground">{fa ? 'هیچ مقاله‌ای به این داور تخصیص داده نشده است.' : 'No articles assigned.'}</div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        ) : (
          <EmptyState title={fa ? 'عدم دسترسی به اطلاعات پروفایل داور' : 'Unable to load reviewer profile'} />
        )}
      </Modal>
    </PageContainer>
  );
}
