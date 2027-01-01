'use client';

import React, { useMemo, useState } from 'react';
import { Download, Upload, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Alert, Badge, Button, FormField, Modal, Select, Switch, Textarea } from '@/components/ui';

interface ParsedRow {
  firstName: string;
  lastName: string;
  email: string;
  discipline?: string;
  university?: string;
  roleCode?: string;
}

function escCsv(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function parsePastedUsers(raw: string): ParsedRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: ParsedRow[] = [];
  for (const line of lines) {
    // Support tab (copied from Excel), semicolon, Persian comma, or standard comma
    const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : line.includes('،') ? '،' : ',';
    const cols = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 2) continue;

    // Skip header row
    const joinedLower = cols.join(' ').toLowerCase();
    if ((joinedLower.includes('email') || joinedLower.includes('ایمیل')) && !cols.some((c) => c.includes('@'))) {
      continue;
    }

    // Auto-detect which column contains the email
    const emailIdx = cols.findIndex((c) => c.includes('@'));
    if (emailIdx === -1) continue;

    const email = cols[emailIdx].toLowerCase();
    const otherCols = cols.filter((_, idx) => idx !== emailIdx);
    const firstName = otherCols[0] || '';
    const lastName = otherCols[1] || '';
    const discipline = otherCols[2] || undefined;
    const university = otherCols[3] || undefined;
    const roleRaw = (otherCols[4] || '').toUpperCase();
    const allowedRoles = new Set(['REVIEWER', 'AUTHOR', 'ASSOCIATE_EDITOR', 'EDITOR_IN_CHIEF', 'TECHNICAL_EDITOR', 'TRANSLATOR', 'TENANT_ADMIN']);
    const roleCode = allowedRoles.has(roleRaw) ? roleRaw : undefined;

    if (!firstName || !lastName) {
      // If full name was in one column, split by first space
      const parts = firstName.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) {
        out.push({
          firstName: parts[0],
          lastName: parts.slice(1).join(' '),
          email,
          discipline: otherCols[1] || undefined,
          university: otherCols[2] || undefined,
          roleCode,
        });
        continue;
      }
    }
    out.push({ firstName, lastName, email, discipline, university, roleCode });
  }
  return out;
}

