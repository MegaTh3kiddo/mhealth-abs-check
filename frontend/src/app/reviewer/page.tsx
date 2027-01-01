'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  FileText,
  Lock,
  Maximize2,
  Minimize2,
  Save,
  ShieldAlert,
  Tag,
  UserCheck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { labelDecision } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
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
  ConfirmationDialog,
  EmptyState,
  FormField,
  Input,
  LoadingState,
  Modal,
  PageContainer,
  PageHeader,
  ProgressIndicator,
  RadioGroup,
  ScoreIndicator,
  Select,
  SplitWorkspace,
  StatusBadge,
  Textarea,
  useToast,
} from '@/design-system';

export default function ReviewerWorkspacePage() {
  const { activeTenantId, lang } = useAuth();
  const fa = lang === 'fa';
  const { toast } = useToast();

  const [ws, setWs] = useState<{ invitations: any[]; assignments: any[] }>({ invitations: [], assignments: [] });
  const [forms, setForms] = useState<any[]>([]);
  const [activeAssignment, setActiveAssignment] = useState<any>(null);
  const [selectedFormId, setSelectedFormId] = useState<string>('');
  const [articleDetail, setArticleDetail] = useState<any>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfZoom, setPdfZoom] = useState<number>(100);
  const [fullScreenDoc, setFullScreenDoc] = useState(false);
  const [questionSort, setQuestionSort] = useState<'order' | 'score'>('order');
  const [loading, setLoading] = useState(true);

  const [recommendation, setRecommendation] = useState('ACCEPT');
  const [isInScope, setIsInScope] = useState(true);
  const [outOfScopeReason, setOutOfScopeReason] = useState('');
  const [commentsForAuthor, setCommentsForAuthor] = useState('');
  const [confidentialComments, setConfidentialComments] = useState('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});
  const [naMap, setNaMap] = useState<Record<string, boolean>>({});
  const [declineTarget, setDeclineTarget] = useState<any>(null);
  const [declineReason, setDeclineReason] = useState('خارج از حوزه تخصصی من');
  const [declineNote, setDeclineNote] = useState('');
  const [acceptTarget, setAcceptTarget] = useState<any>(null);
  const [acceptDomain, setAcceptDomain] = useState<'MEDICAL' | 'ENGINEERING'>('MEDICAL');
  const [accepting, setAccepting] = useState(false);
  const [assignmentTab, setAssignmentTab] = useState<'active' | 'completed'>('active');

  const normalizeNumericText = (raw: string): string => {
    const map: Record<string, string> = {
      '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
      '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
      '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
      '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
      '٫': '.', '،': '.', ',': '.', '/': '.',
    };
    const converted = raw.replace(/[۰-۹٠-٩٫،,/]/g, (ch) => map[ch] ?? ch);
    const stripped = converted.replace(/[^0-9.]/g, '');
    const firstDot = stripped.indexOf('.');
    if (firstDot === -1) return stripped;
    return stripped.slice(0, firstDot + 1) + stripped.slice(firstDot + 1).replace(/\./g, '');
  };

  const MEDICAL_ORDER: Record<string, number> = {
    original: 1,
    interim_report: 2,
    meta_analysis: 3,
    systematic_review: 4,
    scoping_review: 5,
  };

  const orderedMedicalForms = useMemo(
    () =>
      forms
        .filter((f) => f.studyType !== 'engineering_ai')
        .sort((a, b) => (MEDICAL_ORDER[a.studyType || ''] ?? 99) - (MEDICAL_ORDER[b.studyType || ''] ?? 99)),
    [forms],
  );

  const engineeringForms = useMemo(
    () => forms.filter((f) => f.studyType === 'engineering_ai'),
    [forms],
  );

  const matchFormForArticleType = (
    articleType?: string | null,
    formList: any[] = forms,
    preferredDomain?: string | null,
  ) => {
    if (!formList.length) return undefined;
    const find = (terms: string[]) =>
      formList.find((f) => {
        const hay = `${f.name || ''} ${f.nameFa || ''} ${f.studyType || ''}`.toLowerCase();
        return terms.some((term) => hay.includes(term));
      });
    if (preferredDomain === 'ENGINEERING') {
      const eng = find(['engineering_ai', 'engineering', 'مهندسی']);
      if (eng) return eng;
    }
    const t = (articleType || '').toLowerCase();
    if (t.includes('فراتحلیل') || t.includes('متاآنالیز') || t.includes('meta-analysis') || t.includes('meta analysis')) {
      return find(['meta', 'فراتحلیل', 'متاآنالیز']);
    }
    if (t.includes('اتمام نرسیده') || t.includes('گزارش مقدماتی') || t.includes('گزارش پیشرفت') || t.includes('interim') || t.includes('preliminary')) {
      return find(['interim', 'preliminary', 'مقدماتی', 'پیشرفت']);
    }
    if (t.includes('حوزه') || t.includes('scoping')) {
      return find(['scoping', 'حوزه']);
    }
    if (t.includes('سیستماتیک') || t.includes('نظام') || t.includes('systematic')) {
      return find(['systematic', 'سیستماتیک', 'نظام']);
    }
    if (t.includes('اصیل') || t.includes('اریجینال') || t.includes('original') || t.includes('مداخله') || t.includes('مشاهده')) {
      return find(['original', 'اصیل', 'اریجینال']);
    }
    return formList.find((f) => f.isDefault) || formList[0];
  };
  const [coiReason, setCoiReason] = useState('');
  const [autosaveState, setAutosaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [hasUserEdited, setHasUserEdited] = useState(false);
  const openSeqRef = useRef(0);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!activeTenantId) return;
    setLoading(true);
    try {
      const [workspace, formList] = await Promise.all([
        apiFetch<any>('/reviews/my-workspace', { tenantId: activeTenantId }),
        apiFetch<any[]>('/reviews/forms', { tenantId: activeTenantId }),
      ]);
      setWs(workspace);
      setForms(formList);
      if (!selectedFormId && formList.length) {
        const def = formList.find((f) => f.isDefault) || formList[0];
        setSelectedFormId(def.id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [activeTenantId]);

  const activeForm = useMemo(
    () => forms.find((f) => f.id === selectedFormId) || forms[0],
    [forms, selectedFormId],
  );

  const isReadOnlyReview = Boolean(activeAssignment?.review && activeAssignment.review.isLocked !== false);
  const isReopenedReview = Boolean(activeAssignment?.review && activeAssignment.review.isLocked === false);

  const resetWorkspaceFormState = () => {
    setArticleDetail(null);
    setPdfPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setPdfZoom(100);
    setAutosaveState('idle');
    setHasUserEdited(false);
    setScores({});
    setScoreInputs({});
    setNaMap({});
    setIsInScope(true);
    setOutOfScopeReason('');
    setRecommendation('ACCEPT');
    setCommentsForAuthor('');
    setConfidentialComments('');
    setCoiReason('');
  };

  const closeWorkspace = () => {
    openSeqRef.current += 1;
    setWorkspaceReady(false);
    resetWorkspaceFormState();
    setActiveAssignment(null);
  };

  const openAssignment = async (assignment: any) => {
    // Prevent autosave or stale async fetches from leaking data across articles
    const seq = ++openSeqRef.current;
    setWorkspaceReady(false);
    resetWorkspaceFormState();
    setActiveAssignment(assignment);
    const [detail, draft] = await Promise.all([
      apiFetch<any>(`/articles/${assignment.round.article.id}`, { tenantId: activeTenantId }).catch(() => null),
      assignment.review && assignment.review.isLocked !== false
        ? Promise.resolve(null)
        : apiFetch<any>(`/reviews/assignments/${assignment.id}/draft`, { tenantId: activeTenantId }).catch(() => null),
    ]);
    if (openSeqRef.current !== seq) return;
    setArticleDetail(detail);
    const matched = matchFormForArticleType(
      detail?.articleType || assignment.round.article.articleType,
      forms,
      assignment.preferredChecklistDomain,
    );
    if (matched) setSelectedFormId(matched.id);
    const source = (assignment.review && assignment.review.isLocked !== false)
      ? assignment.review
      : (draft || assignment.review);
    if (source) {
      if (source.formId && forms.some((f) => f.id === source.formId)) setSelectedFormId(source.formId);
      setIsInScope(source.isInScope !== false);
      setOutOfScopeReason(source.outOfScopeReason || '');
      if (source.recommendation) setRecommendation(source.recommendation);
      if (source.commentsForAuthor) setCommentsForAuthor(source.commentsForAuthor);
      if (source.confidentialComments) setConfidentialComments(source.confidentialComments);
      const ans = source.answers || source.answersJson;
      if (Array.isArray(ans)) {
        const recovered: Record<string, number> = {};
        const recoveredInputs: Record<string, string> = {};
        const recoveredNa: Record<string, boolean> = {};
        for (const a of ans) {
          if (a.isNotApplicable || a.isNa) recoveredNa[a.questionId] = true;
          else if (typeof a.numericValue === 'number' && Number.isFinite(a.numericValue)) {
            recovered[a.questionId] = a.numericValue;
            recoveredInputs[a.questionId] = String(a.numericValue);
          }
        }
        setScores(recovered);
        setScoreInputs(recoveredInputs);
        setNaMap(recoveredNa);
      }
      if ((!assignment.review || assignment.review.isLocked === false) && draft) {
        toast({ tone: 'info', title: fa ? 'پیش‌نویس ذخیره‌شده بازیابی شد' : 'Recovered saved draft' });
      }
    }
    setHasUserEdited(false);
    setWorkspaceReady(true);
  };

  const liveStats = useMemo(() => {
    if (!activeForm) {
      return { raw: 0, max: 0, normalized: 0, answered: 0, total: 0, completionPct: 0, remainingRequired: 0 };
    }
    let raw = 0;
    let max = 0;
    let answered = 0;
    let remainingRequired = 0;
    for (const q of activeForm.questions || []) {
      const qMax = q.maxScore ?? activeForm.scaleMax;
      const isNa = Boolean(naMap[q.id]);
      const val = scores[q.id];
      const hasAnswer = isNa || (typeof val === 'number' && !Number.isNaN(val));
      if (!isNa) {
        max += qMax;
        if (typeof val === 'number' && !Number.isNaN(val)) {
          raw += val;
        }
      }
      if (hasAnswer) {
        answered++;
      } else if (q.isRequired !== false) {
        remainingRequired++;
      }
    }
    const total = (activeForm.questions || []).length;
    const normalized = max > 0 ? Math.round((raw / max) * 10000) / 100 : 0;
    const completionPct = total > 0 ? Math.round((answered / total) * 100) : 0;
    const commentRequired = recommendation !== 'ACCEPT';
    return {
      raw: Math.round(raw * 100) / 100,
      max,
      normalized,
      answered,
      total,
      completionPct,
      remainingRequired: remainingRequired + (commentRequired && !commentsForAuthor.trim() ? 1 : 0),
    };
  }, [activeForm, scores, naMap, commentsForAuthor, recommendation]);

  const buildAnswersPayload = () =>
    (activeForm?.questions || []).map((q: any) => ({
      questionId: q.id,
      numericValue: naMap[q.id] ? undefined : scores[q.id],
      isNotApplicable: Boolean(naMap[q.id]),
    }));

  const saveDraftNow = async (silent = false) => {
    if (!activeAssignment || !activeForm || isReadOnlyReview) return;
    if (silent && !workspaceReady) return;
    const seq = openSeqRef.current;
    const targetAssignmentId = activeAssignment.id;
    setAutosaveState('saving');
    try {
      await apiFetch(`/reviews/assignments/${targetAssignmentId}/draft`, {
        method: 'POST',
        body: JSON.stringify({
          formId: activeForm.id,
          recommendation: isInScope ? recommendation : 'REJECT',
          isInScope,
          outOfScopeReason: isInScope ? undefined : outOfScopeReason,
          commentsForAuthor,
          confidentialComments,
          answers: buildAnswersPayload(),
        }),
      });
      if (openSeqRef.current === seq) {
        setAutosaveState('saved');
      }
      if (!silent) toast({ tone: 'success', title: fa ? 'پیش‌نویس ذخیره شد' : 'Draft saved' });
    } catch {
      if (openSeqRef.current === seq) {
        setAutosaveState('idle');
      }
    }
  };

  useEffect(() => {
    if (!workspaceReady || !hasUserEdited || !activeAssignment || !activeForm || isReadOnlyReview) return;
    setAutosaveState('saving');
    const timer = setTimeout(() => {
      void saveDraftNow(true);
    }, 1000);
    return () => clearTimeout(timer);
  }, [workspaceReady, hasUserEdited, scores, naMap, isInScope, outOfScopeReason, recommendation, commentsForAuthor, confidentialComments, activeAssignment, activeForm]);

  const loadPdfPreview = async (fileId: string) => {
    const token = localStorage.getItem('pr_access_token');
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'}/articles/${activeAssignment.round.article.id}/files/${fileId}/preview`,
      { headers: { Authorization: `Bearer ${token}`, 'x-tenant-id': activeTenantId } },
    );
    const blob = await res.blob();
    setPdfPreviewUrl(URL.createObjectURL(blob));
  };

  const handleFinalSubmit = async () => {
    if (!activeAssignment || !activeForm) return;
    setSubmitting(true);
    try {
      await apiFetch(`/reviews/assignments/${activeAssignment.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          formId: activeForm.id,
          recommendation: isInScope ? recommendation : 'REJECT',
          isInScope,
          outOfScopeReason: isInScope ? undefined : outOfScopeReason.trim(),
          commentsForAuthor,
          confidentialComments,
          answers: isInScope ? buildAnswersPayload() : [],
        }),
      });
      setConfirmSubmitOpen(false);
      closeWorkspace();
      toast({
        tone: 'success',
        title: isInScope
          ? (fa ? 'فرم داوری با موفقیت ثبت و قفل شد' : 'Review submitted and locked')
          : (fa ? 'رد مقاله به‌دلیل عدم ارتباط با محور کنگره ثبت شد' : 'Out-of-scope rejection recorded'),
      });
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || (fa ? 'خطا در ثبت داوری' : 'Submission failed') });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState rows={6} />;

  const manuscriptPane = activeAssignment && (
    <Card className={`flex flex-col ${fullScreenDoc ? 'lg:h-[94dvh]' : 'lg:h-[calc(95dvh-3.75rem)]'}`}>
      <CardHeader className="shrink-0">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="ds-code rounded border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-primary">
              {activeAssignment.round.article.trackingCode}
            </span>
            {articleDetail?.articleType && <Badge tone="neutral">{articleDetail.articleType}</Badge>}
          </div>
          <CardTitle dir="auto" className="text-base">
            {articleDetail?.titleFa || activeAssignment.round.article.title}
          </CardTitle>
        </div>
        <Button size="xs" variant="outline" className="hidden shrink-0 lg:inline-flex" onClick={() => setFullScreenDoc(!fullScreenDoc)}>
          {fullScreenDoc ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          {fullScreenDoc ? (fa ? 'نمای دوپنجره‌ای' : 'Split View') : fa ? 'تمام‌صفحه' : 'Full Screen'}
        </Button>
      </CardHeader>

      <CardContent className="flex-1 space-y-4 overflow-y-auto">
        {articleDetail?.doubleBlindNotice && (
          <Alert tone="warning" title={fa ? 'داوری دوسوکور فعال است' : 'Double-Blind Review'}>
            {fa ? 'هویت نویسندگان جهت حفظ بی‌طرفی علمی مخفی شده است.' : articleDetail.doubleBlindNotice}
          </Alert>
        )}

        <div>
          <div className="mb-1.5 text-xs font-semibold text-muted-foreground">{fa ? 'چکیده ساختاریافته مقاله' : 'Structured Abstract'}</div>
          <div
            dir="auto"
            className="whitespace-pre-wrap rounded-md border border-border bg-surface-muted/30 p-3.5 text-sm leading-relaxed text-foreground"
          >
            {articleDetail?.abstract || activeAssignment.round.article.abstract}
          </div>
        </div>

        {/* Keywords visible to reviewer */}
        {(() => {
          const kws = (articleDetail?.keywords || activeAssignment.round.article.keywords || [])
            .map((k: any) => k?.keyword?.term || k?.term || k)
            .filter(Boolean);
          if (!kws.length) return null;
          return (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Tag className="h-3.5 w-3.5 text-primary" />
                <span>{fa ? 'کلیدواژه‌ها' : 'Keywords'}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {kws.map((kw: string, i: number) => (
                  <span
                    key={i}
                    className="inline-block max-w-full whitespace-normal break-words rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 text-start text-[11px] font-medium leading-snug text-primary"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          );
        })()}

        {articleDetail?.files?.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">{fa ? 'فایل‌های نسخه خطی' : 'Manuscript Files'}</span>
              {pdfPreviewUrl && (
                <div className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-xs">
                  <button
                    type="button"
                    aria-label={fa ? 'کوچک‌نمایی' : 'Zoom out'}
                    onClick={() => setPdfZoom((z) => Math.max(75, z - 25))}
                    className="rounded p-1 hover:bg-surface"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-10 text-center tabular-nums font-medium">{pdfZoom}%</span>
                  <button
                    type="button"
                    aria-label={fa ? 'بزرگ‌نمایی' : 'Zoom in'}
                    onClick={() => setPdfZoom((z) => Math.min(175, z + 25))}
                    className="rounded p-1 hover:bg-surface"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {articleDetail.files.map((f: any) => (
                <Button key={f.id} size="xs" variant="secondary" onClick={() => void loadPdfPreview(f.id)}>
                  <Eye className="h-3.5 w-3.5" />
                  {f.title ? `${f.title} (${f.originalName})` : f.originalName}
                </Button>
              ))}
            </div>
          </div>
        )}

        {pdfPreviewUrl && (
          <div className="overflow-auto rounded-md border border-border bg-surface-muted/40">
            <iframe
              src={pdfPreviewUrl}
              style={{ width: `${pdfZoom}%`, minWidth: '100%' }}
              className="h-[440px] border-0"
              title="Manuscript Preview"
            />
          </div>
        )}

        {/* Tie-Breaker / 3rd Reviewer Role & Authorized Prior Context */}
        {((activeAssignment.assignmentRole && activeAssignment.assignmentRole !== 'PRIMARY') || activeAssignment.assignmentNote) && (
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
              <Badge tone="info">
                {activeAssignment.assignmentRole === 'TIE_BREAKER'
                  ? fa ? 'داور حل اختلاف (Tie-Breaker)' : 'Tie-Breaker Reviewer'
                  : fa ? 'داور سوم (Third Reviewer)' : 'Third Reviewer'}
              </Badge>
            </div>
            {activeAssignment.assignmentNote && (
              <p className="text-muted-foreground leading-relaxed">{activeAssignment.assignmentNote}</p>
            )}
          </div>
        )}

        {activeAssignment.canSeeAiResults && activeAssignment.priorAiEvaluation && (
          <details className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3 text-xs">
            <summary className="cursor-pointer font-semibold text-foreground">
              {fa
                ? `نتیجه ارزیابی هوش مصنوعی (مجاز توسط دبیر) — ${activeAssignment.priorAiEvaluation.percentage}% (${activeAssignment.priorAiEvaluation.rawScore}/${activeAssignment.priorAiEvaluation.ceilingScore})`
                : `Authorized AI Evaluation — ${activeAssignment.priorAiEvaluation.percentage}% (${activeAssignment.priorAiEvaluation.rawScore}/${activeAssignment.priorAiEvaluation.ceilingScore})`}
            </summary>
            <div className="mt-2.5 space-y-2 border-t border-blue-500/20 pt-2.5">
              {activeAssignment.priorAiEvaluation.studyTypeCheck?.matches_declared === false && (
                <div className="rounded border border-amber-500/50 bg-amber-500/15 p-2 text-amber-900 dark:text-amber-200">
                  <strong>{fa ? 'هشدار عدم تطابق نوع مطالعه: ' : 'Study Type Mismatch: '}</strong>
                  {activeAssignment.priorAiEvaluation.studyTypeCheck.mismatch_reason ||
                    activeAssignment.priorAiEvaluation.studyTypeCheck.detected_study_type_label_fa}
                </div>
              )}
              {activeAssignment.priorAiEvaluation.summaryJson?.strengths?.length > 0 && (
                <div>
                  <strong className="text-emerald-700 dark:text-emerald-400">{fa ? 'نقاط قوت (AI): ' : 'Strengths: '}</strong>
                  <span>{activeAssignment.priorAiEvaluation.summaryJson.strengths.join(' • ')}</span>
                </div>
              )}
              {activeAssignment.priorAiEvaluation.summaryJson?.weaknesses?.length > 0 && (
                <div>
                  <strong className="text-rose-700 dark:text-rose-400">{fa ? 'نقاط ضعف (AI): ' : 'Weaknesses: '}</strong>
                  <span>{activeAssignment.priorAiEvaluation.summaryJson.weaknesses.join(' • ')}</span>
                </div>
              )}
            </div>
          </details>
        )}

        {activeAssignment.canSeePriorHumanReviews && (activeAssignment.priorHumanReviews || []).length > 0 && (
          <details className="rounded-lg border border-teal-500/30 bg-teal-500/5 p-3 text-xs">
            <summary className="cursor-pointer font-semibold text-foreground">
              {fa
                ? `نظرات و نمرات داوران انسانی قبلی (ناشناس — ${activeAssignment.priorHumanReviews.length} داور)`
                : `Prior Human Reviews (Anonymized — ${activeAssignment.priorHumanReviews.length})`}
            </summary>
            <div className="mt-2.5 space-y-2.5 border-t border-teal-500/20 pt-2.5">
              {activeAssignment.priorHumanReviews.map((pr: any, idx: number) => (
                <div key={idx} className="rounded-md border border-border bg-card p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{pr.anonymousLabel}</span>
                    <div className="flex items-center gap-1.5">
                      {pr.isInScope === false ? (
                        <Badge tone="danger">{fa ? 'رد (عدم ارتباط با محور)' : 'Out of Scope'}</Badge>
                      ) : (
                        <Badge tone="info">{pr.normalizedScore ?? '—'}%</Badge>
                      )}
                      <Badge tone="neutral">{labelDecision(pr.recommendation, lang)}</Badge>
                    </div>
                  </div>
                  {pr.commentsForAuthor && (
                    <p className="text-muted-foreground">
                      <strong>{fa ? 'نظر برای نویسنده: ' : 'For Author: '}</strong>
                      {pr.commentsForAuthor}
                    </p>
                  )}
                  {pr.confidentialComments && (
                    <p className="text-muted-foreground">
                      <strong>{fa ? 'نظر محرمانه برای دبیر: ' : 'Confidential: '}</strong>
                      {pr.confidentialComments}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </details>
        )}

        <div className="border-t border-border pt-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <ShieldAlert className="h-3.5 w-3.5 text-warning" />
            <span>{fa ? 'اعلام تعارض منافع (COI)' : 'Declare Conflict of Interest'}</span>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder={fa ? 'در صورت وجود تعارض منافع دلیل را بنویسید...' : 'Reason for conflict of interest...'}
              value={coiReason}
              onChange={(e) => setCoiReason(e.target.value)}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={!coiReason.trim()}
              onClick={async () => {
                await apiFetch(`/reviews/articles/${activeAssignment.round.article.id}/coi`, {
                  method: 'POST',
                  body: JSON.stringify({ declared: true, reason: coiReason }),
                });
                toast({ tone: 'warning', title: fa ? 'تعارض منافع ثبت شد' : 'COI declared' });
                setCoiReason('');
              }}
            >
              {fa ? 'ثبت تعارض' : 'Declare'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const evaluationPane = activeAssignment && activeForm && (
    <Card className="flex flex-col lg:h-[calc(95dvh-3.75rem)]">
      <CardHeader className="shrink-0">
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="sm:w-80"
              disabled={isReadOnlyReview}
              value={selectedFormId}
              onChange={(e) => {
                setHasUserEdited(true);
                setSelectedFormId(e.target.value);
              }}
            >
              {orderedMedicalForms.length > 0 && (
                <optgroup label={fa ? 'چک‌لیست‌های حوزه پزشکی' : 'Medical Domain Checklists'}>
                  {orderedMedicalForms.map((f) => (
                    <option key={f.id} value={f.id}>{fa ? f.nameFa || f.name : f.name}</option>
                  ))}
                </optgroup>
              )}
              {engineeringForms.length > 0 && (
                <optgroup label={fa ? 'چک‌لیست حوزه مهندسی و هوش مصنوعی' : 'Engineering & AI Checklists'}>
                  {engineeringForms.map((f) => (
                    <option key={f.id} value={f.id}>{fa ? f.nameFa || f.name : f.name}</option>
                  ))}
                </optgroup>
              )}
            </Select>
            <Select
              aria-label={fa ? 'مرتب‌سازی معیارها' : 'Sort criteria'}
              className="w-44 text-xs"
              value={questionSort}
              onChange={(e) => setQuestionSort(e.target.value as 'order' | 'score')}
            >
              <option value="order">{fa ? 'ترتیب شماره‌ای (۱، ۲، ۳...)' : 'Numeric Order (1, 2, 3...)'}</option>
              <option value="score">{fa ? 'بر اساس بیشترین امتیاز' : 'By Highest Max Score'}</option>
            </Select>
          </div>
          <ScoreIndicator
            raw={liveStats.raw}
            max={liveStats.max}
            normalized={liveStats.normalized}
            rawLabel={fa ? 'نمره خام' : 'Raw'}
            normLabel={fa ? 'نرمال' : 'Norm'}
          />
        </div>
        <div className="w-full pt-1">
          <ProgressIndicator
            value={liveStats.answered}
            max={Math.max(1, liveStats.total)}
            label={fa ? `معیارهای تکمیل‌شده (${liveStats.answered} از ${liveStats.total})` : `Criteria answered (${liveStats.answered}/${liveStats.total})`}
          />
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-5 overflow-y-auto">
        {isReopenedReview && (
          <Alert tone="warning" title={fa ? 'این داوری توسط دبیر جهت اصلاح بازگشایی شده است' : 'Review Reopened for Editing'}>
            {activeAssignment.review?.reopenedReason
              ? (fa ? `دلیل بازگشایی: ${activeAssignment.review.reopenedReason} — پس از اصلاح، دکمه «ثبت مجدد و قفل نهایی» را بزنید.` : `Reason: ${activeAssignment.review.reopenedReason}`)
              : (fa ? 'می‌توانید حوزه، نمرات و توضیحات را اصلاح کرده و مجدداً ثبت نمایید.' : 'You may edit and resubmit this review.')}
          </Alert>
        )}
        {/* Step 0: Congress Scope / Relevance Check */}
        <div className={`rounded-lg border p-3.5 space-y-3 ${isInScope ? 'border-border bg-surface-muted/30' : 'border-rose-400/70 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30'}`}>
          <div className="space-y-1">
            <div className="text-sm font-bold text-foreground">
              {fa ? 'گام اول: آیا این مقاله با محور کنگره ارتباط دارد؟' : 'Step 1: Is this manuscript relevant to the conference scope?'}
            </div>
            <p className="text-xs text-muted-foreground">
              {fa
                ? 'در صورت عدم ارتباط با محورهای علمی کنگره، بدون نیاز به نمره‌دهی می‌توانید رد مقاله به‌دلیل عدم ارتباط را ثبت کنید.'
                : 'If out of scope, you can directly record an out-of-scope rejection without scoring the rubric.'}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={isReadOnlyReview}
              onClick={() => {
                setHasUserEdited(true);
                setIsInScope(true);
              }}
              className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors text-start ${
                isInScope
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'border-border bg-surface text-muted-foreground hover:bg-surface-muted'
              }`}
            >
              {fa ? '✓ بله، مرتبط با محور کنگره است (ادامه داوری)' : '✓ Yes, relevant (proceed to scoring)'}
            </button>
            <button
              type="button"
              disabled={isReadOnlyReview}
              onClick={() => {
                setHasUserEdited(true);
                setIsInScope(false);
                setRecommendation('REJECT');
              }}
              className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors text-start ${
                !isInScope
                  ? 'border-rose-500 bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                  : 'border-border bg-surface text-muted-foreground hover:bg-surface-muted'
              }`}
            >
              {fa ? '✕ خیر، خارج از محور کنگره است (رد مقاله)' : '✕ No, out of conference scope (reject)'}
            </button>
          </div>
          {!isInScope && (
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {[
                  fa ? 'موضوع مقاله خارج از حوزه سلامت همراه / دیجیتال است' : 'Outside mHealth / digital health domain',
                  fa ? 'مقاله با هیچ‌یک از محورهای اعلام‌شده کنگره همخوانی ندارد' : 'Does not match any conference track',
                  fa ? 'ماهیت یا قالب پژوهش خارج از اهداف همایش است' : 'Study format outside conference objectives',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={isReadOnlyReview}
                    onClick={() => {
                      setHasUserEdited(true);
                      setOutOfScopeReason(preset);
                    }}
                    className="rounded-full border border-rose-300 bg-surface px-2.5 py-0.5 text-[11px] text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:text-rose-200"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <FormField label={fa ? 'دلیل عدم ارتباط با محور کنگره (الزامی)' : 'Out-of-scope reason (required)'} required>
                <Textarea
                  rows={3}
                  disabled={isReadOnlyReview}
                  value={outOfScopeReason}
                  onChange={(e) => {
                    setHasUserEdited(true);
                    setOutOfScopeReason(e.target.value);
                  }}
                  placeholder={fa ? 'به‌طور مشخص توضیح دهید چرا این مقاله با محور کنگره ارتباط ندارد...' : 'Explain why this paper is out of scope...'}
                />
              </FormField>
            </div>
          )}
        </div>

        {isInScope && (
        <div className="divide-y divide-border/70">
          {[...(activeForm.questions || [])]
            .sort((a: any, b: any) =>
              questionSort === 'score'
                ? Number(b.maxScore ?? activeForm.scaleMax) - Number(a.maxScore ?? activeForm.scaleMax) || Number(a.order) - Number(b.order)
                : Number(a.order) - Number(b.order),
            )
            .map((q: any) => {
            const qMax = q.maxScore ?? activeForm.scaleMax;
            const isNa = Boolean(naMap[q.id]);
            const isRequired = q.isRequired !== false;
            return (
              <div key={q.id} className="space-y-2 py-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
                      <span>
                        {q.order}. {fa ? q.labelFa || q.label : q.label}
                      </span>
                      {isRequired ? (
                        <Badge tone="primary">{fa ? 'الزامی' : 'Required'}</Badge>
                      ) : (
                        <Badge tone="neutral">{fa ? 'اختیاری' : 'Optional'}</Badge>
                      )}
                    </div>
                    {(q.descriptionFa || q.description) && (
                      <p className="mt-0.5 text-xs text-muted-foreground">{fa ? q.descriptionFa || q.description : q.description}</p>
                    )}
                    <div className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                      {fa ? `سقف امتیاز: ${qMax}` : `Max score: ${qMax}`}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-2">
                      <Input
                        type="text"
                        inputMode="decimal"
                        dir="ltr"
                        disabled={isNa || isReadOnlyReview}
                        className="w-24 text-center tabular-nums"
                        value={isNa ? '' : (scoreInputs[q.id] ?? (typeof scores[q.id] === 'number' ? String(scores[q.id]) : ''))}
                        placeholder={`0–${qMax}`}
                        onChange={(e) => {
                          setHasUserEdited(true);
                          const normalized = normalizeNumericText(e.target.value);
                          setScoreInputs((prev) => ({ ...prev, [q.id]: normalized }));
                          if (normalized === '' || normalized === '.') {
                            setScores((prev) => {
                              const copy = { ...prev };
                              delete copy[q.id];
                              return copy;
                            });
                            return;
                          }
                          const parsed = Number.parseFloat(normalized);
                          if (Number.isFinite(parsed)) {
                            const clamped = Math.min(qMax, Math.max(0, parsed));
                            setScores((prev) => ({ ...prev, [q.id]: clamped }));
                          }
                        }}
                        onBlur={() => {
                          const raw = scoreInputs[q.id];
                          if (!raw || raw === '.') {
                            setScoreInputs((prev) => {
                              const copy = { ...prev };
                              delete copy[q.id];
                              return copy;
                            });
                            return;
                          }
                          const parsed = Number.parseFloat(raw);
                          if (!Number.isFinite(parsed)) {
                            setScoreInputs((prev) => {
                              const copy = { ...prev };
                              delete copy[q.id];
                              return copy;
                            });
                            setScores((prev) => {
                              const copy = { ...prev };
                              delete copy[q.id];
                              return copy;
                            });
                            return;
                          }
                          const clamped = Math.min(qMax, Math.max(0, parsed));
                          setScores((prev) => ({ ...prev, [q.id]: clamped }));
                          setScoreInputs((prev) => ({ ...prev, [q.id]: String(clamped) }));
                        }}
                      />
                      {!isRequired && (
                        <Button
                          size="xs"
                          disabled={isReadOnlyReview}
                          variant={isNa ? 'primary' : 'outline'}
                          onClick={() => {
                            setHasUserEdited(true);
                            setNaMap((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
                          }}
                        >
                          N/A
                        </Button>
                      )}
                    </div>
                    {!isNa && scoreInputs[q.id] && Number.parseFloat(scoreInputs[q.id]) > qMax && (
                      <span className="text-[10px] font-medium text-rose-600">
                        {fa ? `سقف مجاز ${qMax} است (اصلاح خودکار)` : `Max is ${qMax}`}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}

        {isInScope && (
        <FormField label={fa ? 'پیشنهاد نهایی داور' : 'Final Recommendation'} required>
          <RadioGroup
            name="recommendation"
            columns={2}
            value={recommendation}
            onChange={(val) => {
              setHasUserEdited(true);
              setRecommendation(val);
            }}
            options={[
              { value: 'ACCEPT', label: labelDecision('ACCEPT', lang), disabled: isReadOnlyReview },
              { value: 'MINOR_REVISION', label: labelDecision('MINOR_REVISION', lang), disabled: isReadOnlyReview },
              { value: 'MAJOR_REVISION', label: labelDecision('MAJOR_REVISION', lang), disabled: isReadOnlyReview },
              { value: 'REJECT', label: labelDecision('REJECT', lang), disabled: isReadOnlyReview },
            ]}
          />
        </FormField>
        )}

        <FormField
          label={
            !isInScope
              ? fa ? 'توضیح تکمیلی برای نویسنده (اختیاری)' : 'Additional note for author (optional)'
              : recommendation === 'ACCEPT'
                ? fa ? 'نظرات قابل مشاهده برای نویسنده (اختیاری در صورت پذیرش)' : 'Comments for Author (optional when accepting)'
                : fa ? 'نظرات قابل مشاهده برای نویسنده' : 'Comments for Author'
          }
          required={isInScope && recommendation !== 'ACCEPT'}
        >
          <Textarea
            rows={4}
            disabled={isReadOnlyReview}
            placeholder={fa ? 'نقاط قوت، نقاط ضعف و پیشنهادهای اصلاحی سازنده...' : 'Constructive feedback for authors...'}
            value={commentsForAuthor}
            onChange={(e) => {
              setHasUserEdited(true);
              setCommentsForAuthor(e.target.value);
            }}
          />
        </FormField>

        <FormField label={fa ? 'نظرات محرمانه برای دبیر علمی' : 'Confidential Comments for Editor'}>
          <Textarea
            rows={3}
            disabled={isReadOnlyReview}
            placeholder={fa ? 'این بخش فقط برای دبیر و کمیته علمی قابل مشاهده است...' : 'Visible only to editorial team...'}
            value={confidentialComments}
            onChange={(e) => {
              setHasUserEdited(true);
              setConfidentialComments(e.target.value);
            }}
          />
        </FormField>
      </CardContent>
    </Card>
  );

  return (
    <PageContainer size="full" className="space-y-4">
      <PageHeader
        title={fa ? 'میز کار تخصصی داور' : 'Reviewer Workspace'}
        description={
          fa
            ? 'مطالعه متمرکز نسخه خطی، ارزیابی معیارهای علمی و ذخیره خودکار پیش‌نویس'
            : 'Side-by-side manuscript inspection and structured peer-review evaluation.'
        }
        actions={
          activeAssignment ? (
            <Button
              size="sm"
              variant="outline"
              onClick={closeWorkspace}
            >
              {fa ? 'بازگشت به صف داوری' : 'Back to Queue'}
            </Button>
          ) : undefined
        }
      />

      {!activeAssignment && (
        <div className="space-y-4">
          {/* Simple 3-step guidance strip so reviewers immediately know what to do */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-primary/25 bg-primary/5 p-3.5 text-xs sm:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">۱</span>
              <div>
                <div className="font-bold text-foreground">{fa ? 'بررسی چکیده و پاسخ به دعوت' : '1. Preview & Respond'}</div>
                <p className="mt-0.5 text-muted-foreground">{fa ? 'چکیده و کلیدواژه‌های دعوت‌نامه را بخوانید و «قبول» یا «عدم پذیرش» بزنید.' : 'Read abstract & keywords, then accept or decline.'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">۲</span>
              <div>
                <div className="font-bold text-foreground">{fa ? 'شروع داوری و تکمیل چک‌لیست' : '2. Evaluate Rubric'}</div>
                <p className="mt-0.5 text-muted-foreground">{fa ? 'روی «شروع / تکمیل داوری» بزنید؛ چک‌لیست مرتبط به‌طور خودکار باز و ذخیره می‌شود.' : 'Open the accepted article; the matching checklist auto-loads.'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">۳</span>
              <div>
                <div className="font-bold text-foreground">{fa ? 'ثبت نهایی نظر و نمره' : '3. Submit & Lock'}</div>
                <p className="mt-0.5 text-muted-foreground">{fa ? 'پیشنهاد نهایی را انتخاب و ثبت کنید (در صورت پذیرش، نظر نویسنده اختیاری است).' : 'Choose recommendation & submit (comments optional on accept).'}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {(() => {
            const visibleInvitations = ws.invitations.filter((inv) => inv.status !== 'ACCEPTED');
            const acceptedInvitations = ws.invitations.filter((inv) => inv.status === 'ACCEPTED');
            return (
          <Card>
            <CardHeader>
              <CardTitle>{fa ? 'دعوت‌نامه‌های داوری' : 'Review Invitations'}</CardTitle>
              <Badge tone="info" className="tabular-nums">{visibleInvitations.length}</Badge>
            </CardHeader>
            <CardContent className="divide-y divide-border/70 p-0">
              {visibleInvitations.map((inv) => {
                const invKws = (inv.round.article.keywords || [])
                  .map((k: any) => k?.keyword?.term || k?.term || k)
                  .filter(Boolean);
                return (
                  <div key={inv.id} className="space-y-2.5 px-5 py-4 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div dir="auto" className="text-sm font-medium text-foreground">
                          {fa ? inv.round.article.titleFa || inv.round.article.title : inv.round.article.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-muted-foreground">
                          <span className="ds-code">{inv.round.article.trackingCode}</span>
                          {inv.round.article.articleType && <Badge tone="neutral">{inv.round.article.articleType}</Badge>}
                          <span>• {fa ? 'مهلت:' : 'Due:'} {formatDate(inv.dueDate, lang)}</span>
                        </div>
                      </div>
                      <StatusBadge
                        status={inv.status}
                        label={
                          fa
                            ? inv.status === 'ACCEPTED'
                              ? 'پذیرفته‌شده برای داوری'
                              : inv.status === 'DECLINED'
                                ? 'عدم پذیرش'
                                : 'در انتظار پاسخ'
                            : inv.status
                        }
                      />
                    </div>
                    {inv.round.article.abstract && (
                      <details className="group overflow-hidden rounded-lg border border-border bg-surface shadow-2xs transition-colors open:border-primary/40">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 bg-surface-muted/40 px-3.5 py-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted/70">
                          <span className="flex items-center gap-2 text-primary">
                            <FileText className="h-3.5 w-3.5 shrink-0" />
                            <span>{fa ? 'مشاهده چکیده و کلیدواژه‌ها پیش از تصمیم‌گیری' : 'Preview abstract & keywords before responding'}</span>
                          </span>
                          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                        </summary>
                        <div className="space-y-3 border-t border-border/70 p-3.5">
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold text-muted-foreground">
                              {fa ? 'متن چکیده مقاله' : 'Abstract'}
                            </div>
                            <div
                              dir="auto"
                              className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-md border border-border/60 bg-surface-muted/25 p-3 text-xs leading-relaxed text-foreground"
                            >
                              {inv.round.article.abstract}
                            </div>
                          </div>
                          {invKws.length > 0 && (
                            <div className="space-y-1.5 border-t border-border/60 pt-2.5">
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                                <Tag className="h-3 w-3 text-primary" />
                                <span>{fa ? 'کلیدواژه‌ها' : 'Keywords'}</span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {invKws.map((kw: string, i: number) => (
                                  <span
                                    key={i}
                                    className="inline-block max-w-full whitespace-normal break-words rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-start text-[11px] font-medium leading-snug text-primary"
                                  >
                                    {kw}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </details>
                    )}
                    {inv.status === 'PENDING' && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <Button
                          size="sm"
                          onClick={() => {
                            setAcceptTarget(inv);
                            setAcceptDomain('MEDICAL');
                          }}
                        >
                          {fa ? 'قبول داوری' : 'Accept Review'}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => {
                            setDeclineTarget(inv);
                            setDeclineReason('خارج از حوزه تخصصی من');
                            setDeclineNote('');
                          }}
                        >
                          {fa ? 'عدم پذیرش برای داوری' : 'Decline Review'}
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
              {!visibleInvitations.length && (
                <div className="p-6">
                  <EmptyState title={fa ? 'دعوت‌نامه‌ای در انتظار پاسخ وجود ندارد' : 'No pending invitations'} />
                </div>
              )}
              {acceptedInvitations.length > 0 && (
                <div className="px-5 py-3 text-[11px] text-muted-foreground">
                  {fa
                    ? `${acceptedInvitations.length} دعوت‌نامه پذیرفته‌شده به فهرست مقالات پذیرش‌شده منتقل شده است.`
                    : `${acceptedInvitations.length} accepted invitation(s) moved to Accepted Articles.`}
                </div>
              )}
            </CardContent>
          </Card>
            );
          })()}

          {(() => {
            const activeAssigns = ws.assignments.filter((a) => !a.review || a.review.isLocked === false);
            const completedAssigns = ws.assignments.filter((a) => Boolean(a.review && a.review.isLocked !== false));
            const shownAssigns = assignmentTab === 'active' ? activeAssigns : completedAssigns;
            return (
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <CardTitle>{fa ? 'مقالات پذیرش‌شده برای داوری' : 'Accepted Articles for Review'}</CardTitle>
                <Badge tone="primary" className="tabular-nums">{activeAssigns.length}</Badge>
              </div>
              <div className="inline-flex rounded-md border border-border bg-surface-muted/40 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAssignmentTab('active')}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    assignmentTab === 'active' ? 'bg-surface text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {fa ? `در انتظار داوری (${activeAssigns.length})` : `Pending (${activeAssigns.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setAssignmentTab('completed')}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    assignmentTab === 'completed' ? 'bg-surface text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {fa ? `تکمیل‌شده (${completedAssigns.length})` : `Completed (${completedAssigns.length})`}
                </button>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-border/70 p-0">
              {shownAssigns.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <div dir="auto" className="line-clamp-2 break-words text-sm font-medium text-foreground">
                      {fa ? a.round.article.titleFa || a.round.article.title : a.round.article.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-muted-foreground">
                      <span className="ds-code">{a.round.article.trackingCode}</span>
                      {a.preferredChecklistDomain && (
                        <Badge tone="neutral">
                          {a.preferredChecklistDomain === 'ENGINEERING'
                            ? (fa ? 'چک‌لیست مهندسی و AI' : 'Engineering & AI')
                            : (fa ? 'چک‌لیست پزشکی' : 'Medical')}
                        </Badge>
                      )}
                    </div>
                  </div>
                  {a.review && a.review.isLocked !== false ? (
                    <div className="flex items-center gap-2">
                      {a.review.isInScope === false ? (
                        <Badge tone="danger" dot>
                          <Lock className="h-3 w-3" />
                          {fa ? 'ردشده (عدم ارتباط با محور)' : 'Out of Scope'}
                        </Badge>
                      ) : (
                        <Badge tone="success" dot>
                          <Lock className="h-3 w-3" />
                          {fa ? 'ثبت و قفل‌شده' : 'Locked'} (<span dir="ltr" className="inline-block">{a.review.rawScore ?? a.review.weightedScore} | {a.review.normalizedScore ?? '-'}%</span>)
                        </Badge>
                      )}
                      <Button size="xs" variant="outline" onClick={() => void openAssignment(a)}>
                        <Eye className="h-3.5 w-3.5" />
                        {fa ? 'مشاهده' : 'View'}
                      </Button>
                    </div>
                  ) : a.review && a.review.isLocked === false ? (
                    <div className="flex items-center gap-2">
                      <Badge tone="warning" dot>
                        {fa ? 'بازگشایی‌شده جهت اصلاح' : 'Reopened'}
                      </Badge>
                      <Button size="sm" onClick={() => void openAssignment(a)}>
                        <UserCheck className="h-3.5 w-3.5" />
                        {fa ? 'اصلاح و ثبت مجدد' : 'Edit & Resubmit'}
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" onClick={() => void openAssignment(a)}>
                      <UserCheck className="h-3.5 w-3.5" />
                      {fa ? 'شروع / تکمیل داوری' : 'Open Workspace'}
                    </Button>
                  )}
                </div>
              ))}
              {!shownAssigns.length && (
                <div className="p-6">
                  <EmptyState
                    title={
                      assignmentTab === 'active'
                        ? (fa ? 'مقاله‌ای در انتظار تکمیل داوری نیست' : 'No pending accepted reviews')
                        : (fa ? 'هنوز داوری تکمیل‌شده‌ای ثبت نشده است' : 'No completed reviews yet')
                    }
                  />
                </div>
              )}
            </CardContent>
          </Card>
            );
          })()}
          </div>
        </div>
      )}

      {activeAssignment && activeForm && (
        <div key={activeAssignment.id} className="space-y-4">
          {fullScreenDoc ? (
            manuscriptPane
          ) : (
            <SplitWorkspace
              primaryTitle={fa ? 'نسخه خطی مقاله' : 'Manuscript'}
              secondaryTitle={fa ? 'فرم ارزیابی' : 'Evaluation'}
              primary={manuscriptPane}
              secondary={evaluationPane}
            />
          )}

          {/* Persistent Evaluation Summary Bar */}
          <div className="sticky bottom-3 z-sticky flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-elevated/95 px-4 py-3 shadow-md backdrop-blur-sm">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              {isInScope ? (
                <>
                  <div>
                    <span className="text-muted-foreground">{fa ? 'امتیاز خام:' : 'Raw:'} </span>
                    <strong dir="ltr" className="inline-block tabular-nums text-foreground">{liveStats.raw} / {liveStats.max}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">{fa ? 'نرمال:' : 'Normalized:'} </span>
                    <strong className="tabular-nums text-primary">{liveStats.normalized}%</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">{fa ? 'پیشرفت:' : 'Progress:'} </span>
                    <strong className="tabular-nums text-foreground">{liveStats.completionPct}%</strong>
                  </div>
                  <Badge tone={liveStats.remainingRequired === 0 ? 'success' : 'warning'} className="tabular-nums">
                    {liveStats.remainingRequired === 0
                      ? (fa ? 'آماده ثبت نهایی' : 'Ready to submit')
                      : (fa ? `${liveStats.remainingRequired} مورد الزامی باقی‌مانده` : `${liveStats.remainingRequired} required left`)}
                  </Badge>
                </>
              ) : (
                <Badge tone="danger" dot>
                  {fa ? 'حالت رد به‌دلیل عدم ارتباط با محور کنگره (بدون نمره‌دهی)' : 'Out-of-scope rejection (no numeric scoring)'}
                </Badge>
              )}
              {activeAssignment.dueDate && (
                <span className="hidden items-center gap-1 text-muted-foreground sm:inline-flex">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDate(activeAssignment.dueDate, lang)}
                </span>
              )}
              <span className="text-muted-foreground">
                {autosaveState === 'saving'
                  ? fa ? 'در حال ذخیره...' : 'Saving...'
                  : autosaveState === 'saved'
                    ? fa ? 'ذخیره شد' : 'Saved'
                    : ''}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {isReadOnlyReview ? (
                <Badge tone="success" dot>
                  <Lock className="h-3 w-3" />
                  {fa ? 'ثبت و قفل‌شده (فقط خواندنی)' : 'Submitted & Locked'}
                </Badge>
              ) : (
                <>
                  <Button size="sm" variant="outline" onClick={() => void saveDraftNow(false)}>
                    <Save className="h-3.5 w-3.5" />
                    {fa ? 'ذخیره پیش‌نویس' : 'Save Draft'}
                  </Button>
                  <Button
                    size="sm"
                    variant={isInScope ? 'primary' : 'danger'}
                    onClick={() => {
                      if (!isInScope) {
                        if (!outOfScopeReason.trim()) {
                          toast({
                            tone: 'error',
                            title: fa ? 'لطفاً دلیل عدم ارتباط مقاله با محور کنگره را بنویسید' : 'Please enter the out-of-scope reason',
                          });
                          return;
                        }
                        setConfirmSubmitOpen(true);
                        return;
                      }
                      if (isInScope) {
                        if (!activeForm) {
                          toast({
                            tone: 'error',
                            title: fa ? 'فرم ارزیابی بارگذاری نشده است' : 'Evaluation form is not loaded',
                          });
                          return;
                        }
                        const missingCount = (activeForm.questions || []).filter(
                          (q: any) =>
                            q.isRequired !== false &&
                            !naMap[q.id] &&
                            (typeof scores[q.id] !== 'number' || Number.isNaN(scores[q.id])),
                        ).length;
                        if (missingCount > 0) {
                          toast({
                            tone: 'error',
                            title: fa
                              ? `لطفاً نمره تمام ${missingCount} معیار الزامی باقی‌مانده را وارد کنید`
                              : `Please enter scores for ${missingCount} remaining required criteria`,
                          });
                          return;
                        }
                      }
                      if (recommendation !== 'ACCEPT' && !commentsForAuthor.trim()) {
                        toast({
                          tone: 'error',
                          title: fa ? 'در صورت درخواست اصلاح یا رد مقاله، ثبت نظر برای نویسنده الزامی است' : 'Comments for Author are required for revision/reject',
                        });
                        return;
                      }
                      setConfirmSubmitOpen(true);
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {isInScope
                      ? (isReopenedReview ? (fa ? 'ثبت مجدد و قفل نهایی' : 'Resubmit & Lock') : (fa ? 'ثبت نهایی داوری' : 'Submit Review'))
                      : (fa ? 'ثبت رد (عدم ارتباط)' : 'Submit Out-of-Scope Rejection')}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        onConfirm={handleFinalSubmit}
        loading={submitting}
        variant={isInScope ? 'primary' : 'danger'}
        title={
          isInScope
            ? (fa ? 'تایید ثبت نهایی و قفل شدن داوری' : 'Confirm Final Review Submission')
            : (fa ? 'تایید رد مقاله به‌دلیل عدم ارتباط با محور کنگره' : 'Confirm Out-of-Scope Rejection')
        }
        description={
          isInScope
            ? (fa
                ? `پس از ثبت نهایی (نمره خام ${liveStats.raw} از ${liveStats.max} — نرمال ${liveStats.normalized}%)، فرم داوری قفل شده و تنها با مجوز دبیر قابل بازگشایی خواهد بود.`
                : `Once submitted (Raw ${liveStats.raw}/${liveStats.max}, Normalized ${liveStats.normalized}%), this review becomes immutable unless reopened by an authorized editor.`)
            : (fa
                ? `مقاله بدون نمره‌دهی و با برچسب «عدم ارتباط با محور کنگره» (دلیل: ${outOfScopeReason}) در سوابق مقاله و کارتابل دبیر علمی ثبت و قفل خواهد شد.`
                : `This manuscript will be flagged as out of scope (reason: ${outOfScopeReason}) and recorded in editorial tracking without numeric scores.`)
        }
        confirmLabel={isInScope ? (fa ? 'ثبت نهایی داوری' : 'Submit Review') : (fa ? 'تایید و ثبت رد' : 'Confirm Rejection')}
        cancelLabel={fa ? 'بازگشت' : 'Cancel'}
      />

      <Modal
        open={Boolean(acceptTarget)}
        onClose={() => setAcceptTarget(null)}
        title={fa ? 'پذیرش دعوت به داوری و انتخاب حوزه چک‌لیست' : 'Accept Review & Select Checklist Domain'}
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-md border border-primary/25 bg-primary/5 p-3 leading-relaxed text-foreground">
            {fa
              ? 'اگر مطالعه به شیوه مهندسی یا هوش مصنوعی انجام شده است، چک‌لیست «حوزه مهندسی و هوش مصنوعی» را انتخاب کنید؛ در غیر این صورت «حوزه پزشکی» را انتخاب نمایید.'
              : 'If the study follows an engineering / AI methodology, choose Engineering & AI; otherwise choose Medical.'}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setAcceptDomain('MEDICAL')}
              className={`rounded-lg border p-3.5 text-start transition-colors space-y-1 ${
                acceptDomain === 'MEDICAL'
                  ? 'border-primary bg-primary/10 ring-1 ring-primary/40'
                  : 'border-border bg-surface hover:bg-surface-muted/50'
              }`}
            >
              <div className="text-sm font-bold text-foreground">
                {fa ? 'حوزه پزشکی' : 'Medical Domain'}
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {fa
                  ? 'اصیل (۱۰۰) • گزارش پیشرفت (۸۵) • فراتحلیل (۸۰) • مرور نظام‌مند (۷۵) • مرور حوزه‌ای (۷۰)'
                  : 'Original (100), Interim (85), Meta (80), Systematic (75), Scoping (70)'}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setAcceptDomain('ENGINEERING')}
              className={`rounded-lg border p-3.5 text-start transition-colors space-y-1 ${
                acceptDomain === 'ENGINEERING'
                  ? 'border-primary bg-primary/10 ring-1 ring-primary/40'
                  : 'border-border bg-surface hover:bg-surface-muted/50'
              }`}
            >
              <div className="text-sm font-bold text-foreground">
                {fa ? 'حوزه مهندسی و هوش مصنوعی' : 'Engineering & AI'}
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {fa
                  ? 'ارزیابی فنی و مهندسی (اصالت ۲۰، نوآوری ۲۰، روش فنی ۲۰، اعتبارسنجی ۲۰، نتایج ۵، کاربردپذیری ۵، نگارش ۵، کلیدواژه ۵ — جمع ۱۰۰)'
                  : 'Engineering & AI checklist (Total 100)'}
              </p>
            </button>
          </div>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setAcceptTarget(null)}>
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button
              size="sm"
              loading={accepting}
              onClick={async () => {
                if (!acceptTarget) return;
                setAccepting(true);
                try {
                  await apiFetch(`/reviews/invitations/${acceptTarget.id}/respond`, {
                    method: 'POST',
                    body: JSON.stringify({ accept: true, preferredChecklistDomain: acceptDomain }),
                  });
                  setAcceptTarget(null);
                  setAssignmentTab('active');
                  toast({
                    tone: 'success',
                    title: fa
                      ? `دعوت‌نامه پذیرفته شد (${acceptDomain === 'ENGINEERING' ? 'چک‌لیست مهندسی و هوش مصنوعی' : 'چک‌لیست پزشکی'})`
                      : 'Invitation accepted',
                  });
                  await load();
                } catch (e: any) {
                  toast({ tone: 'error', title: e.message || (fa ? 'خطا در پذیرش دعوت' : 'Accept failed') });
                } finally {
                  setAccepting(false);
                }
              }}
            >
              {fa ? 'تایید و پذیرش داوری' : 'Confirm & Accept'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(declineTarget)}
        onClose={() => setDeclineTarget(null)}
        title={fa ? 'عدم پذیرش دعوت به داوری' : 'Decline Review Invitation'}
      >
        <div className="space-y-4 text-xs">
          <p className="text-muted-foreground">
            {fa
              ? 'لطفاً دلیل عدم پذیرش داوری این مقاله را مشخص کنید تا دبیر علمی بتواند داور جایگزین را سریع‌تر انتخاب نماید.'
              : 'Please specify why you are declining this review invitation.'}
          </p>
          <FormField label={fa ? 'دلیل اصلی' : 'Primary Reason'}>
            <Select value={declineReason} onChange={(e) => setDeclineReason(e.target.value)}>
              <option value="خارج از حوزه تخصصی من">{fa ? 'خارج از حوزه تخصصی من' : 'Outside my area of expertise'}</option>
              <option value="عدم ارتباط مقاله با محور کنگره">{fa ? 'عدم ارتباط مقاله با محور کنگره (ثبت برچسب نامرتبط)' : 'Out of conference scope (flag article)'}</option>
              <option value="تعارض منافع">{fa ? 'تعارض منافع (COI)' : 'Conflict of interest'}</option>
              <option value="محدودیت زمانی / بار کاری بالا">{fa ? 'محدودیت زمانی / بار کاری بالا' : 'Lack of time / High workload'}</option>
              <option value="سایر موارد">{fa ? 'سایر موارد' : 'Other'}</option>
            </Select>
          </FormField>
          <FormField label={fa ? 'توضیح تکمیلی (اختیاری)' : 'Additional Note (optional)'}>
            <Textarea
              rows={3}
              value={declineNote}
              onChange={(e) => setDeclineNote(e.target.value)}
              placeholder={fa ? 'توضیح کوتاه برای دبیر علمی...' : 'Optional message for the editor...'}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setDeclineTarget(null)}>
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                if (!declineTarget) return;
                const isOutOfScopeFlag = declineReason === 'عدم ارتباط مقاله با محور کنگره';
                const finalNote = declineNote.trim() ? `${declineReason} — ${declineNote.trim()}` : declineReason;
                await apiFetch(`/reviews/invitations/${declineTarget.id}/respond`, {
                  method: 'POST',
                  body: JSON.stringify({ accept: false, declineNote: finalNote, isOutOfScope: isOutOfScopeFlag }),
                });
                setDeclineTarget(null);
                toast({
                  tone: 'info',
                  title: isOutOfScopeFlag
                    ? (fa ? 'عدم پذیرش و برچسب «عدم ارتباط با محور کنگره» ثبت شد' : 'Decline & out-of-scope flag recorded')
                    : (fa ? 'عدم پذیرش با دلیل ثبت شد' : 'Decline recorded'),
                });
                await load();
              }}
            >
              {fa ? 'ثبت عدم پذیرش' : 'Confirm Decline'}
            </Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
