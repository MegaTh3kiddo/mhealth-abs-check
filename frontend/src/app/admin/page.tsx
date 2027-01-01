'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Activity, ExternalLink, Mail, RefreshCw, StopCircle, Trash2, Upload, UserCog, UserPlus } from 'lucide-react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { labelStatus } from '@/i18n/dictionaries';
import { apiFetch, getApiBaseUrl, getStoredTokens } from '@/lib/api';
import { formatDate } from '@/lib/date';
import { useAuth } from '@/lib/auth-context';
import { ExcelImportWizard } from '@/components/ExcelImportWizard';
import { AdminOversightPanel } from '@/components/AdminOversightPanel';
import { AdminSmtpPanel } from '@/components/AdminSmtpPanel';
import { BulkUserImportModal } from '@/components/BulkUserImportModal';
import { Alert, Badge, Button, Card, CardContent, CardHeader, FloatingActionBar, FormField, Input, Modal, PageContainer,
  PageHeader, SearchInput, Select, StatusBadge, Switch, Tabs, Textarea } from '@/components/ui';

type TabKey = 'users' | 'oversight' | 'smtp' | 'rbac' | 'tenants' | 'forms' | 'automations' | 'templates' | 'reports' | 'system';

const REMINDER_EVENTS = [
  { key: 'INVITATION_PENDING', labelFa: 'یادآور دعوت‌نامه داوری معوق', labelEn: 'Pending Reviewer Invitation', defaultDays: 2 },
  { key: 'REVIEW_DUE_SOON', labelFa: 'نزدیک شدن به مهلت داوری', labelEn: 'Review Deadline Approaching', defaultDays: 3 },
  { key: 'REVIEW_OVERDUE', labelFa: 'گذشتن مهلت داوری', labelEn: 'Review Overdue', defaultDays: 0 },
  { key: 'DECISION_PENDING', labelFa: 'تأخیر در ثبت تصمیم نهایی دبیر', labelEn: 'Editorial Decision Pending', defaultDays: 3 },
];

const VALID_TABS: TabKey[] = ['users', 'oversight', 'smtp', 'rbac', 'tenants', 'forms', 'automations', 'templates', 'reports', 'system'];

