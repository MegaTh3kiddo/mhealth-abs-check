'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Check, CheckCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import {
  AppNotification,
  getNotificationCategory,
  getNotificationVisual,
  localizeNotificationBody,
  localizeNotificationTitle,
  NotificationCategory,
  resolveNotificationLink,
} from '@/lib/notification-helpers';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
  SearchInput,
  Select,
  cn,
} from '@/design-system';

export default function NotificationsPage() {
  const { user, lang } = useAuth();
  const router = useRouter();
  const fa = lang === 'fa';

  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | NotificationCategory>('all');
  const [search, setSearch] = useState('');
  const [markingAll, setMarkingAll] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await apiFetch<AppNotification[]>('/notifications?limit=300');
      setItems(Array.isArray(list) ? list : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [user]);

  const unreadCount = useMemo(() => items.filter((n) => !n.isRead).length, [items]);
  const readCount = useMemo(() => items.filter((n) => n.isRead).length, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((n) => {
        if (statusFilter === 'unread' && n.isRead) return false;
        if (statusFilter === 'read' && !n.isRead) return false;
        if (categoryFilter !== 'all' && getNotificationCategory(n) !== categoryFilter) return false;
        if (!q) return true;
        const tFa = localizeNotificationTitle(n, true).toLowerCase();
        const tEn = (n.title || '').toLowerCase();
        const bFa = localizeNotificationBody(n, true).toLowerCase();
        const bEn = (n.body || '').toLowerCase();
        return tFa.includes(q) || tEn.includes(q) || bFa.includes(q) || bEn.includes(q);
      })
      .sort((a, b) => {
        // Unread first, then read; newest first within each group
        if (a.isRead !== b.isRead) return a.isRead ? 1 : -1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [items, statusFilter, categoryFilter, search]);

  const markOneRead = async (id: string) => {
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, isRead: true } : x)));
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {});
  };

  const markAllRead = async () => {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await apiFetch('/notifications/read-all', { method: 'PATCH' });
      setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
    } finally {
      setMarkingAll(false);
    }
  };

  const openNotification = (n: AppNotification) => {
    if (!n.isRead) void markOneRead(n.id);
    router.push(resolveNotificationLink(n));
  };

  if (loading) return <LoadingState rows={6} />;

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title={fa ? 'مرکز اعلان‌ها' : 'Notifications Center'}
        description={
          fa
            ? 'مشاهده، فیلتر و جستجوی تمام اعلان‌های خوانده‌نشده و خوانده‌شده به ترتیب اولویت'
            : 'View, filter, and search all unread and read notifications.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {unreadCount > 0 && (
              <Button size="sm" variant="outline" loading={markingAll} onClick={() => void markAllRead()}>
                <CheckCheck className="h-3.5 w-3.5" />
                {fa ? `خواندن همه (${unreadCount})` : `Mark all read (${unreadCount})`}
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {fa ? 'بروزرسانی' : 'Refresh'}
            </Button>
          </div>
        }
      />

      <Card>
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex flex-wrap rounded-lg border border-border bg-surface-muted/40 p-1 text-xs">
            {[
              { key: 'all' as const, label: fa ? `همه (${items.length})` : `All (${items.length})` },
              { key: 'unread' as const, label: fa ? `خوانده‌نشده (${unreadCount})` : `Unread (${unreadCount})` },
              { key: 'read' as const, label: fa ? `خوانده‌شده (${readCount})` : `Read (${readCount})` },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setStatusFilter(t.key)}
                className={cn(
                  'rounded-md px-3 py-1.5 font-medium transition-colors',
                  statusFilter === t.key ? 'bg-surface text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="w-48 text-xs"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as any)}
            >
              <option value="all">{fa ? 'همه موضوعات' : 'All Categories'}</option>
              <option value="overdue">{fa ? 'گذشته از مهلت' : 'Overdue'}</option>
              <option value="reminder">{fa ? 'یادآوری / نزدیک به مهلت' : 'Reminders / Due Soon'}</option>
              <option value="invitation">{fa ? 'دعوت به داوری' : 'Review Invitations'}</option>
              <option value="reopened">{fa ? 'بازگشایی داوری' : 'Review Reopened'}</option>
              <option value="decision">{fa ? 'تصمیم هیئت تحریریه' : 'Editorial Decisions'}</option>
              <option value="other">{fa ? 'سایر اعلان‌ها' : 'Other'}</option>
            </Select>
            <SearchInput
              className="w-full sm:w-64"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder={fa ? 'جستجو در عنوان، کد مقاله یا متن...' : 'Search title, code, or message...'}
            />
          </div>
        </CardHeader>

        <CardContent className="divide-y divide-border/70 p-0">
          {filtered.map((n) => {
            const cat = getNotificationCategory(n);
            const visual = getNotificationVisual(cat);
            const NotifIcon = visual.Icon;
            const titleText = localizeNotificationTitle(n, fa);
            const bodyText = localizeNotificationBody(n, fa);

            return (
              <div
                key={n.id}
                className={cn(
                  'flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-surface-muted/40',
                  visual.bar,
                  !n.isRead && 'bg-primary-soft/30',
                )}
              >
                <button
                  type="button"
                  onClick={() => openNotification(n)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-start"
                >
                  <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', visual.cls)}>
                    <NotifIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('text-sm leading-snug', !n.isRead ? 'font-bold text-foreground' : 'font-medium text-foreground/85')}>
                        {titleText}
                      </span>
                      {!n.isRead ? (
                        <Badge tone="primary">{fa ? 'جدید' : 'Unread'}</Badge>
                      ) : (
                        <Badge tone="neutral">{fa ? 'خوانده‌شده' : 'Read'}</Badge>
                      )}
                      <Badge tone="neutral">{fa ? visual.labelFa : visual.labelEn}</Badge>
                    </div>
                    {bodyText && (
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{bodyText}</p>
                    )}
                    <div className="mt-1.5 text-[11px] text-subtle-foreground tabular-nums">
                      {formatDate(n.createdAt, lang)}
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  {!n.isRead && (
                    <Button size="xs" variant="ghost" onClick={() => void markOneRead(n.id)}>
                      <Check className="h-3.5 w-3.5" />
                      {fa ? 'خوانده شد' : 'Mark read'}
                    </Button>
                  )}
                  <Button size="xs" variant="outline" onClick={() => openNotification(n)}>
                    <ExternalLink className="h-3 w-3" />
                    {fa ? 'مشاهده' : 'Open'}
                  </Button>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="p-8">
              <EmptyState
                icon={<Bell className="h-8 w-8 text-muted-foreground" />}
                title={
                  statusFilter === 'unread'
                    ? fa ? 'هیچ اعلان خوانده‌نشده‌ای باقی نمانده است' : 'No unread notifications'
                    : fa ? 'اعلانی با این فیلتر یافت نشد' : 'No matching notifications'
                }
              />
            </div>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
