'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Badge, Button, Card, CardContent, CardHeader, Input, Select } from './ui';

const TARGET_FIELDS = [
  { key: 'trackingCode', label: 'Tracking Code (کد مقاله) *' },
  { key: 'titleFa', label: 'Persian Title (عنوان فارسی)' },
  { key: 'titleEn', label: 'English Title (عنوان لاتین) *' },
  { key: 'articleType', label: 'Study Type (نوع مطالعه)' },
  { key: 'topic', label: 'Category / Track (موضوع مقاله)' },
  { key: 'keywords', label: 'Keywords (کلمات کلیدی)' },
  { key: 'abstract', label: 'Abstract (متن چکیده)' },
  { key: 'authors', label: 'Authors (نویسندگان)' },
  { key: 'authorEmails', label: 'Author Emails (ایمیل نویسندگان)' },
  { key: 'correspondingAuthor', label: 'Corresponding Author (نویسنده مسئول)' },
  { key: 'correspondingEmail', label: 'Corresponding Email (پست الکترونیک)' },
];

export function ExcelImportWizard({ onImported }: { onImported?: () => void }) {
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
          <h3 className="text-sm font-bold">10-Step Excel Import Wizard (ویزارد ورود اکسل)</h3>
          <p className="text-xs text-slate-500">Step {step} of 10</p>
        </div>
        {step > 1 && (
          <Button size="sm" variant="outline" onClick={() => { setStep(1); setDryRunResult(null); setFinalResult(null); }}>
            Reset Wizard
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        {err && <div className="rounded bg-rose-50 p-2 text-rose-700">{err}</div>}

        {step === 1 && (
          <div className="space-y-3">
            <p className="font-semibold">Step 1: Upload Excel File (.xlsx)</p>
            <Input type="file" accept=".xlsx" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <Button disabled={!file} onClick={() => void handleInspect()}>
              Inspect Workbook →
            </Button>
          </div>
        )}

        {step === 2 && activeSheet && (
          <div className="space-y-3">
            <p className="font-semibold">Step 2 & 3: Select Worksheet & Header Row</p>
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
                  <option key={s.index} value={s.index}>{s.name} ({s.totalRows} rows)</option>
                ))}
              </Select>
              <Input
                type="number"
                min={1}
                value={headerRowIndex}
                onChange={(e) => setHeaderRowIndex(Number(e.target.value))}
                placeholder="Header Row Index"
              />
            </div>
            <Button onClick={() => setStep(4)}>Next: Map Columns →</Button>
          </div>
        )}

        {step === 4 && activeSheet && (
          <div className="space-y-3">
            <p className="font-semibold">Step 4: Map Excel Columns to Database Fields</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TARGET_FIELDS.map((f) => (
                <div key={f.key} className="flex items-center justify-between gap-2 rounded border border-slate-200 p-2 dark:border-slate-800">
                  <span>{f.label}</span>
                  <Select
                    className="w-48"
                    value={columnMap[f.key] || 0}
                    onChange={(e) => setColumnMap({ ...columnMap, [f.key]: Number(e.target.value) })}
                  >
                    <option value={0}>-- Unmapped --</option>
                    {activeSheet.headers.map((h: any) => (
                      <option key={h.colIndex} value={h.colIndex}>{h.name}</option>
                    ))}
                  </Select>
                </div>
              ))}
            </div>
            <Button onClick={() => setStep(5)}>Next: Preview Records →</Button>
          </div>
        )}

        {step === 5 && activeSheet && (
          <div className="space-y-3">
            <p className="font-semibold">Step 5 & 6 & 7: Preview Records & Duplicate Handling Policy</p>
            <div className="max-h-48 overflow-auto rounded border border-slate-200 p-2 dark:border-slate-800">
              <pre className="text-[11px]">{JSON.stringify(activeSheet.sampleRows, null, 2)}</pre>
            </div>
            <div className="flex items-center gap-3">
              <span>Duplicate Policy:</span>
              <Select className="w-56" value={duplicatePolicy} onChange={(e) => setDuplicatePolicy(e.target.value as any)}>
                <option value="SKIP">Skip Existing Records</option>
                <option value="UPDATE_METADATA">Update Metadata Only</option>
                <option value="ERROR">Report Duplicate as Conflict Error</option>
              </Select>
            </div>
            <Button onClick={() => void runExecute(true)}>Step 8: Run Dry-Run Validation →</Button>
          </div>
        )}

        {step === 8 && dryRunResult && (
          <div className="space-y-3">
            <p className="font-semibold">Step 8 & 9: Dry-Run Validation Summary</p>
            <div className="flex flex-wrap gap-2">
              <Badge tone="info">Total: {dryRunResult.totalRows}</Badge>
              <Badge tone="success">Valid: {dryRunResult.importedCount}</Badge>
              <Badge tone="warning">Skipped: {dryRunResult.skippedCount}</Badge>
              <Badge tone="danger">Errors: {dryRunResult.errorCount}</Badge>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => downloadErrorReport(dryRunResult.rows)}>
                Download Dry-Run Report (CSV)
              </Button>
              <Button onClick={() => void runExecute(false)}>
                Step 9: Confirm & Execute Import
              </Button>
            </div>
          </div>
        )}

        {step === 10 && finalResult && (
          <div className="space-y-3">
            <p className="font-semibold text-emerald-700">Step 10: Import Completed</p>
            <div className="flex flex-wrap gap-2">
              <Badge tone="info">Total: {finalResult.totalRows}</Badge>
              <Badge tone="success">Imported/Updated: {finalResult.importedCount}</Badge>
              <Badge tone="warning">Skipped: {finalResult.skippedCount}</Badge>
              <Badge tone="danger">Errors: {finalResult.errorCount}</Badge>
            </div>
            <Button variant="outline" size="sm" onClick={() => downloadErrorReport(finalResult.rows)}>
              Download Import Results (CSV)
            </Button>
          </div>
        )}

        {history.length > 0 && (
          <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="mb-2 font-semibold">Import History</p>
            <div className="space-y-1">
              {history.slice(0, 5).map((h) => (
                <div key={h.id} className="flex justify-between text-[11px] text-slate-500">
                  <span>{h.fileName} {h.isDryRun ? '(Dry-Run)' : ''}</span>
                  <span>+{h.importedCount} / skip {h.skippedCount} / err {h.errorCount}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