export function BulkUserImportModal({
  open,
  onClose,
  tenantId,
  lang,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  tenantId: string;
  lang: 'fa' | 'en';
  onDone: (msg: string) => void;
}) {
  const fa = lang === 'fa';
  const [rawText, setRawText] = useState('');
  const [defaultRoleCode, setDefaultRoleCode] = useState('REVIEWER');
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<any | null>(null);

  const parsed = useMemo(() => parsePastedUsers(rawText), [rawText]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setRawText(String(reader.result || ''));
    reader.readAsText(file, 'utf-8');
  };

  const handleSubmit = async () => {
    if (parsed.length === 0) return;
    setSubmitting(true);
    setErr('');
    try {
      const res = await apiFetch<any>('/users/bulk', {
        method: 'POST',
        tenantId,
        body: JSON.stringify({
          users: parsed,
          defaultRoleCode,
          sendWelcomeEmail,
          tenantId,
        }),
      });
      setResult(res);
      onDone(
        fa
          ? `افزودن گروهی انجام شد: ${res.createdCount} کاربر ساخته شد، ${res.emailedCount} ایمیل در صف ارسال قرار گرفت${res.skippedCount ? ` (${res.skippedCount} تکراری)` : ''}`
          : `Bulk created ${res.createdCount} users, ${res.emailedCount} emails queued (${res.skippedCount} skipped)`,
      );
    } catch (e: any) {
      setErr(e.message || 'Bulk import failed');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadCredentialsCsv = () => {
    if (!result?.items) return;
    const headers = ['Name', 'Email', 'Role', 'GeneratedPassword', 'Status', 'EmailStatus', 'Error'];
    const rows = result.items.map((i: any) => [
      i.name,
      i.email,
      i.roleCode,
      i.password || '',
      i.status,
      i.emailStatus || '',
      i.error || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r: unknown[]) => r.map(escCsv).join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `created-users-credentials-${result.createdCount}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetAndClose = () => {
    setRawText('');
    setResult(null);
    setErr('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title={fa ? 'افزودن گروهی کاربران و ارسال ایمیل اطلاعات ورود' : 'Bulk Import Users & Send Welcome Emails'}
      size="xl"
      footer={
        result ? (
          <>
            <Button size="sm" variant="outline" onClick={downloadCredentialsCsv}>
              <Download className="h-3.5 w-3.5" />
              {fa ? 'دانلود فایل رمزهای تولیدشده (CSV)' : 'Download Credentials CSV'}
            </Button>
            <Button size="sm" onClick={resetAndClose}>{fa ? 'بستن' : 'Close'}</Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="outline" onClick={resetAndClose}>{fa ? 'انصراف' : 'Cancel'}</Button>
            <Button size="sm" loading={submitting} disabled={parsed.length === 0} onClick={() => void handleSubmit()}>
              <Users className="h-3.5 w-3.5" />
              {fa ? `ایجاد ${parsed.length} کاربر` : `Create ${parsed.length} Users`}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4 text-xs">
        {err && <Alert tone="error">{err}</Alert>}

        {!result ? (
          <>
            <div className="rounded-lg border border-border bg-surface-muted/40 p-3 leading-relaxed text-muted-foreground">
              {fa
                ? 'لیست کاربران را مستقیم از اکسل کپی و اینجا پیست کنید یا فایل CSV بارگذاری کنید. هر سطر شامل: نام، نام خانوادگی، ایمیل (و اختیاری: رشته/تخصص، دانشگاه). ستون ایمیل به‌صورت خودکار تشخیص داده می‌شود و برای هر کاربر رمز تصادفی امن ساخته می‌شود.'
                : 'Paste rows from Excel or upload a CSV: FirstName, LastName, Email (optional: Discipline, University). A secure random password is generated for each user.'}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label={fa ? 'نقش پیش‌فرض برای این دسته' : 'Default Role'}>
                <Select value={defaultRoleCode} onChange={(e) => setDefaultRoleCode(e.target.value)}>
                  <option value="REVIEWER">{fa ? 'داور علمی (REVIEWER)' : 'REVIEWER'}</option>
                  <option value="AUTHOR">{fa ? 'نویسنده (AUTHOR)' : 'AUTHOR'}</option>
                  <option value="ASSOCIATE_EDITOR">{fa ? 'دبیر علمی (ASSOCIATE_EDITOR)' : 'ASSOCIATE_EDITOR'}</option>
                  <option value="EDITOR_IN_CHIEF">{fa ? 'سردبیر (EDITOR_IN_CHIEF)' : 'EDITOR_IN_CHIEF'}</option>
                  <option value="TECHNICAL_EDITOR">{fa ? 'ویراستار فنی (TECHNICAL_EDITOR)' : 'TECHNICAL_EDITOR'}</option>
                </Select>
              </FormField>
              <div className="flex flex-col justify-end gap-2 pb-1">
                <Switch
                  checked={sendWelcomeEmail}
                  onCheckedChange={setSendWelcomeEmail}
                  label={fa ? 'ارسال ایمیل اطلاعات ورود (ایمیل + رمز + لینک) به همه کاربران جدید' : 'Send welcome email with credentials'}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">
                {fa ? `لیست کاربران (تشخیص داده‌شده: ${parsed.length} نفر)` : `Users List (Parsed: ${parsed.length})`}
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium hover:bg-surface-muted">
                <Upload className="h-3.5 w-3.5" />
                <span>{fa ? 'بارگذاری فایل CSV' : 'Upload CSV'}</span>
                <input type="file" accept=".csv,.txt" className="hidden" onChange={handleFileUpload} />
              </label>
            </div>

            <Textarea
              rows={7}
              dir="auto"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                fa
                  ? 'مثال (با کاما یا کپی مستقیم از اکسل):\nعلی، رضایی، ali.rezaei@sums.ac.ir، هوش مصنوعی، دانشگاه علوم پزشکی شیراز\nمریم، کریمی، m.karimi@gmail.com، سلامت دیجیتال'
                  : 'Ali, Rezaei, ali@example.com, AI, Shiraz University'
              }
            />

            {parsed.length > 0 && (
              <div className="max-h-48 overflow-auto rounded-lg border border-border">
                <table className="w-full text-[11px]">
                  <thead className="border-b border-border bg-surface-muted/50 text-muted-foreground">
                    <tr>
                      <th className="px-2.5 py-1.5 text-start">#</th>
                      <th className="px-2.5 py-1.5 text-start">{fa ? 'نام و نام خانوادگی' : 'Name'}</th>
                      <th className="px-2.5 py-1.5 text-start">{fa ? 'ایمیل' : 'Email'}</th>
                      <th className="px-2.5 py-1.5 text-start">{fa ? 'تخصص' : 'Discipline'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {parsed.slice(0, 50).map((r, idx) => (
                      <tr key={idx}>
                        <td className="px-2.5 py-1 text-muted-foreground">{idx + 1}</td>
                        <td className="px-2.5 py-1 font-medium text-foreground">{r.firstName} {r.lastName}</td>
                        <td className="px-2.5 py-1 font-mono" dir="ltr">{r.email}</td>
                        <td className="px-2.5 py-1 text-muted-foreground">{r.discipline || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsed.length > 50 && (
                  <div className="border-t border-border bg-surface-muted/30 px-3 py-1 text-center text-muted-foreground">
                    {fa ? `و ${parsed.length - 50} ردیف دیگر...` : `and ${parsed.length - 50} more rows...`}
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge tone="success">{fa ? `ایجادشده: ${result.createdCount}` : `Created: ${result.createdCount}`}</Badge>
              <Badge tone="info">{fa ? `ایمیل در صف: ${result.emailedCount}` : `Emailed: ${result.emailedCount}`}</Badge>
              <Badge tone="warning">{fa ? `تکراری (ردشده): ${result.skippedCount}` : `Skipped: ${result.skippedCount}`}</Badge>
              <Badge tone="danger">{fa ? `خطا: ${result.failedCount}` : `Failed: ${result.failedCount}`}</Badge>
            </div>
            <div className="max-h-72 overflow-auto rounded-lg border border-border">
              <table className="w-full text-[11px]">
                <thead className="border-b border-border bg-surface-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-2.5 py-1.5 text-start">{fa ? 'نام' : 'Name'}</th>
                    <th className="px-2.5 py-1.5 text-start">{fa ? 'ایمیل' : 'Email'}</th>
                    <th className="px-2.5 py-1.5 text-start">{fa ? 'رمز تولیدشده' : 'Password'}</th>
                    <th className="px-2.5 py-1.5 text-center">{fa ? 'وضعیت' : 'Status'}</th>
                    <th className="px-2.5 py-1.5 text-center">{fa ? 'ایمیل' : 'Email'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {(result.items || []).map((item: any, idx: number) => (
                    <tr key={idx}>
                      <td className="px-2.5 py-1.5 font-medium">{item.name}</td>
                      <td className="px-2.5 py-1.5 font-mono" dir="ltr">{item.email}</td>
                      <td className="px-2.5 py-1.5 font-mono" dir="ltr">{item.password || '—'}</td>
                      <td className="px-2.5 py-1.5 text-center">
                        <Badge tone={item.status === 'CREATED' ? 'success' : item.status === 'SKIPPED_EXISTS' ? 'warning' : 'danger'}>
                          {item.status}
                        </Badge>
                      </td>
                      <td className="px-2.5 py-1.5 text-center text-muted-foreground">{item.emailStatus || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