function AdminPageContent() {
  const { activeTenantId, tenants, hasPermission, refreshMe, lang } = useAuth();
  const searchParams = useSearchParams();
  const urlTab = searchParams.get('tab') as TabKey | null;
  const [tab, setTab] = useState<TabKey>(urlTab && VALID_TABS.includes(urlTab) ? urlTab : 'users');

  useEffect(() => {
    if (urlTab && VALID_TABS.includes(urlTab)) {
      setTab(urlTab);
    }
  }, [urlTab]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Data states
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [forms, setForms] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [settings, setSettings] = useState<any[]>([]);
  const [reminderRules, setReminderRules] = useState<any[]>([]);
  const [reminderLogs, setReminderLogs] = useState<any[]>([]);
  const [scanLogs, setScanLogs] = useState<any[]>([]);
  const [batchJobs, setBatchJobs] = useState<any[]>([]);
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(null);
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, { daysOffset: number; isEnabled: boolean }>>({});

  // Forms states
  const [newUser, setNewUser] = useState({
    email: '', password: '', firstName: '', lastName: '', university: '', discipline: '', roleCode: 'REVIEWER', sendWelcomeEmail: true,
  });
  const [newRole, setNewRole] = useState({ code: '', name: '', nameFa: '' });
  const [newCategory, setNewCategory] = useState({ name: '', nameFa: '', slug: '' });
  const [newTenant, setNewTenant] = useState({
    type: 'CONFERENCE', slug: '', name: '', nameFa: '', reviewMode: 'DOUBLE_BLIND', defaultReviewDays: 14,
  });
  const [newFormName, setNewFormName] = useState('');
  const [newFormQ, setNewFormQ] = useState({ label: '', labelFa: '', type: 'RATING', weight: 1 });
  const [tplEdit, setTplEdit] = useState({ code: 'REVIEW_INVITATION', subject: '', bodyHtml: '' });
  const [settingEdit, setSettingEdit] = useState({ key: 'maintenance_mode', value: 'false' });

  const activeTenant = tenants.find((t) => t.id === activeTenantId);
  const fa = lang === 'fa';
  const [assignRoleMap, setAssignRoleMap] = useState<Record<string, string>>({});
  const [userSearch, setUserSearch] = useState('');
  const [inspectUser, setInspectUser] = useState<any>(null);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [inspectTab, setInspectTab] = useState<'profile' | 'articles' | 'reviews' | 'stages'>('profile');
  const [userEditForm, setUserEditForm] = useState<any>({});
  const [savingUser, setSavingUser] = useState(false);
  const inspectSeqRef = useRef(0);

  const openUserInspector = async (u: any) => {
    const seq = ++inspectSeqRef.current;
    setInspectTab('profile');
    try {
      const ov = await apiFetch<any>(`/users/${u.id}/overview`);
      if (inspectSeqRef.current !== seq) return;
      setInspectUser(ov);
      setUserEditForm({
        firstName: ov.firstName || '',
        lastName: ov.lastName || '',
        firstNameFa: ov.firstNameFa || '',
        lastNameFa: ov.lastNameFa || '',
        university: ov.university || '',
        discipline: ov.discipline || '',
        orcid: ov.orcid || '',
        isActive: ov.isActive,
        maxAssignments: ov.reviewerProfile?.maxConcurrent ?? 22,
      });
    } catch (e: any) {
      if (inspectSeqRef.current === seq) setErr(e.message || 'Failed to load user overview');
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.email || '').toLowerCase().includes(q) ||
        (u.firstName || '').toLowerCase().includes(q) ||
        (u.lastName || '').toLowerCase().includes(q) ||
        (u.firstNameFa || '').toLowerCase().includes(q) ||
        (u.lastNameFa || '').toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  const roleChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const u of users) {
      for (const ur of u.userRoles || []) {
        const label = fa ? ur.role?.nameFa || ur.role?.code : ur.role?.code;
        if (label) counts[label] = (counts[label] || 0) + 1;
      }
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [users, fa]);

  const CHART_COLORS = [
    'hsl(var(--chart-1))',
    'hsl(var(--chart-2))',
    'hsl(var(--chart-3))',
    'hsl(var(--chart-4))',
    'hsl(var(--chart-5))',
    'hsl(var(--chart-6))',
  ];

  const loadAll = async () => {
    setErr('');
    try {
      if (hasPermission('rbac:manage')) {
        const [r, p] = await Promise.all([apiFetch<any[]>('/rbac/roles'), apiFetch<any[]>('/rbac/permissions')]);
        setRoles(r);
        setPermissions(p);
      }
      if (hasPermission('users:manage')) {
        const u = await apiFetch<any>('/users?limit=1000');
        setUsers(u.items || []);
      }
      if (activeTenantId) {
        apiFetch<any[]>(`/tenants/${activeTenantId}/categories`, { skipAuth: true }).then(setCategories).catch(() => {});
        apiFetch<any[]>('/reviews/forms', { tenantId: activeTenantId }).then(setForms).catch(() => {});
      }
      if (hasPermission('templates:manage')) {
        apiFetch<any[]>('/notifications/templates', { tenantId: activeTenantId }).then(setTemplates).catch(() => {});
      }
      if (hasPermission('audit:read')) {
        apiFetch<any[]>('/audit-logs?limit=50').then(setLogs).catch(() => {});
      }
      if (hasPermission('system:manage')) {
        apiFetch<any[]>('/audit-logs/system-settings').then(setSettings).catch(() => {});
      }
      if (hasPermission('tenant:manage') && activeTenantId) {
        apiFetch<any[]>('/reminders/rules', { tenantId: activeTenantId })
          .then((rules) => {
            setReminderRules(rules);
            const map: Record<string, { daysOffset: number; isEnabled: boolean }> = {};
            for (const ev of REMINDER_EVENTS) {
              const found = rules.find((r) => r.eventType === ev.key);
              map[ev.key] = { daysOffset: found?.daysOffset ?? ev.defaultDays, isEnabled: found?.isEnabled ?? true };
            }
            setRuleDrafts(map);
          })
          .catch(() => {});
        apiFetch<any[]>('/reminders/logs', { tenantId: activeTenantId }).then(setReminderLogs).catch(() => {});
      }
      if (hasPermission('audit:read')) {
        apiFetch<any[]>('/audit-logs/scan-logs').then(setScanLogs).catch(() => {});
      }
      if (activeTenantId && (hasPermission('audit:read') || hasPermission('tenant:manage') || hasPermission('system:manage'))) {
        apiFetch<any[]>('/ai-evaluation/batch-jobs', { tenantId: activeTenantId }).then(setBatchJobs).catch(() => {});
      }
    } catch (e: any) {
      setErr(e.message || 'Failed to load admin data');
    }
  };

  useEffect(() => {
    void loadAll();
  }, [activeTenantId]);

  useEffect(() => {
    const hasActive = batchJobs.some((j) => j.status === 'RUNNING' || j.status === 'QUEUED');
    if (!hasActive || !activeTenantId || tab !== 'automations') return;
    const t = setInterval(() => {
      apiFetch<any[]>('/ai-evaluation/batch-jobs', { tenantId: activeTenantId }).then(setBatchJobs).catch(() => {});
    }, 3000);
    return () => clearInterval(t);
  }, [batchJobs, activeTenantId, tab]);

  const notify = (text: string) => {
    setErr('');
    setMsg(text);
  };

  const downloadReport = async (ext: 'csv' | 'xlsx' | 'pdf', kind: 'articles' | 'reviews' = 'articles') => {
    const { accessToken, tenantId } = getStoredTokens();
    const path = kind === 'reviews' ? `/reports/export/reviews/${ext}` : `/reports/export/${ext}`;
    const res = await fetch(`${getApiBaseUrl()}${path}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'x-tenant-id': tenantId || activeTenantId,
      },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = kind === 'reviews' ? `peer-reviews-detailed.${ext}` : `articles-results-report.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canViewOversight = hasPermission('article:view_all') && hasPermission('review:invite');
  const canManageSmtp = hasPermission('system:manage');

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'users', label: lang === 'fa' ? 'کاربران و نقش‌ها' : 'Users & Roles' },
    ...(canViewOversight ? [{ key: 'oversight' as TabKey, label: lang === 'fa' ? 'گزارش داوران و نمرات' : 'Reviewer & Score Oversight' }] : []),
    ...(canManageSmtp ? [{ key: 'smtp' as TabKey, label: lang === 'fa' ? 'ایمیل و SMTP' : 'Email & SMTP' }] : []),
    { key: 'rbac', label: lang === 'fa' ? 'سطوح دسترسی (RBAC)' : 'RBAC & Permissions' },
    { key: 'tenants', label: lang === 'fa' ? 'دوره‌ها و محورها' : 'Conferences & Categories' },
    { key: 'forms', label: lang === 'fa' ? 'فرم‌های داوری و ورود اکسل' : 'Review Forms & MHealth Import' },
    { key: 'automations', label: lang === 'fa' ? 'اتوماسیون، یادآورها و اسکن' : 'Automations & Reminders' },
    { key: 'templates', label: lang === 'fa' ? 'قالب‌های ایمیل' : 'Email Templates' },
    { key: 'reports', label: lang === 'fa' ? 'گزارش‌ها و ممیزی' : 'Reports & Audit Logs' },
    { key: 'system', label: lang === 'fa' ? 'تنظیمات سامانه' : 'System Settings' },
  ];

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title={fa ? 'پنل مدیریت و پیکربندی سامانه' : 'Administration & System Configuration'}
        description={
          fa
            ? 'مدیریت کاربران، نقش‌ها و دسترسی‌ها، دوره‌های کنگره، فرم‌های داوری، یادآورها و گزارش‌های ممیزی'
            : 'Manage users, RBAC permissions, conference editions, evaluation forms, automations, and audit logs.'
        }
      />

      <Tabs
        items={tabs}
        activeKey={tab}
        onChange={(k) => setTab(k as TabKey)}
      />

      <div className="rounded-lg border border-border bg-surface-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
        {tab === 'users' && (fa ? 'در این بخش می‌توانید حساب پژوهشگران، داوران و دبیران را ایجاد کرده و نقش هر کاربر را مدیریت کنید.' : 'Create researcher, reviewer, and editor accounts and manage their role assignments.')}
        {tab === 'oversight' && (fa ? 'گزارش کامل عناوین و وضعیت مقالات برای هر داور (همراه با آخرین ورود، پیش‌نویس‌های رهاشده و پیام یادآور) و جدول نمرات ثبت‌شده هر مقاله.' : 'Per-reviewer article tracking (with last login, stale drafts & reminder messages) and per-article submitted scores.')}
        {tab === 'smtp' && (fa ? 'تنظیمات امن سرور SMTP خارجی، کنترل دقیق رویدادهای ارسال ایمیل و مشاهده تاریخچه کامل ایمیل‌های ارسالی (فقط مدیر کل سامانه).' : 'Encrypted SMTP settings, per-event email triggers, and full email delivery logs (SUPER_ADMIN only).')}
        {tab === 'rbac' && (fa ? 'ماتریس کنترل دسترسی مبتنی بر نقش (RBAC): مجوزهای دقیق هر نقش را برای مشاهده، داوری، تخصیص و تصمیم‌گیری علمی تنظیم کنید.' : 'Role-Based Access Control matrix: configure granular permissions per role.')}
        {tab === 'tenants' && (fa ? 'مدیریت دوره‌های همایش و محورهای علمی: حالت داوری (دوسوکور/تک‌سوکور)، مهلت پیش‌فرض داوری و محورهای موضوعی را پیکربندی کنید.' : 'Configure conference editions, blind review mode, default review deadlines, and scientific tracks.')}
        {tab === 'forms' && (fa ? 'فرم‌های رسمی داوری علمی و ورود گروهی مقالات از اکسل: معیارها و سقف امتیازهای ارزیابی را تنظیم یا دسته‌ای وارد کنید.' : 'Configure official peer-review scoring forms and batch-import manuscripts from Excel.')}
        {tab === 'automations' && (fa ? 'یادآورهای خودکار مهلت داوری و گزارش اسکن امنیتی فایل‌های بارگذاری‌شده.' : 'Configure automated review deadline reminders and inspect file security scan logs.')}
        {tab === 'templates' && (fa ? 'ویرایش قالب پیام‌ها و ایمیل‌های اطلاع‌رسانی خودکار سامانه.' : 'Customize automated notification and email templates.')}
        {tab === 'reports' && (fa ? 'خروجی اکسل/CSV، گزارش‌های آماری وضعیت مقالات و تاریخچه ممیزی فعالیت‌های سامانه.' : 'Export Excel/CSV reports, view pipeline analytics, and inspect system audit logs.')}
        {tab === 'system' && (fa ? 'پارامترهای سراسری پیکربندی سامانه و وضعیت نگهداری.' : 'Global system configuration parameters and maintenance controls.')}
      </div>

      {msg && <Alert tone="success">{msg}</Alert>}
      {err && <Alert tone="error">{err}</Alert>}

      {tab === 'users' && (
        <div className="space-y-4">
          <Modal
            open={createUserOpen}
            onClose={() => setCreateUserOpen(false)}
            title={fa ? 'ایجاد حساب کاربر / داور جدید' : 'Create User / Reviewer Account'}
            size="lg"
            footer={
              <>
                <Button variant="outline" size="sm" onClick={() => setCreateUserOpen(false)}>{fa ? 'انصراف' : 'Cancel'}</Button>
                <Button
                  size="sm"
                  onClick={async () => {
                    try {
                      const payload: any = { ...newUser, tenantId: activeTenantId };
                      if (!payload.password?.trim()) delete payload.password;
                      const created = await apiFetch<any>('/users', { method: 'POST', body: JSON.stringify(payload) });
                      if (created?.generatedPassword) {
                        if (navigator?.clipboard?.writeText) {
                          navigator.clipboard.writeText(created.generatedPassword).catch(() => {});
                        }
                        const emailSuffix = created.emailStatus === 'QUEUED' || created.emailStatus === 'SENT'
                          ? (fa ? ' • ایمیل اطلاعات ورود در صف ارسال قرار گرفت' : ' • Welcome email queued')
                          : '';
                        notify(
                          fa
                            ? `حساب ${newUser.email} ایجاد شد — رمز تصادفی (کپی شد): ${created.generatedPassword}${emailSuffix}`
                            : `Created ${newUser.email} — Generated password (copied): ${created.generatedPassword}${emailSuffix}`,
                        );
                      } else {
                        notify(fa ? `حساب کاربری ${newUser.email} ایجاد شد` : `Created account ${newUser.email}`);
                      }
                      setNewUser({ email: '', password: '', firstName: '', lastName: '', university: '', discipline: '', roleCode: 'REVIEWER', sendWelcomeEmail: true });
                      setCreateUserOpen(false);
                      await loadAll();
                    } catch (e: any) {
                      setErr(e.message);
                    }
                  }}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {fa ? 'ایجاد کاربر' : 'Create User'}
                </Button>
              </>
            }
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label={fa ? 'ایمیل' : 'Email'} required>
                <Input dir="ltr" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
              </FormField>
              <FormField label={fa ? 'رمز عبور (اختیاری — خالی = تولید تصادفی)' : 'Password (optional — blank = auto-generate)'}>
                <Input
                  dir="ltr"
                  type="text"
                  placeholder={fa ? 'خالی بگذارید برای رمز رندوم' : 'Leave blank for random password'}
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                />
              </FormField>
              <FormField label={fa ? 'نام' : 'First Name'} required>
                <Input value={newUser.firstName} onChange={(e) => setNewUser({ ...newUser, firstName: e.target.value })} />
              </FormField>
              <FormField label={fa ? 'نام خانوادگی' : 'Last Name'} required>
                <Input value={newUser.lastName} onChange={(e) => setNewUser({ ...newUser, lastName: e.target.value })} />
              </FormField>
              <FormField label={fa ? 'نقش اولیه' : 'Initial Role'}>
                <Select value={newUser.roleCode} onChange={(e) => setNewUser({ ...newUser, roleCode: e.target.value })}>
                  <option value="REVIEWER">{fa ? 'داور علمی (REVIEWER)' : 'REVIEWER'}</option>
                  <option value="EDITOR_IN_CHIEF">{fa ? 'سردبیر / دبیر علمی کل (EDITOR_IN_CHIEF)' : 'EDITOR_IN_CHIEF'}</option>
                  <option value="TENANT_ADMIN">{fa ? 'مدیر کنفرانس (TENANT_ADMIN)' : 'TENANT_ADMIN'}</option>
                  <option value="AUTHOR">{fa ? 'نویسنده (AUTHOR)' : 'AUTHOR'}</option>
                  <option value="SUPER_ADMIN">{fa ? 'مدیر کل سامانه (SUPER_ADMIN)' : 'SUPER_ADMIN'}</option>
                </Select>
              </FormField>
              {newUser.roleCode !== 'AUTHOR' && (
                <FormField label={fa ? 'دانشگاه / رشته تخصصی' : 'University / Discipline'}>
                  <Input value={newUser.discipline} onChange={(e) => setNewUser({ ...newUser, discipline: e.target.value })} />
                </FormField>
              )}
              <div className="sm:col-span-2 pt-1">
                <Switch
                  checked={Boolean(newUser.sendWelcomeEmail)}
                  onCheckedChange={(v) => setNewUser({ ...newUser, sendWelcomeEmail: v })}
                  label={fa ? 'ارسال ایمیل اطلاعات ورود (ایمیل، رمز عبور و لینک سامانه) به کاربر' : 'Send welcome email with login credentials'}
                />
              </div>
            </div>
          </Modal>

          <BulkUserImportModal
            open={bulkImportOpen}
            onClose={() => setBulkImportOpen(false)}
            tenantId={activeTenantId}
            lang={lang}
            onDone={async (m) => {
              notify(m);
              await loadAll();
            }}
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-4">
              <CardHeader>
                <h2 className="text-sm font-bold">{fa ? 'توزیع نقش‌های کاربران' : 'User Role Distribution'}</h2>
              </CardHeader>
              <CardContent className="flex h-64 flex-col justify-between">
                {roleChartData.length > 0 ? (
                  <>
                    <div dir="ltr" className="min-h-0 flex-1">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={roleChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={40} outerRadius={68} paddingAngle={3} isAnimationActive={false}>
                            {roleChartData.map((_, idx) => (
                              <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--surface))', borderColor: 'hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <ul className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2 text-[11px] text-muted-foreground">
                      {roleChartData.map((r, idx) => (
                        <li key={idx} className="inline-flex items-center gap-1">
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                          <span>{r.name}</span>
                          <span className="font-semibold tabular-nums text-foreground">({r.value})</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="py-12 text-center text-xs text-muted-foreground">{fa ? 'داده‌ای نیست' : 'No data'}</p>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-8">
              <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold">{fa ? `فهرست کاربران (${filteredUsers.length})` : `Users Directory (${filteredUsers.length})`}</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <SearchInput
                    className="w-full sm:w-56"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    onClear={() => setUserSearch('')}
                    placeholder={fa ? 'جستجوی ایمیل یا نام...' : 'Search email or name...'}
                  />
                  <Button size="sm" variant="outline" onClick={() => setBulkImportOpen(true)}>
                    <Upload className="h-3.5 w-3.5" />
                    {fa ? 'افزودن گروهی (اکسل/CSV)' : 'Bulk Import'}
                  </Button>
                  <Button size="sm" onClick={() => setCreateUserOpen(true)}>
                    <UserPlus className="h-3.5 w-3.5" />
                    {fa ? 'کاربر جدید' : 'New User'}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="w-8 py-2 text-center">
                        <input
                          type="checkbox"
                          aria-label="Select all users"
                          checked={filteredUsers.length > 0 && filteredUsers.every((u) => selectedUserIds.includes(u.id))}
                          onChange={() =>
                            setSelectedUserIds(
                              filteredUsers.every((u) => selectedUserIds.includes(u.id)) ? [] : filteredUsers.map((u) => u.id),
                            )
                          }
                        />
                      </th>
                      <th className="py-2 text-start">{fa ? 'کاربر' : 'User'}</th>
                      <th className="py-2 text-start">{fa ? 'نقش‌ها' : 'Roles'}</th>
                      <th className="py-2 text-center">{fa ? 'پرونده / داوری' : 'Articles / Reviews'}</th>
                      <th className="py-2 text-start">{fa ? 'وضعیت' : 'Status'}</th>
                      <th className="py-2 text-start">{fa ? 'عملیات و مدیریت' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="border-b border-border/60 hover:bg-surface-muted/40">
                        <td className="py-2.5 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Select ${u.email}`}
                            checked={selectedUserIds.includes(u.id)}
                            onChange={() =>
                              setSelectedUserIds((prev) =>
                                prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id],
                              )
                            }
                          />
                        </td>
                        <td className="py-2.5">
                          <div className="font-semibold text-foreground">{u.firstNameFa || u.firstName} {u.lastNameFa || u.lastName}</div>
                          <div className="ds-code text-muted-foreground">{u.email}</div>
                        </td>
                        <td className="py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {u.userRoles.map((ur: any) => (
                              <Badge key={ur.id} tone="neutral">{fa ? ur.role.nameFa : ur.role.code}</Badge>
                            ))}
                          </div>
                        </td>
                        <td className="py-2.5 text-center tabular-nums">
                          <Badge tone="info">{u._count?.submittedArticles ?? 0} / {u._count?.reviewAssignments ?? 0}</Badge>
                        </td>
                        <td className="py-2.5">
                          <Badge tone={u.isActive ? 'success' : 'danger'}>{u.isActive ? (fa ? 'فعال' : 'Active') : (fa ? 'غیرفعال' : 'Inactive')}</Badge>
                        </td>
                        <td className="flex flex-wrap items-center gap-1.5 py-2.5">
                          <Button size="sm" variant="outline" onClick={() => void openUserInspector(u)}>
                            <UserCog className="h-3.5 w-3.5" />
                            {fa ? 'پرونده و ویرایش' : 'Inspect / Edit'}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              await apiFetch(`/users/${u.id}/status`, {
                                method: 'PATCH',
                                body: JSON.stringify({ isActive: !u.isActive }),
                              });
                              notify(fa ? `وضعیت ${u.email} تغییر یافت` : `Updated status for ${u.email}`);
                              await loadAll();
                            }}
                          >
                            {u.isActive ? (fa ? 'غیرفعال‌سازی' : 'Deactivate') : (fa ? 'فعال‌سازی' : 'Activate')}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          <FloatingActionBar
            open={selectedUserIds.length > 0}
            countLabel={fa ? `${selectedUserIds.length} کاربر انتخاب‌شده` : `${selectedUserIds.length} users selected`}
            onClear={() => setSelectedUserIds([])}
            clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
          >
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await Promise.all(
                  selectedUserIds.map((id) => apiFetch(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive: true }) })),
                );
                notify(fa ? `${selectedUserIds.length} کاربر فعال شدند` : `Activated ${selectedUserIds.length} users`);
                setSelectedUserIds([]);
                await loadAll();
              }}
            >
              {fa ? 'فعال‌سازی گروهی' : 'Activate Selected'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                await Promise.all(
                  selectedUserIds.map((id) => apiFetch(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive: false }) })),
                );
                notify(fa ? `${selectedUserIds.length} کاربر غیرفعال شدند` : `Deactivated ${selectedUserIds.length} users`);
                setSelectedUserIds([]);
                await loadAll();
              }}
            >
              {fa ? 'غیرفعال‌سازی گروهی' : 'Deactivate Selected'}
            </Button>
          </FloatingActionBar>

          {/* Full User Edit & Workload Inspection Modal */}
          <Modal
            open={Boolean(inspectUser)}
            onClose={() => setInspectUser(null)}
            title={inspectUser ? `${inspectUser.firstNameFa || inspectUser.firstName} ${inspectUser.lastNameFa || inspectUser.lastName} (${inspectUser.email})` : ''}
            description={fa ? 'ویرایش مشخصات، مدیریت نقش‌ها و مشاهده تمام مقالات و داوری‌های در دست کاربر' : 'Edit profile, manage roles, and inspect assigned articles and reviews'}
            size="xl"
          >
            {inspectUser && (
              <div className="space-y-4">
                <Tabs
                  activeKey={inspectTab}
                  onChange={(k) => setInspectTab(k as any)}
                  items={[
                    { key: 'profile', label: fa ? 'مشخصات و نقش‌ها' : 'Profile & Roles' },
                    { key: 'articles', label: fa ? 'مقالات ارسالی' : 'Submitted Articles', count: inspectUser.submittedArticles?.length || 0 },
                    { key: 'reviews', label: fa ? 'داوری‌های علمی' : 'Peer Reviews', count: inspectUser.reviewAssignments?.length || 0 },
                    { key: 'stages', label: fa ? 'مراحل بررسی / ترجمه' : 'Stage Tasks', count: inspectUser.stageAssignments?.length || 0 },
                  ]}
                />

                {inspectTab === 'profile' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <FormField label={fa ? 'نام (لاتین)' : 'First Name'}>
                        <Input value={userEditForm.firstName || ''} onChange={(e) => setUserEditForm({ ...userEditForm, firstName: e.target.value })} />
                      </FormField>
                      <FormField label={fa ? 'نام خانوادگی (لاتین)' : 'Last Name'}>
                        <Input value={userEditForm.lastName || ''} onChange={(e) => setUserEditForm({ ...userEditForm, lastName: e.target.value })} />
                      </FormField>
                      <FormField label={fa ? 'نام (فارسی)' : 'First Name (FA)'}>
                        <Input value={userEditForm.firstNameFa || ''} onChange={(e) => setUserEditForm({ ...userEditForm, firstNameFa: e.target.value })} />
                      </FormField>
                      <FormField label={fa ? 'نام خانوادگی (فارسی)' : 'Last Name (FA)'}>
                        <Input value={userEditForm.lastNameFa || ''} onChange={(e) => setUserEditForm({ ...userEditForm, lastNameFa: e.target.value })} />
                      </FormField>
                      <FormField label={fa ? 'دانشگاه / سازمان' : 'University'}>
                        <Input value={userEditForm.university || ''} onChange={(e) => setUserEditForm({ ...userEditForm, university: e.target.value })} />
                      </FormField>
                      <FormField label={fa ? 'رشته تخصصی' : 'Discipline'}>
                        <Input value={userEditForm.discipline || ''} onChange={(e) => setUserEditForm({ ...userEditForm, discipline: e.target.value })} />
                      </FormField>
                      <FormField label="ORCID">
                        <Input dir="ltr" value={userEditForm.orcid || ''} onChange={(e) => setUserEditForm({ ...userEditForm, orcid: e.target.value })} />
                      </FormField>
                      {(inspectUser.userRoles || []).some((ur: any) => ur.role?.code === 'REVIEWER' || ur.role?.code === 'ASSOCIATE_EDITOR') && (
                        <FormField label={fa ? 'سقف داوری همزمان' : 'Max Reviewer Capacity'}>
                          <Input type="number" min={1} max={500} value={userEditForm.maxAssignments ?? 22} onChange={(e) => setUserEditForm({ ...userEditForm, maxAssignments: Number(e.target.value) })} />
                        </FormField>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted/40 p-3">
                      <Switch
                        checked={Boolean(userEditForm.isActive)}
                        onCheckedChange={(v) => setUserEditForm({ ...userEditForm, isActive: v })}
                        label={fa ? 'حساب کاربری فعال باشد' : 'Account Active'}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          onClick={async () => {
                            try {
                              const res = await apiFetch<any>(`/users/${inspectUser.id}/reset-password`, {
                                method: 'POST',
                                body: JSON.stringify({ sendEmail: true }),
                              });
                              if (res?.generatedPassword && navigator?.clipboard?.writeText) {
                                navigator.clipboard.writeText(res.generatedPassword).catch(() => {});
                              }
                              const emailInfo = res?.emailStatus === 'QUEUED' || res?.emailStatus === 'SENT'
                                ? (fa ? ' و ایمیل جدید در صف ارسال قرار گرفت' : ' and email queued')
                                : '';
                              notify(
                                fa
                                  ? `رمز جدید برای ${res.email} ساخته و کپی شد: ${res.generatedPassword}${emailInfo}`
                                  : `New password generated & copied for ${res.email}: ${res.generatedPassword}${emailInfo}`,
                              );
                            } catch (e: any) {
                              setErr(e.message || 'Reset password failed');
                            }
                          }}
                        >
                          <Mail className="h-3.5 w-3.5" />
                          {fa ? 'بازنشانی رمز و ارسال ایمیل' : 'Reset & Email Password'}
                        </Button>
                        <Button
                          loading={savingUser}
                          onClick={async () => {
                            setSavingUser(true);
                            try {
                              await apiFetch(`/users/${inspectUser.id}`, { method: 'PATCH', body: JSON.stringify(userEditForm) });
                              notify(fa ? 'اطلاعات کاربر بروزرسانی شد' : 'User profile updated');
                              await loadAll();
                              await openUserInspector(inspectUser);
                            } catch (e: any) {
                              setErr(e.message);
                            } finally {
                              setSavingUser(false);
                            }
                          }}
                        >
                          {fa ? 'ذخیره تغییرات کاربر' : 'Save User Changes'}
                        </Button>
                      </div>
                    </div>

                    {/* Roles Management */}
                    <div className="space-y-2 border-t border-border pt-3">
                      <div className="text-xs font-semibold text-foreground">{fa ? 'نقش‌های فعلی کاربر:' : 'Assigned Roles:'}</div>
                      <div className="flex flex-wrap gap-2">
                        {(inspectUser.userRoles || []).map((ur: any) => (
                          <span key={ur.id} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs">
                            <span>{fa ? ur.role.nameFa : ur.role.code}</span>
                            <button
                              type="button"
                              aria-label="Remove role"
                              onClick={async () => {
                                await apiFetch(`/rbac/user-roles/${ur.id}`, { method: 'DELETE' });
                                notify(fa ? 'نقش حذف شد' : 'Role removed');
                                await loadAll();
                                await openUserInspector(inspectUser);
                              }}
                              className="text-danger hover:opacity-75"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      {roles.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          <Select
                            className="w-56"
                            value={assignRoleMap[inspectUser.id] || ''}
                            onChange={(e) => setAssignRoleMap({ ...assignRoleMap, [inspectUser.id]: e.target.value })}
                          >
                            <option value="">{fa ? 'انتخاب نقش برای افزودن...' : 'Select role to add...'}</option>
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>{fa ? r.nameFa : r.code}</option>
                            ))}
                          </Select>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!assignRoleMap[inspectUser.id]}
                            onClick={async () => {
                              await apiFetch('/rbac/user-roles', {
                                method: 'POST',
                                body: JSON.stringify({ userId: inspectUser.id, roleId: assignRoleMap[inspectUser.id], tenantId: activeTenantId }),
                              });
                              notify(fa ? 'نقش جدید اضافه شد' : 'Role added');
                              await loadAll();
                              await openUserInspector(inspectUser);
                            }}
                          >
                            {fa ? 'افزودن نقش' : 'Add Role'}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {inspectTab === 'articles' && (
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {(inspectUser.submittedArticles || []).map((a: any) => (
                      <div key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <div>
                          <span className="ds-code text-primary">{a.trackingCode}</span>
                          <div className="font-medium text-foreground">{a.titleFa || a.title}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={a.status} label={labelStatus(a.status, lang)} />
                          <Link href={`/articles/${a.id}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    ))}
                    {!(inspectUser.submittedArticles || []).length && (
                      <p className="p-6 text-center text-xs text-muted-foreground">{fa ? 'مقاله‌ای ثبت نکرده است.' : 'No submitted articles.'}</p>
                    )}
                  </div>
                )}

                {inspectTab === 'reviews' && (
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {(inspectUser.reviewAssignments || []).map((ra: any) => (
                      <div key={ra.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <div>
                          <span className="ds-code text-primary">{ra.round?.article?.trackingCode}</span>
                          <div className="font-medium text-foreground">{ra.round?.article?.titleFa || ra.round?.article?.title}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          {ra.review?.isLocked === false ? (
                            <Badge tone="warning">{fa ? 'بازگشایی‌شده جهت اصلاح' : 'Reopened'}</Badge>
                          ) : ra.completedAt ? (
                            ra.review?.isInScope === false ? (
                              <Badge tone="danger">{fa ? 'رد (عدم ارتباط با محور)' : 'Out of Scope'}</Badge>
                            ) : (
                              <Badge tone="success">
                                {fa
                                  ? `تکمیل‌شده (${ra.review?.rawScore ?? '—'}${ra.review?.maxPossibleScore ? `/${ra.review.maxPossibleScore}` : ''} | ${ra.review?.normalizedScore ?? '—'}%)`
                                  : `Completed (${ra.review?.normalizedScore ?? '—'}%)`}
                              </Badge>
                            )
                          ) : (
                            <Badge tone="warning">{fa ? 'در انتظار داوری' : 'Pending'}</Badge>
                          )}
                          {ra.round?.article?.id && (
                            <Link href={`/articles/${ra.round.article.id}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                    {!(inspectUser.reviewAssignments || []).length && (
                      <p className="p-6 text-center text-xs text-muted-foreground">{fa ? 'داوری تخصیص‌یافته‌ای ندارد.' : 'No review assignments.'}</p>
                    )}
                  </div>
                )}

                {inspectTab === 'stages' && (
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {(inspectUser.stageAssignments || []).map((sa: any) => (
                      <div key={sa.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <div>
                          <div className="font-medium text-foreground">{sa.article?.titleFa || sa.article?.title}</div>
                          <div className="text-muted-foreground">
                            {sa.stage?.event?.nameFa || sa.stage?.event?.name} • {sa.stage?.nameFa || sa.stage?.name}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {sa.humanScore !== null && sa.humanScore !== undefined && <Badge tone="info">{sa.humanScore}</Badge>}
                          <StatusBadge status={sa.status} />
                          {sa.article?.id && (
                            <Link href={`/articles/${sa.article.id}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                    {!(inspectUser.stageAssignments || []).length && (
                      <p className="p-6 text-center text-xs text-muted-foreground">{fa ? 'وظیفه مرحله‌ای ندارد.' : 'No stage tasks.'}</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </Modal>
        </div>
      )}

      {tab === 'oversight' && activeTenantId && canViewOversight && (
        <AdminOversightPanel
          tenantId={activeTenantId}
          lang={lang}
          onNotify={notify}
        />
      )}

      {tab === 'smtp' && canManageSmtp && (
        <AdminSmtpPanel lang={lang} onNotify={notify} />
      )}

      {tab === 'rbac' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold">Create Custom Role</h2>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Input className="w-44" placeholder="CODE (e.g. TRACK_CHAIR)" value={newRole.code} onChange={(e) => setNewRole({ ...newRole, code: e.target.value })} />
              <Input className="w-48" placeholder="English Name" value={newRole.name} onChange={(e) => setNewRole({ ...newRole, name: e.target.value })} />
              <Input className="w-48" placeholder="نام فارسی" value={newRole.nameFa} onChange={(e) => setNewRole({ ...newRole, nameFa: e.target.value })} />
              <Button
                onClick={async () => {
                  await apiFetch('/rbac/roles', { method: 'POST', body: JSON.stringify(newRole) });
                  notify(`Role ${newRole.code} created`);
                  setNewRole({ code: '', name: '', nameFa: '' });
                  await loadAll();
                }}
              >
                Create Role
              </Button>
            </CardContent>
          </Card>

          {roles.map((r) => {
            const assignedIds = new Set(r.rolePermissions.map((rp: any) => rp.permission.id));
            return (
              <Card key={r.id}>
                <CardHeader className="flex items-center justify-between">
                  <span className="text-sm font-bold">{r.name} ({r.nameFa})</span>
                  <Badge tone="info">{r.code}</Badge>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {permissions.map((p) => {
                    const checked = assignedIds.has(p.id);
                    return (
                      <label key={p.id} className="flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 px-2 py-1 text-xs dark:border-slate-800">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={async () => {
                            const next = checked
                              ? Array.from(assignedIds).filter((id) => id !== p.id)
                              : [...Array.from(assignedIds), p.id];
                            await apiFetch(`/rbac/roles/${r.id}/permissions`, {
                              method: 'PUT',
                              body: JSON.stringify({ permissionIds: next }),
                            });
                            notify(`Updated permissions for ${r.code}`);
                            await loadAll();
                          }}
                        />
                        <span>{p.code}</span>
                      </label>
                    );
                  })}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'tenants' && (
        <div className="space-y-4">
          {activeTenant && (
            <Card>
              <CardHeader>
                <h2 className="text-sm font-bold">Active Edition Settings: {activeTenant.name}</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-medium text-muted-foreground">{fa ? 'حالت داوری:' : 'Review Mode:'}</span>
                  <Select
                    className="w-56"
                    value={activeTenant.reviewMode}
                    onChange={async (e) => {
                      await apiFetch(`/tenants/${activeTenant.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ reviewMode: e.target.value }),
                      });
                      notify(fa ? 'حالت داوری بروزرسانی شد' : 'Updated review mode');
                      await refreshMe();
                    }}
                  >
                    <option value="DOUBLE_BLIND">{fa ? 'داوری دوسوکور (DOUBLE_BLIND)' : 'DOUBLE_BLIND'}</option>
                    <option value="SINGLE_BLIND">{fa ? 'داوری تک‌سوکور (SINGLE_BLIND)' : 'SINGLE_BLIND'}</option>
                    <option value="OPEN">{fa ? 'داوری باز (OPEN)' : 'OPEN'}</option>
                  </Select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted/30 p-3.5 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-foreground">
                      {fa ? 'استعلام عمومی نتیجه داوری نهایی توسط نویسنده (با کد مقاله و ایمیل)' : 'Public Author Result Lookup (Tracking Code + Email)'}
                    </div>
                    <p className="text-muted-foreground">
                      {fa
                        ? 'به‌صورت پیش‌فرض غیرفعال است. در صورت فعال‌سازی، نویسندگان فقط برای مشاهده نتیجه نهایی و نظرات مجاز داوران از صفحه /result-check دسترسی خواندنی خواهند داشت.'
                        : 'Disabled by default. When enabled, authors can view read-only final decisions via /result-check using tracking code and email.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={activeTenant.publicResultLookupEnabled ? 'success' : 'neutral'}>
                      {activeTenant.publicResultLookupEnabled ? (fa ? 'فعال' : 'Enabled') : (fa ? 'غیرفعال (پیش‌فرض)' : 'Disabled (Default)')}
                    </Badge>
                    <Switch
                      checked={Boolean(activeTenant.publicResultLookupEnabled)}
                      onCheckedChange={async (nextVal) => {
                        await apiFetch(`/tenants/${activeTenant.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ publicResultLookupEnabled: nextVal }),
                        });
                        notify(
                          nextVal
                            ? fa ? 'استعلام نتیجه داوری توسط نویسنده فعال شد (/result-check)' : 'Public result lookup enabled'
                            : fa ? 'استعلام نتیجه داوری توسط نویسنده غیرفعال شد' : 'Public result lookup disabled',
                        );
                        await refreshMe();
                      }}
                    />
                    <Link href="/result-check" target="_blank" rel="noopener noreferrer">
                      <Button size="sm" variant="outline">
                        <ExternalLink className="h-3.5 w-3.5" />
                        {fa ? 'مشاهده صفحه' : 'Open Page'}
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold">Create Conference / Journal Edition</h2>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Select value={newTenant.type} onChange={(e) => setNewTenant({ ...newTenant, type: e.target.value })}>
                <option value="CONFERENCE">CONFERENCE</option>
                <option value="JOURNAL">JOURNAL</option>
              </Select>
              <Input placeholder="Slug (e.g. mhealth8)" value={newTenant.slug} onChange={(e) => setNewTenant({ ...newTenant, slug: e.target.value })} />
              <Input placeholder="Name" value={newTenant.name} onChange={(e) => setNewTenant({ ...newTenant, name: e.target.value })} />
              <Input placeholder="نام فارسی" value={newTenant.nameFa} onChange={(e) => setNewTenant({ ...newTenant, nameFa: e.target.value })} />
              <Button
                onClick={async () => {
                  await apiFetch('/tenants', { method: 'POST', body: JSON.stringify(newTenant) });
                  notify(`Created edition ${newTenant.slug}`);
                  setNewTenant({ type: 'CONFERENCE', slug: '', name: '', nameFa: '', reviewMode: 'DOUBLE_BLIND', defaultReviewDays: 14 });
                  await refreshMe();
                }}
              >
                Create Edition
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold">Article Categories ({categories.length})</h2>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Input className="w-48" placeholder="Name (EN)" value={newCategory.name} onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })} />
                <Input className="w-48" placeholder="نام فارسی" value={newCategory.nameFa} onChange={(e) => setNewCategory({ ...newCategory, nameFa: e.target.value })} />
                <Input className="w-40" placeholder="slug" value={newCategory.slug} onChange={(e) => setNewCategory({ ...newCategory, slug: e.target.value })} />
                <Button
                  onClick={async () => {
                    await apiFetch(`/tenants/${activeTenantId}/categories`, { method: 'POST', body: JSON.stringify(newCategory) });
                    notify('Category added');
                    setNewCategory({ name: '', nameFa: '', slug: '' });
                    await loadAll();
                  }}
                >
                  Add Category
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => (
                  <Badge key={c.id} tone="neutral">{c.nameFa || c.name}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'forms' && (
        <div className="space-y-4">
          <ExcelImportWizard onImported={() => void loadAll()} />

          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">{fa ? 'همگام‌سازی چک‌لیست‌های رسمی و اکسل MHealth' : 'MHealth Legacy Integration & Rubric Sync'}</h2>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={async () => {
                    const res = await apiFetch<any>('/legacy-import/sync-rubric-forms', { method: 'POST' });
                    notify(fa ? `${res.forms.length} چک‌لیست رسمی MHealth همگام‌سازی شد` : `Synced MHealth forms: ${res.forms.length} checklists processed`);
                    await loadAll();
                  }}
                >
                  {fa ? 'همگام‌سازی چک‌لیست‌های رسمی (۱۰۰/۸۵/۸۰/۷۵/۷۰ + مهندسی ۱۰۰)' : 'Sync Official MHealth Checklists (Medical + Engineering)'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const res = await apiFetch<any>('/legacy-import/import-static-excel', { method: 'POST' });
                    notify(fa ? `${res.totalProcessed} رکورد از فایل اکسل قدیمی پردازش شد` : `Imported ${res.totalProcessed} rows from static-old Excel`);
                  }}
                >
                  {fa ? 'ورود سریع اکسل قدیمی MHealth' : 'Import Legacy MHealth Excel'}
                </Button>
              </div>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold">Review Form Builder</h2>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-4">
              <Input placeholder="Form Name" value={newFormName} onChange={(e) => setNewFormName(e.target.value)} />
              <Input placeholder="Criterion Label" value={newFormQ.label} onChange={(e) => setNewFormQ({ ...newFormQ, label: e.target.value })} />
              <Input placeholder="Weight" type="number" value={newFormQ.weight} onChange={(e) => setNewFormQ({ ...newFormQ, weight: Number(e.target.value) })} />
              <Button
                onClick={async () => {
                  await apiFetch('/reviews/forms', {
                    method: 'POST',
                    body: JSON.stringify({
                      name: newFormName,
                      scaleMax: 10,
                      questions: [{ order: 1, label: newFormQ.label, labelFa: newFormQ.labelFa || newFormQ.label, type: 'NUMERIC_SCORE', weight: newFormQ.weight }],
                    }),
                  });
                  notify('Review form created');
                  setNewFormName('');
                  await loadAll();
                }}
              >
                Create Form
              </Button>
            </CardContent>
          </Card>

          {forms.map((f) => (
            <Card key={f.id}>
              <CardHeader className="flex items-center justify-between">
                <span className="text-sm font-bold">{f.nameFa || f.name}</span>
                {f.isDefault && <Badge tone="success">Default</Badge>}
              </CardHeader>
              <CardContent className="space-y-1 text-xs">
                {[...(f.questions || [])]
                  .sort((a: any, b: any) => Number(a.order) - Number(b.order))
                  .map((q: any) => (
                    <div key={q.id} className="flex justify-between border-b border-slate-100 py-1 dark:border-slate-800">
                      <span>{q.order}. {q.labelFa || q.label}</span>
                      <span className="font-mono text-slate-500">
                        {q.maxScore != null ? (fa ? `سقف: ${q.maxScore}` : `max: ${q.maxScore}`) : `weight: ${q.weight}`}
                      </span>
                    </div>
                  ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'automations' && (
        <div className="space-y-4">
          {/* Super Admin Bulk Batch Actions Monitor */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                <div>
                  <h2 className="text-sm font-bold">
                    {lang === 'fa' ? `مانیتور عملیات گروهی سامانه (${batchJobs.length})` : `Bulk Batch Actions Monitor (${batchJobs.length})`}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {lang === 'fa'
                      ? 'پایش لحظه‌ای ارزیابی گروهی هوش مصنوعی، تصمیم‌گیری گروهی کمیته علمی و تخصیص گروهی داوران'
                      : 'Live tracking of Bulk AI Evaluations, Bulk Decisions, and Bulk Reviewer Assignments'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link href="/ai-dashboard">
                  <Button size="sm" variant="outline">
                    {lang === 'fa' ? 'داشبورد هوش مصنوعی' : 'AI Dashboard'}
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (activeTenantId) {
                      apiFetch<any[]>('/ai-evaluation/batch-jobs', { tenantId: activeTenantId }).then(setBatchJobs).catch(() => {});
                    }
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {lang === 'fa' ? 'بروزرسانی' : 'Refresh'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {batchJobs.length === 0 ? (
                <p className="py-4 text-center text-muted-foreground">
                  {lang === 'fa' ? 'هنوز هیچ عملیات گروهی ثبت نشده است.' : 'No bulk batch jobs recorded yet.'}
                </p>
              ) : (
                batchJobs.map((job) => {
                  const pct = job.totalItems > 0 ? Math.round((job.processedItems / job.totalItems) * 100) : 0;
                  const isRunning = job.status === 'RUNNING' || job.status === 'QUEUED';
                  const items: any[] = Array.isArray(job.itemsJson) ? job.itemsJson : [];
                  const expanded = expandedBatchId === job.id;
                  const typeLabel =
                    job.type === 'AI_BULK_EVALUATION'
                      ? lang === 'fa' ? 'ارزیابی گروهی AI' : 'Bulk AI'
                      : job.type === 'BULK_DECISION'
                        ? lang === 'fa' ? 'تصمیم گروهی' : 'Bulk Decision'
                        : lang === 'fa' ? 'تخصیص گروهی داور' : 'Bulk Assignment';
                  return (
                    <div key={job.id} className="rounded-lg border border-border bg-card p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={job.status === 'COMPLETED' ? 'success' : job.status === 'FAILED' ? 'danger' : job.status === 'CANCELLED' ? 'warning' : 'info'}>
                            {job.status}
                          </Badge>
                          <Badge tone="neutral">{typeLabel}</Badge>
                          <span className="font-semibold text-foreground">{job.title}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-muted-foreground">
                            {job.createdBy ? `${job.createdBy.firstName || ''} ${job.createdBy.lastName || ''}`.trim() || job.createdBy.email : ''}
                          </span>
                          {items.length > 0 && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setExpandedBatchId(expanded ? null : job.id)}
                            >
                              {expanded ? (lang === 'fa' ? 'بستن جزئیات' : 'Hide') : (lang === 'fa' ? `جزئیات (${items.length})` : `Details (${items.length})`)}
                            </Button>
                          )}
                          {isRunning && (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={async () => {
                                await apiFetch(`/ai-evaluation/batch-jobs/${job.id}/cancel`, { method: 'POST' });
                                notify(lang === 'fa' ? 'درخواست توقف عملیات ثبت شد.' : 'Cancel requested.');
                                apiFetch<any[]>('/ai-evaluation/batch-jobs', { tenantId: activeTenantId }).then(setBatchJobs).catch(() => {});
                              }}
                            >
                              <StopCircle className="h-3.5 w-3.5" />
                              {lang === 'fa' ? 'توقف' : 'Cancel'}
                            </Button>
                          )}
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full transition-all ${job.status === 'FAILED' ? 'bg-destructive' : job.status === 'CANCELLED' ? 'bg-amber-500' : 'bg-primary'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span>
                          {lang === 'fa'
                            ? `پیشرفت: ${job.processedItems} از ${job.totalItems} (${pct}%) • موفق: ${job.succeededItems} • خطا: ${job.failedItems}`
                            : `Progress: ${job.processedItems}/${job.totalItems} (${pct}%) • OK: ${job.succeededItems} • Failed: ${job.failedItems}`}
                        </span>
                        {job.currentItemLabel && (
                          <span className="truncate font-mono text-primary">{job.currentItemLabel}</span>
                        )}
                      </div>
                      {expanded && items.length > 0 && (
                        <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-md border border-border bg-muted/20 p-2">
                          {items.map((it: any, idx: number) => (
                            <div key={idx} className="flex items-center justify-between gap-2 border-b border-border/50 pb-1 last:border-0 text-[11px]">
                              <div className="min-w-0 truncate">
                                <span className="font-mono text-primary">{it.trackingCode || it.articleId}</span>
                                {it.title && <span className="ms-2 text-foreground">{it.title}</span>}
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                {it.score !== undefined && (
                                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                    {it.score}/{it.ceilingScore ?? 100} ({it.percentage ?? 0}%)
                                  </span>
                                )}
                                {it.error && <span className="max-w-xs truncate text-destructive" title={it.error}>{it.error}</span>}
                                <Badge tone={it.status === 'SUCCEEDED' ? 'success' : it.status === 'FAILED' ? 'danger' : it.status === 'RUNNING' ? 'info' : 'neutral'}>
                                  {it.status}
                                </Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold">
                  {lang === 'fa' ? 'قوانین خودکار یادآوری مهلت‌ها' : 'Automated Deadline & Reminder Rules'}
                </h2>
                <p className="text-xs text-slate-500">
                  {lang === 'fa'
                    ? 'زمان‌بندی ارسال خودکار اعلان و ایمیل با جلوگیری از ارسال تکراری'
                    : 'Configure automated Redis-backed reminder schedules with idempotent delivery'}
                </p>
              </div>
              <Button
                size="sm"
                onClick={async () => {
                  const res = await apiFetch<any>('/reminders/run-sweep', { method: 'POST' });
                  notify(
                    lang === 'fa'
                      ? `اسکن یادآورها انجام شد: ${res.remindersSent} یادآور ارسال گردید.`
                      : `Reminder sweep completed: ${res.remindersSent} reminders sent.`,
                  );
                  await loadAll();
                }}
              >
                {lang === 'fa' ? 'اجرای فوری یادآورها' : 'Run Reminder Sweep Now'}
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {REMINDER_EVENTS.map((ev) => {
                const draft = ruleDrafts[ev.key] || { daysOffset: ev.defaultDays, isEnabled: true };
                return (
                  <div
                    key={ev.key}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <label className="flex cursor-pointer items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={draft.isEnabled}
                        onChange={(e) =>
                          setRuleDrafts({ ...ruleDrafts, [ev.key]: { ...draft, isEnabled: e.target.checked } })
                        }
                      />
                      <span>{lang === 'fa' ? ev.labelFa : ev.labelEn}</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <span>{lang === 'fa' ? 'بازه (روز):' : 'Days:'}</span>
                      <Input
                        type="number"
                        className="w-20"
                        value={draft.daysOffset}
                        onChange={(e) =>
                          setRuleDrafts({ ...ruleDrafts, [ev.key]: { ...draft, daysOffset: Number(e.target.value) } })
                        }
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await apiFetch(`/reminders/rules/${ev.key}`, {
                            method: 'PUT',
                            body: JSON.stringify(draft),
                          });
                          notify(lang === 'fa' ? `قانون ${ev.labelFa} ذخیره شد.` : `Saved rule ${ev.key}`);
                          await loadAll();
                        }}
                      >
                        {lang === 'fa' ? 'ذخیره' : 'Save'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {activeTenant && (
            <Card>
              <CardHeader>
                <h2 className="text-sm font-bold">
                  {lang === 'fa' ? 'سیاست‌های هوشمند کنگره' : 'Conference Automation & AI Policies'}
                </h2>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-3 text-xs">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const current = (activeTenant as any).aiAssistantEnabled ?? false;
                    await apiFetch(`/tenants/${activeTenant.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ aiAssistantEnabled: !current }),
                    });
                    notify(lang === 'fa' ? 'تنظیم دستیار هوشمند بروزرسانی شد.' : 'Updated AI assistant policy');
                    await refreshMe();
                  }}
                >
                  {lang === 'fa' ? 'تغییر وضعیت دستیار هوشمند (AI)' : 'Toggle AI Assistant Opt-In'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await apiFetch(`/tenants/${activeTenant.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ defaultReviewDays: 14 }),
                    });
                    notify(lang === 'fa' ? 'مهلت پیش‌فرض داوری ۱۴ روز تنظیم شد.' : 'Set default review window to 14 days');
                  }}
                >
                  {lang === 'fa' ? 'تنظیم مهلت پیش‌فرض داوری (۱۴ روز)' : 'Reset Review Window (14d)'}
                </Button>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <h2 className="text-sm font-bold">
                  {lang === 'fa' ? `تاریخچه ارسال یادآورها (${reminderLogs.length})` : `Reminder Delivery Logs (${reminderLogs.length})`}
                </h2>
              </CardHeader>
              <CardContent className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
                {reminderLogs.map((rl) => (
                  <div key={rl.id} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                    <span>{rl.eventType}</span>
                    <Badge tone={rl.status === 'SENT' ? 'success' : 'danger'}>{rl.status}</Badge>
                  </div>
                ))}
                {!reminderLogs.length && <p className="text-slate-400">{lang === 'fa' ? 'موردی ثبت نشده است.' : 'No reminder logs yet.'}</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h2 className="text-sm font-bold">
                  {lang === 'fa' ? `گزارش اسکن آنتی‌ویروس ClamAV (${scanLogs.length})` : `ClamAV Malware Scan Logs (${scanLogs.length})`}
                </h2>
              </CardHeader>
              <CardContent className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
                {scanLogs.map((sl) => (
                  <div key={sl.id} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                    <span>{sl.file?.originalName || sl.fileId} ({sl.engine})</span>
                    <Badge tone={sl.status === 'CLEAN' ? 'success' : sl.status === 'INFECTED' ? 'danger' : 'warning'}>
                      {sl.status}
                    </Badge>
                  </div>
                ))}
                {!scanLogs.length && <p className="text-slate-400">{lang === 'fa' ? 'موردی ثبت نشده است.' : 'No scan logs yet.'}</p>}
              </CardContent>
            </Card>
          </div>

          <FloatingActionBar
            open={selectedUserIds.length > 0}
            countLabel={fa ? `${selectedUserIds.length} کاربر انتخاب‌شده` : `${selectedUserIds.length} users selected`}
            onClear={() => setSelectedUserIds([])}
            clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
          >
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await Promise.all(
                  selectedUserIds.map((id) => apiFetch(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive: true }) })),
                );
                notify(fa ? `${selectedUserIds.length} کاربر فعال شدند` : `Activated ${selectedUserIds.length} users`);
                setSelectedUserIds([]);
                await loadAll();
              }}
            >
              {fa ? 'فعال‌سازی گروهی' : 'Activate Selected'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                await Promise.all(
                  selectedUserIds.map((id) => apiFetch(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive: false }) })),
                );
                notify(fa ? `${selectedUserIds.length} کاربر غیرفعال شدند` : `Deactivated ${selectedUserIds.length} users`);
                setSelectedUserIds([]);
                await loadAll();
              }}
            >
              {fa ? 'غیرفعال‌سازی گروهی' : 'Deactivate Selected'}
            </Button>
          </FloatingActionBar>
        </div>
      )}

      {tab === 'templates' && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">Email Templates</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2">
              <Input placeholder="Template Code" value={tplEdit.code} onChange={(e) => setTplEdit({ ...tplEdit, code: e.target.value })} />
              <Input placeholder="Subject" value={tplEdit.subject} onChange={(e) => setTplEdit({ ...tplEdit, subject: e.target.value })} />
              <Textarea rows={3} placeholder="HTML Body" value={tplEdit.bodyHtml} onChange={(e) => setTplEdit({ ...tplEdit, bodyHtml: e.target.value })} />
              <Button
                className="w-fit"
                onClick={async () => {
                  await apiFetch(`/notifications/templates/${tplEdit.code}`, {
                    method: 'PUT',
                    body: JSON.stringify({ subject: tplEdit.subject, bodyHtml: tplEdit.bodyHtml }),
                  });
                  notify(`Saved template ${tplEdit.code}`);
                  await loadAll();
                }}
              >
                Save Template
              </Button>
            </div>
            {templates.map((tp) => (
              <div key={tp.id} className="rounded border border-slate-200 p-2 text-xs dark:border-slate-800">
                <strong>{tp.code}</strong>: {tp.subject}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === 'reports' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div>
                <h2 className="text-sm font-bold">{fa ? 'خروجی کامل مقالات، نمرات و نتایج داوری (CSV / Excel / PDF)' : 'Export Articles, Scores & Review Results'}</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {fa
                    ? 'شامل کد مقاله، عناوین، نوع مطالعه، محور، وضعیت، تصمیم نهایی، نام داوران، میانگین نمره انسانی، نمره AI، اختلاف نمره و دلیل تصمیم (محافظت‌شده در برابر تزریق فرمول و با پشتیبانی کامل فارسی در اکسل).'
                    : 'Includes tracking codes, titles, study type, status, final decision, reviewers, human avg %, AI %, score gap %, and rationale.'}
                </p>
              </div>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void downloadReport('xlsx', 'articles')}>
                {fa ? 'خروجی Excel مقالات و نتایج داوری (.xlsx)' : 'Export Articles & Results (Excel)'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void downloadReport('csv', 'articles')}>
                {fa ? 'خروجی CSV مقالات و نتایج داوری (.csv)' : 'Export Articles & Results (CSV)'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void downloadReport('xlsx', 'reviews')}>
                {fa ? 'خروجی Excel جزئیات داوری‌ها (.xlsx)' : 'Export Detailed Reviews (Excel)'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void downloadReport('csv', 'reviews')}>
                {fa ? 'خروجی CSV جزئیات داوری‌ها (.csv)' : 'Export Detailed Reviews (CSV)'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void downloadReport('pdf', 'articles')}>
                {fa ? 'خروجی PDF فارسی' : 'Export PDF'}
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold">{fa ? `لاگ‌های ممیزی سامانه (${logs.length})` : `Audit Logs (${logs.length})`}</h2>
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs">
              {logs.map((l) => (
                <div key={l.id} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                  <span><strong>{l.action}</strong> ({l.entityType}) — {l.user?.email || 'System'}</span>
                  <span className="tabular-nums text-muted-foreground">{formatDate(l.createdAt, lang)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'system' && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">System Configuration</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Input className="w-56" placeholder="Setting Key" value={settingEdit.key} onChange={(e) => setSettingEdit({ ...settingEdit, key: e.target.value })} />
              <Input className="w-56" placeholder="Value" value={settingEdit.value} onChange={(e) => setSettingEdit({ ...settingEdit, value: e.target.value })} />
              <Button
                onClick={async () => {
                  await apiFetch(`/audit-logs/system-settings/${settingEdit.key}`, {
                    method: 'PUT',
                    body: JSON.stringify({ value: settingEdit.value }),
                  });
                  notify(`Saved setting ${settingEdit.key}`);
                  await loadAll();
                }}
              >
                Save Setting
              </Button>
            </div>
            {settings.map((s) => (
              <div key={s.key} className="flex justify-between border-b border-slate-100 py-1.5 text-xs dark:border-slate-800">
                <span className="font-mono font-bold">{s.key}</span>
                <span className="font-mono">{JSON.stringify(s.value)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </PageContainer>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<PageContainer className="py-10 text-sm text-muted-foreground">Loading...</PageContainer>}>
      <AdminPageContent />
    </Suspense>
  );
}
