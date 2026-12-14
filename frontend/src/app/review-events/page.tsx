'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
  Pencil,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  EmptyState,
  FormField,
  IconButton,
  Input,
  ItemPickerModal,
  Modal,
  PageContainer,
  PageHeader,
  PickerItem,
  PickerTrigger,
  Select,
  useToast,
} from '@/design-system';

const FIELD_OPTIONS = [
  { key: 'titleFa', fa: 'عنوان فارسی', en: 'Persian Title' },
  { key: 'titleEn', fa: 'عنوان لاتین', en: 'English Title' },
  { key: 'abstract', fa: 'متن چکیده', en: 'Abstract' },
  { key: 'keywords', fa: 'کلمات کلیدی', en: 'Keywords' },
  { key: 'category', fa: 'محور تخصصی', en: 'Category' },
  { key: 'studyType', fa: 'نوع مطالعه', en: 'Study Type' },
  { key: 'files', fa: 'فایل‌های پیوست', en: 'Files' },
  { key: 'authors', fa: 'اطلاعات نویسندگان (هویت)', en: 'Authors (Identity)' },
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

const EMPTY_STAGE = {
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
};

export default function ReviewEventsPage() {
  const { activeTenantId, lang } = useAuth();
  const fa = lang === 'fa';
  const { toast } = useToast();

  const [events, setEvents] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [assignees, setAssignees] = useState<any[]>([]);

  // Modal states (Create Event, Create/Edit Stage, Pickers)
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [editingStageId, setEditingStageId] = useState<string | null>(null);
  const [fieldsPickerOpen, setFieldsPickerOpen] = useState(false);
  const [presetKey, setPresetKey] = useState('');

  const [expandedEvents, setExpandedEvents] = useState<Record<string, boolean>>({});
  const [articlePickerStageId, setArticlePickerStageId] = useState<string | null>(null);
  const [assigneePickerStageId, setAssigneePickerStageId] = useState<string | null>(null);
  const [stageAssignMap, setStageAssignMap] = useState<Record<string, { articleIds: string[]; assigneeIds: string[] }>>({});
  const [evalArticlePickerEventId, setEvalArticlePickerEventId] = useState<string | null>(null);

  const [newEvent, setNewEvent] = useState({
    name: '',
    nameFa: '',
    aiPrecedence: 'NO_AI',
    blindMode: 'DOUBLE_BLIND',
    scoringAggregation: 'AVERAGE',
    discrepancyThreshold: 15,
  });

  const [stageForm, setStageForm] = useState<any>(EMPTY_STAGE);

  const load = async () => {
    if (!activeTenantId) return;
    const [evList, artRes, asgList] = await Promise.all([
      apiFetch<any[]>('/review-events', { tenantId: activeTenantId }).catch(() => []),
      apiFetch<any>('/articles?page=1&limit=100', { tenantId: activeTenantId }).catch(() => ({ items: [] })),
      apiFetch<any[]>('/review-events/assignees', { tenantId: activeTenantId }).catch(() => []),
    ]);
    setEvents(evList);
    setArticles(artRes.items || []);
    setAssignees(asgList);
    if (evList.length && Object.keys(expandedEvents).length === 0) {
      setExpandedEvents({ [evList[0].id]: true });
    }
  };

  useEffect(() => {
    void load();
  }, [activeTenantId]);

  const articlePickerItems: PickerItem[] = useMemo(
    () =>
      articles.map((a) => ({
        id: a.id,
        title: `${a.trackingCode} — ${a.titleFa || a.title}`,
        subtitle: a.articleType || '',
        badge: a.status,
      })),
    [articles],
  );

  const assigneePickerItems: PickerItem[] = useMemo(
    () =>
      assignees.map((u) => ({
        id: u.id,
        title: `${u.firstNameFa || u.firstName} ${u.lastNameFa || u.lastName}`,
        subtitle: `${u.email}${u.discipline ? ` • ${u.discipline}` : ''}`,
        badge: (u.userRoles || []).map((ur: any) => ur.role?.code).filter(Boolean).join(', '),
      })),
    [assignees],
  );

  const fieldPickerItems: PickerItem[] = FIELD_OPTIONS.map((f) => ({
    id: f.key,
    title: fa ? f.fa : f.en,
    subtitle: f.key,
    badge: f.key === 'authors' ? (fa ? 'حساس' : 'Identity') : undefined,
    badgeTone: f.key === 'authors' ? 'warning' : 'neutral',
  }));

  const openCreateStage = (eventId: string, nextOrder: number) => {
    setEditingStageId(null);
    setStageForm({ ...EMPTY_STAGE, eventId, order: nextOrder });
    setStageModalOpen(true);
  };

  const openEditStage = (eventId: string, st: any) => {
    setEditingStageId(st.id);
    setStageForm({
      eventId,
      order: st.order,
      name: st.name || '',
      nameFa: st.nameFa || '',
      stageKind: st.stageKind || 'HUMAN_REVIEW',
      targetRoleCode: st.targetRoleCode || 'REVIEWER',
      triggerCondition: st.triggerCondition || 'ALWAYS',
      discrepancyThreshold: st.discrepancyThreshold ?? 15,
      borderlineMin: st.borderlineMin ?? 45,
      borderlineMax: st.borderlineMax ?? 65,
      minRequiredReviewers: st.minRequiredReviewers ?? 1,
      showAuthorIdentity: Boolean(st.showAuthorIdentity),
      blindBetweenReviewers: Boolean(st.blindBetweenReviewers),
      canSeePreviousStages: Boolean(st.canSeePreviousStages),
      allowAiInStage: Boolean(st.allowAiInStage),
      aiRevealPolicy: st.aiRevealPolicy || 'SHOW_AFTER_HUMAN_CHECK',
      deadlineDays: st.deadlineDays ?? 7,
      visibleFields: st.visibleFields || [],
    });
    setStageModalOpen(true);
  };

  const saveStage = async () => {
    try {
      if (editingStageId) {
        await apiFetch(`/review-events/stages/${editingStageId}`, {
          method: 'PATCH',
          body: JSON.stringify(stageForm),
        });
        toast({ tone: 'success', title: fa ? 'تنظیمات مرحله بروزرسانی شد' : 'Stage updated' });
      } else {
        await apiFetch(`/review-events/${stageForm.eventId}/stages`, {
          method: 'POST',
          body: JSON.stringify(stageForm),
        });
        toast({ tone: 'success', title: fa ? 'مرحله جدید اضافه شد' : 'Stage created' });
      }
      setStageModalOpen(false);
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to save stage' });
    }
  };

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title={fa ? 'رویدادهای بررسی چندمرحله‌ای و کنترل دسترسی فیلدها' : 'Multi-Stage Review Events & Field Visibility'}
        description={
          fa
            ? 'طراحی چرخه داوری (بدون AI / دو دست انسانی / دست سوم حل اختلاف)، کنترل نمایش هویت نویسنده و انتخاب فیلدهای مجاز'
            : 'Configure human/AI stages, conditional 3rd-pass tie-breakers, blind identity, and per-stage field visibility.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Select className="h-control-sm w-60 text-xs" value={presetKey} onChange={(e) => setPresetKey(e.target.value)}>
                <option value="">{fa ? 'الگوی آماده رویداد...' : 'Apply workflow preset...'}</option>
                {PRESETS.map((p) => (
                  <option key={p.key} value={p.key}>{fa ? p.fa : p.en}</option>
                ))}
              </Select>
              <Button
                size="sm"
                variant="outline"
                disabled={!presetKey}
                onClick={async () => {
                  await apiFetch('/review-events/presets', {
                    method: 'POST',
                    body: JSON.stringify({ templateKey: presetKey, discrepancyThreshold: 15 }),
                  });
                  setPresetKey('');
                  toast({ tone: 'success', title: fa ? 'الگوی رویداد ایجاد شد' : 'Preset created' });
                  await load();
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {fa ? 'اعمال الگو' : 'Apply'}
              </Button>
            </div>
            <Button size="sm" onClick={() => setEventModalOpen(true)}>
              <Plus className="h-4 w-4" />
              {fa ? 'رویداد بررسی جدید' : 'New Review Event'}
            </Button>
          </div>
        }
      />

      <Alert
        tone="info"
        title={fa ? 'در این صفحه چه قابلیت‌هایی دارید؟ (استایل‌های داوری دست اول، دوم، سوم و AI)' : 'How Review Styles & Visibility Work'}
      >
        {fa
          ? 'می‌توانید یکی از استایل‌های آماده (مثلاً: دو داور انسانی + داور سوم حل اختلاف در صورت اختلاف امتیاز بیش از ۱۵٪، یا ترکیب با هوش مصنوعی) را با یک کلیک اعمال کنید و برای هر مرحله مشخص کنید که آیا داوران نظر و امتیاز مراحل قبل را ببینند یا خیر، و نظر AI چه زمانی نمایش داده شود.'
          : 'Apply a preset (2 human passes + 3rd tie-breaker, or AI-assisted workflows) and configure stage-by-stage blindness, whether reviewers see prior passes, and when AI feedback is revealed.'}
      </Alert>

      {events.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title={fa ? 'هنوز رویداد بررسی تعریف نشده است' : 'No review events configured'}
          description={fa ? 'از دکمه «رویداد بررسی جدید» یا الگوهای آماده در بالای صفحه استفاده کنید.' : 'Create a custom event or apply a preset.'}
          action={
            <Button size="sm" onClick={() => setEventModalOpen(true)}>
              <Plus className="h-4 w-4" />
              {fa ? 'ایجاد اولین رویداد' : 'Create First Event'}
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {events.map((ev) => {
            const expanded = Boolean(expandedEvents[ev.id]);
            return (
              <Card key={ev.id}>
                <CardHeader>
                  <button
                    type="button"
                    onClick={() => setExpandedEvents((p) => ({ ...p, [ev.id]: !expanded }))}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-start"
                  >
                    {expanded ? <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />}
                    <div className="min-w-0">
                      <CardTitle className="truncate">{fa ? ev.nameFa || ev.name : ev.name}</CardTitle>
                      <p className="truncate text-xs text-muted-foreground">{ev.description || ev.name}</p>
                    </div>
                  </button>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={ev.aiPrecedence === 'NO_AI' ? 'neutral' : 'info'}>{ev.aiPrecedence}</Badge>
                    <Badge tone="neutral">{ev.blindMode}</Badge>
                    <Badge tone="neutral">{ev.scoringAggregation}</Badge>
                    <Badge tone="warning">
                      {fa ? `آستانه: ${ev.discrepancyThreshold}` : `Threshold: ${ev.discrepancyThreshold}`}
                    </Badge>
                    <Button size="sm" variant="outline" onClick={() => openCreateStage(ev.id, (ev.stages?.length || 0) + 1)}>
                      <Plus className="h-3.5 w-3.5" />
                      {fa ? 'افزودن مرحله' : 'Add Stage'}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEvalArticlePickerEventId(ev.id)}>
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      {fa ? 'بررسی دست سوم' : 'Evaluate Rules'}
                    </Button>
                    <IconButton
                      label={fa ? 'حذف رویداد' : 'Delete Event'}
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await apiFetch(`/review-events/${ev.id}`, { method: 'DELETE' });
                        toast({ tone: 'info', title: fa ? 'رویداد حذف شد' : 'Event deleted' });
                        await load();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger" />
                    </IconButton>
                  </div>
                </CardHeader>

                {expanded && (
                  <CardContent className="space-y-4">
                    {(ev.stages || []).map((st: any) => {
                      const assignSel = stageAssignMap[st.id] || { articleIds: [], assigneeIds: [] };
                      return (
                        <div key={st.id} className="space-y-3 rounded-lg border border-border bg-surface-muted/20 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-foreground">
                                  {fa ? `مرحله ${st.order}: ${st.nameFa || st.name}` : `Stage ${st.order}: ${st.name}`}
                                </span>
                                <Badge tone="neutral">{st.stageKind}</Badge>
                                <Badge tone="primary">{st.targetRoleCode}</Badge>
                                <Badge tone={st.triggerCondition === 'ALWAYS' ? 'neutral' : 'warning'}>{st.triggerCondition}</Badge>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <span>
                                  {fa ? 'فیلدهای مجاز:' : 'Fields:'}{' '}
                                  {(st.visibleFields || [])
                                    .map((k: string) => {
                                      const opt = FIELD_OPTIONS.find((o) => o.key === k);
                                      return opt ? (fa ? opt.fa : opt.en) : k;
                                    })
                                    .join('، ')}
                                </span>
                                <span>•</span>
                                <span>{fa ? `حداقل داور: ${st.minRequiredReviewers}` : `Min: ${st.minRequiredReviewers}`}</span>
                                <span>•</span>
                                <span>{fa ? `تخصیص‌ها: ${st._count?.assignments || 0}` : `Assigned: ${st._count?.assignments || 0}`}</span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge tone={st.showAuthorIdentity ? 'warning' : 'success'}>
                                {st.showAuthorIdentity ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                                {st.showAuthorIdentity ? (fa ? 'هویت نمایان' : 'Author Visible') : fa ? 'هویت مخفی' : 'Blind'}
                              </Badge>
                              <Badge tone={st.allowAiInStage ? 'info' : 'neutral'}>
                                {st.allowAiInStage ? st.aiRevealPolicy : fa ? 'AI غیرفعال' : 'AI Off'}
                              </Badge>
                              <IconButton label={fa ? 'ویرایش مرحله' : 'Edit Stage'} size="sm" variant="outline" onClick={() => openEditStage(ev.id, st)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </IconButton>
                              <IconButton
                                label={fa ? 'حذف مرحله' : 'Delete Stage'}
                                size="sm"
                                variant="ghost"
                                onClick={async () => {
                                  await apiFetch(`/review-events/stages/${st.id}`, { method: 'DELETE' });
                                  toast({ tone: 'info', title: fa ? 'مرحله حذف شد' : 'Stage deleted' });
                                  await load();
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-danger" />
                              </IconButton>
                            </div>
                          </div>

                          {(st.triggers || []).length > 0 && (
                            <Alert tone="warning" title={fa ? 'هشدار فعال‌شدن مرحله شرطی (دست سوم)' : 'Triggered Articles'}>
                              <div className="space-y-1">
                                {st.triggers.map((tr: any) => (
                                  <div key={tr.id} className="flex flex-wrap items-center justify-between gap-2">
                                    <span>
                                      <span className="ds-code">{tr.article?.trackingCode}</span> — {tr.reason}
                                    </span>
                                    <Badge tone={tr.status === 'TRIGGERED' ? 'warning' : 'success'}>{tr.status}</Badge>
                                  </div>
                                ))}
                              </div>
                            </Alert>
                          )}

                          {/* PickerModal Triggers for Assigning Articles & Reviewers/Translators */}
                          <div className="grid grid-cols-1 gap-2 border-t border-border pt-3 sm:grid-cols-12">
                            <div className="sm:col-span-5">
                              <PickerTrigger
                                placeholder={fa ? 'انتخاب مقالات از فهرست...' : 'Select articles...'}
                                label={
                                  assignSel.articleIds.length > 0
                                    ? fa
                                      ? `${assignSel.articleIds.length} مقاله انتخاب شد`
                                      : `${assignSel.articleIds.length} article(s)`
                                    : undefined
                                }
                                count={assignSel.articleIds.length}
                                onClick={() => setArticlePickerStageId(st.id)}
                              />
                            </div>
                            <div className="sm:col-span-5">
                              <PickerTrigger
                                icon={<Users className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                                placeholder={fa ? 'انتخاب مترجم / داور...' : 'Select assignees...'}
                                label={
                                  assignSel.assigneeIds.length > 0
                                    ? fa
                                      ? `${assignSel.assigneeIds.length} نفر انتخاب شد`
                                      : `${assignSel.assigneeIds.length} selected`
                                    : undefined
                                }
                                count={assignSel.assigneeIds.length}
                                onClick={() => setAssigneePickerStageId(st.id)}
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <Button
                                size="sm"
                                className="h-control-md w-full"
                                disabled={!assignSel.articleIds.length || !assignSel.assigneeIds.length}
                                onClick={async () => {
                                  const res = await apiFetch<any>(`/review-events/stages/${st.id}/assign`, {
                                    method: 'POST',
                                    body: JSON.stringify(assignSel),
                                  });
                                  toast({ tone: 'success', title: fa ? `${res.assignedCount} تخصیص ثبت شد` : `${res.assignedCount} assigned` });
                                  setStageAssignMap((p) => ({ ...p, [st.id]: { articleIds: [], assigneeIds: [] } }));
                                  await load();
                                }}
                              >
                                {fa ? 'تخصیص' : 'Assign'}
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {!(ev.stages || []).length && (
                      <EmptyState
                        title={fa ? 'مرحله‌ای برای این رویداد ثبت نشده است' : 'No stages yet'}
                        action={
                          <Button size="sm" variant="outline" onClick={() => openCreateStage(ev.id, 1)}>
                            <Plus className="h-3.5 w-3.5" />
                            {fa ? 'افزودن مرحله اول' : 'Add Stage 1'}
                          </Button>
                        }
                      />
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Review Event Modal */}
      <Modal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={fa ? 'ایجاد رویداد بررسی سفارشی' : 'Create Custom Review Event'}
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEventModalOpen(false)}>{fa ? 'انصراف' : 'Cancel'}</Button>
            <Button
              size="sm"
              onClick={async () => {
                try {
                  await apiFetch('/review-events', { method: 'POST', body: JSON.stringify(newEvent) });
                  toast({ tone: 'success', title: fa ? 'رویداد بررسی ایجاد شد' : 'Review event created' });
                  setEventModalOpen(false);
                  setNewEvent({ name: '', nameFa: '', aiPrecedence: 'NO_AI', blindMode: 'DOUBLE_BLIND', scoringAggregation: 'AVERAGE', discrepancyThreshold: 15 });
                  await load();
                } catch (e: any) {
                  toast({ tone: 'error', title: e.message });
                }
              }}
            >
              {fa ? 'ایجاد رویداد' : 'Create Event'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label={fa ? 'عنوان فارسی رویداد' : 'Persian Name'} required>
            <Input value={newEvent.nameFa} onChange={(e) => setNewEvent({ ...newEvent, nameFa: e.target.value })} />
          </FormField>
          <FormField label={fa ? 'عنوان انگلیسی رویداد' : 'English Name'} required>
            <Input dir="ltr" value={newEvent.name} onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })} />
          </FormField>
          <FormField label={fa ? 'نقش هوش مصنوعی (AI)' : 'AI Mode'}>
            <Select value={newEvent.aiPrecedence} onChange={(e) => setNewEvent({ ...newEvent, aiPrecedence: e.target.value })}>
              <option value="NO_AI">{fa ? 'بدون AI (کاملاً انسانی)' : 'No AI (Human Only)'}</option>
              <option value="AI_FIRST">{fa ? 'AI دست اول (قبل از بررسی انسانی)' : 'AI First-Pass'}</option>
              <option value="AI_SECOND">{fa ? 'AI دست دوم (پس از بررسی انسانی)' : 'AI Second-Opinion'}</option>
              <option value="AI_ADVISORY">{fa ? 'AI فقط مشورتی' : 'AI Advisory'}</option>
            </Select>
          </FormField>
          <FormField label={fa ? 'حالت ناشناس‌سازی' : 'Blind Mode'}>
            <Select value={newEvent.blindMode} onChange={(e) => setNewEvent({ ...newEvent, blindMode: e.target.value })}>
              <option value="DOUBLE_BLIND">{fa ? 'دوسوکور (Double-Blind)' : 'Double-Blind'}</option>
              <option value="SINGLE_BLIND">{fa ? 'یک‌سوکور (Single-Blind)' : 'Single-Blind'}</option>
              <option value="OPEN">{fa ? 'آشکار (Open)' : 'Open'}</option>
            </Select>
          </FormField>
          <FormField label={fa ? 'تجمیع نمرات' : 'Score Aggregation'}>
            <Select value={newEvent.scoringAggregation} onChange={(e) => setNewEvent({ ...newEvent, scoringAggregation: e.target.value })}>
              <option value="AVERAGE">{fa ? 'میانگین' : 'Average'}</option>
              <option value="MEDIAN">{fa ? 'میانه' : 'Median'}</option>
              <option value="LATEST_STAGE">{fa ? 'آخرین مرحله' : 'Latest Stage'}</option>
              <option value="EXCLUDE_OUTLIER">{fa ? 'حذف نمره پرت' : 'Exclude Outlier'}</option>
            </Select>
          </FormField>
          <FormField label={fa ? 'آستانه اختلاف نمره (دست سوم)' : 'Discrepancy Threshold'}>
            <Input type="number" min={1} max={100} value={newEvent.discrepancyThreshold} onChange={(e) => setNewEvent({ ...newEvent, discrepancyThreshold: Number(e.target.value) })} />
          </FormField>
        </div>
      </Modal>

      {/* Create / Edit Stage Modal */}
      <Modal
        open={stageModalOpen}
        onClose={() => setStageModalOpen(false)}
        title={editingStageId ? (fa ? 'ویرایش مرحله بررسی' : 'Edit Stage') : fa ? 'افزودن مرحله جدید' : 'Add Review Stage'}
        size="xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setStageModalOpen(false)}>{fa ? 'انصراف' : 'Cancel'}</Button>
            <Button size="sm" onClick={() => void saveStage()}>{fa ? 'ذخیره مرحله' : 'Save Stage'}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormField label={fa ? 'نام فارسی مرحله' : 'Stage Name (FA)'} required>
              <Input value={stageForm.nameFa} onChange={(e) => setStageForm({ ...stageForm, nameFa: e.target.value })} />
            </FormField>
            <FormField label={fa ? 'نام انگلیسی مرحله' : 'Stage Name (EN)'} required>
              <Input dir="ltr" value={stageForm.name} onChange={(e) => setStageForm({ ...stageForm, name: e.target.value })} />
            </FormField>
            <FormField label={fa ? 'ترتیب مرحله' : 'Order'}>
              <Input type="number" min={1} value={stageForm.order} onChange={(e) => setStageForm({ ...stageForm, order: Number(e.target.value) })} />
            </FormField>
            <FormField label={fa ? 'نوع مرحله' : 'Stage Kind'}>
              <Select
                value={stageForm.stageKind}
                onChange={(e) => {
                  const kind = e.target.value;
                  setStageForm((prev: any) => ({
                    ...prev,
                    stageKind: kind,
                    targetRoleCode: kind === 'TRANSLATION_SCREEN' ? 'TRANSLATOR' : prev.targetRoleCode,
                    canSeePreviousStages: kind === 'TIE_BREAKER' ? true : prev.canSeePreviousStages,
                  }));
                }}
              >
                <option value="TRANSLATION_SCREEN">{fa ? 'ترجمه / غربالگری' : 'Translation / Screen'}</option>
                <option value="HUMAN_REVIEW">{fa ? 'داوری انسانی' : 'Human Review'}</option>
                <option value="TIE_BREAKER">{fa ? 'داور سوم / حل اختلاف' : 'Tie-Breaker (3rd Pass)'}</option>
                <option value="FINAL_ADJUDICATION">{fa ? 'کمیته علمی / نهایی' : 'Final Adjudication'}</option>
              </Select>
            </FormField>
            <FormField label={fa ? 'نقش هدف' : 'Target Role'}>
              <Select value={stageForm.targetRoleCode} onChange={(e) => setStageForm({ ...stageForm, targetRoleCode: e.target.value })}>
                <option value="TRANSLATOR">{fa ? 'مترجم / ارزیاب اولیه' : 'TRANSLATOR'}</option>
                <option value="REVIEWER">{fa ? 'داور علمی' : 'REVIEWER'}</option>
                <option value="ASSOCIATE_EDITOR">{fa ? 'دبیر تخصصی' : 'ASSOCIATE_EDITOR'}</option>
              </Select>
            </FormField>
            <FormField label={fa ? 'شرط فعال‌سازی' : 'Trigger Condition'}>
              <Select
                value={stageForm.triggerCondition}
                onChange={(e) => {
                  const cond = e.target.value;
                  setStageForm((prev: any) => ({
                    ...prev,
                    triggerCondition: cond,
                    canSeePreviousStages: cond === 'ON_SCORE_DISCREPANCY' || cond === 'ON_RECOMMENDATION_CONFLICT' ? true : prev.canSeePreviousStages,
                  }));
                }}
              >
                <option value="ALWAYS">{fa ? 'همیشه فعال' : 'Always Active'}</option>
                <option value="AFTER_PREVIOUS_COMPLETE">{fa ? 'پس از تکمیل مرحله قبل' : 'After Previous Stage'}</option>
                <option value="ON_SCORE_DISCREPANCY">{fa ? 'اختلاف نمره (دست سوم)' : 'On Score Discrepancy'}</option>
                <option value="ON_RECOMMENDATION_CONFLICT">{fa ? 'تضاد پیشنهاد نهایی' : 'On Recommendation Conflict'}</option>
                <option value="ON_BORDERLINE_SCORE">{fa ? 'نمره در بازه مرزی' : 'On Borderline Score'}</option>
                <option value="MANUAL_BY_EDITOR">{fa ? 'فعال‌سازی دستی' : 'Manual by Editor'}</option>
              </Select>
            </FormField>

            {stageForm.allowAiInStage && events.find((e) => e.id === stageForm.eventId)?.aiPrecedence !== 'NO_AI' && (
              <FormField label={fa ? 'سیاست نمایش AI' : 'AI Reveal Policy'}>
                <Select value={stageForm.aiRevealPolicy} onChange={(e) => setStageForm({ ...stageForm, aiRevealPolicy: e.target.value })}>
                  <option value="SHOW_AFTER_HUMAN_CHECK">{fa ? 'نمایش پس از بررسی انسانی' : 'After Human Check'}</option>
                  <option value="ALWAYS_SHOW">{fa ? 'نمایش همیشگی' : 'Always Show'}</option>
                  <option value="NEVER_SHOW">{fa ? 'مخفی (کلاً نمایش نده)' : 'Never Show'}</option>
                </Select>
              </FormField>
            )}

            {stageForm.targetRoleCode !== 'TRANSLATOR' && (
              <FormField label={fa ? 'حداقل داور مورد نیاز' : 'Min Reviewers'}>
                <Input type="number" min={1} max={10} value={stageForm.minRequiredReviewers} onChange={(e) => setStageForm({ ...stageForm, minRequiredReviewers: Number(e.target.value) })} />
              </FormField>
            )}

            <FormField label={fa ? 'فیلدهای قابل نمایش در این مرحله' : 'Visible Article Fields'}>
              <PickerTrigger
                placeholder={fa ? 'انتخاب فیلدها...' : 'Select fields...'}
                label={
                  stageForm.visibleFields?.length
                    ? fa
                      ? `${stageForm.visibleFields.length} فیلد انتخاب شده`
                      : `${stageForm.visibleFields.length} fields`
                    : undefined
                }
                count={stageForm.visibleFields?.length || 0}
                onClick={() => setFieldsPickerOpen(true)}
              />
            </FormField>
          </div>

          {stageForm.triggerCondition === 'ON_SCORE_DISCREPANCY' && (
            <FormField label={fa ? 'آستانه اختلاف نمره برای فعال‌سازی دست سوم' : 'Discrepancy Threshold'}>
              <Input type="number" className="w-40" value={stageForm.discrepancyThreshold} onChange={(e) => setStageForm({ ...stageForm, discrepancyThreshold: Number(e.target.value) })} />
            </FormField>
          )}

          {stageForm.triggerCondition === 'ON_BORDERLINE_SCORE' && (
            <div className="grid grid-cols-2 gap-3 sm:w-80">
              <FormField label={fa ? 'حداقل نمره مرزی' : 'Borderline Min'}>
                <Input type="number" min={0} max={100} value={stageForm.borderlineMin} onChange={(e) => setStageForm({ ...stageForm, borderlineMin: Number(e.target.value) })} />
              </FormField>
              <FormField label={fa ? 'حداکثر نمره مرزی' : 'Borderline Max'}>
                <Input type="number" min={0} max={100} value={stageForm.borderlineMax} onChange={(e) => setStageForm({ ...stageForm, borderlineMax: Number(e.target.value) })} />
              </FormField>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Checkbox
              checked={stageForm.showAuthorIdentity}
              onChange={(e) => {
                const show = e.target.checked;
                setStageForm((prev: any) => ({
                  ...prev,
                  showAuthorIdentity: show,
                  visibleFields: show
                    ? Array.from(new Set([...(prev.visibleFields || []), 'authors']))
                    : (prev.visibleFields || []).filter((f: string) => f !== 'authors'),
                }));
              }}
              label={fa ? 'نمایش هویت نویسنده (مال کیه)' : 'Show Author Identity'}
            />
            {stageForm.targetRoleCode !== 'TRANSLATOR' && (
              <Checkbox checked={stageForm.blindBetweenReviewers} onChange={(e) => setStageForm({ ...stageForm, blindBetweenReviewers: e.target.checked })} label={fa ? 'مخفی بودن هم‌دوره‌ای‌ها از هم' : 'Blind Between Reviewers'} />
            )}
            <Checkbox checked={stageForm.canSeePreviousStages} onChange={(e) => setStageForm({ ...stageForm, canSeePreviousStages: e.target.checked })} label={fa ? 'مشاهده نتایج مراحل قبلی (مناسب دست سوم)' : 'See Previous Stages'} />
            {events.find((e) => e.id === stageForm.eventId)?.aiPrecedence !== 'NO_AI' && (
              <Checkbox checked={stageForm.allowAiInStage} onChange={(e) => setStageForm({ ...stageForm, allowAiInStage: e.target.checked })} label={fa ? 'فعال‌بودن AI در این مرحله' : 'Allow AI in Stage'} />
            )}
          </div>
        </div>
      </Modal>

      {/* ItemPickerModals */}
      <ItemPickerModal
        open={fieldsPickerOpen}
        onClose={() => setFieldsPickerOpen(false)}
        title={fa ? 'انتخاب فیلدهای قابل نمایش برای این مرحله' : 'Select Visible Article Fields'}
        description={fa ? 'مشخص کنید در این مرحله کدام بخش‌های مقاله برای مترجم یا داور قابل مشاهده باشد.' : 'Choose which manuscript fields are visible in this stage.'}
        items={fieldPickerItems}
        selectedIds={stageForm.visibleFields || []}
        onConfirm={(ids) => setStageForm({ ...stageForm, visibleFields: ids })}
        confirmLabel={fa ? 'تایید فیلدها' : 'Confirm Fields'}
        cancelLabel={fa ? 'انصراف' : 'Cancel'}
        selectAllLabel={fa ? 'انتخاب همه' : 'Select All'}
        clearLabel={fa ? 'پاک کردن' : 'Clear'}
        searchPlaceholder={fa ? 'جستجوی فیلد...' : 'Search fields...'}
      />

      <ItemPickerModal
        open={Boolean(articlePickerStageId)}
        onClose={() => setArticlePickerStageId(null)}
        title={fa ? 'انتخاب مقالات برای تخصیص به مرحله' : 'Select Articles for Stage'}
        items={articlePickerItems}
        selectedIds={articlePickerStageId ? stageAssignMap[articlePickerStageId]?.articleIds || [] : []}
        onConfirm={(ids) => {
          if (!articlePickerStageId) return;
          setStageAssignMap((p) => ({
            ...p,
            [articlePickerStageId]: { articleIds: ids, assigneeIds: p[articlePickerStageId]?.assigneeIds || [] },
          }));
        }}
        confirmLabel={fa ? 'تایید مقالات' : 'Confirm Articles'}
        cancelLabel={fa ? 'انصراف' : 'Cancel'}
        selectAllLabel={fa ? 'انتخاب همه' : 'Select All'}
        clearLabel={fa ? 'پاک کردن' : 'Clear'}
        searchPlaceholder={fa ? 'جستجو با کد رهگیری یا عنوان...' : 'Search code or title...'}
      />

      <ItemPickerModal
        open={Boolean(assigneePickerStageId)}
        onClose={() => setAssigneePickerStageId(null)}
        title={fa ? 'انتخاب مترجم / داور برای مرحله' : 'Select Translators / Reviewers'}
        items={assigneePickerItems}
        selectedIds={assigneePickerStageId ? stageAssignMap[assigneePickerStageId]?.assigneeIds || [] : []}
        onConfirm={(ids) => {
          if (!assigneePickerStageId) return;
          setStageAssignMap((p) => ({
            ...p,
            [assigneePickerStageId]: { articleIds: p[assigneePickerStageId]?.articleIds || [], assigneeIds: ids },
          }));
        }}
        confirmLabel={fa ? 'تایید افراد' : 'Confirm Assignees'}
        cancelLabel={fa ? 'انصراف' : 'Cancel'}
        selectAllLabel={fa ? 'انتخاب همه' : 'Select All'}
        clearLabel={fa ? 'پاک کردن' : 'Clear'}
        searchPlaceholder={fa ? 'جستجو با نام، ایمیل یا تخصص...' : 'Search name, email, discipline...'}
      />

      <ItemPickerModal
        open={Boolean(evalArticlePickerEventId)}
        onClose={() => setEvalArticlePickerEventId(null)}
        mode="single"
        title={fa ? 'انتخاب مقاله برای بررسی قوانین دست سوم' : 'Select Article to Evaluate Stage Rules'}
        items={articlePickerItems}
        selectedIds={[]}
        onConfirm={async (ids) => {
          if (!evalArticlePickerEventId || !ids[0]) return;
          const res = await apiFetch<any>(`/review-events/${evalArticlePickerEventId}/articles/${ids[0]}/evaluate-triggers`, {
            method: 'POST',
          });
          const triggered = (res.evaluatedStages || []).filter((s: any) => s.triggered);
          toast({
            tone: triggered.length ? 'warning' : 'info',
            title: triggered.length
              ? `${fa ? 'مراحل فعال‌شده:' : 'Triggered:'} ${triggered.map((t: any) => `${t.stageName} (${t.reason})`).join(' | ')}`
              : fa
                ? 'هیچ مرحله شرطی برای این مقاله فعال نشد'
                : 'No conditional stages triggered',
          });
          await load();
        }}
        confirmLabel={fa ? 'ارزیابی قوانین' : 'Evaluate Rules'}
        cancelLabel={fa ? 'انصراف' : 'Cancel'}
        searchPlaceholder={fa ? 'جستجوی مقاله...' : 'Search article...'}
      />
    </PageContainer>
  );
}
