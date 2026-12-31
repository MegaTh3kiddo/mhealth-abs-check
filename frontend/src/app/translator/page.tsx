'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Alert, Badge, Button, Card, CardContent, CardHeader, Input, PageContainer,
  PageHeader, Select, Textarea } from '@/components/ui';

export default function TranslatorWorkspacePage() {
  const { activeTenantId, lang } = useAuth();
  const fa = lang === 'fa';

  const [tasks, setTasks] = useState<any[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [translatedTitleFa, setTranslatedTitleFa] = useState('');
  const [translatedAbstractFa, setTranslatedAbstractFa] = useState('');
  const [notes, setNotes] = useState('');
  const [humanScore, setHumanScore] = useState<string>('');
  const [recommendation, setRecommendation] = useState<string>('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadTasks = async () => {
    if (!activeTenantId) return;
    try {
      const list = await apiFetch<any[]>('/review-events/my-tasks', { tenantId: activeTenantId });
      setTasks(list);
      if (list.length) {
        const target = list.find((t) => t.assignmentId === selectedTaskId) || list[0];
        setSelectedTaskId(target.assignmentId);
        setTranslatedTitleFa(target.translatedTitleFa || target.article.titleFa || '');
        setTranslatedAbstractFa(target.translatedAbstractFa || '');
        setNotes(target.notes || '');
        setHumanScore(target.humanScore !== null && target.humanScore !== undefined ? String(target.humanScore) : '');
        setRecommendation(target.recommendation || '');
      }
    } catch (e: any) {
      setErr(e.message || 'Failed to load translator tasks');
    }
  };

  useEffect(() => {
    void loadTasks();
  }, [activeTenantId]);

  const activeTask = tasks.find((t) => t.assignmentId === selectedTaskId);

  const selectTask = (task: any) => {
    setSelectedTaskId(task.assignmentId);
    setTranslatedTitleFa(task.translatedTitleFa || task.article.titleFa || '');
    setTranslatedAbstractFa(task.translatedAbstractFa || '');
    setNotes(task.notes || '');
    setHumanScore(task.humanScore !== null && task.humanScore !== undefined ? String(task.humanScore) : '');
    setRecommendation(task.recommendation || '');
    setErr('');
    setMsg('');
  };

  const handleComplete = async () => {
    if (!activeTask) return;
    setErr('');
    setMsg('');
    if (!notes.trim()) {
      setErr(fa ? 'لطفاً یادداشت / گزارش بررسی اولیه را وارد کنید.' : 'Please enter check notes.');
      return;
    }
    try {
      await apiFetch(`/review-events/assignments/${activeTask.assignmentId}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          translatedTitleFa: translatedTitleFa || undefined,
          translatedAbstractFa: translatedAbstractFa || undefined,
          notes,
          humanScore: humanScore !== '' ? Number(humanScore) : undefined,
          recommendation: recommendation || undefined,
        }),
      });
      setMsg(fa ? 'بررسی اولیه با موفقیت ثبت شد.' : 'First-pass check completed.');
      await loadTasks();
    } catch (e: any) {
      setErr(e.message || 'Failed to submit check');
    }
  };

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title={fa ? 'میز کار مترجم و بررسی اولیه' : 'Translator & First-Pass Workspace'}
        description={fa ? 'بررسی فیلدهای مجاز مرحله، ثبت ترجمه و نمره اولیه و مشاهده خلاصه مراحل پیشین طبق سیاست محرمانگی' : 'Inspect stage-permitted fields, record translations and initial scores under blind policy.'}
      />
      {msg && <Alert tone="success">{msg}</Alert>}
      {err && <Alert tone="error">{err}</Alert>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Task Queue */}
        <Card>
          <CardHeader>
            <h1 className="text-sm font-bold">{fa ? `میز کار مترجم و بررسی اولیه (${tasks.length})` : `Translator Tasks (${tasks.length})`}</h1>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {tasks.map((t) => (
              <button
                key={t.assignmentId}
                type="button"
                onClick={() => selectTask(t)}
                className={`w-full rounded-lg border p-3 text-start transition ${
                  t.assignmentId === selectedTaskId
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span dir="ltr" className="font-mono text-[11px] text-slate-500">{t.article.trackingCode}</span>
                  <Badge tone={t.status === 'COMPLETED' ? 'success' : 'warning'}>
                    {t.status === 'COMPLETED' ? (fa ? 'بررسی‌شده' : 'Completed') : (fa ? 'در انتظار بررسی' : 'Pending')}
                  </Badge>
                </div>
                <div className="mt-1 font-bold">{t.article.titleFa || t.article.title || t.article.trackingCode}</div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {t.stage.eventName} • {t.stage.nameFa || t.stage.name}
                </div>
              </button>
            ))}
            {!tasks.length && <p className="py-6 text-center text-slate-400">{fa ? 'هنوز موردی به شما تخصیص داده نشده است.' : 'No assigned tasks.'}</p>}
          </CardContent>
        </Card>

        {/* Right: Split-Screen Source & Action */}
        {activeTask ? (
          <div key={activeTask.assignmentId} className="space-y-4 lg:col-span-2">
            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span dir="ltr" className="font-mono text-xs text-slate-500">{activeTask.article.trackingCode}</span>
                  <h2 className="text-base font-bold">
                    {activeTask.article.titleFa || activeTask.article.title || (fa ? 'فیلد عنوان مخفی است' : 'Title hidden')}
                  </h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={activeTask.stage.showAuthorIdentity ? 'warning' : 'success'}>
                    {activeTask.stage.showAuthorIdentity ? (fa ? 'هویت نویسنده قابل مشاهده' : 'Author Visible') : (fa ? 'هویت نویسنده مخفی (Blind)' : 'Author Hidden')}
                  </Badge>
                  <Badge tone="info">{activeTask.stage.nameFa || activeTask.stage.name}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {activeTask.article.title && (
                  <div>
                    <div className="mb-1 font-bold text-slate-500">{fa ? 'عنوان انگلیسی:' : 'English Title:'}</div>
                    <div dir="ltr" className="rounded bg-slate-50 p-2.5 dark:bg-slate-950">{activeTask.article.title}</div>
                  </div>
                )}

                {activeTask.article.abstract && (
                  <div>
                    <div className="mb-1 font-bold text-slate-500">{fa ? 'متن چکیده:' : 'Abstract:'}</div>
                    <div className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded border border-slate-200 p-3 leading-relaxed dark:border-slate-800">
                      {activeTask.article.abstract}
                    </div>
                  </div>
                )}

                {activeTask.article.keywords?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-500">{fa ? 'کلیدواژه‌ها:' : 'Keywords:'}</span>
                    {activeTask.article.keywords.map((k: string, idx: number) => (
                      <Badge key={idx} tone="neutral">{k}</Badge>
                    ))}
                  </div>
                )}

                {activeTask.stage.showAuthorIdentity && activeTask.article.authors?.length > 0 && (
                  <div>
                    <div className="mb-1 font-bold text-slate-500">{fa ? 'نویسندگان:' : 'Authors:'}</div>
                    <div className="flex flex-wrap gap-2">
                      {activeTask.article.authors.map((au: any) => (
                        <Badge key={au.id} tone="info">{au.firstName} {au.lastName} ({au.email})</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Translator Check & Bilingual Editor */}
            {activeTask.previousStageSummaries?.length > 0 && (
              <Card>
                <CardHeader>
                  <h3 className="text-sm font-bold">{fa ? 'خلاصه ناشناس دست‌ها / مراحل قبلی' : 'Anonymized Previous Stage Summaries'}</h3>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {activeTask.previousStageSummaries.map((prev: any, idx: number) => (
                    <div key={idx} className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">{prev.passLabel} — {prev.stageName}</span>
                        <div className="flex gap-1.5">
                          {prev.humanScore !== null && prev.humanScore !== undefined && (
                            <Badge tone="info">{fa ? `نمره: ${prev.humanScore}` : `Score: ${prev.humanScore}`}</Badge>
                          )}
                          {prev.recommendation && <Badge tone="neutral">{prev.recommendation}</Badge>}
                        </div>
                      </div>
                      {prev.notes && <p className="mt-1 text-slate-600 dark:text-slate-300">{prev.notes}</p>}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <h3 className="text-sm font-bold">{fa ? 'ثبت بررسی اولیه و ترجمه / یادداشت' : 'First-Pass Check & Translation'}</h3>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-semibold">{fa ? 'عنوان فارسی پیشنهادی / ترجمه (اختیاری)' : 'Suggested Persian Title (Optional)'}</label>
                  <Input value={translatedTitleFa} onChange={(e) => setTranslatedTitleFa(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">{fa ? 'چکیده فارسی / ویرایش ترجمه (اختیاری)' : 'Persian Abstract / Translation (Optional)'}</label>
                  <Textarea rows={4} value={translatedAbstractFa} onChange={(e) => setTranslatedAbstractFa(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">{fa ? 'گزارش بررسی اولیه و یادداشت برای دبیر *' : 'First-Pass Check Notes *'}</label>
                  <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">{fa ? 'نمره ارزیابی (۰ تا ۱۰۰ — اختیاری)' : 'Score (0-100, Optional)'}</label>
                    <Input type="number" min={0} max={100} value={humanScore} onChange={(e) => setHumanScore(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">{fa ? 'پیشنهاد نهایی (اختیاری)' : 'Recommendation (Optional)'}</label>
                    <Select value={recommendation} onChange={(e) => setRecommendation(e.target.value)}>
                      <option value="">{fa ? 'بدون پیشنهاد...' : 'None...'}</option>
                      <option value="ACCEPT">{fa ? 'پذیرش' : 'Accept'}</option>
                      <option value="MINOR_REVISION">{fa ? 'اصلاح جزئی' : 'Minor Revision'}</option>
                      <option value="MAJOR_REVISION">{fa ? 'اصلاح کلی' : 'Major Revision'}</option>
                      <option value="REJECT">{fa ? 'رد مقاله' : 'Reject'}</option>
                    </Select>
                  </div>
                </div>
                <Button onClick={() => void handleComplete()}>
                  {activeTask.status === 'COMPLETED'
                    ? (fa ? 'بروزرسانی بررسی اولیه' : 'Update Check')
                    : (fa ? 'ثبت و تایید بررسی اولیه' : 'Complete First-Pass Check')}
                </Button>
              </CardContent>
            </Card>

            {/* AI Reveal Section */}
            <Card>
              <CardHeader className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{fa ? 'ارزیابی هوش مصنوعی (AI)' : 'AI Evaluation'}</h3>
                <Badge tone={activeTask.aiAccessState === 'VISIBLE' ? 'success' : 'warning'}>
                  {activeTask.aiAccessState === 'VISIBLE'
                    ? (fa ? 'قابل مشاهده' : 'Visible')
                    : activeTask.aiAccessState === 'LOCKED_UNTIL_CHECK'
                      ? (fa ? 'قفل تا پس از بررسی اولیه' : 'Locked Until First-Pass Check')
                      : (fa ? 'مخفی طبق تنظیم رویداد' : 'Hidden by Policy')}
                </Badge>
              </CardHeader>
              <CardContent className="text-xs">
                {activeTask.aiAccessState === 'LOCKED_UNTIL_CHECK' && (
                  <div className="rounded-lg bg-amber-50 p-3 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    {fa
                      ? 'طبق تنظیمات این مرحله، نتیجه ارزیابی هوش مصنوعی پس از ثبت بررسی اولیه شما نمایش داده می‌شود.'
                      : 'AI evaluation is hidden until you submit your independent first-pass check.'}
                  </div>
                )}
                {activeTask.aiAccessState === 'HIDDEN_BY_POLICY' && (
                  <div className="rounded-lg bg-slate-100 p-3 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {fa
                      ? 'در این مرحله دسترسی به نتیجه هوش مصنوعی غیرفعال است.'
                      : 'AI evaluation is disabled for this stage.'}
                  </div>
                )}
                {activeTask.aiAccessState === 'VISIBLE' && activeTask.aiEvaluation && (
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <Badge tone="success">
                        {activeTask.aiEvaluation.rawScore} / {activeTask.aiEvaluation.ceilingScore} ({activeTask.aiEvaluation.percentage}%)
                      </Badge>
                      <Badge tone="info">{activeTask.aiEvaluation.modelUsed}</Badge>
                    </div>
                    <div className="max-h-60 overflow-y-auto space-y-1.5">
                      {(activeTask.aiEvaluation.criteriaScoresJson || []).map((c: any, idx: number) => (
                        <div key={idx} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                          <span>{c.title}</span>
                          <span className="font-mono font-bold">{c.awarded_score} / {c.max_score}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {activeTask.aiAccessState === 'VISIBLE' && !activeTask.aiEvaluation && (
                  <p className="text-slate-400">{fa ? 'هنوز ارزیابی هوشمند برای این مقاله تولید نشده است.' : 'No AI evaluation generated yet.'}</p>
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card className="lg:col-span-2">
            <CardContent className="py-16 text-center text-xs text-slate-400">
              {fa ? 'یک مورد را از فهرست سمت راست انتخاب کنید.' : 'Select a task from the list.'}
            </CardContent>
          </Card>
        )}
      </div>
    </PageContainer>
  );
}
