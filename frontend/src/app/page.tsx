'use client';

import React, { useEffect, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader } from '@/components/ui';

export default function DashboardPage() {
  const { activeTenantId, t, hasPermission } = useAuth();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!activeTenantId) return;
    apiFetch('/reports/dashboard', { tenantId: activeTenantId })
      .then(setData)
      .catch(() => {});
  }, [activeTenantId]);

  const admin = data?.adminMetrics || {};
  const author = data?.authorMetrics || {};
  const reviewer = data?.reviewerMetrics || {};

  const kpis = [
    ...(hasPermission('reports:view')
      ? [
          { label: t.dashboard.totalUsers, value: admin.totalUsers ?? 0 },
          { label: t.dashboard.totalArticles, value: admin.totalArticles ?? 0 },
          { label: t.dashboard.underReview, value: admin.underReview ?? 0 },
          { label: t.dashboard.acceptanceRate, value: `${admin.acceptanceRate ?? 0}%` },
        ]
      : []),
    { label: t.dashboard.myArticles, value: author.myArticles ?? 0 },
    ...(hasPermission('review:submit')
      ? [
          { label: t.dashboard.pendingInvitations, value: reviewer.myPendingInvitations ?? 0 },
          { label: t.dashboard.pendingReviews, value: reviewer.myPendingReviews ?? 0 },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-slate-500">{k.label}</p>
              <p className="mt-2 text-2xl font-bold text-teal-700 dark:text-teal-400">{k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-sm font-bold">{t.dashboard.statusChart}</h2>
        </CardHeader>
        <CardContent className="h-72">
          {data?.statusBreakdown?.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.statusBreakdown}>
                <XAxis dataKey="status" tick={{ fontSize: 11 }} />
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
    </div>
  );
}
