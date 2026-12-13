'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { labelDecision } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import { Badge, Button, Card, CardContent, CardHeader, Input, Select, Textarea } from '@/components/ui';

export default function ReviewerWorkspacePage() {
  const { activeTenantId, lang } = useAuth();
  const fa = lang === 'fa';
  const [ws, setWs] = useState<{ invitations: any[]; assignments: any[] }>({ invitations: [], assignments: [] });
  const [forms, setForms] = useState<any[]>([]);
  const [activeAssignment, setActiveAssignment] = useState<any>(null);
  const [selectedFormId, setSelectedFormId] = useState<string>('');
  const [articleDetail, setArticleDetail] = useState<any>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [fullScreenDoc, setFullScreenDoc] = useState(false);

  const [recommendation, setRecommendation] = useState('ACCEPT');
  const [commentsForAuthor, setCommentsForAuthor] = useState('');
  const [confidentialComments, setConfidentialComments] = useState('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [coiReason, setCoiReason] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    if (!activeTenantId) return;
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
    setErr('');
    setPdfPreviewUrl(null);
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
      setMsg(fa ? 'پیش‌نویس ذخیره‌شده بازیابی شد' : 'Recovered saved review draft');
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
    const t = setTimeout(() => {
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
      }).catch(() => {});
    }, 1200);
    return () => clearTimeout(t);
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

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{err}</div>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h1 className="text-sm font-bold">{fa ? 'دعوت‌نامه‌های داوری' : 'Review Invitations'}</h1>
          </CardHeader>
          <CardContent className="space-y-2">
            {ws.invitations.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div>
                  <div className="font-bold">{fa ? inv.round.article.titleFa || inv.round.article.title : inv.round.article.title}</div>
                  <div className="text-slate-500">
                    <span dir="ltr" className="font-mono">{inv.round.article.trackingCode}</span> • {fa ? 'مهلت:' : 'Due:'} {formatDate(inv.dueDate, lang)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="info">{inv.status}</Badge>
                  {inv.status === 'PENDING' && (
                    <>
                      <Button size="sm" onClick={async () => {
                        await apiFetch(`/reviews/invitations/${inv.id}/respond`, { method: 'POST', body: JSON.stringify({ accept: true }) });
                        setMsg(fa ? 'دعوت‌نامه پذیرفته شد' : 'Invitation accepted');
                        await load();
                      }}>{fa ? 'پذیرش' : 'Accept'}</Button>
                      <Button size="sm" variant="danger" onClick={async () => {
                        await apiFetch(`/reviews/invitations/${inv.id}/respond`, { method: 'POST', body: JSON.stringify({ accept: false, declineNote: 'Unavailable' }) });
                        await load();
                      }}>{fa ? 'رد' : 'Decline'}</Button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {!ws.invitations.length && <p className="text-xs text-slate-400">{fa ? 'دعوت‌نامه‌ای وجود ندارد.' : 'No invitations.'}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{fa ? 'داوری‌های تخصیص‌یافته' : 'Assigned Reviews'}</h2>
          </CardHeader>
          <CardContent className="space-y-2">
            {ws.assignments.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div>
                  <div className="font-bold">{fa ? a.round.article.titleFa || a.round.article.title : a.round.article.title}</div>
                  <div dir="ltr" className="font-mono text-slate-500">{a.round.article.trackingCode}</div>
                </div>
                {a.review ? (
                  <Badge tone="success">
                    {fa ? 'ثبت و قفل‌شده' : 'Locked'} ({a.review.rawScore ?? a.review.weightedScore} | {a.review.normalizedScore ?? '-'}%)
                  </Badge>
                ) : (
                  <Button size="sm" onClick={() => void openAssignment(a)}>
                    {fa ? 'تکمیل فرم داوری' : 'Complete Review Form'}
                  </Button>
                )}
              </div>
            ))}
            {!ws.assignments.length && <p className="text-xs text-slate-400">{fa ? 'مقاله‌ای تخصیص داده نشده است.' : 'No assignments.'}</p>}
          </CardContent>
        </Card>
      </div>

      {activeAssignment && activeForm && (
        <div className={`grid gap-4 ${fullScreenDoc ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
          {/* Split-Screen Left: Manuscript & Inline PDF + COI */}
          <Card>
            <CardHeader className="flex items-center justify-between">
              <div>
                <span dir="ltr" className="font-mono text-xs text-slate-500">{activeAssignment.round.article.trackingCode}</span>
                <h2 className="text-sm font-bold">{articleDetail?.titleFa || activeAssignment.round.article.title}</h2>
              </div>
              <Button size="sm" variant="outline" onClick={() => setFullScreenDoc(!fullScreenDoc)}>
                {fullScreenDoc ? (fa ? 'نمای دوپنجره‌ای' : 'Split View') : (fa ? 'تمام‌صفحه' : 'Full Screen')}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {articleDetail?.doubleBlindNotice && (
                <div className="rounded bg-amber-50 p-2 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                  {fa ? 'حالت داوری دوسوکور فعال است: هویت نویسندگان مخفی شده است.' : articleDetail.doubleBlindNotice}
                </div>
              )}
              <div className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded border border-slate-200 p-3 leading-relaxed dark:border-slate-800">
                {articleDetail?.abstract || activeAssignment.round.article.abstract}
              </div>
              {articleDetail?.files?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {articleDetail.files.map((f: any) => (
                    <Button key={f.id} size="sm" variant="secondary" onClick={() => void loadPdfPreview(f.id)}>
                      {fa ? 'پیش‌نمایش' : 'Preview'}: {f.originalName}
                    </Button>
                  ))}
                </div>
              )}
              {pdfPreviewUrl && (
                <iframe src={pdfPreviewUrl} className="h-[460px] w-full rounded border" title="Manuscript Preview" />
              )}

              {/* Conflict of Interest Declaration */}
              <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="mb-1.5 font-semibold">{fa ? 'اعلام تعارض منافع (COI)' : 'Declare Conflict of Interest'}</div>
                <div className="flex gap-2">
                  <Input
                    placeholder={fa ? 'دلیل تعارض منافع...' : 'COI reason...'}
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
                      setMsg(fa ? 'تعارض منافع ثبت شد.' : 'COI declared.');
                      setCoiReason('');
                    }}
                  >
                    {fa ? 'ثبت تعارض' : 'Declare COI'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Split-Screen Right: Evaluation Form with Live Score & Progress */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <Select className="w-72" value={selectedFormId} onChange={(e) => setSelectedFormId(e.target.value)}>
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>{fa ? f.nameFa || f.name : f.name}</option>
                ))}
              </Select>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <Badge tone="neutral">{fa ? `پیشرفت: ${liveStats.answered}/${liveStats.total}` : `Progress: ${liveStats.answered}/${liveStats.total}`}</Badge>
                <Badge tone="info">{fa ? 'نمره خام' : 'Raw'}: {liveStats.raw} / {liveStats.max}</Badge>
                <Badge tone="success">{fa ? 'نرمال' : 'Norm'}: {liveStats.normalized}%</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeForm.questions.map((q: any) => {
                const qMax = q.maxScore ?? activeForm.scaleMax;
                return (
                  <div key={q.id} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 dark:border-slate-800">
                    <div className="text-xs">
                      <div className="font-semibold">{q.order}. {fa ? q.labelFa || q.label : q.label}</div>
                      <div className="text-[11px] text-slate-400">{fa ? `سقف نمره: ${qMax}` : `Max: ${qMax}`}</div>
                    </div>
                    <Input
                      type="number"
                      step="0.5"
                      min={0}
                      max={qMax}
                      className="w-24"
                      value={scores[q.id] ?? qMax}
                      onChange={(e) => setScores({ ...scores, [q.id]: Number(e.target.value) })}
                    />
                  </div>
                );
              })}

              <div>
                <label className="mb-1 block text-xs font-semibold">{fa ? 'پیشنهاد نهایی داور' : 'Final Recommendation'}</label>
                <Select value={recommendation} onChange={(e) => setRecommendation(e.target.value)}>
                  <option value="ACCEPT">{labelDecision('ACCEPT', lang)}</option>
                  <option value="MINOR_REVISION">{labelDecision('MINOR_REVISION', lang)}</option>
                  <option value="MAJOR_REVISION">{labelDecision('MAJOR_REVISION', lang)}</option>
                  <option value="REJECT">{labelDecision('REJECT', lang)}</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{fa ? 'نظرات قابل مشاهده برای نویسنده *' : 'Comments for Author *'}</label>
                <Textarea rows={3} value={commentsForAuthor} onChange={(e) => setCommentsForAuthor(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{fa ? 'نظرات محرمانه برای دبیر علمی' : 'Confidential Comments for Editor'}</label>
                <Textarea rows={2} value={confidentialComments} onChange={(e) => setConfidentialComments(e.target.value)} />
              </div>
              <Button
                onClick={async () => {
                  setErr('');
                  if (!commentsForAuthor.trim()) {
                    setErr(fa ? 'ثبت نظر برای نویسنده الزامی است.' : 'Comments for Author are required.');
                    return;
                  }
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
                    setActiveAssignment(null);
                    setMsg(fa ? 'فرم داوری با موفقیت ثبت و قفل شد' : 'Review submitted and locked');
                    await load();
                  } catch (e: any) {
                    setErr(e.message || (fa ? 'خطا در ثبت داوری' : 'Submission failed'));
                  }
                }}
              >
                {fa ? 'ثبت نهایی داوری' : 'Submit Review'}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
