'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Badge, Button, Card, CardContent, CardHeader, Input, Select } from '@/components/ui';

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

export default function ReviewEventsPage() {
  const { activeTenantId, lang } = useAuth();
  const fa = lang === 'fa';

  const [events, setEvents] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [assignees, setAssignees] = useState<any[]>([]);

  const [newEvent, setNewEvent] = useState({ name: '', nameFa: '', aiPrecedence: 'AI_FIRST' });
  const [newStage, setNewStage] = useState({
    eventId: '',
    order: 1,
    name: '',
    nameFa: '',
    targetRoleCode: 'TRANSLATOR',
    showAuthorIdentity: false,
    aiRevealPolicy: 'SHOW_AFTER_HUMAN_CHECK',
    visibleFields: ['titleFa', 'titleEn', 'abstract', 'keywords', 'category'],
  });
  const [assignState, setAssignState] = useState({ stageId: '', articleId: '', assigneeId: '' });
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

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{err}</div>}

      {/* Create Review Event */}
      <Card>
        <CardHeader>
          <h1 className="text-base font-bold">{fa ? 'ایجاد رویداد بررسی چندمرحله‌ای' : 'Create Multi-Stage Review Event'}</h1>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-4">
          <Input placeholder={fa ? 'عنوان فارسی رویداد' : 'Persian Name'} value={newEvent.nameFa} onChange={(e) => setNewEvent({ ...newEvent, nameFa: e.target.value })} />
          <Input placeholder={fa ? 'عنوان انگلیسی رویداد' : 'English Name'} value={newEvent.name} onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })} />
          <Select value={newEvent.aiPrecedence} onChange={(e) => setNewEvent({ ...newEvent, aiPrecedence: e.target.value })}>
            <option value="AI_FIRST">{fa ? 'AI دست اول (قبل از بررسی انسانی)' : 'AI First-Pass'}</option>
            <option value="AI_SECOND">{fa ? 'AI دست دوم (پس از بررسی انسانی)' : 'AI Second-Opinion'}</option>
            <option value="AI_ADVISORY">{fa ? 'AI فقط مشورتی برای ادمین' : 'AI Advisory Only'}</option>
          </Select>
          <Button
            onClick={async () => {
              setErr('');
              try {
                await apiFetch('/review-events', { method: 'POST', body: JSON.stringify(newEvent) });
                setMsg(fa ? 'رویداد بررسی ایجاد شد' : 'Review event created');
                setNewEvent({ name: '', nameFa: '', aiPrecedence: 'AI_FIRST' });
                await load();
              } catch (e: any) {
                setErr(e.message);
              }
            }}
          >
            {fa ? 'ایجاد رویداد' : 'Create Event'}
          </Button>
        </CardContent>
      </Card>

      {/* Add Stage with Field Visibility & AI Reveal Policy */}
      {events.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{fa ? 'افزودن مرحله و تنظیم دسترسی فیلدها' : 'Add Stage & Field Visibility Rules'}</h2>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select value={newStage.eventId} onChange={(e) => setNewStage({ ...newStage, eventId: e.target.value })}>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>{fa ? ev.nameFa || ev.name : ev.name}</option>
                ))}
              </Select>
              <Input placeholder={fa ? 'نام فارسی مرحله (مثلاً بررسی مترجم)' : 'Stage Name (FA)'} value={newStage.nameFa} onChange={(e) => setNewStage({ ...newStage, nameFa: e.target.value })} />
              <Input placeholder={fa ? 'نام انگلیسی مرحله' : 'Stage Name (EN)'} value={newStage.name} onChange={(e) => setNewStage({ ...newStage, name: e.target.value })} />
              <Select value={newStage.targetRoleCode} onChange={(e) => setNewStage({ ...newStage, targetRoleCode: e.target.value })}>
                <option value="TRANSLATOR">{fa ? 'گروه هدف: مترجم / ارزیاب اولیه' : 'Target: TRANSLATOR'}</option>
                <option value="REVIEWER">{fa ? 'گروه هدف: داور علمی' : 'Target: REVIEWER'}</option>
              </Select>
              <Select value={newStage.aiRevealPolicy} onChange={(e) => setNewStage({ ...newStage, aiRevealPolicy: e.target.value })}>
                <option value="SHOW_AFTER_HUMAN_CHECK">{fa ? 'AI: اول بررسی کنن، بعد نمایش بده' : 'AI: Reveal After Human Check'}</option>
                <option value="ALWAYS_SHOW">{fa ? 'AI: نمایش همیشگی' : 'AI: Always Show'}</option>
                <option value="NEVER_SHOW">{fa ? 'AI: کلاً نمایش نده' : 'AI: Never Show'}</option>
              </Select>
              <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={newStage.showAuthorIdentity}
                  onChange={(e) => setNewStage({ ...newStage, showAuthorIdentity: e.target.checked })}
                />
                <span>{fa ? 'نمایش هویت نویسنده (مال کیه)' : 'Show Author Identity'}</span>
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

            <Button
              onClick={async () => {
                setErr('');
                await apiFetch(`/review-events/${newStage.eventId}/stages`, {
                  method: 'POST',
                  body: JSON.stringify(newStage),
                });
                setMsg(fa ? 'مرحله جدید به رویداد اضافه شد' : 'Stage added');
                await load();
              }}
            >
              {fa ? 'افزودن مرحله به رویداد' : 'Add Stage'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Events List & Assign Translator/Reviewer */}
      {events.map((ev) => (
        <Card key={ev.id}>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">{fa ? ev.nameFa || ev.name : ev.name}</h2>
              <span className="text-xs text-slate-500">{ev.name}</span>
            </div>
            <Badge tone="info">{ev.aiPrecedence}</Badge>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {ev.stages.map((st: any) => (
              <div key={st.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold">
                    {fa ? `مرحله ${st.order}: ${st.nameFa || st.name}` : `Stage ${st.order}: ${st.name}`}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="neutral">{st.targetRoleCode}</Badge>
                    <Badge tone={st.showAuthorIdentity ? 'warning' : 'success'}>
                      {st.showAuthorIdentity ? (fa ? 'هویت نویسنده باز' : 'Author Visible') : (fa ? 'هویت نویسنده مخفی' : 'Blind')}
                    </Badge>
                    <Badge tone="info">{st.aiRevealPolicy}</Badge>
                  </div>
                </div>
                <div className="mt-2 text-slate-500">
                  {fa ? 'فیلدهای مجاز:' : 'Fields:'} {st.visibleFields.join('، ')} • {fa ? 'تخصیص‌ها:' : 'Assigned:'} {st._count?.assignments ?? 0}
                </div>

                {/* Quick Assign to Stage */}
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                  <Select
                    className="w-60"
                    value={assignState.stageId === st.id ? assignState.articleId : ''}
                    onChange={(e) => setAssignState({ ...assignState, stageId: st.id, articleId: e.target.value })}
                  >
                    <option value="">{fa ? 'انتخاب مقاله...' : 'Select Article...'}</option>
                    {articles.map((a) => (
                      <option key={a.id} value={a.id}>{a.trackingCode} — {a.titleFa || a.title}</option>
                    ))}
                  </Select>
                  <Select
                    className="w-60"
                    value={assignState.stageId === st.id ? assignState.assigneeId : ''}
                    onChange={(e) => setAssignState({ ...assignState, stageId: st.id, assigneeId: e.target.value })}
                  >
                    <option value="">{fa ? 'انتخاب مترجم / داور...' : 'Select Translator / Reviewer...'}</option>
                    {assignees.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.firstNameFa || u.firstName} {u.lastNameFa || u.lastName} ({u.email})
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    disabled={assignState.stageId !== st.id || !assignState.articleId || !assignState.assigneeId}
                    onClick={async () => {
                      await apiFetch(`/review-events/stages/${st.id}/assign`, {
                        method: 'POST',
                        body: JSON.stringify({
                          articleIds: [assignState.articleId],
                          assigneeIds: [assignState.assigneeId],
                        }),
                      });
                      setMsg(fa ? 'تخصیص به مرحله با موفقیت انجام شد' : 'Assigned to stage');
                      await load();
                    }}
                  >
                    {fa ? 'تخصیص به این مرحله' : 'Assign'}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
