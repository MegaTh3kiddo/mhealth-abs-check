'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, FileText, Lock, Maximize2, Minimize2, ShieldAlert, UserCheck } from 'lucide-react';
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
  PageHeader,
  ProgressIndicator,
  ScoreIndicator,
  Select,
  StatusBadge,
  Tabs,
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
  const [fullScreenDoc, setFullScreenDoc] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'manuscript' | 'evaluation'>('manuscript');
  const [loading, setLoading] = useState(true);

  const [recommendation, setRecommendation] = useState('ACCEPT');
  const [commentsForAuthor, setCommentsForAuthor] = useState('');
  const [confidentialComments, setConfidentialComments] = useState('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [coiReason, setCoiReason] = useState('');
  const [autosaveState, setAutosaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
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

  const openAssignment = async (assignment: any) => {
    setActiveAssignment(assignment);
    setPdfPreviewUrl(null);
    setAutosaveState('idle');
    const [detail, draft] = await Promise.all([
      apiFetch<any>(`/articles/${assignment.round.article.id}`, { tenantId: activeTenantId }).catch(() => null),
      apiFetch<any>(`/reviews/assignments/${assignment.id}/draft`, { tenantId: activeTenantId }).catch(() => null),
    ]);
    setArticleDetail(detail);
    if (draft) {
      if (draft.formId) setSelectedFormId(draft.formId);
      if (draft.recommendation) setRecommendation(draft.recommendation);
      if (draft.commentsForAuthor) setCommentsForAuthor(draft.commentsForAuthor);
      if (draft.confidentialComments) setConfidentialComments(draft.confidentialComments);
      if (Array.isArray(draft.answersJson)) {
        const recovered: Record<string, number> = {};
        for (const a of draft.answersJson) {
          if (typeof a.numericValue === 'number') recovered[a.questionId] = a.numericValue;
        }
        setScores(recovered);
      }
      toast({ tone: 'info', title: fa ? 'پیش‌نویس ذخیره‌شده بازیابی شد' : 'Recovered saved draft' });
    }
  };

  const liveStats = useMemo(() => {
    if (!activeForm) return { raw: 0, max: 0, normalized: 0, answered: 0, total: 0 };
    let raw = 0;
    let max = 0;
    let answered = 0;
    for (const q of activeForm.questions) {
      const qMax = q.maxScore ?? activeForm.scaleMax;
      max += qMax;
      const val = scores[q.id];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        raw += val;
        answered++;
      }
    }
    const normalized = max > 0 ? Math.round((raw / max) * 10000) / 100 : 0;
    return { raw: Math.round(raw * 100) / 100, max, normalized, answered, total: activeForm.questions.length };
  }, [activeForm, scores]);

  useEffect(() => {
    if (!activeAssignment || !activeForm || activeAssignment.review) return;
    setAutosaveState('saving');
    const timer = setTimeout(() => {
      apiFetch(`/reviews/assignments/${activeAssignment.id}/draft`, {
        method: 'POST',
        body: JSON.stringify({
          formId: activeForm.id,
          recommendation,
          commentsForAuthor,
          confidentialComments,
          answers: activeForm.questions.map((q: any) => ({
            questionId: q.id,
            numericValue: scores[q.id] ?? (q.maxScore ?? activeForm.scaleMax),
          })),
        }),
      })
        .then(() => setAutosaveState('saved'))
        .catch(() => setAutosaveState('idle'));
    }, 1000);
    return () => clearTimeout(timer);
  }, [scores, recommendation, commentsForAuthor, confidentialComments, activeAssignment, activeForm]);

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
          recommendation,
          commentsForAuthor,
          confidentialComments,
          answers: activeForm.questions.map((q: any) => ({
            questionId: q.id,
            numericValue: scores[q.id] ?? (q.maxScore ?? activeForm.scaleMax),
          })),
        }),
      });
      setConfirmSubmitOpen(false);
      setActiveAssignment(null);
      toast({ tone: 'success', title: fa ? 'فرم داوری با موفقیت ثبت و قفل شد' : 'Review submitted and locked' });
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || (fa ? 'خطا در ثبت داوری' : 'Submission failed') });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState rows={6} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={fa ? 'میز کار تخصصی داور' : 'Reviewer Workspace'}
        description={
          fa
            ? 'مدیریت دعوت‌نامه‌ها، مطالعه امن نسخه خطی و تکمیل چک‌لیست رسمی داوری با ذخیره خودکار'
            : 'Manage invitations, inspect blinded manuscripts, and complete official evaluation checklists with autosave.'
        }
      />

      {/* Invitations + Assigned Reviews */}
      {!activeAssignment && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{fa ? 'دعوت‌نامه‌های داوری' : 'Review Invitations'}</CardTitle>
              <Badge tone="info" className="tabular-nums">{ws.invitations.length}</Badge>
            </CardHeader>
            <CardContent className="divide-y divide-border/70 p-0">
              {ws.invitations.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">
                      {fa ? inv.round.article.titleFa || inv.round.article.title : inv.round.article.title}
                    </div>
                    <div className="mt-0.5 text-muted-foreground">
                      <span className="ds-code">{inv.round.article.trackingCode}</span> • {fa ? 'مهلت:' : 'Due:'}{' '}
                      {formatDate(inv.dueDate, lang)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={inv.status} />
                    {inv.status === 'PENDING' && (
                      <>
                        <Button
                          size="sm"
                          onClick={async () => {
                            await apiFetch(`/reviews/invitations/${inv.id}/respond`, {
                              method: 'POST',
                              body: JSON.stringify({ accept: true }),
                            });
                            toast({ tone: 'success', title: fa ? 'دعوت‌نامه پذیرفته شد' : 'Invitation accepted' });
                            await load();
                          }}
                        >
                          {fa ? 'پذیرش' : 'Accept'}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={async () => {
                            await apiFetch(`/reviews/invitations/${inv.id}/respond`, {
                              method: 'POST',
                              body: JSON.stringify({ accept: false, declineNote: 'Unavailable' }),
                            });
                            toast({ tone: 'info', title: fa ? 'دعوت‌نامه رد شد' : 'Invitation declined' });
                            await load();
                          }}
                        >
                          {fa ? 'رد' : 'Decline'}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {!ws.invitations.length && (
                <div className="p-6">
                  <EmptyState title={fa ? 'دعوت‌نامه‌ای وجود ندارد' : 'No pending invitations'} />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{fa ? 'داوری‌های تخصیص‌یافته' : 'Assigned Reviews'}</CardTitle>
              <Badge tone="primary" className="tabular-nums">{ws.assignments.length}</Badge>
            </CardHeader>
            <CardContent className="divide-y divide-border/70 p-0">
              {ws.assignments.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">
                      {fa ? a.round.article.titleFa || a.round.article.title : a.round.article.title}
                    </div>
                    <div className="mt-0.5 ds-code text-muted-foreground">{a.round.article.trackingCode}</div>
                  </div>
                  {a.review ? (
                    <Badge tone="success" dot>
                      <Lock className="h-3 w-3" />
                      {fa ? 'ثبت و قفل‌شده' : 'Locked'} ({a.review.rawScore ?? a.review.weightedScore} | {a.review.normalizedScore ?? '-'}%)
                    </Badge>
                  ) : (
                    <Button size="sm" onClick={() => void openAssignment(a)}>
                      <UserCheck className="h-3.5 w-3.5" />
                      {fa ? 'شروع / تکمیل داوری' : 'Open Workspace'}
                    </Button>
                  )}
                </div>
              ))}
              {!ws.assignments.length && (
                <div className="p-6">
                  <EmptyState title={fa ? 'مقاله‌ای تخصیص داده نشده است' : 'No assigned manuscripts'} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Split-Screen Workspace */}
      {activeAssignment && activeForm && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
            <div className="flex items-center gap-3">
              <Button size="sm" variant="outline" onClick={() => setActiveAssignment(null)}>
                {fa ? 'بازگشت به فهرست' : 'Back to Queue'}
              </Button>
              <span className="ds-code text-xs font-medium text-primary">{activeAssignment.round.article.trackingCode}</span>
              <span className="hidden text-xs text-muted-foreground sm:inline">
                {autosaveState === 'saving'
                  ? fa ? 'در حال ذخیره خودکار...' : 'Autosaving...'
                  : autosaveState === 'saved'
                    ? fa ? 'پیش‌نویس ذخیره شد' : 'Draft saved'
                    : ''}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="lg:hidden">
                <Tabs
                  variant="pills"
                  activeKey={mobilePanel}
                  onChange={(k) => setMobilePanel(k as any)}
                  items={[
                    { key: 'manuscript', label: fa ? 'متن مقاله' : 'Manuscript', icon: <FileText className="h-3.5 w-3.5" /> },
                    { key: 'evaluation', label: fa ? 'فرم داوری' : 'Evaluation', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
                  ]}
                />
              </div>
              <Button size="sm" variant="outline" className="hidden lg:inline-flex" onClick={() => setFullScreenDoc(!fullScreenDoc)}>
                {fullScreenDoc ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {fullScreenDoc ? (fa ? 'نمای دوپنجره‌ای' : 'Split View') : fa ? 'تمرکز بر متن' : 'Focus Manuscript'}
              </Button>
            </div>
          </div>

          <div className={`grid gap-5 ${fullScreenDoc ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
            {/* Left: Manuscript & PDF & COI */}
            <div className={`${fullScreenDoc ? '' : 'lg:col-span-6'} ${mobilePanel !== 'manuscript' ? 'hidden lg:block' : ''}`}>
              <Card className="lg:sticky lg:top-20">
                <CardHeader>
                  <CardTitle>{articleDetail?.titleFa || activeAssignment.round.article.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {articleDetail?.doubleBlindNotice && (
                    <Alert tone="warning" title={fa ? 'داوری دوسوکور فعال است' : 'Double-Blind Review'}>
                      {fa ? 'هویت نویسندگان جهت حفظ بی‌طرفی علمی مخفی شده است.' : articleDetail.doubleBlindNotice}
                    </Alert>
                  )}

                  <div>
                    <div className="mb-1.5 text-xs font-medium text-muted-foreground">{fa ? 'چکیده مقاله' : 'Abstract'}</div>
                    <div className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border border-border bg-surface-muted/30 p-3.5 text-sm leading-relaxed text-foreground">
                      {articleDetail?.abstract || activeAssignment.round.article.abstract}
                    </div>
                  </div>

                  {articleDetail?.files?.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-muted-foreground">{fa ? 'فایل‌های پیوست' : 'Manuscript Files'}</div>
                      <div className="flex flex-wrap gap-2">
                        {articleDetail.files.map((f: any) => (
                          <Button key={f.id} size="sm" variant="secondary" onClick={() => void loadPdfPreview(f.id)}>
                            <Eye className="h-3.5 w-3.5" />
                            {f.title ? `${f.title} (${f.originalName})` : f.originalName}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  {pdfPreviewUrl && (
                    <iframe src={pdfPreviewUrl} className="h-[460px] w-full rounded-md border border-border" title="Manuscript Preview" />
                  )}

                  <div className="border-t border-border pt-3">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-foreground">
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
            </div>

            {/* Right: Evaluation Form + Sticky Score Summary */}
            <div className={`${fullScreenDoc ? '' : 'lg:col-span-6'} ${mobilePanel !== 'evaluation' ? 'hidden lg:block' : ''}`}>
              <Card>
                <CardHeader className="sticky top-14 z-10 bg-surface/95 backdrop-blur-sm">
                  <div className="flex w-full flex-wrap items-center justify-between gap-3">
                    <Select className="sm:w-72" value={selectedFormId} onChange={(e) => setSelectedFormId(e.target.value)}>
                      {forms.map((f) => (
                        <option key={f.id} value={f.id}>{fa ? f.nameFa || f.name : f.name}</option>
                      ))}
                    </Select>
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
                      label={fa ? `تکمیل معیارها (${liveStats.answered} از ${liveStats.total})` : `Criteria answered (${liveStats.answered}/${liveStats.total})`}
                    />
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="divide-y divide-border/70">
                    {activeForm.questions.map((q: any) => {
                      const qMax = q.maxScore ?? activeForm.scaleMax;
                      return (
                        <div key={q.id} className="flex items-center justify-between gap-4 py-3">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-foreground">
                              {q.order}. {fa ? q.labelFa || q.label : q.label}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {fa ? `بازه امتیاز: ۰ تا ${qMax}` : `Range: 0 – ${qMax}`}
                            </div>
                          </div>
                          <Input
                            type="number"
                            step="0.5"
                            min={0}
                            max={qMax}
                            className="w-24 text-center tabular-nums"
                            value={scores[q.id] ?? qMax}
                            onChange={(e) => setScores({ ...scores, [q.id]: Number(e.target.value) })}
                          />
                        </div>
                      );
                    })}
                  </div>

                  <FormField label={fa ? 'پیشنهاد نهایی داور' : 'Final Recommendation'} required>
                    <Select value={recommendation} onChange={(e) => setRecommendation(e.target.value)}>
                      <option value="ACCEPT">{labelDecision('ACCEPT', lang)}</option>
                      <option value="MINOR_REVISION">{labelDecision('MINOR_REVISION', lang)}</option>
                      <option value="MAJOR_REVISION">{labelDecision('MAJOR_REVISION', lang)}</option>
                      <option value="REJECT">{labelDecision('REJECT', lang)}</option>
                    </Select>
                  </FormField>

                  <FormField label={fa ? 'نظرات قابل مشاهده برای نویسنده' : 'Comments for Author'} required>
                    <Textarea
                      rows={4}
                      placeholder={fa ? 'نقاط قوت، نقاط ضعف و پیشنهادهای اصلاحی سازنده...' : 'Constructive feedback for authors...'}
                      value={commentsForAuthor}
                      onChange={(e) => setCommentsForAuthor(e.target.value)}
                    />
                  </FormField>

                  <FormField label={fa ? 'نظرات محرمانه برای دبیر علمی' : 'Confidential Comments for Editor'}>
                    <Textarea
                      rows={3}
                      placeholder={fa ? 'این بخش فقط برای دبیر و کمیته علمی قابل مشاهده است...' : 'Visible only to editorial team...'}
                      value={confidentialComments}
                      onChange={(e) => setConfidentialComments(e.target.value)}
                    />
                  </FormField>

                  <Button
                    className="w-full"
                    size="lg"
                    onClick={() => {
                      if (!commentsForAuthor.trim()) {
                        toast({ tone: 'error', title: fa ? 'ثبت نظر برای نویسنده الزامی است' : 'Comments for Author are required' });
                        return;
                      }
                      setConfirmSubmitOpen(true);
                    }}
                  >
                    {fa ? 'بررسی و ثبت نهایی داوری' : 'Review & Submit Evaluation'}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        onConfirm={handleFinalSubmit}
        loading={submitting}
        variant="primary"
        title={fa ? 'تایید ثبت نهایی و قفل شدن داوری' : 'Confirm Final Review Submission'}
        description={
          fa
            ? `پس از ثبت نهایی (نمره خام ${liveStats.raw} از ${liveStats.max} — نرمال ${liveStats.normalized}%)، فرم داوری قفل شده و تنها با مجوز دبیر قابل بازگشایی خواهد بود.`
            : `Once submitted (Raw ${liveStats.raw}/${liveStats.max}, Normalized ${liveStats.normalized}%), this review becomes immutable unless reopened by an authorized editor.`
        }
        confirmLabel={fa ? 'ثبت نهایی داوری' : 'Submit Review'}
        cancelLabel={fa ? 'بازگشت' : 'Cancel'}
      />
    </div>
  );
}
