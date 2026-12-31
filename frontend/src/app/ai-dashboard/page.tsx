'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileSpreadsheet,
  Play,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
} from 'lucide-react';
import { apiFetch, getApiBaseUrl, getStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  FloatingActionBar,
  FormField,
  Input,
  PageHeader,
  ProgressIndicator,
  SearchInput,
  Select,
  StatusBadge,
  Tabs,
  useToast,
} from '@/design-system';
import { ExcelImportWizard } from '@/components/ExcelImportWizard';

function criterionStatusBadge(status: string, fa: boolean) {
  switch (status) {
    case 'present':
      return <Badge tone="success">{fa ? 'موجود' : 'Present'}</Badge>;
    case 'partial':
      return <Badge tone="warning">{fa ? 'ناقص' : 'Partial'}</Badge>;
    case 'missing':
      return <Badge tone="danger">{fa ? 'ناموجود' : 'Missing'}</Badge>;
    default:
      return <Badge tone="neutral">{status || '—'}</Badge>;
  }
}

function overallDecisionBadge(decision: string, fa: boolean) {
  const map: Record<string, { fa: string; en: string; tone: 'success' | 'info' | 'warning' | 'danger' }> = {
    accept: { fa: 'پذیرش', en: 'Accept', tone: 'success' },
    minor_revision: { fa: 'اصلاح جزئی', en: 'Minor Revision', tone: 'info' },
    major_revision: { fa: 'اصلاح کلی', en: 'Major Revision', tone: 'warning' },
    reject: { fa: 'رد', en: 'Reject', tone: 'danger' },
  };
  const m = map[decision];
  return <Badge tone={m?.tone || 'neutral'}>{m ? (fa ? m.fa : m.en) : decision || '—'}</Badge>;
}

