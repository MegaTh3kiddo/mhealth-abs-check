'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Alert, Badge, Button, Card, CardContent, CardHeader, Input, PageHeader, Select } from '@/components/ui';

const FIELD_OPTIONS = [
  { key: 'titleFa', fa: 'عنوان فارسی', en: 'Persian Title' },
  { key: 'titleEn', fa: 'عنوان لاتین', en: 'English Title' },
  { key: 'abstract', fa: 'متن چکیده', en: 'Abstract' },
  { key: 'keywords', fa: 'کلمات کلیدی', en: 'Keywords' },
  { key: 'category', fa: 'محور تخصصی', en: 'Category' },
  { key: 'studyType', fa: 'نوع مطالعه', en: 'Study Type' },
  { key: 'files', fa: 'فایل‌های پیوست', en: 'Files' },
  { key: 'authors', fa: 'اطلاعات نویسندگان', en: 'Authors (Identity)' },
];

const PRESETS = [
  {
    key: 'TWO_HUMAN_NO_AI_TIEBREAKER',
    fa: 'دو دست انسانی (بدون AI) + دست سوم حل اختلاف',
    en: '2 Human Passes (No AI) + Auto 3rd Tie-Breaker',
  },
  {
    key: 'TWO_HUMAN_PLUS_AI_ADVISORY',
    fa: 'دو دست انسانی + AI کمکی + داور سوم تضاد رأی',
    en: '2 Human Passes + Advisory AI + Conflict Adjudicator',
  },
  {
    key: 'TRANSLATOR_REVIEWER_AI_SECOND',
    fa: 'مترجم (اولیه) ← داور علمی ← AI دست دوم',
    en: 'Translator -> Reviewer -> AI Second',
  },
  {
    key: 'AI_FIRST_HUMAN_SECOND',
    fa: 'AI دست اول ← داور انسانی',
    en: 'AI First -> Human Verification',
  },
];

