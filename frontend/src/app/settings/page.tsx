'use client';

import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, History, Monitor, ShieldCheck, Smartphone, Tablet, Terminal, Trash2, User } from 'lucide-react';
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
  ConfirmationDialog,
  EmptyState,
  FormField,
  Input,
  PageContainer,
  PageHeader,
  StatusBadge,
  Tabs,
  useToast,
} from '@/design-system';

function DeviceIcon({ type }: { type?: string }) {
  if (type === 'Mobile') return <Smartphone className="h-4 w-4 text-primary" />;
  if (type === 'Tablet') return <Tablet className="h-4 w-4 text-primary" />;
  if (type === 'API Client') return <Terminal className="h-4 w-4 text-muted-foreground" />;
  return <Monitor className="h-4 w-4 text-primary" />;
}

export default function SettingsPage() {
  const { user, lang, refreshMe } = useAuth();
  const fa = lang === 'fa';
  const { toast } = useToast();

  const [tab, setTab] = useState<'profile' | 'sessions' | 'history' | 'notifications'>('profile');
  const [sessions, setSessions] = useState<any[]>([]);
  const [loginHistory, setLoginHistory] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [university, setUniversity] = useState(user?.university || '');
  const [orcid, setOrcid] = useState(user?.orcid || '');
  const [revokeTarget, setRevokeTarget] = useState<any>(null);

  const load = async () => {
    const [sess, notifs, hist] = await Promise.all([
      apiFetch<any[]>('/auth/sessions').catch(() => []),
      apiFetch<any[]>('/notifications').catch(() => []),
      apiFetch<any[]>('/auth/login-history').catch(() => []),
    ]);
    setSessions(sess);
    setNotifications(notifs);
    setLoginHistory(hist);
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title={fa ? 'تنظیمات حساب، امنیت و دستگاه‌ها' : 'Account, Security & Devices'}
        description={
          fa
            ? 'مدیریت پروفایل پژوهشی، تایید دو مرحله‌ای (2FA)، نشست‌های فعال با جزئیات دستگاه و تاریخچه ورود'
            : 'Manage researcher profile, 2FA, active sessions with device metadata, and login history.'
        }
      />

      <Tabs
        activeKey={tab}
        onChange={(k) => setTab(k as any)}
        items={[
          { key: 'profile', label: fa ? 'پروفایل و امنیت (2FA)' : 'Profile & 2FA', icon: <User className="h-3.5 w-3.5" /> },
          { key: 'sessions', label: fa ? 'نشست‌های فعال' : 'Active Sessions', count: sessions.length, icon: <Monitor className="h-3.5 w-3.5" /> },
          { key: 'history', label: fa ? 'تاریخچه ورود' : 'Login History', count: loginHistory.length, icon: <History className="h-3.5 w-3.5" /> },
          { key: 'notifications', label: fa ? 'اعلان‌ها' : 'Notifications', count: notifications.filter((n) => !n.isRead).length, icon: <Bell className="h-3.5 w-3.5" /> },
        ]}
      />

      {tab === 'profile' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{fa ? 'پروفایل پژوهشی و حساب کاربری' : 'Research Profile'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField label={fa ? 'دانشگاه / وابستگی سازمانی' : 'University / Affiliation'}>
                <Input value={university} onChange={(e) => setUniversity(e.target.value)} />
              </FormField>
              <FormField label={fa ? 'شناسه ORCID' : 'ORCID'}>
                <Input dir="ltr" placeholder="0000-0000-0000-0000" value={orcid} onChange={(e) => setOrcid(e.target.value)} />
              </FormField>
              <Button
                onClick={async () => {
                  await apiFetch('/users/me/profile', {
                    method: 'PATCH',
                    body: JSON.stringify({ university, orcid }),
                  });
                  await refreshMe();
                  toast({ tone: 'success', title: fa ? 'پروفایل با موفقیت بروزرسانی شد' : 'Profile updated' });
                }}
              >
                {fa ? 'ذخیره پروفایل' : 'Save Profile'}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <CardTitle>{fa ? 'احراز هویت دو مرحله‌ای (2FA)' : 'Two-Factor Authentication (2FA)'}</CardTitle>
              </div>
              <Badge tone={user?.twoFactorEnabled ? 'success' : 'neutral'} dot>
                {user?.twoFactorEnabled ? (fa ? 'فعال' : 'Enabled') : fa ? 'غیرفعال' : 'Disabled'}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {!user?.twoFactorEnabled ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const res = await apiFetch<any>('/auth/2fa/setup', { method: 'POST' });
                      setQrDataUrl(res.qrCodeDataUrl);
                    }}
                  >
                    {fa ? 'تولید کد QR برای فعال‌سازی' : 'Generate 2FA QR Code'}
                  </Button>
                  {qrDataUrl && (
                    <div className="space-y-3 rounded-lg border border-border p-3">
                      <img src={qrDataUrl} alt="2FA QR Code" className="h-36 w-36 rounded border border-border p-1" />
                      <div className="flex gap-2">
                        <Input
                          className="w-40"
                          dir="ltr"
                          placeholder="123456"
                          value={totpCode}
                          onChange={(e) => setTotpCode(e.target.value)}
                        />
                        <Button
                          size="sm"
                          onClick={async () => {
                            await apiFetch('/auth/2fa/enable', {
                              method: 'POST',
                              body: JSON.stringify({ code: totpCode }),
                            });
                            await refreshMe();
                            toast({ tone: 'success', title: fa ? 'احراز هویت دو مرحله‌ای فعال شد' : '2FA enabled' });
                          }}
                        >
                          {fa ? 'تایید و فعال‌سازی' : 'Verify & Enable'}
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    await apiFetch('/auth/2fa/disable', { method: 'POST' });
                    await refreshMe();
                    toast({ tone: 'warning', title: fa ? 'احراز هویت دو مرحله‌ای غیرفعال شد' : '2FA disabled' });
                  }}
                >
                  {fa ? 'غیرفعال‌سازی 2FA' : 'Disable 2FA'}
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'sessions' && (
        <Card>
          <CardHeader>
            <CardTitle>{fa ? 'نشست‌های فعال و دستگاه‌های متصل' : 'Active Sessions & Connected Devices'}</CardTitle>
            <Badge tone="info" className="tabular-nums">{sessions.length}</Badge>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {sessions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted">
                    <DeviceIcon type={s.deviceType} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {s.browser || 'Browser'} · {s.os || 'OS'}
                      </span>
                      <Badge tone="neutral">{s.deviceType || 'Desktop'}</Badge>
                      <span className="ds-code rounded bg-surface-muted px-1.5 py-0.5 text-muted-foreground">
                        {s.ipAddress || 'unknown'}
                      </span>
                    </div>
                    <div className="text-muted-foreground">
                      {fa ? 'آخرین فعالیت:' : 'Last active:'} {formatDate(s.lastActiveAt, lang)} •{' '}
                      {fa ? 'انقضا:' : 'Expires:'} {formatDate(s.expiresAt, lang)}
                    </div>
                    {s.userAgent && (
                      <div className="ds-ltr max-w-xl truncate text-[11px] text-subtle-foreground" title={s.userAgent}>
                        {s.userAgent}
                      </div>
                    )}
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => setRevokeTarget(s)}>
                  <Trash2 className="h-3.5 w-3.5 text-danger" />
                  {fa ? 'لغو نشست' : 'Revoke'}
                </Button>
              </div>
            ))}
            {!sessions.length && (
              <div className="p-6">
                <EmptyState title={fa ? 'نشست فعالی یافت نشد' : 'No active sessions'} />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'history' && (
        <Card>
          <CardHeader>
            <CardTitle>{fa ? 'تاریخچه ورود و دستگاه‌ها' : 'Login History & Device Audit'}</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {loginHistory.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface-muted">
                    <DeviceIcon type={h.deviceType} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {h.browser || 'Browser'} ({h.os || 'OS'})
                      </span>
                      <Badge tone="neutral">{h.deviceType || 'Desktop'}</Badge>
                      <span className="ds-code text-muted-foreground">{h.ipAddress || 'unknown'}</span>
                    </div>
                    {h.userAgent && (
                      <div className="ds-ltr mt-0.5 max-w-lg truncate text-[11px] text-subtle-foreground" title={h.userAgent}>
                        {h.userAgent}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <StatusBadge status={h.success ? 'COMPLETED' : 'FAILED'} label={h.success ? (fa ? 'موفق' : 'Success') : fa ? 'ناموفق' : 'Failed'} />
                  <span className="tabular-nums text-muted-foreground">{formatDate(h.createdAt, lang)}</span>
                </div>
              </div>
            ))}
            {!loginHistory.length && (
              <div className="p-6">
                <EmptyState title={fa ? 'تاریخچه‌ای ثبت نشده است' : 'No login history'} />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'notifications' && (
        <Card>
          <CardHeader>
            <CardTitle>{fa ? 'صندوق اعلان‌ها و پیام‌ها' : 'Notifications'}</CardTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await apiFetch('/notifications/read-all', { method: 'PATCH' });
                await load();
                toast({ tone: 'success', title: fa ? 'همه اعلان‌ها خوانده شد' : 'Marked all as read' });
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {fa ? 'علامت‌گذاری همه به‌عنوان خوانده‌شده' : 'Mark All Read'}
            </Button>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {notifications.map((n) => (
              <div key={n.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                <div>
                  <div className="font-semibold text-foreground">{fa ? n.titleFa || n.title : n.title}</div>
                  <div className="mt-0.5 text-muted-foreground">{fa ? n.bodyFa || n.body : n.body}</div>
                </div>
                <Badge tone={n.isRead ? 'neutral' : 'info'}>{n.isRead ? (fa ? 'خوانده‌شده' : 'Read') : fa ? 'جدید' : 'New'}</Badge>
              </div>
            ))}
            {!notifications.length && (
              <div className="p-6">
                <EmptyState title={fa ? 'اعلانی وجود ندارد' : 'No notifications'} />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <ConfirmationDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        onConfirm={async () => {
          if (!revokeTarget) return;
          await apiFetch(`/auth/sessions/${revokeTarget.id}`, { method: 'DELETE' });
          setRevokeTarget(null);
          toast({ tone: 'info', title: fa ? 'نشست با موفقیت لغو شد' : 'Session revoked' });
          await load();
        }}
        title={fa ? 'لغو نشست فعال' : 'Revoke Active Session'}
        description={
          revokeTarget
            ? fa
              ? `آیا نشست ${revokeTarget.browser || ''} روی ${revokeTarget.os || ''} (${revokeTarget.ipAddress || ''}) لغو شود؟`
              : `Revoke session from ${revokeTarget.browser || ''} on ${revokeTarget.os || ''} (${revokeTarget.ipAddress || ''})?`
            : ''
        }
        confirmLabel={fa ? 'لغو نشست' : 'Revoke'}
        cancelLabel={fa ? 'انصراف' : 'Cancel'}
      />
    </PageContainer>
  );
}