export default function AiDashboardPage() {
  const { activeTenantId, lang, hasPermission } = useAuth();
  const fa = lang === 'fa';
  const { toast } = useToast();

  const [cfg, setCfg] = useState({
    endpoint: 'https://api.gapgpt.ir/v1/chat/completions',
    model: 'gapgpt-deepseek-v4.1-flash',
    apiKey: '',
    maskedApiKey: '',
    hasApiKey: false,
    precedence: 'AI_FIRST',
    isEnabled: true,
  });
  const [showSettings, setShowSettings] = useState(false);
  const [articles, setArticles] = useState<any[]>([]);
  const [summaryMap, setSummaryMap] = useState<Record<string, any>>({});
  const [selectedId, setSelectedId] = useState<string>('');
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
  const [studyType, setStudyType] = useState<string>('auto');

  const detectDeclaredStudyTypeKey = (articleType?: string | null): string => {
    const t = (articleType || '').toLowerCase();
    if (!t) return 'auto';
    if (t.includes('فراتحلیل') || t.includes('متاآنالیز') || t.includes('meta-analysis') || t.includes('meta analysis')) {
      return 'meta_analysis';
    }
    if (t.includes('اتمام نرسیده') || t.includes('گزارش مقدماتی') || t.includes('گزارش پیشرفت') || t.includes('interim') || t.includes('preliminary')) {
      return 'interim_report';
    }
    if (t.includes('حوزه') || t.includes('scoping')) {
      return 'scoping_review';
    }
    if (t.includes('سیستماتیک') || t.includes('نظام') || t.includes('systematic')) {
      return 'systematic_review';
    }
    if (t.includes('اصیل') || t.includes('اریجینال') || t.includes('original') || t.includes('مداخله') || t.includes('مشاهده') || t.includes('interventional') || t.includes('observational')) {
      return 'original';
    }
    return 'auto';
  };
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [promptPreview, setPromptPreview] = useState<{ systemPrompt: string; userPrompt: string } | null>(null);
  const [batchJobs, setBatchJobs] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'scorecard' | 'json' | 'prompt' | 'batch'>('scorecard');

  const [searchQuery, setSearchQuery] = useState('');
  const [evalFilter, setEvalFilter] = useState<'all' | 'done' | 'pending'>('all');
  const [showImportWizard, setShowImportWizard] = useState(false);
  const [streamStatus, setStreamStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const loadData = async () => {
    if (!activeTenantId) return;
    if (hasPermission('tenant:manage')) {
      apiFetch<any>('/ai-evaluation/config', { tenantId: activeTenantId })
        .then((c) => setCfg((prev) => ({ ...prev, ...c, apiKey: '' })))
        .catch(() => {});
    }
    const [arts, sum, jobs] = await Promise.all([
      apiFetch<any>('/articles?page=1&limit=100', { tenantId: activeTenantId }).catch(() => ({ items: [] })),
      apiFetch<Record<string, any>>('/ai-evaluation/summary', { tenantId: activeTenantId }).catch(() => ({})),
      apiFetch<any[]>('/ai-evaluation/batch-jobs', { tenantId: activeTenantId }).catch(() => []),
    ]);
    setArticles(arts.items || []);
    setSummaryMap(sum || {});
    setBatchJobs(jobs || []);
    if (!selectedId && arts.items?.length) setSelectedId(arts.items[0].id);
  };

  useEffect(() => {
    void loadData();
  }, [activeTenantId]);

  useEffect(() => {
    if (!activeTenantId || !selectedId) return;
    const art = articles.find((a) => a.id === selectedId);
    if (art) {
      setStudyType(detectDeclaredStudyTypeKey(art.articleType));
    }
    apiFetch<any[]>(`/ai-evaluation/articles/${selectedId}`, { tenantId: activeTenantId })
      .then(setEvaluations)
      .catch(() => setEvaluations([]));
  }, [activeTenantId, selectedId, articles]);

  useEffect(() => {
    if (!activeTenantId || !selectedId || activeTab !== 'prompt') return;
    apiFetch<any>(`/ai-evaluation/articles/${selectedId}/prompt-preview?studyTypeKey=${encodeURIComponent(studyType)}`, {
      tenantId: activeTenantId,
    })
      .then(setPromptPreview)
      .catch(() => setPromptPreview(null));
  }, [activeTenantId, selectedId, studyType, activeTab]);

  // Live polling while any batch job is RUNNING
  const hasRunningBatch = useMemo(() => batchJobs.some((j) => j.status === 'RUNNING' || j.status === 'QUEUED'), [batchJobs]);
  useEffect(() => {
    if (!activeTenantId || !hasRunningBatch) return;
    const timer = setInterval(async () => {
      const [jobs, sum] = await Promise.all([
        apiFetch<any[]>('/ai-evaluation/batch-jobs', { tenantId: activeTenantId }).catch(() => []),
        apiFetch<Record<string, any>>('/ai-evaluation/summary', { tenantId: activeTenantId }).catch(() => ({})),
      ]);
      setBatchJobs(jobs);
      setSummaryMap(sum);
      if (selectedId) {
        apiFetch<any[]>(`/ai-evaluation/articles/${selectedId}`, { tenantId: activeTenantId })
          .then(setEvaluations)
          .catch(() => {});
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [activeTenantId, hasRunningBatch, selectedId]);

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      const hasEval = Boolean(summaryMap[a.id]);
      if (evalFilter === 'done' && !hasEval) return false;
      if (evalFilter === 'pending' && hasEval) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (a.trackingCode || '').toLowerCase().includes(q) ||
        (a.titleFa || '').toLowerCase().includes(q) ||
        (a.title || '').toLowerCase().includes(q)
      );
    });
  }, [articles, summaryMap, evalFilter, searchQuery]);

  const selectedArticle = articles.find((a) => a.id === selectedId);
  const latestEval = evaluations[0] || (selectedId ? summaryMap[selectedId] : null);
  const selectedKeywords: string[] = useMemo(() => {
    if (!selectedArticle?.keywords) return [];
    return selectedArticle.keywords
      .map((k: any) => (typeof k === 'string' ? k : k?.keyword?.term || ''))
      .filter(Boolean);
  }, [selectedArticle]);

  const isMostlyLatinAbstract = useMemo(() => {
    const sample = String(selectedArticle?.abstract || '').slice(0, 80);
    return /^[A-Za-z0-9\s.,:;()\-–—]+$/.test(sample);
  }, [selectedArticle]);

  const saveConfig = async () => {
    setErr('');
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
      toast({ tone: 'success', title: fa ? 'تنظیمات هوش مصنوعی ذخیره شد' : 'AI settings saved' });
    } catch (e: any) {
      setErr(e.message || 'Failed to save AI config');
    }
  };

  const runStreamingEvaluation = async () => {
    if (!selectedId) return;
    setBusy(true);
    setErr('');
    setActiveTab('scorecard');
    setStreamStatus(fa ? 'در حال ارسال چکیده و کلیدواژه‌ها به هوش مصنوعی...' : 'Streaming evaluation...');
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
                    ? fa ? `مدل در حال تحلیل چکیده... (${ev.chars} کاراکتر)` : `Reasoning... (${ev.chars} chars)`
                    : fa ? `در حال دریافت خروجی ساختاریافته JSON... (${ev.chars} کاراکتر)` : `Streaming JSON... (${ev.chars} chars)`,
                );
              } else if (ev.type === 'done') {
                setEvaluations((prev) => [ev.evaluation, ...prev]);
                setSummaryMap((prev) => ({ ...prev, [selectedId]: ev.evaluation }));
                toast({ tone: 'success', title: fa ? 'ارزیابی هوشمند تکمیل و ذخیره شد' : 'AI evaluation saved' });
              } else if (ev.type === 'error') {
                setErr(ev.message);
              }
            } catch {
              // ignore partial chunks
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

  const startBulkAiEvaluation = async (targetIds: string[]) => {
    if (!targetIds.length) return;
    setErr('');
    try {
      const job = await apiFetch<any>('/ai-evaluation/batch-jobs', {
        method: 'POST',
        body: JSON.stringify({ articleIds: targetIds, studyTypeKey: studyType }),
      });
      setBatchJobs((prev) => [job, ...prev]);
      setBulkSelectedIds([]);
      setActiveTab('batch');
      toast({
        tone: 'info',
        title: fa
          ? `ارزیابی گروهی برای ${targetIds.length} مقاله در پس‌زمینه آغاز شد`
          : `Started bulk AI job for ${targetIds.length} articles`,
      });
    } catch (e: any) {
      setErr(e.message || 'Failed to start bulk AI evaluation');
    }
  };

  const exportAllEvaluationsJson = () => {
    const items = articles
      .filter((a) => summaryMap[a.id])
      .map((a) => ({
        trackingCode: a.trackingCode,
        titleFa: a.titleFa,
        titleEn: a.title,
        articleType: a.articleType,
        evaluation: summaryMap[a.id],
      }));
    const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const el = document.createElement('a');
    el.href = url;
    el.download = `mhealth-ai-evaluations-${new Date().toISOString().slice(0, 10)}.json`;
    el.click();
    URL.revokeObjectURL(url);
  };

  const evaluatedCount = Object.keys(summaryMap).length;
  const criteriaList: any[] = Array.isArray(latestEval?.criteriaScoresJson) ? latestEval.criteriaScoresJson : [];
  const summaryObj = latestEval?.summaryJson || latestEval?.rawResponseJson?.summary || {};

  return (
    <div className="space-y-5 pb-20">
      <PageHeader
        title={fa ? 'داشبورد ارزیابی هوشمند چکیده‌ها (MHealth AI)' : 'MHealth AI Evaluation Dashboard'}
        description={
          fa
            ? 'ارزیابی تکی و گروهی بر اساس چک‌لیست رسمی کنگره با ارسال کلیدواژه‌ها و بدون افشای هویت نویسندگان'
            : 'Single & bulk rubric evaluation with keywords included and author identities redacted.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {hasPermission('tenant:manage') && (
              <Button size="sm" variant="outline" onClick={() => setShowSettings((v) => !v)}>
                <Settings2 className="h-3.5 w-3.5" />
                {fa ? 'تنظیمات API' : 'API Settings'}
                {cfg.hasApiKey && <Badge tone="success">{fa ? 'متصل' : 'Ready'}</Badge>}
              </Button>
            )}
            {hasPermission('tenant:manage') && (
              <Button size="sm" variant="outline" onClick={() => setShowImportWizard((v) => !v)}>
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {showImportWizard ? (fa ? 'بستن اکسل' : 'Close Excel') : fa ? 'ورود از اکسل' : 'Import Excel'}
              </Button>
            )}
            <Button size="sm" variant="outline" disabled={evaluatedCount === 0} onClick={exportAllEvaluationsJson}>
              <Download className="h-3.5 w-3.5" />
              {fa ? `خروجی کل نتایج (${evaluatedCount})` : `Export All (${evaluatedCount})`}
            </Button>
            <Button
              size="sm"
              variant={hasRunningBatch ? 'primary' : 'outline'}
              onClick={() => setActiveTab('batch')}
            >
              <Activity className={`h-3.5 w-3.5 ${hasRunningBatch ? 'animate-pulse' : ''}`} />
              {fa ? `مانیتور گروهی (${batchJobs.length})` : `Batch Monitor (${batchJobs.length})`}
            </Button>
          </div>
        }
      />

      {err && <Alert tone="error">{err}</Alert>}
      {streamStatus && <Alert tone="info">{streamStatus}</Alert>}

      {/* Collapsible AI Settings Panel */}
      {showSettings && hasPermission('tenant:manage') && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle>{fa ? 'تنظیمات API هوش مصنوعی و اولویت (دست چندم)' : 'AI Provider & Precedence Settings'}</CardTitle>
            <Button size="sm" variant="ghost" onClick={() => setShowSettings(false)}>
              {fa ? 'بستن' : 'Close'}
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label={fa ? 'اولویت و نقش AI' : 'AI Precedence'}>
              <Select value={cfg.precedence} onChange={(e) => setCfg({ ...cfg, precedence: e.target.value })}>
                <option value="NO_AI">{fa ? 'بدون AI (غیرفعال / کاملاً انسانی)' : 'No AI'}</option>
                <option value="AI_FIRST">{fa ? 'دست اول (پیش از داور/مترجم)' : 'AI First-Pass'}</option>
                <option value="AI_SECOND">{fa ? 'دست دوم (پس از بررسی انسانی)' : 'AI Second-Opinion'}</option>
                <option value="AI_ADVISORY">{fa ? 'فقط مشورتی برای ادمین' : 'Advisory Only'}</option>
              </Select>
            </FormField>
            <FormField label="Endpoint">
              <Input dir="ltr" value={cfg.endpoint} onChange={(e) => setCfg({ ...cfg, endpoint: e.target.value })} />
            </FormField>
            <FormField label={fa ? 'مدل' : 'Model'}>
              <Input dir="ltr" list="ai-model-presets" value={cfg.model} onChange={(e) => setCfg({ ...cfg, model: e.target.value })} />
              <datalist id="ai-model-presets">
                <option value="gapgpt-deepseek-v4.1-flash" />
                <option value="deepseek-chat" />
                <option value="deepseek-reasoner" />
                <option value="gpt-4o-mini" />
              </datalist>
            </FormField>
            <FormField label={fa ? 'کلید API (ذخیره رمزنگاری‌شده)' : 'API Key (Encrypted)'}>
              <div className="flex gap-2">
                <Input
                  type="password"
                  dir="ltr"
                  placeholder={cfg.maskedApiKey || 'sk-...'}
                  value={cfg.apiKey}
                  onChange={(e) => setCfg({ ...cfg, apiKey: e.target.value })}
                />
                <Button size="sm" onClick={() => void saveConfig()}>{fa ? 'ذخیره' : 'Save'}</Button>
              </div>
            </FormField>
          </CardContent>
        </Card>
      )}

      {showImportWizard && (
        <ExcelImportWizard
          onImported={() => {
            void loadData();
            toast({ tone: 'success', title: fa ? 'فایل اکسل وارد شد و فهرست چکیده‌ها بروزرسانی گردید' : 'Excel imported' });
          }}
        />
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Sidebar: Selectable Abstract List (like static-old + bulk checkboxes) */}
        <Card className="lg:col-span-4">
          <CardHeader className="space-y-2.5">
            <div className="flex w-full items-center justify-between gap-2">
              <CardTitle>
                {fa ? `فهرست چکیده‌ها (${filteredArticles.length})` : `Abstracts (${filteredArticles.length})`}
              </CardTitle>
              <Badge tone="success">{fa ? `${evaluatedCount} ارزیابی‌شده` : `${evaluatedCount} Done`}</Badge>
            </div>

            <SearchInput
              placeholder={fa ? 'جستجو با کد مقاله یا عنوان...' : 'Search code or title...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClear={() => setSearchQuery('')}
            />

            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
              <div className="flex gap-1">
                {(['all', 'pending', 'done'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setEvalFilter(f)}
                    className={`rounded-md px-2 py-1 font-medium transition ${
                      evalFilter === f
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-surface-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {f === 'all' ? (fa ? 'همه' : 'All') : f === 'done' ? (fa ? 'ارزیابی‌شده' : 'Done') : fa ? 'در انتظار' : 'Pending'}
                  </button>
                ))}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setBulkSelectedIds(filteredArticles.filter((a) => !summaryMap[a.id]).map((a) => a.id))}
                  className="rounded px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary-soft"
                >
                  {fa ? 'انتخاب در انتظارها' : 'Select Pending'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBulkSelectedIds(
                      bulkSelectedIds.length === filteredArticles.length ? [] : filteredArticles.map((a) => a.id),
                    )
                  }
                  className="rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-surface-muted"
                >
                  {bulkSelectedIds.length === filteredArticles.length ? (fa ? 'لغو' : 'Clear') : fa ? 'همه' : 'All'}
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="max-h-[640px] space-y-2 overflow-y-auto p-3 text-xs">
            {filteredArticles.map((a) => {
              const ev = summaryMap[a.id];
              const isSelected = a.id === selectedId;
              const isChecked = bulkSelectedIds.includes(a.id);
              return (
                <div
                  key={a.id}
                  onClick={() => setSelectedId(a.id)}
                  className={`cursor-pointer rounded-lg border p-2.5 transition ${
                    isSelected
                      ? 'border-primary bg-primary-soft/50'
                      : 'border-border hover:border-border-strong hover:bg-surface-muted/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label={`Select ${a.trackingCode}`}
                        checked={isChecked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() =>
                          setBulkSelectedIds((prev) =>
                            prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id],
                          )
                        }
                      />
                      <span className="ds-code font-medium text-primary">{a.trackingCode}</span>
                    </div>
                    {ev ? (
                      <Badge tone="success" className="tabular-nums">
                        {ev.rawScore} / {ev.ceilingScore}
                      </Badge>
                    ) : (
                      <Badge tone="neutral">{fa ? 'در انتظار' : 'Pending'}</Badge>
                    )}
                  </div>
                  <div className="mt-1 line-clamp-2 font-semibold text-foreground">{fa ? a.titleFa || a.title : a.title}</div>
                    <div className="mt-1 flex items-center justify-between gap-1 text-[11px] text-muted-foreground">
                    <span className="truncate">{a.articleType || '—'}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      {ev?.rawResponseJson?.study_type?.matches_declared === false && (
                        <Badge tone="warning">{fa ? 'عدم تطابق نوع' : 'Type Mismatch'}</Badge>
                      )}
                      {ev && <span className="tabular-nums font-medium text-primary">{ev.percentage}%</span>}
                    </div>
                  </div>
                </div>
              );
            })}
            {!filteredArticles.length && <EmptyState title={fa ? 'مقاله‌ای یافت نشد' : 'No articles found'} />}
          </CardContent>
        </Card>

        {/* Main Column: Abstract Detail + Rich Scorecard/JSON/Prompt/Batch Tabs */}
        <div className="space-y-5 lg:col-span-8">
          {/* Abstract Detail Card (static-old style, blind-safe) */}
          <Card>
            <CardHeader>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>{fa ? 'مشخصات و متن چکیده انتخاب‌شده' : 'Selected Abstract Details'}</CardTitle>
                  <Badge tone="success">
                    <ShieldCheck className="h-3 w-3" />
                    {fa ? 'بدون ارسال نام نویسنده به AI' : 'Author-Blind AI Prompt'}
                  </Badge>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select className="h-control-sm w-52 text-xs" value={studyType} onChange={(e) => setStudyType(e.target.value)}>
                  <option value="auto">{fa ? 'تشخیص خودکار نوع مطالعه' : 'Auto-detect Study Type'}</option>
                  <option value="original">{fa ? 'اریجینال / اصیل (سقف ۱۰۰)' : 'Original (Max 100)'}</option>
                  <option value="interim_report">{fa ? 'گزارش پیشرفت / مقدماتی (سقف ۸۵)' : 'Interim Report (Max 85)'}</option>
                  <option value="meta_analysis">{fa ? 'فراتحلیل (سقف ۸۰)' : 'Meta-Analysis (Max 80)'}</option>
                  <option value="systematic_review">{fa ? 'مروری سیستماتیک (سقف ۷۵)' : 'Systematic Review (Max 75)'}</option>
                  <option value="scoping_review">{fa ? 'مروری حوزه‌ای (سقف ۷۰)' : 'Scoping Review (Max 70)'}</option>
                  <option value="engineering_ai">{fa ? 'مهندسی و هوش مصنوعی (سقف ۱۰۰)' : 'Engineering & AI (Max 100)'}</option>
                </Select>
                <Button size="sm" disabled={!selectedId || busy} loading={busy} onClick={() => void runStreamingEvaluation()}>
                  <Sparkles className="h-3.5 w-3.5" />
                  {busy ? (fa ? 'در حال ارزیابی...' : 'Evaluating...') : fa ? 'ارزیابی با هوش مصنوعی' : 'Run AI Evaluation'}
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-3 text-xs">
              {selectedArticle ? (
                <>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div className="rounded-md border border-border bg-surface-muted/40 p-2.5">
                      <div className="text-[11px] text-muted-foreground">{fa ? 'کد مقاله' : 'Tracking Code'}</div>
                      <div className="ds-code mt-0.5 font-semibold text-foreground">{selectedArticle.trackingCode}</div>
                    </div>
                    <div className="rounded-md border border-border bg-surface-muted/40 p-2.5">
                      <div className="text-[11px] text-muted-foreground">{fa ? 'نوع مطالعه اظهارشده' : 'Declared Study Type'}</div>
                      <div className="mt-0.5 font-semibold text-foreground">{selectedArticle.articleType || '—'}</div>
                    </div>
                    <div className="rounded-md border border-border bg-surface-muted/40 p-2.5">
                      <div className="text-[11px] text-muted-foreground">{fa ? 'محور / موضوع مقاله' : 'Category / Track'}</div>
                      <div className="mt-0.5 font-semibold text-foreground">
                        {fa ? selectedArticle.category?.nameFa || selectedArticle.category?.name || '—' : selectedArticle.category?.name || '—'}
                      </div>
                    </div>
                  </div>

                  {selectedArticle.titleFa && (
                    <div className="rounded-md border border-border bg-surface-muted/20 p-2.5">
                      <span className="text-[11px] font-medium text-muted-foreground">{fa ? 'عنوان فارسی: ' : 'Persian Title: '}</span>
                      <span className="font-semibold text-foreground">{selectedArticle.titleFa}</span>
                    </div>
                  )}

                  {selectedArticle.title && (
                    <div dir="ltr" className="rounded-md border border-border bg-surface-muted/20 p-2.5 text-left">
                      <span className="text-[11px] font-medium text-muted-foreground">English Title: </span>
                      <span className="font-semibold text-foreground">{selectedArticle.title}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-muted-foreground">{fa ? 'کلمات کلیدی (ارسالی به AI):' : 'Keywords (Sent to AI):'}</span>
                    {selectedKeywords.length > 0 ? (
                      selectedKeywords.map((kw, i) => (
                        <Badge key={i} tone="primary">{kw}</Badge>
                      ))
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </div>

                  <div
                    dir={isMostlyLatinAbstract ? 'ltr' : 'rtl'}
                    className={`max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-muted/20 p-3 text-xs leading-relaxed text-foreground ${
                      isMostlyLatinAbstract ? 'text-left' : 'text-right'
                    }`}
                  >
                    {selectedArticle.abstract || '—'}
                  </div>
                </>
              ) : (
                <EmptyState title={fa ? 'یک چکیده را از فهرست انتخاب کنید' : 'Select an abstract from the list'} />
              )}
            </CardContent>
          </Card>

          {/* Output Tabs Card (Scorecard / Raw JSON / Prompt Preview / Bulk Batch Monitor) */}
          <Card>
            <CardHeader>
              <Tabs
                activeKey={activeTab}
                onChange={(k) => setActiveTab(k as any)}
                items={[
                  { key: 'scorecard', label: fa ? 'کارنامه چک‌لیست' : 'Scorecard', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
                  { key: 'json', label: fa ? 'خروجی خام JSON' : 'Raw JSON', icon: <Bot className="h-3.5 w-3.5" /> },
                  { key: 'prompt', label: fa ? 'پرامپت ارسالی' : 'Prompt Preview', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
                  {
                    key: 'batch',
                    label: fa ? 'مانیتور عملیات گروهی' : 'Batch Monitor',
                    count: batchJobs.length,
                    icon: <Activity className="h-3.5 w-3.5" />,
                  },
                ]}
              />
              {latestEval && (activeTab === 'scorecard' || activeTab === 'json') && (
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(latestEval.rawResponseJson, null, 2));
                      toast({ tone: 'success', title: fa ? 'JSON کپی شد' : 'JSON copied' });
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {fa ? 'کپی JSON' : 'Copy'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(latestEval.rawResponseJson, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const el = document.createElement('a');
                      el.href = url;
                      el.download = `${selectedArticle?.trackingCode || 'ai-eval'}.json`;
                      el.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    {fa ? 'دانلود JSON' : 'Download'}
                  </Button>
                </div>
              )}
            </CardHeader>

            <CardContent className="space-y-4 text-xs">
              {/* TAB 1: SCORECARD */}
              {activeTab === 'scorecard' && (
                latestEval ? (
                  <div className="space-y-4">
                    {/* Orange Notice when AI detects study type mismatch */}
                    {latestEval.rawResponseJson?.study_type?.matches_declared === false && (
                      <div className="rounded-lg border-2 border-amber-500/60 bg-amber-500/15 p-3.5 text-amber-950 dark:text-amber-100">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-white text-[11px]">!</span>
                          <span>
                            {fa
                              ? 'هشدار عدم تطابق نوع مطالعه اظهارشده با عنوان و متن چکیده'
                              : 'Warning: Declared Study Type Mismatch Detected'}
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                          <div className="rounded bg-amber-500/10 px-2.5 py-1.5">
                            <span className="text-amber-800/80 dark:text-amber-200/80">{fa ? 'نوع اظهارشده توسط نویسنده: ' : 'Declared Type: '}</span>
                            <strong className="font-semibold">{selectedArticle?.articleType || latestEval.rawResponseJson?.study_type?.label_fa || '—'}</strong>
                          </div>
                          <div className="rounded bg-amber-500/10 px-2.5 py-1.5">
                            <span className="text-amber-800/80 dark:text-amber-200/80">{fa ? 'نوع واقعی تشخیص‌داده‌شده توسط AI: ' : 'AI-Detected Actual Type: '}</span>
                            <strong className="font-semibold">
                              {latestEval.rawResponseJson?.study_type?.detected_study_type_label_fa ||
                                latestEval.rawResponseJson?.study_type?.detected_study_type_key ||
                                '—'}
                            </strong>
                          </div>
                        </div>
                        {latestEval.rawResponseJson?.study_type?.mismatch_reason && (
                          <p className="mt-2 text-xs leading-relaxed">
                            <strong>{fa ? 'توضیح هوش مصنوعی: ' : 'AI Reason: '}</strong>
                            {latestEval.rawResponseJson.study_type.mismatch_reason}
                          </p>
                        )}
                      </div>
                    )}

                    {/* 4-Stat Score Summary Bar (from static-old) */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
                        <div className="text-[11px] text-muted-foreground">{fa ? 'نمره کل' : 'Total Score'}</div>
                        <div className="mt-1 text-xl font-bold tabular-nums text-primary">
                          {latestEval.rawScore} / {latestEval.ceilingScore}
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
                        <div className="text-[11px] text-muted-foreground">{fa ? 'درصد تحقق' : 'Percentage'}</div>
                        <div className="mt-1 text-xl font-bold tabular-nums text-success">{latestEval.percentage}%</div>
                      </div>
                      <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
                        <div className="text-[11px] text-muted-foreground">{fa ? 'نوع مطالعه مبنا' : 'Rubric Type'}</div>
                        <div className="mt-1.5 text-xs font-semibold text-foreground">
                          {latestEval.rawResponseJson?.study_type?.label_fa || latestEval.studyTypeKey}
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
                        <div className="text-[11px] text-muted-foreground">{fa ? 'پیشنهاد داوری AI' : 'AI Recommendation'}</div>
                        <div className="mt-1.5">{overallDecisionBadge(summaryObj.overall_decision, fa)}</div>
                      </div>
                    </div>

                    {/* Criteria Table */}
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-start text-xs">
                        <thead className="border-b border-border bg-surface-muted/70 text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 text-start">{fa ? 'بخش' : 'Section'}</th>
                            <th className="px-3 py-2 text-start">{fa ? 'معیار' : 'Criterion'}</th>
                            <th className="px-3 py-2 text-center">{fa ? 'نمره' : 'Score'}</th>
                            <th className="px-3 py-2 text-center">{fa ? 'وضعیت' : 'Status'}</th>
                            <th className="px-3 py-2 text-start">{fa ? 'توضیح و شاهد' : 'Reason & Evidence'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {criteriaList.map((c: any, idx: number) => (
                            <tr key={idx} className="hover:bg-surface-muted/30">
                              <td className="px-3 py-2.5 text-muted-foreground">{c.section}</td>
                              <td className="px-3 py-2.5 font-semibold text-foreground">{c.title}</td>
                              <td className="px-3 py-2.5 text-center font-bold tabular-nums">
                                {c.awarded_score} / {c.max_score}
                              </td>
                              <td className="px-3 py-2.5 text-center">{criterionStatusBadge(c.status, fa)}</td>
                              <td className="px-3 py-2.5">
                                <div className="text-foreground">{c.reason || '—'}</div>
                                {c.evidence && (
                                  <div className="mt-1 rounded bg-surface-muted/60 px-2 py-1 text-[11px] text-muted-foreground">
                                    {fa ? 'شاهد: ' : 'Evidence: '}
                                    {c.evidence}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Strengths / Weaknesses / Recommendations */}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <div className="rounded-lg border border-success/25 bg-success-soft/30 p-3">
                        <div className="mb-1.5 font-bold text-success">{fa ? 'نقاط قوت' : 'Strengths'}</div>
                        <ul className="list-disc space-y-1 ps-4 text-foreground">
                          {(summaryObj.strengths || []).map((s: string, i: number) => <li key={i}>{s}</li>)}
                          {!(summaryObj.strengths || []).length && <li className="list-none text-muted-foreground">—</li>}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-danger/25 bg-danger-soft/30 p-3">
                        <div className="mb-1.5 font-bold text-danger">{fa ? 'نقاط ضعف' : 'Weaknesses'}</div>
                        <ul className="list-disc space-y-1 ps-4 text-foreground">
                          {(summaryObj.weaknesses || []).map((w: string, i: number) => <li key={i}>{w}</li>)}
                          {!(summaryObj.weaknesses || []).length && <li className="list-none text-muted-foreground">—</li>}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-info/25 bg-info-soft/30 p-3">
                        <div className="mb-1.5 font-bold text-info">{fa ? 'پیشنهادات اصلاحی' : 'Recommendations'}</div>
                        <ul className="list-disc space-y-1 ps-4 text-foreground">
                          {(summaryObj.recommendations || []).map((r: string, i: number) => <li key={i}>{r}</li>)}
                          {!(summaryObj.recommendations || []).length && <li className="list-none text-muted-foreground">—</li>}
                        </ul>
                      </div>
                    </div>
                  </div>
                ) : (
                  <EmptyState
                    title={fa ? 'هنوز ارزیابی هوش مصنوعی برای این چکیده ثبت نشده است' : 'No AI evaluation yet'}
                    description={fa ? 'روی دکمه «ارزیابی با هوش مصنوعی» کلیک کنید یا چند چکیده را برای ارزیابی گروهی انتخاب نمایید.' : 'Run single or bulk AI evaluation to see the scorecard.'}
                  />
                )
              )}

              {/* TAB 2: RAW JSON */}
              {activeTab === 'json' && (
                latestEval ? (
                  <pre dir="ltr" className="max-h-[480px] overflow-auto rounded-lg bg-slate-950 p-4 text-left text-[11px] text-emerald-300">
                    {JSON.stringify(latestEval.rawResponseJson, null, 2)}
                  </pre>
                ) : (
                  <EmptyState title={fa ? 'خروجی JSON موجود نیست' : 'No JSON output yet'} />
                )
              )}

              {/* TAB 3: PROMPT PREVIEW */}
              {activeTab === 'prompt' && (
                promptPreview ? (
                  <div className="space-y-3">
                    <Alert tone="success">
                      {fa
                        ? 'تایید محرمانگی: کلیدواژه‌ها و محور مقاله در پرامپت زیر ارسال می‌شوند و هیچ نام یا ایمیلی از نویسندگان در آن وجود ندارد.'
                        : 'Privacy verified: Keywords and category are included; author names and emails are excluded.'}
                    </Alert>
                    <div>
                      <div className="mb-1 font-semibold text-muted-foreground">System Prompt</div>
                      <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-muted/40 p-3 text-xs">
                        {promptPreview.systemPrompt}
                      </pre>
                    </div>
                    <div>
                      <div className="mb-1 font-semibold text-muted-foreground">User Prompt</div>
                      <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-muted/40 p-3 text-xs">
                        {promptPreview.userPrompt}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <EmptyState title={fa ? 'یک چکیده انتخاب کنید تا پرامپت دقیق آن نمایش داده شود' : 'Select an article to preview prompt'} />
                )
              )}

              {/* TAB 4: BULK BATCH MONITOR */}
              {activeTab === 'batch' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">
                      {fa ? 'گزارش زنده و تاریخچه عملیات گروهی (Batch Jobs)' : 'Live Bulk Batch Actions Monitor'}
                    </span>
                    <Button size="sm" variant="outline" onClick={() => void loadData()}>
                      <RefreshCw className="h-3.5 w-3.5" />
                      {fa ? 'بروزرسانی' : 'Refresh'}
                    </Button>
                  </div>

                  {batchJobs.map((job) => {
                    const items: any[] = Array.isArray(job.itemsJson) ? job.itemsJson : [];
                    return (
                      <div key={job.id} className="space-y-2.5 rounded-lg border border-border bg-surface-muted/20 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-foreground">{job.title}</span>
                              <Badge tone="neutral">{job.type}</Badge>
                              <StatusBadge status={job.status} />
                            </div>
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              {formatDate(job.createdAt, lang)}
                              {job.currentItemLabel && ` • ${fa ? 'در حال پردازش:' : 'Current:'} ${job.currentItemLabel}`}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge tone="success">{fa ? `موفق: ${job.succeededItems}` : `OK: ${job.succeededItems}`}</Badge>
                            {job.failedItems > 0 && (
                              <Badge tone="danger">{fa ? `خطا: ${job.failedItems}` : `Failed: ${job.failedItems}`}</Badge>
                            )}
                            {job.status === 'RUNNING' && (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={async () => {
                                  await apiFetch(`/ai-evaluation/batch-jobs/${job.id}/cancel`, { method: 'POST' });
                                  toast({ tone: 'warning', title: fa ? 'درخواست توقف ثبت شد' : 'Cancellation requested' });
                                  await loadData();
                                }}
                              >
                                <Square className="h-3 w-3" />
                                {fa ? 'توقف' : 'Cancel'}
                              </Button>
                            )}
                          </div>
                        </div>

                        <ProgressIndicator
                          value={job.processedItems}
                          max={Math.max(1, job.totalItems)}
                          tone={job.failedItems > 0 ? 'warning' : 'primary'}
                          label={`${job.processedItems} / ${job.totalItems}`}
                        />

                        {items.length > 0 && (
                          <div className="max-h-44 divide-y divide-border/60 overflow-y-auto rounded border border-border bg-surface">
                            {items.map((it: any, idx: number) => (
                              <div key={idx} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px]">
                                <div className="min-w-0 truncate">
                                  <span className="ds-code font-medium text-primary">{it.trackingCode || it.articleId}</span>
                                  {it.title && <span className="ms-2 text-foreground">{it.title}</span>}
                                  {it.error && <span className="ms-2 text-danger">({it.error})</span>}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {it.rawScore !== undefined && (
                                    <Badge tone="success" className="tabular-nums">
                                      {it.rawScore}/{it.ceilingScore} ({it.percentage}%)
                                    </Badge>
                                  )}
                                  <StatusBadge status={it.status} />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {!batchJobs.length && (
                    <EmptyState
                      title={fa ? 'هنوز عملیات گروهی اجرا نشده است' : 'No batch jobs recorded yet'}
                      description={fa ? 'چند مقاله را از ستون سمت راست انتخاب کرده و «ارزیابی گروهی» را بزنید.' : 'Select articles from the list and run bulk AI evaluation.'}
                    />
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Floating Bulk AI Evaluation Bar */}
      <FloatingActionBar
        open={bulkSelectedIds.length > 0}
        countLabel={fa ? `${bulkSelectedIds.length} مقاله انتخاب‌شده برای ارزیابی AI` : `${bulkSelectedIds.length} selected for AI`}
        onClear={() => setBulkSelectedIds([])}
        clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
      >
        <Button size="sm" onClick={() => void startBulkAiEvaluation(bulkSelectedIds)}>
          <Play className="h-3.5 w-3.5" />
          {fa ? `اجرای ارزیابی گروهی و ذخیره (${bulkSelectedIds.length} مقاله)` : `Run Bulk AI & Save (${bulkSelectedIds.length})`}
        </Button>
      </FloatingActionBar>
    </div>
  );
}
