'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Badge, Button, Card, CardContent, CardHeader, Input, Select } from './ui';

const TARGET_FIELDS = [
  { key: 'trackingCode', fa: 'کد مقاله *', en: 'Tracking Code *' },
  { key: 'titleFa', fa: 'عنوان فارسی', en: 'Persian Title' },
  { key: 'titleEn', fa: 'عنوان لاتین *', en: 'English Title *' },
  { key: 'articleType', fa: 'نوع مطالعه', en: 'Study Type' },
  { key: 'topic', fa: 'محور / موضوع مقاله', en: 'Category / Track' },
  { key: 'keywords', fa: 'کلمات کلیدی', en: 'Keywords' },
  { key: 'abstract', fa: 'متن چکیده', en: 'Abstract' },
  { key: 'authors', fa: 'نویسندگان', en: 'Authors' },
  { key: 'authorEmails', fa: 'ایمیل نویسندگان', en: 'Author Emails' },
  { key: 'correspondingAuthor', fa: 'نویسنده مسئول', en: 'Corresponding Author' },
  { key: 'correspondingEmail', fa: 'ایمیل نویسنده مسئول', en: 'Corresponding Email' },
];

export function ExcelImportWizard({ onImported }: { onImported?: () => void }) {
  const { lang } = useAuth();
  const fa = lang === 'fa';
  const [step, setStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [inspectData, setInspectData] = useState<any>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [headerRowIndex, setHeaderRowIndex] = useState(1);
  const [columnMap, setColumnMap] = useState<Record<string, number>>({});
  const [duplicatePolicy, setDuplicatePolicy] = useState<'SKIP' | 'UPDATE_METADATA' | 'ERROR'>('SKIP');
  const [dryRunResult, setDryRunResult] = useState<any>(null);
  const [finalResult, setFinalResult] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [err, setErr] = useState('');

  const loadHistory = () => {
    apiFetch<any[]>('/legacy-import/history').then(setHistory).catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const activeSheet = inspectData?.sheets?.[sheetIndex];

  const handleInspect = async () => {
    if (!file) return;
    setErr('');
    const fd = new FormData();
    fd.append('file', file);
    const res = await apiFetch<any>('/legacy-import/inspect', { method: 'POST', body: fd });
    setInspectData(res);
    setSheetIndex(0);
    if (res.sheets?.[0]) {
      setHeaderRowIndex(res.sheets[0].detectedHeaderRow);
      setColumnMap(res.sheets[0].suggestedMapping || {});
    }
    setStep(2);
  };

  const runExecute = async (isDryRun: boolean) => {
    if (!file) return;
    setErr('');
    const fd = new FormData();
    fd.append('file', file);
    fd.append('sheetIndex', String(sheetIndex));
    fd.append('headerRowIndex', String(headerRowIndex));
    fd.append('columnMap', JSON.stringify(columnMap));
    fd.append('duplicatePolicy', duplicatePolicy);
    fd.append('isDryRun', String(isDryRun));
    const res = await apiFetch<any>('/legacy-import/execute', { method: 'POST', body: fd });
    if (isDryRun) {
      setDryRunResult(res);
      setStep(8);
    } else {
      setFinalResult(res);
      setStep(10);
      loadHistory();
      onImported?.();
    }
  };

  const downloadErrorReport = (rows: any[]) => {
    const csv = ['Row,TrackingCode,Title,Status,Message', ...rows.map((r) => `${r.rowNumber},"${r.trackingCode}","${r.title}",${r.status},"${r.message}"`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'import-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">{fa ? 'ویزارد ۱۰ مرحله‌ای ورود فایل اکسل' : '10-Step Excel Import Wizard'}</h3>
          <p className="text-xs text-slate-500">{fa ? `مرحله ${step} از ۱۰` : `Step ${step} of 10`}</p>
        </div>
        {step > 1 && (
          <Button size="sm" variant="outline" onClick={() => { setStep(1); setDryRunResult(null); setFinalResult(null); }}>
            {fa ? 'شروع مجدد' : 'Reset Wizard'}
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        {err && <div className="rounded bg-rose-50 p-2 text-rose-700">{err}</div>}

        {step === 1 && (
          <div className="space-y-3">
            <p className="font-semibold">{fa ? 'مرحله ۱: انتخاب و بارگذاری فایل اکسل (.xlsx)' : 'Step 1: Upload Excel File (.xlsx)'}</p>
            <Input type="file" accept=".xlsx" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <Button disabled={!file} onClick={() => void handleInspect()}>
              {fa ? 'بررسی ساختار فایل اکسل ←' : 'Inspect Workbook →'}
            </Button>
          </div>
        )}

        {step === 2 && activeSheet && (
          <div className="space-y-3">
            <p className="font-semibold">{fa ? 'مرحله ۲ و ۳: انتخاب شیت و سطر سرستون' : 'Step 2 & 3: Select Worksheet & Header Row'}</p>
            <div className="grid grid-cols-2 gap-3">
              <Select
                value={sheetIndex}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setSheetIndex(idx);
                  const sh = inspectData.sheets[idx];
                  if (sh) {
                    setHeaderRowIndex(sh.detectedHeaderRow);
                    setColumnMap(sh.suggestedMapping || {});
                  }
                }}
              >
                {inspectData.sheets.map((s: any) => (
                  <option key={s.index} value={s.index}>{s.name} ({s.totalRows} {fa ? 'سطر' : 'rows'})</option>
                ))}
              </Select>
              <Input
                type="number"
                min={1}
                value={headerRowIndex}
                onChange={(e) => setHeaderRowIndex(Number(e.target.value))}
                placeholder={fa ? 'شماره سطر سرستون' : 'Header Row Index'}
              />
            </div>
            <Button onClick={() => setStep(4)}>{fa ? 'مرحله بعد: نگاشت ستون‌ها ←' : 'Next: Map Columns →'}</Button>
          </div>
        )}

        {step === 4 && activeSheet && (
          <div className="space-y-3">
            <p className="font-semibold">{fa ? 'مرحله ۴: تطبیق ستون‌های اکسل با فیلدهای سامانه' : 'Step 4: Map Excel Columns to Database Fields'}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TARGET_FIELDS.map((f) => (
                <div key={f.key} className="flex items-center justify-between gap-2 rounded border border-slate-200 p-2 dark:border-slate-800">
                  <span>{fa ? f.fa : f.en}</span>
                  <Select
                    className="w-48"
                    value={columnMap[f.key] || 0}
                    onChange={(e) => setColumnMap({ ...columnMap, [f.key]: Number(e.target.value) })}
                  >
                    <option value={0}>{fa ? '-- انتخاب نشده --' : '-- Unmapped --'}</option>
                    {activeSheet.headers.map((h: any) => (
                      <option key={h.colIndex} value={h.colIndex}>{h.name}</option>
                    ))}
                  </Select>
                </div>
              ))}
            </div>
            <Button onClick={() => setStep(5)}>{fa ? 'مرحله بعد: پیش‌نمایش داده‌ها ←' : 'Next: Preview Records →'}</Button>
          </div>
        )}

        {step === 5 && activeSheet && (
          <div className="space-y-3">
            <p className="font-semibold">{fa ? 'مرحله ۵ تا ۷: پیش‌نمایش داده‌ها و سیاست تکراری‌ها' : 'Step 5–7: Preview Records & Duplicate Handling Policy'}</p>
            <div className="max-h-48 overflow-auto rounded border border-slate-200 p-2 dark:border-slate-800">
              <pre dir="ltr" className="text-[11px]">{JSON.stringify(activeSheet.sampleRows, null, 2)}</pre>
            </div>
            <div className="flex items-center gap-3">
              <span>{fa ? 'سیاست موارد تکراری:' : 'Duplicate Policy:'}</span>
              <Select className="w-64" value={duplicatePolicy} onChange={(e) => setDuplicatePolicy(e.target.value as any)}>
                <option value="SKIP">{fa ? 'رد کردن موارد تکراری (حفظ قبلی)' : 'Skip Existing Records'}</option>
                <option value="UPDATE_METADATA">{fa ? 'فقط بروزرسانی مشخصات' : 'Update Metadata Only'}</option>
                <option value="ERROR">{fa ? 'ثبت تکراری‌ها به‌عنوان خطا' : 'Report Duplicate as Conflict Error'}</option>
              </Select>
            </div>
            <Button onClick={() => void runExecute(true)}>{fa ? 'مرحله ۸: اجرای آزمایشی (Dry-Run) ←' : 'Step 8: Run Dry-Run Validation →'}</Button>
          </div>
        )}

        {step === 8 && dryRunResult && (
          <div className="space-y-3">
            <p className="font-semibold">{fa ? 'مرحله ۸ و ۹: نتیجه اعتبارسنجی آزمایشی' : 'Step 8 & 9: Dry-Run Validation Summary'}</p>
            <div className="flex flex-wrap gap-2">
              <Badge tone="info">{fa ? 'کل:' : 'Total:'} {dryRunResult.totalRows}</Badge>
              <Badge tone="success">{fa ? 'معتبر:' : 'Valid:'} {dryRunResult.importedCount}</Badge>
              <Badge tone="warning">{fa ? 'ردشده:' : 'Skipped:'} {dryRunResult.skippedCount}</Badge>
              <Badge tone="danger">{fa ? 'خطا:' : 'Errors:'} {dryRunResult.errorCount}</Badge>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => downloadErrorReport(dryRunResult.rows)}>
                {fa ? 'دانلود گزارش CSV' : 'Download Dry-Run Report (CSV)'}
              </Button>
              <Button onClick={() => void runExecute(false)}>
                {fa ? 'مرحله ۹: تایید و ورود نهایی' : 'Step 9: Confirm & Execute Import'}
              </Button>
            </div>
          </div>
        )}

        {step === 10 && finalResult && (
          <div className="space-y-3">
            <p className="font-semibold text-emerald-700">{fa ? 'مرحله ۱۰: ورود اطلاعات تکمیل شد' : 'Step 10: Import Completed'}</p>
            <div className="flex flex-wrap gap-2">
              <Badge tone="info">{fa ? 'کل:' : 'Total:'} {finalResult.totalRows}</Badge>
              <Badge tone="success">{fa ? 'ثبت/بروزرسانی:' : 'Imported/Updated:'} {finalResult.importedCount}</Badge>
              <Badge tone="warning">{fa ? 'ردشده:' : 'Skipped:'} {finalResult.skippedCount}</Badge>
              <Badge tone="danger">{fa ? 'خطا:' : 'Errors:'} {finalResult.errorCount}</Badge>
            </div>
            <Button variant="outline" size="sm" onClick={() => downloadErrorReport(finalResult.rows)}>
              {fa ? 'دانلود فایل نتایج (CSV)' : 'Download Import Results (CSV)'}
            </Button>
          </div>
        )}

        {history.length > 0 && (
          <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="mb-2 font-semibold">{fa ? 'تاریخچه ورود اکسل' : 'Import History'}</p>
            <div className="space-y-1">
              {history.slice(0, 5).map((h) => (
                <div key={h.id} className="flex justify-between text-[11px] text-slate-500">
                  <span>{h.fileName} {h.isDryRun ? (fa ? '(آزمایشی)' : '(Dry-Run)') : ''}</span>
                  <span>+{h.importedCount} / {fa ? 'رد:' : 'skip'} {h.skippedCount} / {fa ? 'خطا:' : 'err'} {h.errorCount}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
