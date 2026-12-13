'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch, getApiBaseUrl, getStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ExcelImportWizard } from '@/components/ExcelImportWizard';
import { Alert, Badge, Button, Card, CardContent, CardHeader, Input, PageHeader, Select, Tabs, Textarea } from '@/components/ui';

type TabKey = 'users' | 'rbac' | 'tenants' | 'forms' | 'automations' | 'templates' | 'reports' | 'system';

const REMINDER_EVENTS = [
  { key: 'INVITATION_PENDING', labelFa: 'یادآور دعوت‌نامه داوری معوق', labelEn: 'Pending Reviewer Invitation', defaultDays: 2 },
  { key: 'REVIEW_DUE_SOON', labelFa: 'نزدیک شدن به مهلت داوری', labelEn: 'Review Deadline Approaching', defaultDays: 3 },
  { key: 'REVIEW_OVERDUE', labelFa: 'گذشتن مهلت داوری', labelEn: 'Review Overdue', defaultDays: 0 },
  { key: 'DECISION_PENDING', labelFa: 'تأخیر در ثبت تصمیم نهایی دبیر', labelEn: 'Editorial Decision Pending', defaultDays: 3 },
];

export default function AdminPage() {
  const { activeTenantId, tenants, hasPermission, refreshMe, lang } = useAuth();
  const [tab, setTab] = useState<TabKey>('users');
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
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, { daysOffset: number; isEnabled: boolean }>>({});

  // Forms states
  const [newUser, setNewUser] = useState({
    email: '', password: '', firstName: '', lastName: '', university: '', discipline: '', roleCode: 'REVIEWER',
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

  const loadAll = async () => {
    setErr('');
    try {
      if (hasPermission('rbac:manage')) {
        const [r, p] = await Promise.all([apiFetch<any[]>('/rbac/roles'), apiFetch<any[]>('/rbac/permissions')]);
        setRoles(r);
        setPermissions(p);
      }
      if (hasPermission('users:manage')) {
        const u = await apiFetch<any>('/users?limit=50');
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
    } catch (e: any) {
      setErr(e.message || 'Failed to load admin data');
    }
  };

  useEffect(() => {
    void loadAll();
  }, [activeTenantId]);

  const notify = (text: string) => {
    setErr('');
    setMsg(text);
  };

  const downloadReport = async (ext: 'csv' | 'xlsx' | 'pdf') => {
    const { accessToken, tenantId } = getStoredTokens();
    const res = await fetch(`${getApiBaseUrl()}/reports/export/${ext}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'x-tenant-id': tenantId || activeTenantId,
      },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `articles-report.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'users', label: lang === 'fa' ? 'کاربران و نقش‌ها' : 'Users & Roles' },
    { key: 'rbac', label: lang === 'fa' ? 'سطوح دسترسی (RBAC)' : 'RBAC & Permissions' },
    { key: 'tenants', label: lang === 'fa' ? 'دوره‌ها و محورها' : 'Conferences & Categories' },
    { key: 'forms', label: lang === 'fa' ? 'فرم‌های داوری و ورود اکسل' : 'Review Forms & MHealth Import' },
    { key: 'automations', label: lang === 'fa' ? 'اتوماسیون، یادآورها و اسکن' : 'Automations & Reminders' },
    { key: 'templates', label: lang === 'fa' ? 'قالب‌های ایمیل' : 'Email Templates' },
    { key: 'reports', label: lang === 'fa' ? 'گزارش‌ها و ممیزی' : 'Reports & Audit Logs' },
    { key: 'system', label: lang === 'fa' ? 'تنظیمات سامانه' : 'System Settings' },
  ];

  return (
    <div className="space-y-5">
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

      {msg && <Alert tone="success">{msg}</Alert>}
      {err && <Alert tone="error">{err}</Alert>}

      {tab === 'users' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold">{fa ? 'ایجاد حساب کاربر / داور جدید' : 'Create User / Reviewer Account'}</h2>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input placeholder={fa ? 'ایمیل' : 'Email'} value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
              <Input placeholder={fa ? 'رمز عبور (حداقل ۸ کاراکتر)' : 'Password (min 8)'} type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
              <Select value={newUser.roleCode} onChange={(e) => setNewUser({ ...newUser, roleCode: e.target.value })}>
                <option value="REVIEWER">{fa ? 'داور علمی (REVIEWER)' : 'REVIEWER'}</option>
                <option value="ASSOCIATE_EDITOR">{fa ? 'دبیر علمی (ASSOCIATE_EDITOR)' : 'ASSOCIATE_EDITOR'}</option>
                <option value="EDITOR_IN_CHIEF">{fa ? 'سردبیر (EDITOR_IN_CHIEF)' : 'EDITOR_IN_CHIEF'}</option>
                <option value="TECHNICAL_EDITOR">{fa ? 'ویراستار فنی (TECHNICAL_EDITOR)' : 'TECHNICAL_EDITOR'}</option>
                <option value="TENANT_ADMIN">{fa ? 'مدیر کنفرانس (TENANT_ADMIN)' : 'TENANT_ADMIN'}</option>
                <option value="AUTHOR">{fa ? 'نویسنده (AUTHOR)' : 'AUTHOR'}</option>
              </Select>
              <Input placeholder={fa ? 'نام' : 'First Name'} value={newUser.firstName} onChange={(e) => setNewUser({ ...newUser, firstName: e.target.value })} />
              <Input placeholder={fa ? 'نام خانوادگی' : 'Last Name'} value={newUser.lastName} onChange={(e) => setNewUser({ ...newUser, lastName: e.target.value })} />
              <Input placeholder={fa ? 'دانشگاه / رشته تخصصی' : 'University / Discipline'} value={newUser.discipline} onChange={(e) => setNewUser({ ...newUser, discipline: e.target.value })} />
              <Button
                onClick={async () => {
                  try {
                    await apiFetch('/users', { method: 'POST', body: JSON.stringify({ ...newUser, tenantId: activeTenantId }) });
                    notify(fa ? `حساب کاربری ${newUser.email} ایجاد شد` : `Created account ${newUser.email}`);
                    setNewUser({ email: '', password: '', firstName: '', lastName: '', university: '', discipline: '', roleCode: 'REVIEWER' });
                    await loadAll();
                  } catch (e: any) {
                    setErr(e.message);
                  }
                }}
              >
                {fa ? 'ایجاد کاربر' : 'Create User'}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold">{fa ? `فهرست کاربران (${users.length})` : `Users Directory (${users.length})`}</h2>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 text-start">{fa ? 'ایمیل' : 'Email'}</th>
                    <th className="py-2 text-start">{fa ? 'نام و نام خانوادگی' : 'Name'}</th>
                    <th className="py-2 text-start">{fa ? 'نقش‌ها' : 'Roles'}</th>
                    <th className="py-2 text-start">{fa ? 'وضعیت' : 'Status'}</th>
                    <th className="py-2 text-start">{fa ? 'عملیات و تخصیص نقش' : 'Actions & Assign Role'}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-2 font-mono">{u.email}</td>
                      <td className="py-2">{u.firstName} {u.lastName}</td>
                      <td className="py-2">{u.userRoles.map((ur: any) => (fa ? ur.role.nameFa : ur.role.code)).join('، ')}</td>
                      <td className="py-2">
                        <Badge tone={u.isActive ? 'success' : 'danger'}>{u.isActive ? (fa ? 'فعال' : 'Active') : (fa ? 'غیرفعال' : 'Inactive')}</Badge>
                      </td>
                      <td className="flex flex-wrap items-center gap-1.5 py-2">
                        <Button
                          size="sm"
                          variant="outline"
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
                        {roles.length > 0 && (
                          <>
                            <Select
                              className="w-36"
                              value={assignRoleMap[u.id] || ''}
                              onChange={(e) => setAssignRoleMap({ ...assignRoleMap, [u.id]: e.target.value })}
                            >
                              <option value="">{fa ? 'افزودن نقش...' : 'Add Role...'}</option>
                              {roles.map((r) => (
                                <option key={r.id} value={r.id}>{fa ? r.nameFa : r.code}</option>
                              ))}
                            </Select>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={!assignRoleMap[u.id]}
                              onClick={async () => {
                                await apiFetch('/rbac/user-roles', {
                                  method: 'POST',
                                  body: JSON.stringify({ userId: u.id, roleId: assignRoleMap[u.id], tenantId: activeTenantId }),
                                });
                                notify(fa ? `نقش جدید به ${u.email} تخصیص داده شد` : `Assigned role to ${u.email}`);
                                await loadAll();
                              }}
                            >
                              {fa ? 'تخصیص' : 'Assign'}
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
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
              <CardContent className="flex flex-wrap items-center gap-3">
                <Select
                  className="w-56"
                  value={activeTenant.reviewMode}
                  onChange={async (e) => {
                    await apiFetch(`/tenants/${activeTenant.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ reviewMode: e.target.value }),
                    });
                    notify('Updated review mode');
                    await refreshMe();
                  }}
                >
                  <option value="DOUBLE_BLIND">DOUBLE_BLIND</option>
                  <option value="SINGLE_BLIND">SINGLE_BLIND</option>
                  <option value="OPEN">OPEN</option>
                </Select>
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
                  {fa ? 'همگام‌سازی چک‌لیست‌های رسمی (۱۰۰/۸۰/۷۵/۷۱)' : 'Sync Official MHealth Checklists (100/80/75/71)'}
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
                {f.questions.map((q: any) => (
                  <div key={q.id} className="flex justify-between border-b border-slate-100 py-1 dark:border-slate-800">
                    <span>{q.order}. {q.labelFa || q.label}</span>
                    <span className="font-mono text-slate-500">weight: {q.weight}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'automations' && (
        <div className="space-y-4">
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
            <CardHeader className="flex items-center justify-between">
              <h2 className="text-sm font-bold">{fa ? 'خروجی گزارش‌ها (CSV / Excel / PDF فارسی)' : 'Export Reports'}</h2>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => void downloadReport('csv')}>{fa ? 'خروجی CSV' : 'Export CSV'}</Button>
                <Button size="sm" variant="outline" onClick={() => void downloadReport('xlsx')}>{fa ? 'خروجی Excel' : 'Export Excel'}</Button>
                <Button size="sm" variant="outline" onClick={() => void downloadReport('pdf')}>{fa ? 'خروجی PDF' : 'Export PDF'}</Button>
              </div>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold">{fa ? `لاگ‌های ممیزی سامانه (${logs.length})` : `Audit Logs (${logs.length})`}</h2>
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs">
              {logs.map((l) => (
                <div key={l.id} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                  <span><strong>{l.action}</strong> ({l.entityType}) — {l.user?.email || 'System'}</span>
                  <span dir="ltr" className="font-mono text-slate-400">{l.createdAt}</span>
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
    </div>
  );
}
