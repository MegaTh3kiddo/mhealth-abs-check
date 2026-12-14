'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
  LoadingState,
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeTenantId) return;
    setLoading(true);
    Promise.all([
      apiFetch('/reports/dashboard', { tenantId: activeTenantId }).then(setData).catch(() => {}),
      apiFetch<any>('/articles?page=1&limit=7', { tenantId: activeTenantId })
        .then((res) => setRecentArticles(res.items || []))
        .catch(() => {}),
    ]).finally(() => setLoading(false));
  }, [activeTenantId]);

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

  const studyTypeData = useMemo(
    () =>
      (data?.studyTypeBreakdown || []).map((item: any) => ({
        name: item.studyType,
        value: item.count,
      })),
    [data],
  );

  const workloadData = data?.reviewerWorkload || [];

  const actionItems = useMemo(() => {
    const submittedCount = statusCounts.SUBMITTED || 0;
    const awaitingDecisionCount = statusCounts.AWAITING_DECISION || 0;
    const overdueCount = admin.overdueReviews || 0;
    const items = [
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
        key: 'overdue',
        count: overdueCount,
        title: fa ? 'داوری‌های دارای تأخیر' : 'Overdue Peer Reviews',
        hint: fa ? 'دعوت‌نامه‌ها یا داوری‌هایی که از مهلت مقرر گذشته‌اند' : 'Assignments past their scheduled review deadline',
        href: '/assignments',
        cta: fa ? 'پیگیری مهلت‌ها' : 'Inspect Deadlines',
        tone: overdueCount > 0 ? ('danger' as const) : ('neutral' as const),
        icon: AlertTriangle,
      },
    ];
    return items;
  }, [statusCounts, admin.overdueReviews, fa]);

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

      {loading ? (
        <LoadingState rows={4} />
      ) : (
        <>
          {isAdminOrEditor && (
            <>
              {/* Compact 4-Metric Executive Strip */}
              <section aria-label={fa ? 'شاخص‌های کلیدی' : 'Executive Metrics'} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label={t.dashboard.totalArticles}
                  value={admin.totalArticles ?? 0}
                  tone="primary"
                  icon={<Files className="h-4 w-4" />}
                  href="/articles"
                />
                <StatCard
                  label={t.dashboard.underReview}
                  value={admin.underReview ?? 0}
                  tone="info"
                  icon={<Clock className="h-4 w-4" />}
                  href="/assignments"
                />
                <StatCard
                  label={t.dashboard.overdueReviews}
                  value={admin.overdueReviews ?? 0}
                  tone={(admin.overdueReviews ?? 0) > 0 ? 'danger' : 'default'}
                  icon={<AlertTriangle className="h-4 w-4" />}
                  href="/assignments"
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
                              <Button size="xs" variant={item.count > 0 ? 'outline' : 'ghost'}>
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

              {/* Analytical Charts: Horizontal Status Bar + Reviewer Workload + Study Type */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-4">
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

                <Card className="lg:col-span-4">
                  <CardHeader>
                    <CardTitle>{fa ? 'بار کاری داوران در برابر ظرفیت' : 'Reviewer Workload vs Capacity'}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex h-72 flex-col justify-between">
                    {workloadData.length ? (
                      <>
                        <div dir="ltr" className="min-h-0 flex-1">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={workloadData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--chart-grid))" vertical={false} />
                              <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: 'hsl(var(--surface))',
                                  borderColor: 'hsl(var(--border))',
                                  borderRadius: '8px',
                                  fontSize: '12px',
                                }}
                              />
                              <Bar name={fa ? 'داوری فعال' : 'Active'} dataKey="active" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                              <Bar name={fa ? 'سقف ظرفیت' : 'Capacity'} dataKey="capacity" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="flex items-center justify-center gap-5 pt-2 text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: 'hsl(var(--chart-1))' }} />
                            {fa ? 'داوری فعال' : 'Active'}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: 'hsl(var(--chart-2))' }} />
                            {fa ? 'سقف ظرفیت' : 'Capacity'}
                          </span>
                        </div>
                      </>
                    ) : (
                      <EmptyState title={t.common.noData} className="h-full border-0 bg-transparent" />
                    )}
                  </CardContent>
                </Card>

                <Card className="lg:col-span-4">
                  <CardHeader>
                    <CardTitle>{fa ? 'نوع مطالعه' : 'Study Types'}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex h-72 flex-col justify-between">
                    {studyTypeData.length ? (
                      <>
                        <div dir="ltr" className="min-h-0 flex-1">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={studyTypeData}
                                dataKey="value"
                                nameKey="name"
                                cx="50%"
                                cy="50%"
                                innerRadius={42}
                                outerRadius={68}
                                paddingAngle={3}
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
                        <ul className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2 text-[11px] text-muted-foreground">
                          {studyTypeData.map((item: any, idx: number) => (
                            <li key={idx} className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                              <span className="max-w-[120px] truncate">{item.name}</span>
                              <span className="font-semibold tabular-nums text-foreground">({item.value})</span>
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <EmptyState title={t.common.noData} className="h-full border-0 bg-transparent" />
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {isReviewerOnly && (
            <section aria-label={fa ? 'شاخص‌های داور' : 'Reviewer Metrics'} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard
                label={t.dashboard.pendingInvitations}
                value={reviewer.myPendingInvitations ?? 0}
                tone={(reviewer.myPendingInvitations ?? 0) > 0 ? 'warning' : 'default'}
                icon={<UserCheck className="h-4 w-4" />}
                href="/reviewer"
              />
              <StatCard
                label={t.dashboard.pendingReviews}
                value={reviewer.myPendingReviews ?? 0}
                tone="primary"
                icon={<Clock className="h-4 w-4" />}
                href="/reviewer"
              />
              <StatCard
                label={t.dashboard.myArticles}
                value={author.myArticles ?? 0}
                icon={<Files className="h-4 w-4" />}
                href="/articles"
              />
            </section>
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
    </PageContainer>
  );
}
