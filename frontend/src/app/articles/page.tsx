'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ExternalLink, FilePlus2, Pencil, Plus } from 'lucide-react';
import { labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import {
  BulkActionBar,
  Button,
  DataColumn,
  DataTable,
  FilterToolbar,
  FormField,
  IconButton,
  Input,
  Modal,
  PageContainer,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
  Tabs,
  Textarea,
  useToast,
} from '@/design-system';

const ALL_STATUSES = [
  'DRAFT', 'SUBMITTED', 'TECHNICAL_CHECK', 'INITIAL_SCREENING',
  'AWAITING_EDITOR_ASSIGNMENT', 'AWAITING_REVIEWER_ASSIGNMENT',
  'REVIEWER_INVITATION', 'UNDER_REVIEW', 'REVIEW_COMPLETED',
  'AWAITING_DECISION', 'MINOR_REVISION', 'MAJOR_REVISION',
  'RESUBMITTED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN',
  'IN_PRODUCTION', 'PUBLISHED', 'ARCHIVED',
];

function ArticlesListContent() {
  const { activeTenantId, lang, t, hasPermission } = useAuth();
  const searchParams = useSearchParams();
  const urlStatus = searchParams.get('status') || '';
  const urlSearch = searchParams.get('search') || '';
  const urlOutOfScope = searchParams.get('outOfScope') === 'true';
  const fa = lang === 'fa';
  const { toast } = useToast();

  const [search, setSearch] = useState(urlSearch);
  const [status, setStatus] = useState(urlStatus);
  const [outOfScopeOnly, setOutOfScopeOnly] = useState(urlOutOfScope);

  useEffect(() => {
    setStatus(urlStatus);
    setOutOfScopeOnly(urlOutOfScope);
    setPage(1);
  }, [urlStatus, urlOutOfScope]);

  useEffect(() => {
    if (urlSearch) {
      setSearch(urlSearch);
      setPage(1);
    }
  }, [urlSearch]);
  const isReviewerOnly = hasPermission('review:submit') && !hasPermission('article:view_all') && !hasPermission('review:invite');
  const isSenderOnly = !hasPermission('article:view_all') && !hasPermission('review:submit') && !hasPermission('review:invite');
  const pageTitle = isSenderOnly ? (fa ? 'مقالات ارسالی من' : 'My Submitted Articles') : (fa ? 'مقالات دریافتی' : 'Received Articles');
  const [myStateFilter, setMyStateFilter] = useState<string>('');
  const availableStatuses = ALL_STATUSES;
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{ items: any[]; total: number; limit: number }>({
    items: [],
    total: 0,
    limit: 15,
  });

  // Create / Edit Modal states
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [formState, setFormState] = useState({ title: '', titleFa: '', articleType: 'Original Article', abstract: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!activeTenantId) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '15' });
      if (search) qs.set('search', search);
      if (status) qs.set('status', status);
      if (outOfScopeOnly) qs.set('outOfScope', 'true');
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
  }, [activeTenantId, search, status, outOfScopeOnly, page]);

  const openEdit = (a: any) => {
    setEditItem(a);
    setFormState({
      title: a.title || '',
      titleFa: a.titleFa || '',
      articleType: a.articleType || 'Original Article',
      abstract: a.abstract || '',
    });
  };

  const handleSaveCreate = async () => {
    setSaving(true);
    try {
      await apiFetch('/articles', {
        method: 'POST',
        body: JSON.stringify(formState),
      });
      toast({ tone: 'success', title: fa ? 'پیش‌نویس مقاله ایجاد شد' : 'Article draft created' });
      setCreateOpen(false);
      setFormState({ title: '', titleFa: '', articleType: 'Original Article', abstract: '' });
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to create article' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editItem) return;
    setSaving(true);
    try {
      await apiFetch(`/articles/${editItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify(formState),
      });
      toast({ tone: 'success', title: fa ? 'اطلاعات مقاله بروزرسانی شد' : 'Article updated' });
      setEditItem(null);
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to update article' });
    } finally {
      setSaving(false);
    }
  };

  const quickTabs = isReviewerOnly
    ? [
        { key: '', label: fa ? 'همه' : 'All' },
        { key: 'INVITED_PENDING', label: fa ? 'در انتظار پاسخ' : 'Pending Response' },
        { key: 'ACCEPTED_FOR_REVIEW', label: fa ? 'پذیرفته‌شده برای داوری' : 'Accepted for Review' },
        { key: 'DECLINED_FOR_REVIEW', label: fa ? 'عدم پذیرش' : 'Declined' },
        { key: 'REVIEW_COMPLETED', label: fa ? 'داوری‌شده' : 'Reviewed' },
      ]
    : [
        { key: '', label: fa ? 'همه' : 'All' },
        { key: 'SUBMITTED', label: labelStatus('SUBMITTED', lang) },
        { key: 'UNDER_REVIEW', label: labelStatus('UNDER_REVIEW', lang) },
        { key: 'AWAITING_DECISION', label: labelStatus('AWAITING_DECISION', lang) },
        { key: 'ACCEPTED', label: labelStatus('ACCEPTED', lang) },
        { key: 'REJECTED', label: labelStatus('REJECTED', lang) },
        { key: 'OUT_OF_SCOPE', label: fa ? 'خارج از محور کنگره' : 'Out of Scope' },
      ];

  const displayedItems = isReviewerOnly && myStateFilter
    ? data.items.filter((a) => a.myReviewState === myStateFilter)
    : data.items;

  const dupTitleSet = new Set<string>();
  const titleCounts = new Map<string, number>();
  for (const it of data.items) {
    const key = String(it.title || it.titleFa || '').trim().toLowerCase();
    if (!key) continue;
    titleCounts.set(key, (titleCounts.get(key) || 0) + 1);
  }
  for (const [k, cnt] of titleCounts.entries()) {
    if (cnt > 1) dupTitleSet.add(k);
  }

  const columns: DataColumn<any>[] = [
    {
      key: 'trackingCode',
      header: t.common.trackingId,
      sortable: true,
      sortValue: (a) => a.trackingCode,
      render: (a) => (
        <Link href={`/articles/${a.id}`} className="whitespace-nowrap ds-code font-medium text-primary hover:underline">
          {a.trackingCode}
        </Link>
      ),
    },
    {
      key: 'title',
      header: t.common.title,
      sortable: true,
      sortValue: (a) => a.titleFa || a.title || '',
      render: (a) => {
        const isDup = dupTitleSet.has(String(a.title || a.titleFa || '').trim().toLowerCase());
        return (
          <div className="flex max-w-md min-w-0 flex-wrap items-start gap-1.5">
            <Link href={`/articles/${a.id}`} dir="auto" className="line-clamp-2 break-words leading-snug font-medium text-foreground hover:text-primary">
              {fa ? a.titleFa || a.title : a.title}
            </Link>
            {isDup && (
              <span className="shrink-0 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                {fa ? 'تکراری؟' : 'Dup?'}
              </span>
            )}
            {a.isOutOfScope && (
              <span
                title={a.outOfScopeReason || ''}
                className="shrink-0 rounded border border-rose-300 bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
              >
                {fa ? 'خارج از محور' : 'Out of Scope'}
              </span>
            )}
          </div>
        );
      },
    },
    ...(!isReviewerOnly
      ? [
          {
            key: 'authors',
            header: fa ? 'نویسندگان' : 'Authors',
            sortable: false,
            render: (a: any) => {
              const names = (a.authors || [])
                .map((au: any) => `${au.firstName || ''} ${au.lastName || ''}`.replace(/\s+-\s*$/, '').trim())
                .filter(Boolean);
              const text = names.length ? names.join(fa ? '، ' : ', ') : '—';
              return (
                <div dir="auto" title={text} className="max-w-xs text-xs leading-5 text-muted-foreground">
                  {text}
                </div>
              );
            },
          } as DataColumn<any>,
          {
            key: 'reviewers',
            header: fa ? 'داوران' : 'Reviewers',
            sortable: false,
            render: (a: any) => {
              const revs: any[] = a.reviewerSummary || [];
              if (!revs.length) return <span className="text-xs text-muted-foreground">—</span>;
              return (
                <div className="flex max-w-xs flex-wrap gap-1">
                  {revs.map((rv: any) => {
                    const label = fa ? rv.nameFa || rv.name : rv.name || rv.nameFa;
                    const suffix =
                      rv.state === 'COMPLETED'
                        ? fa ? '✓' : '✓'
                        : rv.state === 'ACTIVE'
                          ? fa ? 'فعال' : 'active'
                          : fa ? 'در انتظار' : 'pending';
                    const cls =
                      rv.state === 'COMPLETED'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200'
                        : rv.state === 'ACTIVE'
                          ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200'
                          : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200';
                    return (
                      <span
                        key={`${rv.id}-${rv.state}`}
                        className={`inline-flex whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] font-medium ${cls}`}
                      >
                        {label} ({suffix})
                      </span>
                    );
                  })}
                </div>
              );
            },
          } as DataColumn<any>,
        ]
      : []),
    {
      key: 'articleType',
      header: t.common.studyType,
      sortable: true,
      sortValue: (a) => a.articleType || '',
      render: (a) => {
        const raw = a.articleType || '—';
        const clean = fa ? raw.split('(')[0].trim() || raw : raw;
        return (
          <span
            title={raw}
            className="inline-flex whitespace-nowrap rounded-md border border-border/80 bg-surface-muted/50 px-2 py-0.5 text-xs font-medium text-muted-foreground"
          >
            {clean}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: isReviewerOnly ? (fa ? 'وضعیت من نسبت به مقاله' : 'My Review Status') : t.common.status,
      sortable: true,
      sortValue: (a) => (isReviewerOnly ? a.myReviewState || '' : a.status),
      render: (a) => {
        if (isReviewerOnly) {
          const st = a.myReviewState;
          if (st === 'REVIEW_COMPLETED') return <StatusBadge status="REVIEW_COMPLETED" label={fa ? 'داوری‌شده' : 'Reviewed'} />;
          if (st === 'ACCEPTED_FOR_REVIEW') return <StatusBadge status="UNDER_REVIEW" label={fa ? 'پذیرفته‌شده برای داوری' : 'Accepted for Review'} />;
          if (st === 'DECLINED_FOR_REVIEW') return <StatusBadge status="REJECTED" label={fa ? 'عدم پذیرش برای داوری' : 'Declined'} />;
          return <StatusBadge status="PENDING" label={fa ? 'در انتظار پاسخ' : 'Pending Response'} />;
        }
        return <StatusBadge status={a.status} label={labelStatus(a.status, lang)} />;
      },
    },
    {
      key: 'updatedAt',
      header: t.common.updatedAt,
      sortable: true,
      sortValue: (a) => a.updatedAt,
      render: (a) => <span className="text-xs tabular-nums text-muted-foreground">{formatDate(a.updatedAt, lang)}</span>,
    },
    {
      key: 'actions',
      header: fa ? 'عملیات' : 'Actions',
      align: 'end',
      render: (a) => (
        <div className="inline-flex items-center gap-1">
          {a.status === 'DRAFT' && (
            <IconButton label={fa ? 'ویرایش سریع' : 'Quick Edit'} size="sm" variant="ghost" onClick={() => openEdit(a)}>
              <Pencil className="h-3.5 w-3.5" />
            </IconButton>
          )}
          <Link
            href={`/articles/${a.id}`}
            target="_blank"
            rel="noopener noreferrer"
            title={fa ? 'باز کردن در تب جدید' : 'Open in new tab'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted hover:text-primary"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      ),
    },
  ];

  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
  const totalPages = Math.max(1, Math.ceil(data.total / (data.limit || 15)));

  const exportSelectedCsv = () => {
    const chosen = data.items.filter((a) => selectedIds.includes(a.id));
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const csv = [
      'TrackingCode,Title,StudyType,Status,OutOfScope,OutOfScopeReason',
      ...chosen.map((a) =>
        [
          esc(a.trackingCode),
          esc(a.titleFa || a.title || ''),
          esc(a.articleType || ''),
          esc(a.status || ''),
          esc(a.isOutOfScope ? 'YES' : 'NO'),
          esc(a.outOfScopeReason || ''),
        ].join(','),
      ),
    ].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const el = document.createElement('a');
    el.href = url;
    el.download = 'selected-articles.csv';
    el.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PageContainer className="space-y-4">
      <PageHeader
        title={pageTitle}
        description={
          isReviewerOnly
            ? fa ? 'مقالات مرتبط با فرآیند داوری شما' : 'Articles assigned to your review workflow'
            : fa ? 'فهرست، جستجو، ویرایش و پیگیری وضعیت مقالات دریافتی در دوره فعال' : 'Browse, search, edit, and track received manuscripts'
        }
        actions={
          hasPermission('article:create') && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setFormState({ title: '', titleFa: '', articleType: 'Original Article', abstract: '' });
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                {fa ? 'ثبت سریع پیش‌نویس' : 'Quick Draft'}
              </Button>
              <Link href="/submit">
                <Button size="sm">
                  <FilePlus2 className="h-4 w-4" />
                  {t.nav.submit}
                </Button>
              </Link>
            </div>
          )
        }
      />

      <Tabs
        items={quickTabs}
        activeKey={
          isReviewerOnly
            ? myStateFilter
            : outOfScopeOnly
              ? 'OUT_OF_SCOPE'
              : (quickTabs.some((qt) => qt.key === status) ? status : '')
        }
        onChange={(k) => {
          setPage(1);
          if (isReviewerOnly) setMyStateFilter(k);
          else if (k === 'OUT_OF_SCOPE') {
            setStatus('');
            setOutOfScopeOnly(true);
          } else {
            setOutOfScopeOnly(false);
            setStatus(k);
          }
        }}
      />

      <BulkActionBar
        count={selectedIds.length}
        label={fa ? `${selectedIds.length} مقاله انتخاب‌شده` : `${selectedIds.length} selected`}
        onClear={() => setSelectedIds([])}
        clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
        actions={
          <Button size="xs" variant="outline" onClick={exportSelectedCsv}>
            {fa ? 'خروجی CSV' : 'Export CSV'}
          </Button>
        }
      />

      <DataTable
        data={displayedItems}
        columns={columns}
        rowKey={(a) => a.id}
        loading={loading}
        error={error}
        onRetry={() => void load()}
        selectable
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        density={density}
        enableColumnToggle
        columnToggleLabel={fa ? 'ستون‌ها' : 'Columns'}
        emptyTitle={t.common.noData}
        emptyDescription={fa ? 'مقاله‌ای با این فیلتر یافت نشد.' : 'No articles match the current filters.'}
        toolbar={
          <FilterToolbar
            search={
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
            }
            filters={
              !isReviewerOnly ? (
                <Select
                  aria-label={t.common.allStatuses}
                  value={status}
                  onChange={(e) => {
                    setPage(1);
                    setStatus(e.target.value);
                  }}
                  className="w-full sm:w-48"
                >
                  <option value="">{t.common.allStatuses}</option>
                  {availableStatuses.map((s) => (
                    <option key={s} value={s}>
                      {labelStatus(s, lang)}
                    </option>
                  ))}
                </Select>
              ) : undefined
            }
            actions={
              <Button
                size="xs"
                variant="ghost"
                onClick={() => setDensity((d) => (d === 'comfortable' ? 'compact' : 'comfortable'))}
              >
                {density === 'comfortable' ? (fa ? 'نمای فشرده' : 'Compact') : fa ? 'نمای استاندارد' : 'Comfortable'}
              </Button>
            }
          />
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

      {/* Quick Create / Edit Modal */}
      <Modal
        open={createOpen || Boolean(editItem)}
        onClose={() => {
          setCreateOpen(false);
          setEditItem(null);
        }}
        title={editItem ? (fa ? `ویرایش مقاله (${editItem.trackingCode})` : `Edit ${editItem.trackingCode}`) : fa ? 'ثبت سریع پیش‌نویس مقاله' : 'Quick Create Article Draft'}
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCreateOpen(false);
                setEditItem(null);
              }}
            >
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button size="sm" loading={saving} onClick={() => void (editItem ? handleSaveEdit() : handleSaveCreate())}>
              {fa ? 'ذخیره' : 'Save'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label={fa ? 'عنوان انگلیسی' : 'English Title'} required>
            <Input dir="ltr" value={formState.title} onChange={(e) => setFormState({ ...formState, title: e.target.value })} />
          </FormField>
          <FormField label={fa ? 'عنوان فارسی' : 'Persian Title'}>
            <Input value={formState.titleFa} onChange={(e) => setFormState({ ...formState, titleFa: e.target.value })} />
          </FormField>
          <FormField label={fa ? 'نوع مطالعه' : 'Study Type'}>
            <Select value={formState.articleType} onChange={(e) => setFormState({ ...formState, articleType: e.target.value })}>
              <option value="Original Article">{fa ? 'پژوهشی اصیل (Original Article)' : 'Original Article'}</option>
              <option value="Systematic Review">{fa ? 'مروری نظام‌مند (Systematic Review)' : 'Systematic Review'}</option>
              <option value="Meta-Analysis">{fa ? 'فراتحلیل (Meta-Analysis)' : 'Meta-Analysis'}</option>
              <option value="Scoping Review">{fa ? 'مروری حوزه‌ای (Scoping Review)' : 'Scoping Review'}</option>
            </Select>
          </FormField>
          <FormField label={fa ? 'متن چکیده' : 'Abstract'} required>
            <Textarea rows={5} value={formState.abstract} onChange={(e) => setFormState({ ...formState, abstract: e.target.value })} />
          </FormField>
        </div>
      </Modal>
    </PageContainer>
  );
}

export default function ArticlesListPage() {
  return (
    <Suspense fallback={<PageContainer className="py-10 text-sm text-muted-foreground">Loading...</PageContainer>}>
      <ArticlesListContent />
    </Suspense>
  );
}
