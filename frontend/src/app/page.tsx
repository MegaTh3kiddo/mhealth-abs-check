'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  Files,
  Languages,
  Scale,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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
  PageHeader,
  StatCard,
  StatusBadge,
} from '@/design-system';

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
      apiFetch<any>('/articles?page=1&limit=6', { tenantId: activeTenantId })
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

  const studyTypeData = (data?.studyTypeBreakdown || []).map((item: any) => ({
    name: item.studyType,
    value: item.count,
  }));
  const workloadData = data?.reviewerWorkload || [];
  const CHART_COLORS = [
    'hsl(var(--chart-1))',
    'hsl(var(--chart-2))',
    'hsl(var(--chart-3))',
    'hsl(var(--chart-4))',
    'hsl(var(--chart-5))',
    'hsl(var(--chart-6))',
  ];

  const chartData = (data?.statusBreakdown || []).map((item: any) => ({
    name: labelStatus(item.status, lang),
    count: item.count,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t.dashboard.welcome}، ${displayName}`}
        description={`${t.dashboard.subtitle} — ${fa ? activeTenant?.nameFa || activeTenant?.name : activeTenant?.name}`}
        status={
          <div className="flex flex-wrap gap-1.5">
            {user?.roles?.map((r, i) => (
              <Badge key={i} tone="primary">
                {fa ? r.nameFa : r.name}
              </Badge>
            ))}
          </div>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {hasPermission('article:create') && (
              <Link href="/submit">
                <Button size="sm">
                  <FilePlus2 className="h-4 w-4" />
                  {t.nav.submit}
                </Button>
              </Link>
            )}
            {hasPermission('review:invite') && (
              <Link href="/assignments">
                <Button size="sm" variant="outline">
                  <Users className="h-4 w-4" />
                  {t.nav.assignments}
                </Button>
              </Link>
            )}
            {hasPermission('article:view_all') && (
              <Link href="/decisions">
                <Button size="sm" variant="outline">
                  <Scale className="h-4 w-4" />
                  {t.nav.decisions}
                </Button>
              </Link>
            )}
            {hasPermission('review:submit') && (
              <Link href="/reviewer">
                <Button size="sm" variant="outline">
                  <UserCheck className="h-4 w-4" />
                  {t.nav.reviewer}
                </Button>
              </Link>
            )}
            {hasPermission('stage:check') && (
              <Link href="/translator">
                <Button size="sm" variant="outline">
                  <Languages className="h-4 w-4" />
                  {t.nav.translator}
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
          {/* Role-Specific Metric Grid */}
          {isAdminOrEditor && (
            <section aria-label={fa ? 'شاخص‌های مدیریتی' : 'Executive Metrics'} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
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
                label={t.dashboard.accepted}
                value={admin.accepted ?? 0}
                tone="success"
                icon={<CheckCircle2 className="h-4 w-4" />}
                href="/decisions"
              />
              <StatCard
                label={t.dashboard.acceptanceRate}
                value={`${admin.acceptanceRate ?? 0}%`}
                tone="default"
                icon={<TrendingUp className="h-4 w-4" />}
              />
              <StatCard
                label={t.dashboard.overdueReviews}
                value={admin.overdueReviews ?? 0}
                tone={(admin.overdueReviews ?? 0) > 0 ? 'danger' : 'default'}
                icon={<AlertTriangle className="h-4 w-4" />}
                href="/assignments"
              />
              <StatCard
                label={t.dashboard.totalUsers}
                value={admin.totalUsers ?? 0}
                tone="default"
                icon={<Users className="h-4 w-4" />}
                href="/admin"
              />
            </section>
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
            </section>
          )}

          {/* Main 2-Column Analytical & Activity Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>{t.dashboard.statusChart}</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                {chartData.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--chart-grid))" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--surface))',
                          borderColor: 'hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState title={t.common.noData} className="h-full border-0 bg-transparent" />
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>{t.dashboard.recentArticles}</CardTitle>
                <Link
                  href="/articles"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <span>{t.nav.articles}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent className="divide-y divide-border/70 p-0">
                {recentArticles.map((a) => (
                  <Link
                    key={a.id}
                    href={`/articles/${a.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-surface-muted/60"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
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

          {isAdminOrEditor && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>{fa ? 'توزیع نوع مطالعه مقالات' : 'Submissions by Study Type'}</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {studyTypeData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={studyTypeData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={3}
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
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState title={t.common.noData} className="h-full border-0 bg-transparent" />
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle>{fa ? 'بار کاری داوران در برابر ظرفیت' : 'Reviewer Workload vs Capacity'}</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {workloadData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={workloadData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--chart-grid))" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'hsl(var(--surface))',
                            borderColor: 'hsl(var(--border))',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar name={fa ? 'داوری فعال' : 'Active'} dataKey="active" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} maxBarSize={28} />
                        <Bar name={fa ? 'سقف ظرفیت' : 'Capacity'} dataKey="capacity" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} maxBarSize={28} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState title={t.common.noData} className="h-full border-0 bg-transparent" />
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
