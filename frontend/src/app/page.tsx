'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FilePlus2,
  Files,
  Scale,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import { Badge, Button, Card, CardContent, CardHeader } from '@/components/ui';

export default function DashboardPage() {
  const { user, tenants, activeTenantId, lang, t, hasPermission } = useAuth();
  const [data, setData] = useState<any>(null);
  const [recentArticles, setRecentArticles] = useState<any[]>([]);

  useEffect(() => {
    if (!activeTenantId) return;
    apiFetch('/reports/dashboard', { tenantId: activeTenantId }).then(setData).catch(() => {});
    apiFetch<any>('/articles?page=1&limit=6', { tenantId: activeTenantId })
      .then((res) => setRecentArticles(res.items || []))
      .catch(() => {});
  }, [activeTenantId]);

  const admin = data?.adminMetrics || {};
  const author = data?.authorMetrics || {};
  const reviewer = data?.reviewerMetrics || {};
  const activeTenant = tenants.find((tn) => tn.id === activeTenantId);

  const kpis = [
    ...(hasPermission('reports:view')
      ? [
          { label: t.dashboard.totalUsers, value: admin.totalUsers ?? 0, icon: Users, tone: 'text-sky-700 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-950/40' },
          { label: t.dashboard.totalArticles, value: admin.totalArticles ?? 0, icon: Files, tone: 'text-teal-700 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-950/40' },
          { label: t.dashboard.underReview, value: admin.underReview ?? 0, icon: Clock, tone: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/40' },
          { label: t.dashboard.accepted, value: admin.accepted ?? 0, icon: CheckCircle2, tone: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/40' },
          { label: t.dashboard.overdueReviews, value: admin.overdueReviews ?? 0, icon: AlertTriangle, tone: 'text-rose-700 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-950/40' },
          { label: t.dashboard.acceptanceRate, value: `${admin.acceptanceRate ?? 0}%`, icon: TrendingUp, tone: 'text-indigo-700 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/40' },
        ]
      : []),
    { label: t.dashboard.myArticles, value: author.myArticles ?? 0, icon: Files, tone: 'text-teal-700 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-950/40' },
    ...(hasPermission('review:submit')
      ? [
          { label: t.dashboard.pendingInvitations, value: reviewer.myPendingInvitations ?? 0, icon: UserCheck, tone: 'text-sky-700 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-950/40' },
          { label: t.dashboard.pendingReviews, value: reviewer.myPendingReviews ?? 0, icon: Clock, tone: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/40' },
        ]
      : []),
  ];

  const chartData = (data?.statusBreakdown || []).map((item: any) => ({
    name: labelStatus(item.status, lang),
    count: item.count,
  }));

  return (
    <div className="space-y-6">
      {/* Hero Welcome & Quick Actions */}
      <Card className="border-teal-200/70 bg-gradient-to-l from-teal-50/70 to-white dark:border-teal-900/50 dark:from-teal-950/30 dark:to-slate-900">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold">
                {t.dashboard.welcome}،{' '}
                {lang === 'fa'
                  ? `${user?.firstNameFa || user?.firstName} ${user?.lastNameFa || user?.lastName}`
                  : `${user?.firstName} ${user?.lastName}`}
              </h1>
              {user?.roles?.map((r, i) => (
                <Badge key={i} tone="info">
                  {lang === 'fa' ? r.nameFa : r.name}
                </Badge>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {t.dashboard.subtitle} —{' '}
              <strong>{lang === 'fa' ? activeTenant?.nameFa || activeTenant?.name : activeTenant?.name}</strong>
            </p>
          </div>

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
                <Button size="sm" variant="secondary">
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
          </div>
        </CardContent>
      </Card>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-slate-500">{k.label}</p>
                  <p className={`mt-1.5 text-2xl font-bold ${k.tone}`}>{k.value}</p>
                </div>
                <div className={`rounded-xl p-3 ${k.bg}`}>
                  <Icon className={`h-5 w-5 ${k.tone}`} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts + Recent Articles */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{t.dashboard.statusChart}</h2>
          </CardHeader>
          <CardContent className="h-72">
            {chartData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0f766e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">{t.common.noData}</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{t.dashboard.recentArticles}</h2>
            <Link href="/articles" className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400">
              {t.nav.articles} →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {recentArticles.map((a) => (
              <Link
                key={a.id}
                href={`/articles/${a.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3 transition hover:border-teal-300 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold">{lang === 'fa' ? a.titleFa || a.title : a.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    <span dir="ltr" className="font-mono">{a.trackingCode}</span> • {formatDate(a.updatedAt, lang)}
                  </div>
                </div>
                <Badge tone={a.status === 'ACCEPTED' || a.status === 'PUBLISHED' ? 'success' : a.status === 'REJECTED' ? 'danger' : 'info'}>
                  {labelStatus(a.status, lang)}
                </Badge>
              </Link>
            ))}
            {!recentArticles.length && <p className="py-8 text-center text-xs text-slate-400">{t.common.noData}</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
