'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import { Badge, Button, Card, CardContent, CardHeader, Input, Select } from '@/components/ui';

export default function ArticlesListPage() {
  const { activeTenantId, lang, t } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: any[]; total: number; limit: number }>({
    items: [],
    total: 0,
    limit: 15,
  });

  useEffect(() => {
    if (!activeTenantId) return;
    const qs = new URLSearchParams({ page: String(page), limit: '15' });
    if (search) qs.set('search', search);
    if (status) qs.set('status', status);
    apiFetch<any>(`/articles?${qs.toString()}`, { tenantId: activeTenantId })
      .then(setData)
      .catch(() => {});
  }, [activeTenantId, search, status, page]);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-base font-bold">{t.nav.articles}</h1>
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder={t.common.search}
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="w-56"
          />
          <Select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            className="w-48"
          >
            <option value="">{t.common.allStatuses}</option>
            {[
              'DRAFT', 'SUBMITTED', 'TECHNICAL_CHECK', 'INITIAL_SCREENING',
              'AWAITING_EDITOR_ASSIGNMENT', 'AWAITING_REVIEWER_ASSIGNMENT',
              'REVIEWER_INVITATION', 'UNDER_REVIEW', 'REVIEW_COMPLETED',
              'AWAITING_DECISION', 'MINOR_REVISION', 'MAJOR_REVISION',
              'RESUBMITTED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN',
              'IN_PRODUCTION', 'PUBLISHED', 'ARCHIVED',
            ].map((s) => (
              <option key={s} value={s}>
                {labelStatus(s, lang)}
              </option>
            ))}
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <th className="py-2.5 text-start">{t.common.trackingId}</th>
                <th className="py-2.5 text-start">{t.common.title}</th>
                <th className="py-2.5 text-start">{t.common.studyType}</th>
                <th className="py-2.5 text-start">{t.common.status}</th>
                <th className="py-2.5 text-start">{t.common.updatedAt}</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((a) => (
                <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40">
                  <td className="py-3 font-mono text-xs">
                    <Link href={`/articles/${a.id}`} className="text-teal-700 hover:underline dark:text-teal-400">
                      {a.trackingCode}
                    </Link>
                  </td>
                  <td className="py-3 font-medium">
                    <Link href={`/articles/${a.id}`}>{lang === 'fa' ? a.titleFa || a.title : a.title}</Link>
                  </td>
                  <td className="py-3 text-xs text-slate-500">{a.articleType}</td>
                  <td className="py-3">
                    <Badge tone={a.status === 'ACCEPTED' || a.status === 'PUBLISHED' ? 'success' : a.status === 'REJECTED' ? 'danger' : 'info'}>
                      {labelStatus(a.status, lang)}
                    </Badge>
                  </td>
                  <td className="py-3 text-xs text-slate-500">{formatDate(a.updatedAt, lang)}</td>
                </tr>
              ))}
              {!data.items.length && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-slate-400">
                    {t.common.noData}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <span>{t.common.total}: {data.total}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {t.common.prev}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page * data.limit >= data.total}
              onClick={() => setPage((p) => p + 1)}
            >
              {t.common.next}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
