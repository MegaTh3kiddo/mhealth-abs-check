'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Download, Eye, FileText, History, Layers, Scale, ShieldAlert, Users } from 'lucide-react';
import { labelDecision, labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import { ArticleWorkflow } from '@/components/ArticleWorkflow';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  KeyValueList,
  LoadingState,
  Modal,
  PageContainer,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  Textarea,
  useToast,
} from '@/design-system';

export default function ArticleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { activeTenantId, lang, hasPermission, user } = useAuth();
  const fa = lang === 'fa';
  const { toast } = useToast();

  const [article, setArticle] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewers, setReviewers] = useState<any[]>([]);
  const [selectedReviewerId, setSelectedReviewerId] = useState('');
  const [nextStatus, setNextStatus] = useState('TECHNICAL_CHECK');
  const [decision, setDecision] = useState('ACCEPT');
  const [rationale, setRationale] = useState('');
  const [revResponse, setRevResponse] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [reopenTarget, setReopenTarget] = useState<any | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [reopening, setReopening] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    if (!activeTenantId || !id) return;
    setLoading(true);
    setErr(null);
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
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [activeTenantId, id]);

  const downloadFile = async (fileId: string) => {
    try {
      const res = await apiFetch<{ url: string }>(`/articles/${id}/files/${fileId}/download`);
      window.open(res.url, '_blank', 'noopener,noreferrer');
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Download failed' });
    }
  };

  const previewPdf = async (fileId: string) => {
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
      toast({ tone: 'error', title: e.message || 'Preview failed' });
    }
  };

  if (loading) return <LoadingState rows={6} />;
  if (err || !article) {
    return <ErrorState title={err || (fa ? 'مقاله یافت نشد' : 'Article not found')} onRetry={() => void load()} />;
  }

  const isSubmitter = article.submitterId === user?.id;
  const isReviewerOnly =
    hasPermission('review:submit') &&
    !hasPermission('article:view_all') &&
    !hasPermission('article:decide') &&
    !hasPermission('review:invite') &&
    !isSubmitter;
  const canEditorial =
    hasPermission('article:technical_check') ||
    hasPermission('review:invite') ||
    hasPermission('article:decide') ||
    (isSubmitter && (article.status === 'MINOR_REVISION' || article.status === 'MAJOR_REVISION'));

  const tabs = [
    { key: 'overview', label: fa ? 'نمای کلی و چکیده' : 'Overview & Abstract', icon: <FileText className="h-3.5 w-3.5" /> },
    { key: 'files', label: fa ? 'فایل‌ها و نسخه خطی' : 'Manuscript & Files', count: article.files?.length || 0, icon: <Layers className="h-3.5 w-3.5" /> },
    ...(!isReviewerOnly ? [{ key: 'reviews', label: fa ? 'نتایج داوری' : 'Peer Reviews', count: reviews.length, icon: <Users className="h-3.5 w-3.5" /> }] : []),
    ...(canEditorial ? [{ key: 'editorial', label: fa ? 'اقدامات تحریریه' : 'Editorial Actions', icon: <Scale className="h-3.5 w-3.5" /> }] : []),
    ...(!isReviewerOnly ? [{ key: 'timeline', label: fa ? 'تاریخچه وضعیت' : 'Status History', count: article.statusHistory?.length || 0, icon: <History className="h-3.5 w-3.5" /> }] : []),
  ];

  const contextualAction = (() => {
    if (!article) return null;
    const st = article.status;
    if (['SUBMITTED', 'TECHNICAL_CHECK', 'INITIAL_SCREENING'].includes(st) && hasPermission('article:technical_check')) {
      return (
        <Button size="sm" onClick={() => setActiveTab('editorial')}>
          {fa ? 'بررسی اولیه و تغییر مرحله' : 'Screen & Advance'}
        </Button>
      );
    }
    if (['AWAITING_EDITOR_ASSIGNMENT', 'AWAITING_REVIEWER_ASSIGNMENT', 'RESUBMITTED'].includes(st) && hasPermission('review:invite')) {
      return (
        <Button size="sm" onClick={() => setActiveTab('editorial')}>
          {fa ? 'تخصیص داور به مقاله' : 'Assign Reviewers'}
        </Button>
      );
    }
    if (['REVIEW_COMPLETED', 'AWAITING_DECISION'].includes(st) && hasPermission('article:decide')) {
      return (
        <Button size="sm" onClick={() => setActiveTab('editorial')}>
          {fa ? 'ثبت تصمیم نهایی علمی' : 'Record Final Decision'}
        </Button>
      );
    }
    if (isReviewerOnly) {
      return (
        <Link href="/reviewer">
          <Button size="sm">{fa ? 'رفتن به میز کار داوری علمی' : 'Open Reviewer Workspace'}</Button>
        </Link>
      );
    }
    if (st === 'UNDER_REVIEW' && hasPermission('review:submit')) {
      return (
        <Link href="/reviewer">
          <Button size="sm">{fa ? 'شروع / ادامه داوری علمی' : 'Open Reviewer Workspace'}</Button>
        </Link>
      );
    }
    return null;
  })();

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        breadcrumbs={[
          { label: fa ? 'پیشخوان' : 'Dashboard', href: '/' },
          { label: isReviewerOnly || !isSubmitter ? (fa ? 'مقالات دریافتی' : 'Received Articles') : (fa ? 'مقالات ارسالی من' : 'My Articles'), href: '/articles' },
          { label: article.trackingCode },
        ]}
        title={fa ? article.titleFa || article.title : article.title}
        description={article.titleFa && fa ? article.title : undefined}
        actions={contextualAction}
        status={
          <div className="flex flex-wrap items-center gap-2">
            <span className="ds-code rounded border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium">
              {article.trackingCode}
            </span>
            {!isReviewerOnly && <StatusBadge status={article.status} label={labelStatus(article.status, lang)} />}
            {isReviewerOnly && (
              <Badge tone="info">
                {['REVIEW_COMPLETED', 'AWAITING_DECISION', 'ACCEPTED', 'REJECTED', 'PUBLISHED', 'ARCHIVED'].includes(article.status)
                  ? fa ? 'بررسی‌شده' : 'Reviewed'
                  : fa ? 'در حال بررسی داوری' : 'Active Review'}
              </Badge>
            )}
          </div>
        }
      />

      {!isReviewerOnly && (
        <ArticleWorkflow
          status={article.status}
          lang={lang}
          finalDecision={article.finalDecision}
          currentRound={article.reviewRounds?.length || 1}
          completedReviewsCount={reviews.length}
          requiredReviewsCount={2}
          statusHistory={article.statusHistory || []}
          compact
        />
      )}

      {article.doubleBlindNotice && (
        <Alert tone="warning" title={fa ? 'محرمانگی داوری دوسوکور' : 'Double-Blind Confidentiality'}>
          {fa
            ? 'مشخصات نویسندگان مخفی شده است. در صورت مشاهده نام نویسنده در متن فایل، به دبیر علمی گزارش دهید.'
            : article.doubleBlindNotice}
        </Alert>
      )}

      {article.isOutOfScope && !isReviewerOnly && (
        <Alert tone="error" title={fa ? 'اعلام عدم ارتباط با محور کنگره' : 'Flagged Out of Conference Scope'}>
          {article.outOfScopeReason
            ? (fa ? `دلیل ثبت‌شده: ${article.outOfScopeReason}` : `Recorded reason: ${article.outOfScopeReason}`)
            : (fa ? 'این مقاله به‌عنوان خارج از محور علمی کنگره علامت‌گذاری شده است.' : 'This manuscript has been flagged as out of conference scope.')}
        </Alert>
      )}

      <Tabs items={tabs} activeKey={activeTab} onChange={setActiveTab} />

      {activeTab === 'overview' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{fa ? 'مشخصات علمی مقاله' : 'Article Metadata'}</CardTitle>
            </CardHeader>
            <CardContent>
              <KeyValueList
                columns={3}
                items={[
                  { label: fa ? 'کد رهگیری' : 'Tracking Code', value: <span className="ds-code">{article.trackingCode}</span>, dir: 'ltr' },
                  { label: fa ? 'نوع مطالعه' : 'Study Type', value: article.articleType },
                  {
                    label: fa ? 'محور تخصصی' : 'Category',
                    value: fa ? article.category?.nameFa || article.category?.name : article.category?.name,
                  },
                  { label: fa ? 'تاریخ ثبت' : 'Submitted At', value: formatDate(article.submittedAt || article.createdAt, lang) },
                  {
                    label: fa ? 'نویسندگان' : 'Authors',
                    value:
                      article.authors?.length > 0
                        ? article.authors.map((au: any) => `${au.firstName} ${au.lastName}`).join('، ')
                        : fa
                          ? 'مخفی (دوسوکور)'
                          : 'Redacted (Double-Blind)',
                  },
                  {
                    label: fa ? 'کلمات کلیدی' : 'Keywords',
                    value: (article.keywords || []).map((k: any) => k.keyword?.term || k).join('، ') || '—',
                  },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{fa ? 'چکیده مقاله' : 'Abstract'}</CardTitle>
            </CardHeader>
            <CardContent>
              <p dir="auto" className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{article.abstract}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'files' && (
        <Card>
          <CardHeader>
            <CardTitle>{fa ? 'فایل‌های پیوست و نسخه خطی' : 'Manuscript & Supplementary Files'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {article.files?.length > 0 ? (
              <div className="divide-y divide-border rounded-lg border border-border">
                {article.files.map((f: any) => (
                  <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground">
                          {f.title ? `${f.title} (${f.originalName})` : f.originalName}
                        </span>
                        <Badge tone="neutral">{f.kind}</Badge>
                        <StatusBadge status={f.scanStatus} />
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {f.mimeType} • {Math.round((f.sizeBytes || 0) / 1024)} KB
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => void downloadFile(f.id)}>
                        <Download className="h-3.5 w-3.5" />
                        {fa ? 'دانلود' : 'Download'}
                      </Button>
                      {f.mimeType === 'application/pdf' && (
                        <Button variant="secondary" size="sm" onClick={() => void previewPdf(f.id)}>
                          <Eye className="h-3.5 w-3.5" />
                          {fa ? 'پیش‌نمایش PDF' : 'Preview'}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title={fa ? 'فایلی بارگذاری نشده است' : 'No files uploaded'} />
            )}

            {previewUrl && (
              <div className="rounded-lg border border-border p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                  <span>{fa ? 'پیش‌نمایش امن PDF' : 'Secure PDF Preview'}</span>
                  <Button variant="ghost" size="sm" onClick={() => setPreviewUrl(null)}>
                    {fa ? 'بستن' : 'Close'}
                  </Button>
                </div>
                <iframe src={previewUrl} className="h-[480px] w-full rounded border border-border" title="PDF Preview" />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'reviews' && (
        <div className="space-y-3">
          {reviews.length > 0 ? (
            reviews.map((r) => (
              <Card key={r.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>
                      {r.reviewer ? `${r.reviewer.firstName} ${r.reviewer.lastName}` : fa ? 'داور ناشناس' : 'Anonymous Reviewer'}
                    </CardTitle>
                    {r.form?.nameFa && (
                      <Badge tone="neutral">{fa ? r.form.nameFa : r.form.name}</Badge>
                    )}
                    {r.isInScope === false ? (
                      <Badge tone="danger">
                        {fa ? 'رد به‌دلیل عدم ارتباط با محور کنگره' : 'Out of Scope'}
                      </Badge>
                    ) : (
                      <Badge tone="primary" className="tabular-nums">
                        {fa ? 'نمره خام:' : 'Raw:'} {r.rawScore ?? r.weightedScore ?? '—'}
                        {r.maxPossibleScore ? `/${r.maxPossibleScore}` : ''} | {r.normalizedScore ?? '—'}%
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={r.recommendation} label={labelDecision(r.recommendation, lang)} />
                    {r.isLocked === false && (
                      <Badge tone="warning">{fa ? 'بازگشایی‌شده' : 'Reopened'}</Badge>
                    )}
                    {hasPermission('article:decide') && r.isLocked !== false && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setReopenTarget(r);
                          setReopenReason('');
                        }}
                      >
                        {fa ? 'بازگشایی جهت اصلاح' : 'Reopen Review'}
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {r.isInScope === false && r.outOfScopeReason && (
                    <div className="rounded-md border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                      <strong>{fa ? 'دلیل عدم ارتباط با محور کنگره: ' : 'Out-of-scope reason: '}</strong>
                      {r.outOfScopeReason}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap text-foreground">{r.commentsForAuthor}</p>
                  {r.confidentialComments && (
                    <div className="rounded-md border border-warning/30 bg-warning-soft/40 p-3 text-xs">
                      <span className="font-semibold text-warning">{fa ? 'یادداشت محرمانه برای دبیر: ' : 'Confidential for Editor: '}</span>
                      <span className="text-foreground">{r.confidentialComments}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          ) : (
            <EmptyState title={fa ? 'هنوز گزارش داوری ثبت نشده است' : 'No peer reviews submitted yet'} />
          )}
        </div>
      )}

      {activeTab === 'editorial' && canEditorial && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {hasPermission('article:technical_check') && (
            <Card>
              <CardHeader>
                <CardTitle>{fa ? 'تغییر وضعیت چرخه مقاله' : 'Workflow Transition'}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-3">
                <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="flex-1">
                  {[
                    'TECHNICAL_CHECK', 'INITIAL_SCREENING', 'AWAITING_EDITOR_ASSIGNMENT',
                    'AWAITING_REVIEWER_ASSIGNMENT', 'IN_PRODUCTION', 'PUBLISHED', 'ARCHIVED',
                  ].map((s) => (
                    <option key={s} value={s}>{labelStatus(s, lang)}</option>
                  ))}
                </Select>
                <Button
                  onClick={async () => {
                    await apiFetch(`/articles/${id}/transition`, {
                      method: 'POST',
                      body: JSON.stringify({ toStatus: nextStatus }),
                    });
                    toast({ tone: 'success', title: fa ? `وضعیت به «${labelStatus(nextStatus, 'fa')}» تغییر یافت` : `Transitioned to ${nextStatus}` });
                    await load();
                  }}
                >
                  {fa ? 'اعمال وضعیت' : 'Apply'}
                </Button>
              </CardContent>
            </Card>
          )}

          {hasPermission('review:invite') && (
            <Card>
              <CardHeader>
                <CardTitle>{fa ? 'دعوت داور تخصصی' : 'Invite Reviewer'}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-3">
                <Select value={selectedReviewerId} onChange={(e) => setSelectedReviewerId(e.target.value)} className="flex-1">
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
                    toast({ tone: 'success', title: fa ? 'دعوت‌نامه داوری ارسال شد' : 'Reviewer invited' });
                    setSelectedReviewerId('');
                    await load();
                  }}
                >
                  {fa ? 'ارسال دعوت‌نامه' : 'Send Invitation'}
                </Button>
              </CardContent>
            </Card>
          )}

          {hasPermission('article:decide') && (
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>{fa ? 'ثبت تصمیم نهایی هیئت تحریریه' : 'Final Editorial Decision'}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Select value={decision} onChange={(e) => setDecision(e.target.value)} className="sm:w-72">
                  {['ACCEPT', 'ACCEPT_ORAL', 'ACCEPT_POSTER', 'MINOR_REVISION', 'MAJOR_REVISION', 'REJECT'].map((d) => (
                    <option key={d} value={d}>{labelDecision(d, lang)}</option>
                  ))}
                </Select>
                <Textarea
                  rows={3}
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
                    toast({ tone: 'success', title: fa ? `تصمیم «${labelDecision(decision, 'fa')}» ثبت شد` : `Decision ${decision} recorded` });
                    setRationale('');
                    await load();
                  }}
                >
                  {fa ? 'ثبت تصمیم نهایی' : 'Record Decision'}
                </Button>
              </CardContent>
            </Card>
          )}

          {isSubmitter && (article.status === 'MINOR_REVISION' || article.status === 'MAJOR_REVISION') && (
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>{fa ? 'ارسال نسخه اصلاح‌شده و پاسخ به داوران' : 'Submit Revision & Response to Reviewers'}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  rows={3}
                  placeholder={fa ? 'پاسخ مورد به مورد به نظرات داوران...' : 'Point-by-point response...'}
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
                    toast({ tone: 'success', title: fa ? 'نسخه اصلاح‌شده با موفقیت ارسال شد' : 'Revision submitted' });
                    setRevResponse('');
                    await load();
                  }}
                >
                  {fa ? 'ارسال نسخه اصلاحی' : 'Submit Revision'}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'timeline' && (
        <Card>
          <CardHeader>
            <CardTitle>{fa ? 'تاریخچه وضعیت و رویدادها' : 'Status Timeline'}</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/70 p-0">
            {article.statusHistory?.length > 0 ? (
              article.statusHistory.map((h: any) => (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={h.toStatus} label={labelStatus(h.toStatus, lang)} />
                    <span className="text-foreground">{h.note || '—'}</span>
                  </div>
                  <span className="tabular-nums text-muted-foreground">{formatDate(h.createdAt, lang)}</span>
                </div>
              ))
            ) : (
              <div className="p-5">
                <EmptyState title={fa ? 'تاریخچه‌ای ثبت نشده است' : 'No history yet'} />
              </div>
            )}
          </CardContent>
        </Card>
      )}
      <Modal
        open={Boolean(reopenTarget)}
        onClose={() => setReopenTarget(null)}
        title={fa ? 'بازگشایی داوری جهت ویرایش توسط داور' : 'Reopen Review for Editing'}
      >
        <div className="space-y-4 text-xs">
          <p className="text-muted-foreground">
            {fa
              ? 'با بازگشایی این داوری، داور اعلان دریافت می‌کند و می‌تواند چک‌لیست، حوزه یا نمرات را اصلاح و مجدداً ثبت و قفل کند.'
              : 'The reviewer will be notified and allowed to edit and resubmit this evaluation.'}
          </p>
          <Textarea
            rows={3}
            value={reopenReason}
            onChange={(e) => setReopenReason(e.target.value)}
            placeholder={fa ? 'دلیل بازگشایی (مثلاً: انتخاب اشتباه چک‌لیست یا اصلاح برچسب عدم ارتباط)...' : 'Reason for reopening...'}
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setReopenTarget(null)}>
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button
              size="sm"
              loading={reopening}
              disabled={!reopenReason.trim()}
              onClick={async () => {
                if (!reopenTarget) return;
                setReopening(true);
                try {
                  await apiFetch(`/reviews/${reopenTarget.id}/reopen`, {
                    method: 'POST',
                    body: JSON.stringify({ reason: reopenReason.trim() }),
                  });
                  toast({ tone: 'success', title: fa ? 'داوری بازگشایی شد و به داور اطلاع داده شد' : 'Review reopened' });
                  setReopenTarget(null);
                  setReopenReason('');
                  await load();
                } catch (e: any) {
                  toast({ tone: 'error', title: e.message || 'Failed to reopen review' });
                } finally {
                  setReopening(false);
                }
              }}
            >
              {fa ? 'تایید و بازگشایی' : 'Confirm Reopen'}
            </Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