export default function ReviewEventsPage() {
  const { activeTenantId, lang } = useAuth();
  const fa = lang === 'fa';

  const [events, setEvents] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [assignees, setAssignees] = useState<any[]>([]);

  const [newEvent, setNewEvent] = useState({
    name: '',
    nameFa: '',
    aiPrecedence: 'NO_AI',
    blindMode: 'DOUBLE_BLIND',
    scoringAggregation: 'AVERAGE',
    discrepancyThreshold: 15,
  });

  const [newStage, setNewStage] = useState({
    eventId: '',
    order: 1,
    name: '',
    nameFa: '',
    stageKind: 'HUMAN_REVIEW',
    targetRoleCode: 'REVIEWER',
    triggerCondition: 'ALWAYS',
    discrepancyThreshold: 15,
    borderlineMin: 45,
    borderlineMax: 65,
    minRequiredReviewers: 1,
    showAuthorIdentity: false,
    blindBetweenReviewers: true,
    canSeePreviousStages: false,
    allowAiInStage: true,
    aiRevealPolicy: 'SHOW_AFTER_HUMAN_CHECK',
    deadlineDays: 7,
    visibleFields: ['titleFa', 'titleEn', 'abstract', 'keywords', 'category', 'studyType'],
  });

  const [assignState, setAssignState] = useState<{ stageId: string; articleId: string; assigneeIds: string[] }>({
    stageId: '',
    articleId: '',
    assigneeIds: [],
  });
  const [evalArticleId, setEvalArticleId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    if (!activeTenantId) return;
    const [evList, artRes, asgList] = await Promise.all([
      apiFetch<any[]>('/review-events', { tenantId: activeTenantId }).catch(() => []),
      apiFetch<any>('/articles?page=1&limit=50', { tenantId: activeTenantId }).catch(() => ({ items: [] })),
      apiFetch<any[]>('/review-events/assignees', { tenantId: activeTenantId }).catch(() => []),
    ]);
    setEvents(evList);
    setArticles(artRes.items || []);
    setAssignees(asgList);
    if (!newStage.eventId && evList.length) setNewStage((s) => ({ ...s, eventId: evList[0].id }));
  };

  useEffect(() => {
    void load();
  }, [activeTenantId]);

  const applyPreset = async (templateKey: string) => {
    setErr('');
    setMsg('');
    try {
      await apiFetch('/review-events/presets', {
        method: 'POST',
        body: JSON.stringify({ templateKey, discrepancyThreshold: newEvent.discrepancyThreshold }),
      });
      setMsg(fa ? 'الگوی رویداد با تمام مراحل و قوانین ایجاد شد.' : 'Workflow preset created.');
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={fa ? 'رویدادهای بررسی چندمرحله‌ای و کنترل دسترسی فیلدها' : 'Multi-Stage Review Events & Field Visibility'}
        description={fa ? 'طراحی چرخه داوری (بدون AI / دو دست انسانی / دست سوم حل اختلاف)، کنترل نمایش هویت نویسنده و فیلدهای مجاز هر مرحله' : 'Configure human/AI stages, conditional 3rd-pass tie-breakers, blind identity, and per-stage field visibility.'}
      />
      {msg && <Alert tone="success">{msg}</Alert>}
      {err && <Alert tone="error">{err}</Alert>}

      {/* Preset Workflow Templates */}
      <Card>
        <CardHeader>
          <h1 className="text-base font-bold">
            {fa ? 'الگوهای آماده رویداد داوری (ساخت سریع با یک کلیک)' : 'Quick Review Workflow Presets'}
          </h1>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <Button key={p.key} variant="outline" size="sm" onClick={() => applyPreset(p.key)}>
              {fa ? p.fa : p.en}
            </Button>
          ))}
        </CardContent>
      </Card>

      {/* Create Custom Review Event */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-bold">{fa ? 'ایجاد رویداد بررسی سفارشی' : 'Create Custom Multi-Stage Review Event'}</h2>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
          <Input
            placeholder={fa ? 'عنوان فارسی رویداد' : 'Persian Name'}
            value={newEvent.nameFa}
            onChange={(e) => setNewEvent({ ...newEvent, nameFa: e.target.value })}
          />
          <Input
            placeholder={fa ? 'عنوان انگلیسی رویداد' : 'English Name'}
            value={newEvent.name}
            onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })}
          />
          <Select value={newEvent.aiPrecedence} onChange={(e) => setNewEvent({ ...newEvent, aiPrecedence: e.target.value })}>
            <option value="NO_AI">{fa ? 'بدون AI (کاملاً انسانی)' : 'No AI (Human Only)'}</option>
            <option value="AI_FIRST">{fa ? 'AI دست اول (قبل از بررسی انسانی)' : 'AI First-Pass'}</option>
            <option value="AI_SECOND">{fa ? 'AI دست دوم (پس از بررسی انسانی)' : 'AI Second-Opinion'}</option>
            <option value="AI_ADVISORY">{fa ? 'AI فقط مشورتی' : 'AI Advisory'}</option>
          </Select>
          <Select value={newEvent.blindMode} onChange={(e) => setNewEvent({ ...newEvent, blindMode: e.target.value })}>
            <option value="DOUBLE_BLIND">{fa ? 'داوری دوسوکور (Double-Blind)' : 'Double-Blind'}</option>
            <option value="SINGLE_BLIND">{fa ? 'داوری یک‌سوکور (Single-Blind)' : 'Single-Blind'}</option>
            <option value="OPEN">{fa ? 'داوری آشکار (Open)' : 'Open Review'}</option>
          </Select>
          <Select value={newEvent.scoringAggregation} onChange={(e) => setNewEvent({ ...newEvent, scoringAggregation: e.target.value })}>
            <option value="AVERAGE">{fa ? 'تجمیع نمره: میانگین' : 'Score: Average'}</option>
            <option value="MEDIAN">{fa ? 'تجمیع نمره: میانه' : 'Score: Median'}</option>
            <option value="LATEST_STAGE">{fa ? 'تجمیع نمره: آخرین مرحله' : 'Score: Latest Stage'}</option>
            <option value="EXCLUDE_OUTLIER">{fa ? 'تجمیع نمره: حذف نمره پرت' : 'Score: Exclude Outlier'}</option>
          </Select>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={1}
              max={100}
              title={fa ? 'آستانه اختلاف نمره برای دست سوم' : 'Discrepancy Threshold'}
              value={newEvent.discrepancyThreshold}
              onChange={(e) => setNewEvent({ ...newEvent, discrepancyThreshold: Number(e.target.value) })}
            />
            <Button
              onClick={async () => {
                setErr('');
                try {
                  await apiFetch('/review-events', { method: 'POST', body: JSON.stringify(newEvent) });
                  setMsg(fa ? 'رویداد بررسی سفارشی ایجاد شد' : 'Custom review event created');
                  setNewEvent({ ...newEvent, name: '', nameFa: '' });
                  await load();
                } catch (e: any) {
                  setErr(e.message);
                }
              }}
            >
              {fa ? 'ایجاد' : 'Create'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Add Stage with Conditional Trigger & Visibility Rules */}
      {events.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">
              {fa ? 'افزودن مرحله و تنظیم قوانین شرطی (دست اول / دوم / سوم)' : 'Add Stage & Conditional Rules'}
            </h2>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <Select value={newStage.eventId} onChange={(e) => setNewStage({ ...newStage, eventId: e.target.value })}>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>{fa ? ev.nameFa || ev.name : ev.name}</option>
                ))}
              </Select>
              <Input
                placeholder={fa ? 'نام فارسی مرحله (مثلاً دست سوم حل اختلاف)' : 'Stage Name (FA)'}
                value={newStage.nameFa}
                onChange={(e) => setNewStage({ ...newStage, nameFa: e.target.value })}
              />
              <Input
                placeholder={fa ? 'نام انگلیسی مرحله' : 'Stage Name (EN)'}
                value={newStage.name}
                onChange={(e) => setNewStage({ ...newStage, name: e.target.value })}
              />
              <Select value={newStage.stageKind} onChange={(e) => setNewStage({ ...newStage, stageKind: e.target.value })}>
                <option value="TRANSLATION_SCREEN">{fa ? 'نوع مرحله: ترجمه / غربالگری' : 'Kind: Translation / Screen'}</option>
                <option value="HUMAN_REVIEW">{fa ? 'نوع مرحله: داوری انسانی' : 'Kind: Human Review'}</option>
                <option value="TIE_BREAKER">{fa ? 'نوع مرحله: داور سوم / حل اختلاف' : 'Kind: Tie-Breaker (3rd Pass)'}</option>
                <option value="FINAL_ADJUDICATION">{fa ? 'نوع مرحله: کمیته علمی / داوری نهایی' : 'Kind: Final Adjudication'}</option>
              </Select>

              <Select value={newStage.targetRoleCode} onChange={(e) => setNewStage({ ...newStage, targetRoleCode: e.target.value })}>
                <option value="TRANSLATOR">{fa ? 'نقش هدف: مترجم / ارزیاب اولیه' : 'Role: TRANSLATOR'}</option>
                <option value="REVIEWER">{fa ? 'نقش هدف: داور علمی' : 'Role: REVIEWER'}</option>
                <option value="ASSOCIATE_EDITOR">{fa ? 'نقش هدف: دبیر تخصصی' : 'Role: ASSOCIATE_EDITOR'}</option>
              </Select>

              <Select value={newStage.triggerCondition} onChange={(e) => setNewStage({ ...newStage, triggerCondition: e.target.value })}>
                <option value="ALWAYS">{fa ? 'شرط اجرا: همیشه فعال (از ابتدا)' : 'Trigger: Always Active'}</option>
                <option value="AFTER_PREVIOUS_COMPLETE">{fa ? 'شرط اجرا: پس از تکمیل مرحله قبل' : 'Trigger: After Previous Stage'}</option>
                <option value="ON_SCORE_DISCREPANCY">{fa ? 'شرط اجرا: اختلاف نمره بین دست اول و دوم' : 'Trigger: On Score Discrepancy'}</option>
                <option value="ON_RECOMMENDATION_CONFLICT">{fa ? 'شرط اجرا: تضاد پیشنهاد نهایی داوران' : 'Trigger: On Recommendation Conflict'}</option>
                <option value="ON_BORDERLINE_SCORE">{fa ? 'شرط اجرا: نمره میانگین در بازه مرزی' : 'Trigger: On Borderline Score'}</option>
                <option value="MANUAL_BY_EDITOR">{fa ? 'شرط اجرا: فعال‌سازی دستی توسط دبیر' : 'Trigger: Manual by Editor'}</option>
              </Select>

              <Select value={newStage.aiRevealPolicy} onChange={(e) => setNewStage({ ...newStage, aiRevealPolicy: e.target.value })}>
                <option value="SHOW_AFTER_HUMAN_CHECK">{fa ? 'AI: اول بررسی کنن، بعد نمایش بده' : 'AI: Reveal After Human Check'}</option>
                <option value="ALWAYS_SHOW">{fa ? 'AI: نمایش همیشگی' : 'AI: Always Show'}</option>
                <option value="NEVER_SHOW">{fa ? 'AI: کلاً نمایش نده' : 'AI: Never Show'}</option>
              </Select>

              <div className="flex items-center gap-2">
                <span className="whitespace-nowrap text-slate-600 dark:text-slate-300">{fa ? 'حداقل داور:' : 'Min Reviewers:'}</span>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={newStage.minRequiredReviewers}
                  onChange={(e) => setNewStage({ ...newStage, minRequiredReviewers: Number(e.target.value) })}
                />
              </div>
            </div>

            {newStage.triggerCondition === 'ON_SCORE_DISCREPANCY' && (
              <div className="flex items-center gap-3 rounded-lg bg-amber-50 p-3 dark:bg-amber-950/30">
                <span className="font-semibold text-amber-800 dark:text-amber-200">
                  {fa ? 'آستانه اختلاف نمره برای فعال‌سازی خودکار دست سوم:' : 'Score Discrepancy Threshold:'}
                </span>
                <Input
                  className="w-28"
                  type="number"
                  min={1}
                  max={100}
                  value={newStage.discrepancyThreshold}
                  onChange={(e) => setNewStage({ ...newStage, discrepancyThreshold: Number(e.target.value) })}
                />
              </div>
            )}

            {newStage.triggerCondition === 'ON_BORDERLINE_SCORE' && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg bg-amber-50 p-3 dark:bg-amber-950/30">
                <span className="font-semibold text-amber-800 dark:text-amber-200">{fa ? 'بازه نمره مرزی:' : 'Borderline Range:'}</span>
                <Input
                  className="w-24"
                  type="number"
                  value={newStage.borderlineMin}
                  onChange={(e) => setNewStage({ ...newStage, borderlineMin: Number(e.target.value) })}
                />
                <span>{fa ? 'تا' : 'to'}</span>
                <Input
                  className="w-24"
                  type="number"
                  value={newStage.borderlineMax}
                  onChange={(e) => setNewStage({ ...newStage, borderlineMax: Number(e.target.value) })}
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={newStage.showAuthorIdentity}
                  onChange={(e) => setNewStage({ ...newStage, showAuthorIdentity: e.target.checked })}
                />
                <span>{fa ? 'نمایش هویت نویسنده (مال کیه)' : 'Show Author Identity'}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={newStage.blindBetweenReviewers}
                  onChange={(e) => setNewStage({ ...newStage, blindBetweenReviewers: e.target.checked })}
                />
                <span>{fa ? 'مخفی بودن هم‌دوره‌ای‌ها از هم' : 'Blind Between Reviewers'}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={newStage.canSeePreviousStages}
                  onChange={(e) => setNewStage({ ...newStage, canSeePreviousStages: e.target.checked })}
                />
                <span>{fa ? 'مشاهده نتایج مراحل قبلی (مناسب دست سوم)' : 'See Previous Stage Summaries'}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={newStage.allowAiInStage}
                  onChange={(e) => setNewStage({ ...newStage, allowAiInStage: e.target.checked })}
                />
                <span>{fa ? 'فعال‌بودن AI در این مرحله' : 'Allow AI in Stage'}</span>
              </label>
            </div>

            <div>
              <div className="mb-1.5 font-semibold">{fa ? 'فیلدهای قابل نمایش در این مرحله:' : 'Visible Article Fields:'}</div>
              <div className="flex flex-wrap gap-2">
                {FIELD_OPTIONS.map((f) => {
                  const checked = newStage.visibleFields.includes(f.key);
                  return (
                    <label key={f.key} className="flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 px-2.5 py-1 dark:border-slate-800">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setNewStage({
                            ...newStage,
                            visibleFields: checked
                              ? newStage.visibleFields.filter((x) => x !== f.key)
                              : [...newStage.visibleFields, f.key],
                          })
                        }
                      />
                      <span>{fa ? f.fa : f.en}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span>{fa ? 'ترتیب مرحله:' : 'Order:'}</span>
                <Input
                  className="w-20"
                  type="number"
                  min={1}
                  value={newStage.order}
                  onChange={(e) => setNewStage({ ...newStage, order: Number(e.target.value) })}
                />
              </div>
              <Button
                onClick={async () => {
                  setErr('');
                  try {
                    await apiFetch(`/review-events/${newStage.eventId}/stages`, {
                      method: 'POST',
                      body: JSON.stringify(newStage),
                    });
                    setMsg(fa ? 'مرحله جدید با قوانین سفارشی اضافه شد' : 'Stage added');
                    await load();
                  } catch (e: any) {
                    setErr(e.message);
                  }
                }}
              >
                {fa ? 'افزودن مرحله به رویداد' : 'Add Stage'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Existing Events & Stages */}
      <div className="space-y-4">
        {events.map((ev) => (
          <Card key={ev.id}>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">{fa ? ev.nameFa || ev.name : ev.name}</h3>
                <p className="text-xs text-slate-500">{ev.description || ev.name}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={ev.aiPrecedence === 'NO_AI' ? 'neutral' : 'info'}>{ev.aiPrecedence}</Badge>
                <Badge tone="neutral">{ev.blindMode}</Badge>
                <Badge tone="neutral">{ev.scoringAggregation}</Badge>
                <Badge tone="warning">
                  {fa ? `آستانه اختلاف: ${ev.discrepancyThreshold}` : `Threshold: ${ev.discrepancyThreshold}`}
                </Badge>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    await apiFetch(`/review-events/${ev.id}`, { method: 'DELETE' });
                    await load();
                  }}
                >
                  {fa ? 'حذف رویداد' : 'Delete'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900">
                <Select value={evalArticleId} onChange={(e) => setEvalArticleId(e.target.value)} className="max-w-xs">
                  <option value="">{fa ? 'ارزیابی قوانین دست سوم برای مقاله...' : 'Evaluate stage rules for article...'}</option>
                  {articles.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.trackingCode} — {a.titleFa || a.title}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!evalArticleId}
                  onClick={async () => {
                    const res = await apiFetch<any>(`/review-events/${ev.id}/articles/${evalArticleId}/evaluate-triggers`, {
                      method: 'POST',
                    });
                    const triggered = (res.evaluatedStages || []).filter((s: any) => s.triggered);
                    setMsg(
                      triggered.length
                        ? `${fa ? 'مراحل فعال‌شده:' : 'Triggered:'} ${triggered.map((t: any) => `${t.stageName} (${t.reason})`).join(' | ')}`
                        : fa
                          ? 'هیچ مرحله شرطی برای این مقاله فعال نشد.'
                          : 'No conditional stages triggered.',
                    );
                    await load();
                  }}
                >
                  {fa ? 'بررسی قوانین شرطی / دست سوم' : 'Evaluate Conditional Triggers'}
                </Button>
              </div>

              {(ev.stages || []).map((st: any) => (
                <div key={st.id} className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold">
                        {fa ? `مرحله ${st.order}: ${st.nameFa || st.name}` : `Stage ${st.order}: ${st.name}`}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {fa ? 'فیلدهای مجاز:' : 'Visible:'}{' '}
                        {(st.visibleFields || [])
                          .map((k: string) => {
                            const opt = FIELD_OPTIONS.find((o) => o.key === k);
                            return opt ? (fa ? opt.fa : opt.en) : k;
                          })
                          .join('، ')}{' '}
                        •{' '}
                        {fa ? 'حداقل داور:' : 'Min Reviewers:'} {st.minRequiredReviewers} •{' '}
                        {fa ? 'تخصیص‌ها:' : 'Assignments:'} {st._count?.assignments || 0}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="neutral">{st.stageKind}</Badge>
                      <Badge tone="neutral">{st.targetRoleCode}</Badge>
                      <Badge tone={st.triggerCondition === 'ALWAYS' ? 'neutral' : 'warning'}>{st.triggerCondition}</Badge>
                      <Badge tone={st.showAuthorIdentity ? 'warning' : 'success'}>
                        {st.showAuthorIdentity ? (fa ? 'هویت نویسنده نمایان' : 'Author Visible') : fa ? 'هویت نویسنده مخفی' : 'Blind'}
                      </Badge>
                      {st.canSeePreviousStages && (
                        <Badge tone="info">{fa ? 'مشاهده نتایج مراحل قبل' : 'Sees Prev Stages'}</Badge>
                      )}
                      <Badge tone={st.allowAiInStage ? 'info' : 'neutral'}>
                        {st.allowAiInStage ? st.aiRevealPolicy : fa ? 'AI غیرفعال' : 'AI Off'}
                      </Badge>
                    </div>
                  </div>

                  {(st.triggers || []).length > 0 && (
                    <div className="rounded bg-amber-50 p-2 text-[11px] text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                      <div className="font-semibold">{fa ? 'هشدار فعال‌شدن این مرحله (دست سوم / شرطی):' : 'Triggered Articles:'}</div>
                      {st.triggers.map((tr: any) => (
                        <div key={tr.id} className="mt-1 flex flex-wrap items-center justify-between gap-2">
                          <span>
                            {tr.article?.trackingCode} ({tr.article?.titleFa || tr.article?.title}) — {tr.reason}
                          </span>
                          <Badge tone={tr.status === 'TRIGGERED' ? 'warning' : 'success'}>{tr.status}</Badge>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Assign article + multiple translators/reviewers */}
                  <div className="space-y-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <Select
                        className="sm:col-span-2"
                        value={assignState.stageId === st.id ? assignState.articleId : ''}
                        onChange={(e) =>
                          setAssignState({
                            stageId: st.id,
                            articleId: e.target.value,
                            assigneeIds: assignState.stageId === st.id ? assignState.assigneeIds : [],
                          })
                        }
                      >
                        <option value="">{fa ? 'انتخاب مقاله برای تخصیص...' : 'Select Article...'}</option>
                        {articles.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.trackingCode} — {a.titleFa || a.title}
                          </option>
                        ))}
                      </Select>
                      <Button
                        size="sm"
                        disabled={assignState.stageId !== st.id || !assignState.articleId || assignState.assigneeIds.length === 0}
                        onClick={async () => {
                          const res = await apiFetch<any>(`/review-events/stages/${st.id}/assign`, {
                            method: 'POST',
                            body: JSON.stringify({
                              articleIds: [assignState.articleId],
                              assigneeIds: assignState.assigneeIds,
                            }),
                          });
                          setMsg(
                            fa
                              ? `${res.assignedCount} تخصیص مرحله با موفقیت ثبت شد`
                              : `${res.assignedCount} stage assignment(s) saved`,
                          );
                          setAssignState({ stageId: '', articleId: '', assigneeIds: [] });
                          await load();
                        }}
                      >
                        {fa
                          ? `تخصیص به این مرحله (${assignState.stageId === st.id ? assignState.assigneeIds.length : 0} نفر)`
                          : `Assign (${assignState.stageId === st.id ? assignState.assigneeIds.length : 0})`}
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {assignees.map((u) => {
                        const selected = assignState.stageId === st.id && assignState.assigneeIds.includes(u.id);
                        const roleBadges = (u.userRoles || []).map((ur: any) => ur.role?.code).filter(Boolean).join('/');
                        return (
                          <label
                            key={u.id}
                            className={`flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] transition ${
                              selected
                                ? 'border-teal-600 bg-teal-50 text-teal-900 dark:bg-teal-950/40 dark:text-teal-200'
                                : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => {
                                const cur = assignState.stageId === st.id ? assignState.assigneeIds : [];
                                const next = selected ? cur.filter((x) => x !== u.id) : [...cur, u.id];
                                setAssignState({
                                  stageId: st.id,
                                  articleId: assignState.stageId === st.id ? assignState.articleId : '',
                                  assigneeIds: next,
                                });
                              }}
                            />
                            <span>
                              {u.firstNameFa || u.firstName} {u.lastNameFa || u.lastName}
                            </span>
                            <Badge tone="neutral">{roleBadges}</Badge>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
