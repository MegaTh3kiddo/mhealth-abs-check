'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { labelDecision, labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import { Badge, Button, Card, CardContent, CardHeader, Select, Textarea } from '@/components/ui';

export default function ArticleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { activeTenantId, lang, hasPermission, user } = useAuth();
  const [article, setArticle] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewers, setReviewers] = useState<any[]>([]);
  const [selectedReviewerId, setSelectedReviewerId] = useState('');
  const [nextStatus, setNextStatus] = useState('TECHNICAL_CHECK');
  const [decision, setDecision] = useState('ACCEPT');
  const [rationale, setRationale] = useState('');
  const [revResponse, setRevResponse] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const fa = lang === 'fa';

  const load = async () => {
    if (!activeTenantId || !id) return;
    try {
      const det = await apiFetch<any>(`/articles/${id}`, { tenantId: activeTenantId });
      setArticle(det);
      if (
        hasPermission('article:view_all') ||
        hasPermission('article:decide') ||
        det.submitterId === user?.id ||
        det.assignedEditorId === user?.id
      ) {
        apiFetch<any[]>(`/reviews/articles/${id}`, { tenantId: activeTenantId })
          .then(setReviews)
          .catch(() => {});
      }
      if (hasPermission('review:invite')) {
        apiFetch<any[]>('/users/reviewers', { tenantId: activeTenantId })
          .then(setReviewers)
          .catch(() => {});
      }
    } catch (e: any) {
      setErr(e.message || (fa ? 'خطا در بارگذاری مقاله' : 'Failed to load article'));
    }
  };

  useEffect(() => {
    void load();
  }, [activeTenantId, id]);

  const downloadFile = async (fileId: string) => {
    setErr('');
    try {
      const res = await apiFetch<{ url: string }>(`/articles/${id}/files/${fileId}/download`);
      window.open(res.url, '_blank', 'noopener,noreferrer');
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const previewPdf = async (fileId: string) => {
    setErr('');
    try {
      const token = localStorage.getItem('pr_access_token');
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'}/articles/${id}/files/${fileId}/preview`,
        { headers: { Authorization: `Bearer ${token}`, 'x-tenant-id': activeTenantId } },
      );
      if (!res.ok) throw new Error(fa ? 'امکان پیش‌نمایش فایل وجود ندارد' : 'Preview unavailable');
      const blob = await res.blob();
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (e: any) {
      setErr(e.message);
    }
  };

  if (!article) {
    return (
      <div className="p-6 text-sm text-slate-500">
        {err ? <div className="rounded bg-rose-50 p-3 text-rose-700">{err}</div> : fa ? 'در حال بارگذاری...' : 'Loading...'}
      </div>
    );
  }

  const isSubmitter = article.submitterId === user?.id;

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{err}</div>}

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span dir="ltr" className="font-mono text-xs text-slate-500">{article.trackingCode}</span>
            <h1 className="text-lg font-bold">{fa ? article.titleFa || article.title : article.title}</h1>
            {article.titleFa && fa && (
              <p dir="ltr" className="mt-0.5 text-xs text-slate-500">{article.title}</p>
            )}
          </div>
          <Badge tone="info">{labelStatus(article.status, lang)}</Badge>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {article.doubleBlindNotice && (
            <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {fa
                ? 'حالت داوری دوسوکور (Double-Blind) فعال است: مشخصات نویسندگان مخفی شده است. در صورت مشاهده نام نویسنده در متن فایل، به دبیر گزارش دهید.'
                : article.doubleBlindNotice}
            </div>
          )}

          {/* Metadata Grid */}
          <div className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-3 dark:bg-slate-950">
            <div>
              <span className="text-slate-500">{fa ? 'نوع مطالعه:' : 'Article Type:'}</span>{' '}
              <strong>{article.articleType}</strong>
            </div>
            <div>
              <span className="text-slate-500">{fa ? 'محور تخصصی:' : 'Category:'}</span>{' '}
              <strong>{fa ? article.category?.nameFa || article.category?.name || '-' : article.category?.name || '-'}</strong>
            </div>
            <div>
              <span className="text-slate-500">{fa ? 'تاریخ ثبت:' : 'Submitted:'}</span>{' '}
              <strong>{formatDate(article.submittedAt || article.createdAt, lang)}</strong>
            </div>
          </div>

          <div>
            <h3 className="mb-1 text-xs font-bold text-slate-500">{fa ? 'چکیده مقاله' : 'Abstract'}</h3>
            <p className="whitespace-pre-wrap rounded-lg border border-slate-100 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300">
              {article.abstract}
            </p>
          </div>

          {article.keywords?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500">{fa ? 'کلیدواژه‌ها:' : 'Keywords:'}</span>
              {article.keywords.map((ak: any) => (
                <Badge key={ak.keyword.id} tone="neutral">{ak.keyword.term}</Badge>
              ))}
            </div>
          )}

          {article.authors?.length > 0 && (
            <div>
              <h3 className="mb-1.5 text-xs font-bold text-slate-500">{fa ? 'نویسندگان' : 'Authors'}</h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {article.authors.map((au: any) => (
                  <div key={au.id} className="rounded border border-slate-200 p-2 text-xs dark:border-slate-800">
                    <div className="font-bold">
                      {au.firstName} {au.lastName} {au.isCorresponding ? (fa ? '(نویسنده مسئول)' : '(Corresponding)') : ''}
                    </div>
                    <div className="text-slate-500">{au.email} {au.affiliation ? `• ${au.affiliation}` : ''}</div>
                    {au.orcid && <div dir="ltr" className="font-mono text-[11px] text-teal-700">ORCID: {au.orcid}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {(article.conflictOfInterest || article.fundingInfo || article.ethicalStatement) && (
            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
              <div className="rounded border border-slate-100 p-2 dark:border-slate-800">
                <div className="font-bold text-slate-500">{fa ? 'تعارض منافع' : 'Conflict of Interest'}</div>
                <div>{article.conflictOfInterest || '-'}</div>
              </div>
              <div className="rounded border border-slate-100 p-2 dark:border-slate-800">
                <div className="font-bold text-slate-500">{fa ? 'حمایت مالی' : 'Funding'}</div>
                <div>{article.fundingInfo || '-'}</div>
              </div>
              <div className="rounded border border-slate-100 p-2 dark:border-slate-800">
                <div className="font-bold text-slate-500">{fa ? 'ملاحظات اخلاقی' : 'Ethics'}</div>
                <div>{article.ethicalStatement || '-'}</div>
              </div>
            </div>
          )}

          {article.files?.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-bold text-slate-500">{fa ? 'فایل‌های پیوست' : 'Manuscript Files'}</h3>
              <div className="flex flex-wrap gap-2">
                {article.files.map((f: any) => (
                  <div key={f.id} className="flex items-center gap-1.5 rounded-lg border border-slate-200 p-1.5 dark:border-slate-800">
                    <Badge tone={f.scanStatus === 'CLEAN' ? 'success' : f.scanStatus === 'INFECTED' ? 'danger' : 'warning'}>
                      {f.scanStatus}
                    </Badge>
                    <Badge tone="neutral">{f.kind}</Badge>
                    <Button variant="outline" size="sm" onClick={() => void downloadFile(f.id)}>
                      {fa ? 'دانلود' : 'Download'}: {f.title ? `${f.title} (${f.originalName})` : f.originalName}
                    </Button>
                    {f.mimeType === 'application/pdf' && (
                      <Button variant="secondary" size="sm" onClick={() => void previewPdf(f.id)}>
                        {fa ? 'پیش‌نمایش PDF' : 'Preview PDF'}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              {previewUrl && (
                <div className="mt-3 rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                  <div className="mb-2 flex justify-between text-xs font-bold">
                    <span>{fa ? 'پیش‌نمایش فایل PDF' : 'PDF Preview'}</span>
                    <button onClick={() => setPreviewUrl(null)} className="text-rose-600">{fa ? 'بستن' : 'Close'}</button>
                  </div>
                  <iframe src={previewUrl} className="h-96 w-full rounded" title="PDF Preview" />
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {hasPermission('article:technical_check') && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{fa ? 'تغییر وضعیت چرخه مقاله' : 'Workflow Transition'}</h2>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="w-64">
              {[
                'TECHNICAL_CHECK', 'INITIAL_SCREENING', 'AWAITING_EDITOR_ASSIGNMENT',
                'AWAITING_REVIEWER_ASSIGNMENT', 'IN_PRODUCTION', 'PUBLISHED', 'ARCHIVED',
              ].map((s) => (
                <option key={s} value={s}>
                  {labelStatus(s, lang)}
                </option>
              ))}
            </Select>
            <Button
              onClick={async () => {
                await apiFetch(`/articles/${id}/transition`, {
                  method: 'POST',
                  body: JSON.stringify({ toStatus: nextStatus }),
                });
                setMsg(fa ? `وضعیت مقاله به «${labelStatus(nextStatus, 'fa')}» تغییر یافت` : `Transitioned to ${nextStatus}`);
                await load();
              }}
            >
              {fa ? 'اعمال تغییر وضعیت' : 'Apply Transition'}
            </Button>
          </CardContent>
        </Card>
      )}

      {hasPermission('review:invite') && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{fa ? 'تخصیص و دعوت داور' : 'Invite Reviewer'}</h2>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Select
              value={selectedReviewerId}
              onChange={(e) => setSelectedReviewerId(e.target.value)}
              className="w-80"
            >
              <option value="">{fa ? '-- انتخاب داور --' : '-- Select Reviewer --'}</option>
              {reviewers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.firstName} {r.lastName} — {r.email} ({r.discipline || 'General'})
                </option>
              ))}
            </Select>
            <Button
              disabled={!selectedReviewerId}
              onClick={async () => {
                await apiFetch(`/reviews/articles/${id}/invite`, {
                  method: 'POST',
                  body: JSON.stringify({ reviewerId: selectedReviewerId }),
                });
                setMsg(fa ? 'دعوت‌نامه داوری ارسال شد' : 'Reviewer invited');
                await load();
              }}
            >
              {fa ? 'ارسال دعوت‌نامه داوری' : 'Send Invitation'}
            </Button>
          </CardContent>
        </Card>
      )}

      {hasPermission('article:decide') && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{fa ? 'ثبت تصمیم نهایی هیئت تحریریه' : 'Final Editorial Decision'}</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            <Select value={decision} onChange={(e) => setDecision(e.target.value)} className="w-64">
              {['ACCEPT', 'ACCEPT_ORAL', 'ACCEPT_POSTER', 'MINOR_REVISION', 'MAJOR_REVISION', 'REJECT'].map((d) => (
                <option key={d} value={d}>{labelDecision(d, lang)}</option>
              ))}
            </Select>
            <Textarea
              rows={2}
              placeholder={fa ? 'توضیحات و استدلال تصمیم علمی...' : 'Editorial rationale...'}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
            />
            <Button
              onClick={async () => {
                await apiFetch(`/reviews/articles/${id}/decision`, {
                  method: 'POST',
                  body: JSON.stringify({ decision, rationale }),
                });
                setMsg(fa ? `تصمیم «${labelDecision(decision, 'fa')}» ثبت شد` : `Decision ${decision} recorded`);
                await load();
              }}
            >
              {fa ? 'ثبت تصمیم نهایی' : 'Record Decision'}
            </Button>
          </CardContent>
        </Card>
      )}

      {isSubmitter && (article.status === 'MINOR_REVISION' || article.status === 'MAJOR_REVISION') && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{fa ? 'ارسال نسخه اصلاح‌شده و پاسخ به داوران' : 'Submit Revision & Response to Reviewers'}</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              rows={3}
              placeholder={fa ? 'پاسخ مورد به مورد به نظرات داوران...' : 'Point-by-point response to reviewers...'}
              value={revResponse}
              onChange={(e) => setRevResponse(e.target.value)}
            />
            <Button
              onClick={async () => {
                await apiFetch(`/articles/${id}/revisions`, {
                  method: 'POST',
                  body: JSON.stringify({
                    title: article.title,
                    abstract: article.abstract,
                    changeSummary: 'Revised per reviewer feedback',
                    responseText: revResponse,
                  }),
                });
                setMsg(fa ? 'نسخه اصلاح‌شده با موفقیت ارسال شد' : 'Revision submitted');
                await load();
              }}
            >
              {fa ? 'ارسال نسخه اصلاحی' : 'Submit Revision'}
            </Button>
          </CardContent>
        </Card>
      )}

      {reviews.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{fa ? 'گزارش‌های داوری' : 'Peer Reviews'}</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {reviews.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-bold">
                    {r.reviewer?.firstName} {r.reviewer?.lastName} — {fa ? 'نمره:' : 'Score:'} {r.rawScore ?? r.weightedScore ?? '-'} ({r.normalizedScore ?? '-'}%)
                  </span>
                  <Badge tone="info">{labelDecision(r.recommendation, lang)}</Badge>
                </div>
                <p className="text-slate-700 dark:text-slate-300">{r.commentsForAuthor}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <h2 className="text-sm font-bold">{fa ? 'تاریخچه وضعیت و نسخه‌ها' : 'Status Timeline'}</h2>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {article.statusHistory?.map((h: any) => (
            <div key={h.id} className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
              <span>
                <strong>{labelStatus(h.toStatus, lang)}</strong> — {h.note}
              </span>
              <span className="text-slate-400">{formatDate(h.createdAt, lang)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
