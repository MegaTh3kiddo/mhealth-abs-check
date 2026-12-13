'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import { Alert, Badge, Button, Card, CardContent, CardHeader, Input, PageHeader } from '@/components/ui';

export default function SettingsPage() {
  const { user, lang, refreshMe } = useAuth();
  const fa = lang === 'fa';
  const [sessions, setSessions] = useState<any[]>([]);
  const [loginHistory, setLoginHistory] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [university, setUniversity] = useState(user?.university || '');
  const [orcid, setOrcid] = useState(user?.orcid || '');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const [sess, notifs, hist] = await Promise.all([
      apiFetch<any[]>('/auth/sessions'),
      apiFetch<any[]>('/notifications'),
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
    <div className="space-y-6">
      <PageHeader
        title={fa ? 'تنظیمات حساب، امنیت و اعلان‌ها' : 'Account, Security & Notifications'}
        description={fa ? 'مدیریت پروفایل پژوهشی، تایید دو مرحله‌ای (2FA)، نشست‌های فعال و صندوق اعلان‌ها' : 'Manage researcher profile, 2FA, active sessions, and notifications.'}
      />
      {msg && <Alert tone="success">{msg}</Alert>}

      <Card>
        <CardHeader>
          <h1 className="text-base font-bold">{lang === 'fa' ? 'پروفایل پژوهشی و حساب کاربری' : 'Research Profile'}</h1>
        </CardHeader>
        <CardContent className="grid max-w-xl gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">{lang === 'fa' ? 'دانشگاه / وابستگی سازمانی' : 'University / Affiliation'}</label>
            <Input value={university} onChange={(e) => setUniversity(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{lang === 'fa' ? 'شناسه ORCID' : 'ORCID'}</label>
            <Input dir="ltr" value={orcid} onChange={(e) => setOrcid(e.target.value)} />
          </div>
          <Button
            className="w-fit"
            onClick={async () => {
              await apiFetch('/users/me/profile', {
                method: 'PATCH',
                body: JSON.stringify({ university, orcid }),
              });
              await refreshMe();
              setMsg(lang === 'fa' ? 'پروفایل با موفقیت بروزرسانی شد' : 'Profile updated');
            }}
          >
            {lang === 'fa' ? 'ذخیره پروفایل' : 'Save Profile'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'احراز هویت دو مرحله‌ای (2FA)' : 'Two-Factor Authentication (2FA)'}</h2>
          <Badge tone={user?.twoFactorEnabled ? 'success' : 'neutral'}>
            {user?.twoFactorEnabled ? (lang === 'fa' ? 'فعال' : 'Enabled') : (lang === 'fa' ? 'غیرفعال' : 'Disabled')}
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
                Generate 2FA QR Code
              </Button>
              {qrDataUrl && (
                <div className="space-y-2">
                  <img src={qrDataUrl} alt="2FA QR" className="h-36 w-36 rounded border p-1" />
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
                        setMsg('2FA enabled');
                      }}
                    >
                      Verify & Enable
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
                setMsg('2FA disabled');
              }}
            >
              Disable 2FA
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <h2 className="text-sm font-bold">{fa ? 'اعلان‌ها و پیام‌ها' : 'Notifications'}</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              await apiFetch('/notifications/read-all', { method: 'PATCH' });
              await load();
            }}
          >
            {fa ? 'علامت‌گذاری همه به‌عنوان خوانده‌شده' : 'Mark All Read'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {notifications.map((n) => (
            <div key={n.id} className="flex items-center justify-between rounded border border-slate-100 p-2.5 dark:border-slate-800">
              <div>
                <div className="font-bold">{fa ? n.titleFa || n.title : n.title}</div>
                <div className="text-slate-500">{fa ? n.bodyFa || n.body : n.body}</div>
              </div>
              <Badge tone={n.isRead ? 'neutral' : 'info'}>{n.isRead ? (fa ? 'خوانده‌شده' : 'Read') : (fa ? 'جدید' : 'New')}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{fa ? 'نشست‌های فعال' : 'Active Sessions'}</h2>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <span>
                  <span dir="ltr" className="font-mono">{s.ipAddress || 'unknown'}</span> — {formatDate(s.lastActiveAt, lang)}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await apiFetch(`/auth/sessions/${s.id}`, { method: 'DELETE' });
                    await load();
                  }}
                >
                  {fa ? 'لغو نشست' : 'Revoke'}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{fa ? 'تاریخچه ورود به حساب' : 'Login History'}</h2>
          </CardHeader>
          <CardContent className="max-h-60 space-y-2 overflow-y-auto text-xs">
            {loginHistory.map((h) => (
              <div key={h.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
                <span dir="ltr" className="font-mono">{h.ipAddress || 'unknown'}</span>
                <div className="flex items-center gap-2">
                  <Badge tone={h.success ? 'success' : 'danger'}>{h.success ? (fa ? 'موفق' : 'Success') : (fa ? 'ناموفق' : 'Failed')}</Badge>
                  <span className="text-slate-400">{formatDate(h.createdAt, lang)}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
