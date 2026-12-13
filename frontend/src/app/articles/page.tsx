'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FilePlus2 } from 'lucide-react';
import { labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import {
  Button,
  DataColumn,
  DataTable,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
  Tabs,
} from '@/design-system';

const ALL_STATUSES = [
  'DRAFT', 'SUBMITTED', 'TECHNICAL_CHECK', 'INITIAL_SCREENING',
  'AWAITING_EDITOR_ASSIGNMENT', 'AWAITING_REVIEWER_ASSIGNMENT',
  'REVIEWER_INVITATION', 'UNDER_REVIEW', 'REVIEW_COMPLETED',
  'AWAITING_DECISION', 'MINOR_REVISION', 'MAJOR_REVISION',
  'RESUBMITTED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN',
  'IN_PRODUCTION', 'PUBLISHED', 'ARCHIVED',
];

export default function ArticlesListPage() {
  const { activeTenantId, lang, t, hasPermission } = useAuth();
  const fa = lang === 'fa';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{ items: any[]; total: number; limit: number }>({
    items: [],
    total: 0,
    limit: 15,
  });

  const load = async () => {
    if (!activeTenantId) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '15' });
      if (search) qs.set('search', search);
      if (status) qs.set('status', status);
      const res = await apiFetch<any>(`/articles?${qs.toString()}`, { tenantId: activeTenantId });
      setData(res);
    } catch (e: any) {
      setError(e.message || 'Failed to load articles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [activeTenantId, search, status, page]);

  const quickTabs = [
    { key: '', label: fa ? 'همه' : 'All' },
    { key: 'SUBMITTED', label: labelStatus('SUBMITTED', lang) },
    { key: 'UNDER_REVIEW', label: labelStatus('UNDER_REVIEW', lang) },
    { key: 'AWAITING_DECISION', label: labelStatus('AWAITING_DECISION', lang) },
    { key: 'ACCEPTED', label: labelStatus('ACCEPTED', lang) },
    { key: 'REJECTED', label: labelStatus('REJECTED', lang) },
  ];

  const columns: DataColumn<any>[] = [
    {
      key: 'trackingCode',
      header: t.common.trackingId,
      sortable: true,
      sortValue: (a) => a.trackingCode,
      render: (a) => (
        <Link href={`/articles/${a.id}`} className="ds-code font-medium text-primary hover:underline">
          {a.trackingCode}
        </Link>
      ),
    },
    {
      key: 'title',
      header: t.common.title,
      sortable: true,
      sortValue: (a) => a.titleFa || a.title || '',
      render: (a) => (
        <Link href={`/articles/${a.id}`} className="block max-w-md truncate font-medium text-foreground hover:text-primary">
          {fa ? a.titleFa || a.title : a.title}
        </Link>
      ),
    },
    {
      key: 'articleType',
      header: t.common.studyType,
      sortable: true,
      sortValue: (a) => a.articleType || '',
      render: (a) => <span className="text-xs text-muted-foreground">{a.articleType || '—'}</span>,
    },
    {
      key: 'status',
      header: t.common.status,
      sortable: true,
      sortValue: (a) => a.status,
      render: (a) => <StatusBadge status={a.status} label={labelStatus(a.status, lang)} />,
    },
    {
      key: 'updatedAt',
      header: t.common.updatedAt,
      sortable: true,
      sortValue: (a) => a.updatedAt,
      render: (a) => <span className="text-xs tabular-nums text-muted-foreground">{formatDate(a.updatedAt, lang)}</span>,
    },
  ];

  const totalPages = Math.max(1, Math.ceil(data.total / (data.limit || 15)));

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.nav.articles}
        description={fa ? 'فهرست، جستجو و پیگیری وضعیت مقالات ارسالی در دوره فعال' : 'Browse, search, and track submitted manuscripts'}
        actions={
          hasPermission('article:create') && (
            <Link href="/submit">
              <Button size="sm">
                <FilePlus2 className="h-4 w-4" />
                {t.nav.submit}
              </Button>
            </Link>
          )
        }
      />

      <Tabs
        items={quickTabs}
        activeKey={quickTabs.some((qt) => qt.key === status) ? status : ''}
        onChange={(k) => {
          setPage(1);
          setStatus(k);
        }}
      />

      <DataTable
        data={data.items}
        columns={columns}
        rowKey={(a) => a.id}
        loading={loading}
        error={error}
        onRetry={() => void load()}
        emptyTitle={t.common.noData}
        emptyDescription={fa ? 'مقاله‌ای با این فیلتر یافت نشد.' : 'No articles match the current filters.'}
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchInput
              placeholder={t.common.search}
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              onClear={() => {
                setPage(1);
                setSearch('');
              }}
              className="w-full sm:w-72"
            />
            <Select
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
              className="w-full sm:w-52"
            >
              <option value="">{t.common.allStatuses}</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {labelStatus(s, lang)}
                </option>
              ))}
            </Select>
          </div>
        }
        pagination={
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={data.total}
            onPageChange={setPage}
            prevLabel={t.common.prev}
            nextLabel={t.common.next}
          />
        }
      />
    </div>
  );
}
