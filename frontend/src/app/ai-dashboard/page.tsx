'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch, getApiBaseUrl, getStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Alert, Badge, Button, Card, CardContent, CardHeader, Input, PageContainer,
  PageHeader, Select } from '@/components/ui';
import { ExcelImportWizard } from '@/components/ExcelImportWizard';

export default function AiDashboardPage() {
  const { activeTenantId, lang, hasPermission } = useAuth();
  const fa = lang === 'fa';

  const [cfg, setCfg] = useState({
    endpoint: 'https://api.gapgpt.ir/v1/chat/completions',
    model: 'gapgpt-deepseek-v4.1-flash',
    apiKey: '',
    maskedApiKey: '',
    hasApiKey: false,
    precedence: 'AI_FIRST',
    isEnabled: true,
  });
  const [articles, setArticles] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [studyType, setStudyType] = useState<string>('auto');
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [streamStatus, setStreamStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showImportWizard, setShowImportWizard] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = async () => {
    if (!activeTenantId) return;
    if (hasPermission('tenant:manage')) {
      apiFetch<any>('/ai-evaluation/config', { tenantId: activeTenantId })
        .then((c) => setCfg((prev) => ({ ...prev, ...c, apiKey: '' })))
        .catch(() => {});
    }
    const arts = await apiFetch<any>('/articles?page=1&limit=50', { tenantId: activeTenantId }).catch(() => ({ items: [] }));
    setArticles(arts.items || []);
    if (!selectedId && arts.items?.length) setSelectedId(arts.items[0].id);
  };

  useEffect(() => {
    void loadData();
  }, [activeTenantId]);

  useEffect(() => {
    if (!activeTenantId || !selectedId) return;
    apiFetch<any[]>(`/ai-evaluation/articles/${selectedId}`, { tenantId: activeTenantId })
      .then(setEvaluations)
      .catch(() => setEvaluations([]));
  }, [activeTenantId, selectedId]);

  const filteredArticles = articles.filter((a) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (a.trackingCode || '').toLowerCase().includes(q) ||
      (a.titleFa || '').toLowerCase().includes(q) ||
      (a.title || '').toLowerCase().includes(q)
    );
  });

  const selectedArticle = articles.find((a) => a.id === selectedId);
  const latestEval = evaluations[0];

  const saveConfig = async () => {
    setErr('');
    setMsg('');
    try {
      const saved = await apiFetch<any>('/ai-evaluation/config', {
        method: 'PUT',
        body: JSON.stringify({
          endpoint: cfg.endpoint,
          model: cfg.model,
          apiKey: cfg.apiKey || undefined,
          precedence: cfg.precedence,
          isEnabled: cfg.isEnabled,
        }),
      });
      setCfg((prev) => ({ ...prev, ...saved, apiKey: '' }));
      setMsg(fa ? 'تنظیمات هوش مصنوعی با موفقیت ذخیره شد.' : 'AI settings saved.');
    } catch (e: any) {
      setErr(e.message || 'Failed to save AI config');
    }
  };

  const runStreamingEvaluation = async () => {
    if (!selectedId) return;
    setBusy(true);
    setErr('');
    setMsg('');
    setStreamStatus(fa ? 'در حال ارسال چکیده به هوش مصنوعی...' : 'Sending abstract to AI...');
    try {
      const { accessToken, tenantId } = getStoredTokens();
      const res = await fetch(`${getApiBaseUrl()}/ai-evaluation/articles/${selectedId}/stream`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'x-tenant-id': tenantId || activeTenantId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ studyTypeKey: studyType }),
      });

      const reader = res.body?.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      if (reader) {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            try {
              const ev = JSON.parse(line.slice(5).trim());
              if (ev.type === 'progress') {
                setStreamStatus(
                  ev.phase === 'reasoning'
                    ? (fa ? `مدل در حال تحلیل چکیده... (${ev.chars} کاراکتر)` : `Reasoning... (${ev.chars} chars)`)
                    : (fa ? `در حال دریافت خروجی JSON... (${ev.chars} کاراکتر)` : `Streaming JSON... (${ev.chars} chars)`),
                );
              } else if (ev.type === 'done') {
                setEvaluations((prev) => [ev.evaluation, ...prev]);
                setMsg(fa ? 'ارزیابی هوشمند تکمیل و در پایگاه داده ذخیره شد.' : 'AI evaluation completed and saved.');
              } else if (ev.type === 'error') {
                setErr(ev.message);
              }
            } catch {
              // ignore
            }
          }
        }
      }
    } catch (e: any) {
      setErr(e.message || 'AI evaluation failed');
    } finally {
      setBusy(false);
      setStreamStatus('');
    }
  };

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title={fa ? 'داشبورد ارزیابی هوش مصنوعی MHealth' : 'MHealth AI Evaluation Dashboard'}
        description={fa ? 'تنظیم کلید رمزنگاری‌شده، اولویت AI (دست اول/دوم/بدون AI)، ورود مستقیم اکسل و ارزیابی جریانی بر اساس چک‌لیست رسمی' : 'Configure encrypted API keys, AI precedence, Excel import, and streaming rubric evaluation.'}
      />
      {msg && <Alert tone="success">{msg}</Alert>}
      {err && <Alert tone="error">{err}</Alert>}
      {streamStatus && <Alert tone="info">{streamStatus}</Alert>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Sidebar: AI Config + Article List */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <h1 className="text-sm font-bold">{fa ? 'تنظیمات هوش مصنوعی و اولویت (دست چندم)' : 'AI Settings & Precedence'}</h1>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">{fa ? 'اولویت و نقش AI در فرآیند بررسی' : 'AI Precedence Mode'}</label>
                <Select value={cfg.precedence} onChange={(e) => setCfg({ ...cfg, precedence: e.target.value })}>
                  <option value="NO_AI">{fa ? 'بدون AI (غیرفعال / کاملاً انسانی)' : 'No AI (Disabled)'}</option>
                  <option value="AI_FIRST">{fa ? 'دست اول (ارزیابی AI پیش از داور/مترجم)' : 'AI First-Pass (Before Human)'}</option>
                  <option value="AI_SECOND">{fa ? 'دست دوم (هم‌تراز / پس از بررسی اولیه انسانی)' : 'AI Second-Opinion (After/With Human)'}</option>
                  <option value="AI_ADVISORY">{fa ? 'فقط مشورتی برای ادمین و سردبیر' : 'Admin/Editor Advisory Only'}</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Endpoint</label>
                <Input dir="ltr" value={cfg.endpoint} onChange={(e) => setCfg({ ...cfg, endpoint: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block font-semibold">{fa ? 'مدل' : 'Model'}</label>
                <Input dir="ltr" value={cfg.model} onChange={(e) => setCfg({ ...cfg, model: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block font-semibold">
                  {fa ? 'کلید API (ذخیره رمزنگاری‌شده)' : 'API Key (Encrypted)'} {cfg.hasApiKey && <Badge tone="success">{fa ? 'ذخیره‌شده' : 'Saved'}</Badge>}
                </label>
                <Input
                  type="password"
                  dir="ltr"
                  placeholder={cfg.maskedApiKey || 'sk-...'}
                  value={cfg.apiKey}
                  onChange={(e) => setCfg({ ...cfg, apiKey: e.target.value })}
                />
              </div>
              <Button size="sm" className="w-full" onClick={() => void saveConfig()}>
                {fa ? 'ذخیره تنظیمات AI' : 'Save AI Settings'}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold">{fa ? `فهرست چکیده‌ها (${filteredArticles.length})` : `Abstracts (${filteredArticles.length})`}</h2>
                {hasPermission('tenant:manage') && (
                  <Button size="sm" variant="outline" onClick={() => setShowImportWizard((v) => !v)}>
                    {showImportWizard ? (fa ? 'بستن اکسل' : 'Close Excel') : (fa ? '+ ورود از اکسل' : '+ Import Excel')}
                  </Button>
                )}
              </div>
              <Input
                placeholder={fa ? 'جستجو با کد مقاله یا عنوان...' : 'Search by code or title...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </CardHeader>
            <CardContent className="max-h-96 space-y-2 overflow-y-auto text-xs">
              {filteredArticles.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  className={`w-full rounded-lg border p-2.5 text-start transition ${
                    a.id === selectedId
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span dir="ltr" className="font-mono text-[11px] text-slate-500">{a.trackingCode}</span>
                    {a.articleType && <Badge tone="neutral">{a.articleType}</Badge>}
                  </div>
                  <div className="mt-0.5 line-clamp-2 font-bold">{fa ? a.titleFa || a.title : a.title}</div>
                </button>
              ))}
              {!filteredArticles.length && (
                <p className="py-4 text-center text-slate-400">{fa ? 'موردی یافت نشد.' : 'No matching abstracts.'}</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Main: Excel Import (optional) + Abstract Preview + AI Trigger + Scorecard */}
        <div className="space-y-4 lg:col-span-2">
          {showImportWizard && (
            <ExcelImportWizard
              onImported={() => {
                void loadData();
                setMsg(fa ? 'فایل اکسل با موفقیت وارد شد و فهرست چکیده‌ها بروزرسانی گردید.' : 'Excel imported and list refreshed.');
              }}
            />
          )}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold">{selectedArticle ? (fa ? selectedArticle.titleFa || selectedArticle.title : selectedArticle.title) : (fa ? 'یک مقاله انتخاب کنید' : 'Select an article')}</h2>
                {selectedArticle && <span dir="ltr" className="font-mono text-xs text-slate-500">{selectedArticle.trackingCode}</span>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select className="w-52" value={studyType} onChange={(e) => setStudyType(e.target.value)}>
                  <option value="auto">{fa ? 'تشخیص خودکار نوع مطالعه' : 'Auto-detect Study Type'}</option>
                  <option value="original">{fa ? 'اریجینال / اصیل (سقف ۱۰۰)' : 'Original (Max 100)'}</option>
                  <option value="meta_analysis">{fa ? 'فراتحلیل (سقف ۸۰)' : 'Meta-Analysis (Max 80)'}</option>
                  <option value="systematic_review">{fa ? 'مروری سیستماتیک (سقف ۷۵)' : 'Systematic Review (Max 75)'}</option>
                  <option value="scoping_review">{fa ? 'مروری حوزه‌ای (سقف ۷۱)' : 'Scoping Review (Max 71)'}</option>
                </Select>
                <Button disabled={!selectedId || busy} onClick={() => void runStreamingEvaluation()}>
                  {busy ? (fa ? 'در حال ارزیابی...' : 'Evaluating...') : (fa ? 'تولید ارزیابی هوشمند (AI)' : 'Run AI Evaluation')}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="max-h-52 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 p-3 text-xs leading-relaxed dark:border-slate-800">
                {selectedArticle?.abstract || '-'}
              </div>
            </CardContent>
          </Card>

          {latestEval && (
            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold">{fa ? 'کارنامه چک‌لیست رسمی MHealth (هوش مصنوعی)' : 'AI Checklist Scorecard'}</h3>
                  <Badge tone="success">{latestEval.rawScore} / {latestEval.ceilingScore} ({latestEval.percentage}%)</Badge>
                  <Badge tone="info">{latestEval.precedence}</Badge>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(latestEval.rawResponseJson, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${selectedArticle?.trackingCode || 'ai'}-evaluation.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  {fa ? 'دانلود JSON' : 'Download JSON'}
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-start text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                        <th className="py-2 text-start">{fa ? 'بخش' : 'Section'}</th>
                        <th className="py-2 text-start">{fa ? 'معیار' : 'Criterion'}</th>
                        <th className="py-2 text-start">{fa ? 'نمره' : 'Score'}</th>
                        <th className="py-2 text-start">{fa ? 'توضیح و شاهد' : 'Reason & Evidence'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(latestEval.criteriaScoresJson || []).map((c: any, idx: number) => (
                        <tr key={idx} className="border-b border-slate-100 dark:border-slate-800">
                          <td className="py-2">{c.section}</td>
                          <td className="py-2 font-semibold">{c.title}</td>
                          <td className="py-2 font-mono">{c.awarded_score} / {c.max_score}</td>
                          <td className="py-2 text-slate-600 dark:text-slate-300">{c.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <pre dir="ltr" className="max-h-60 overflow-auto rounded-lg bg-slate-900 p-3 text-[11px] text-slate-100">
                  {JSON.stringify(latestEval.rawResponseJson, null, 2)}
                </pre>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
