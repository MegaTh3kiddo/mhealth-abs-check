'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, FilePlus2, Pencil, Plus } from 'lucide-react';
import { labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import {
  Button,
  DataColumn,
  DataTable,
  FloatingActionBar,
  FormField,
  IconButton,
  Input,
  Modal,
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

export default function ArticlesListPage() {
  const { activeTenantId, lang, t, hasPermission } = useAuth();
  const fa = lang === 'fa';
  const { toast } = useToast();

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
          <FloatingActionBar
        open={selectedIds.length > 0}
        countLabel={fa ? `${selectedIds.length} مقاله انتخاب‌شده` : `${selectedIds.length} selected`}
        onClear={() => setSelectedIds([])}
        clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
      >
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const chosen = data.items.filter((a) => selectedIds.includes(a.id));
            const csv = [
              'TrackingCode,Title,StudyType,Status',
              ...chosen.map((a) => `"${a.trackingCode}","${(a.titleFa || a.title || '').replace(/"/g, '""')}","${a.articleType}","${a.status}"`),
            ].join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const el = document.createElement('a');
            el.href = url;
            el.download = 'selected-articles.csv';
            el.click();
            URL.revokeObjectURL(url);
          }}
        >
          {fa ? 'خروجی CSV موارد انتخاب‌شده' : 'Export Selected CSV'}
        </Button>
      </FloatingActionBar>
    </div>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(data.total / (data.limit || 15)));

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.nav.articles}
        description={fa ? 'فهرست، جستجو، ویرایش و پیگیری وضعیت مقالات ارسالی در دوره فعال' : 'Browse, search, edit, and track submitted manuscripts'}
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
              <FloatingActionBar
        open={selectedIds.length > 0}
        countLabel={fa ? `${selectedIds.length} مقاله انتخاب‌شده` : `${selectedIds.length} selected`}
        onClear={() => setSelectedIds([])}
        clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
      >
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const chosen = data.items.filter((a) => selectedIds.includes(a.id));
            const csv = [
              'TrackingCode,Title,StudyType,Status',
              ...chosen.map((a) => `"${a.trackingCode}","${(a.titleFa || a.title || '').replace(/"/g, '""')}","${a.articleType}","${a.status}"`),
            ].join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const el = document.createElement('a');
            el.href = url;
            el.download = 'selected-articles.csv';
            el.click();
            URL.revokeObjectURL(url);
          }}
        >
          {fa ? 'خروجی CSV موارد انتخاب‌شده' : 'Export Selected CSV'}
        </Button>
      </FloatingActionBar>
    </div>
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
        selectable
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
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
            <FloatingActionBar
        open={selectedIds.length > 0}
        countLabel={fa ? `${selectedIds.length} مقاله انتخاب‌شده` : `${selectedIds.length} selected`}
        onClear={() => setSelectedIds([])}
        clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
      >
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const chosen = data.items.filter((a) => selectedIds.includes(a.id));
            const csv = [
              'TrackingCode,Title,StudyType,Status',
              ...chosen.map((a) => `"${a.trackingCode}","${(a.titleFa || a.title || '').replace(/"/g, '""')}","${a.articleType}","${a.status}"`),
            ].join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const el = document.createElement('a');
            el.href = url;
            el.download = 'selected-articles.csv';
            el.click();
            URL.revokeObjectURL(url);
          }}
        >
          {fa ? 'خروجی CSV موارد انتخاب‌شده' : 'Export Selected CSV'}
        </Button>
      </FloatingActionBar>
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
          <FloatingActionBar
        open={selectedIds.length > 0}
        countLabel={fa ? `${selectedIds.length} مقاله انتخاب‌شده` : `${selectedIds.length} selected`}
        onClear={() => setSelectedIds([])}
        clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
      >
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const chosen = data.items.filter((a) => selectedIds.includes(a.id));
            const csv = [
              'TrackingCode,Title,StudyType,Status',
              ...chosen.map((a) => `"${a.trackingCode}","${(a.titleFa || a.title || '').replace(/"/g, '""')}","${a.articleType}","${a.status}"`),
            ].join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const el = document.createElement('a');
            el.href = url;
            el.download = 'selected-articles.csv';
            el.click();
            URL.revokeObjectURL(url);
          }}
        >
          {fa ? 'خروجی CSV موارد انتخاب‌شده' : 'Export Selected CSV'}
        </Button>
      </FloatingActionBar>
    </div>
      </Modal>
      <FloatingActionBar
        open={selectedIds.length > 0}
        countLabel={fa ? `${selectedIds.length} مقاله انتخاب‌شده` : `${selectedIds.length} selected`}
        onClear={() => setSelectedIds([])}
        clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
      >
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const chosen = data.items.filter((a) => selectedIds.includes(a.id));
            const csv = [
              'TrackingCode,Title,StudyType,Status',
              ...chosen.map((a) => `"${a.trackingCode}","${(a.titleFa || a.title || '').replace(/"/g, '""')}","${a.articleType}","${a.status}"`),
            ].join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const el = document.createElement('a');
            el.href = url;
            el.download = 'selected-articles.csv';
            el.click();
            URL.revokeObjectURL(url);
          }}
        >
          {fa ? 'خروجی CSV موارد انتخاب‌شده' : 'Export Selected CSV'}
        </Button>
      </FloatingActionBar>
    </div>
  );
}
