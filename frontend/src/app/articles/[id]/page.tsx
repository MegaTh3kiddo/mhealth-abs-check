'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { labelDecision, labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import { Badge, Button, Card, CardContent, CardHeader, Input, Select, Textarea } from '@/components/ui';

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

  const load = async () => {
    if (!activeTenantId || !id) return;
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
  };

  useEffect(() => {
    void load();
  }, [activeTenantId, id]);

  const downloadFile = async (fileId: string) => {
    const res = await apiFetch<{ url: string }>(`/articles/${id}/files/${fileId}/download`);
    window.open(res.url, '_blank', 'noopener,noreferrer');
  };

  const previewPdf = async (fileId: string) => {
    const token = localStorage.getItem('pr_access_token');
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'}/articles/${id}/files/${fileId}/preview`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'x-tenant-id': activeTenantId,
      },
    });
    const blob = await res.blob();
    setPreviewUrl(URL.createObjectURL(blob));
  };

  if (!article) return <div className="p-6 text-sm text-slate-500">Loading...</div>;

  const isSubmitter = article.submitterId === user?.id;

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-xs text-slate-500">{article.trackingCode}</span>
            <h1 className="text-lg font-bold">{lang === 'fa' ? article.titleFa || article.title : article.title}</h1>
          </div>
          <Badge tone="info">{labelStatus(article.status, lang)}</Badge>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-300">{article.abstract}</p>

          {article.files?.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-bold text-slate-500">Files</h3>
              <div className="flex flex-wrap gap-2">
                {article.files.map((f: any) => (
                  <div key={f.id} className="flex gap-1">
                    <Button variant="outline" size="sm" onClick={() => void downloadFile(f.id)}>
                      Download: {f.originalName}
                    </Button>
                    {f.mimeType === 'application/pdf' && (
                      <Button variant="secondary" size="sm" onClick={() => void previewPdf(f.id)}>
                        Preview PDF
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              {previewUrl && (
                <div className="mt-3 rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                  <div className="mb-2 flex justify-between text-xs font-bold">
                    <span>PDF Preview</span>
                    <button onClick={() => setPreviewUrl(null)} className="text-rose-600">Close</button>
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
            <h2 className="text-sm font-bold">Workflow Transition</h2>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="w-64">
              {[
                'TECHNICAL_CHECK', 'INITIAL_SCREENING', 'AWAITING_EDITOR_ASSIGNMENT',
                'AWAITING_REVIEWER_ASSIGNMENT', 'IN_PRODUCTION', 'PUBLISHED', 'ARCHIVED',
              ].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Button
              onClick={async () => {
                await apiFetch(`/articles/${id}/transition`, {
                  method: 'POST',
                  body: JSON.stringify({ toStatus: nextStatus }),
                });
                setMsg(`Transitioned to ${nextStatus}`);
                await load();
              }}
            >
              Apply Transition
            </Button>
          </CardContent>
        </Card>
      )}

      {hasPermission('review:invite') && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">Invite Reviewer</h2>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Select
              value={selectedReviewerId}
              onChange={(e) => setSelectedReviewerId(e.target.value)}
              className="w-72"
            >
              <option value="">-- Select Reviewer --</option>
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
                setMsg('Reviewer invited');
                await load();
              }}
            >
              Send Invitation
            </Button>
          </CardContent>
        </Card>
      )}

      {hasPermission('article:decide') && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">Final Editorial Decision</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            <Select value={decision} onChange={(e) => setDecision(e.target.value)} className="w-64">
              <option value="ACCEPT">ACCEPT</option>
              <option value="MINOR_REVISION">MINOR_REVISION</option>
              <option value="MAJOR_REVISION">MAJOR_REVISION</option>
              <option value="REJECT">REJECT</option>
            </Select>
            <Textarea
              rows={2}
              placeholder="Editorial rationale..."
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
            />
            <Button
              onClick={async () => {
                await apiFetch(`/reviews/articles/${id}/decision`, {
                  method: 'POST',
                  body: JSON.stringify({ decision, rationale }),
                });
                setMsg(`Decision ${decision} recorded`);
                await load();
              }}
            >
              Record Decision
            </Button>
          </CardContent>
        </Card>
      )}

      {isSubmitter && (article.status === 'MINOR_REVISION' || article.status === 'MAJOR_REVISION') && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">Submit Revision & Response to Reviewers</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              rows={3}
              placeholder="Point-by-point response to reviewers..."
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
                setMsg('Revision submitted');
                await load();
              }}
            >
              Submit Revision
            </Button>
          </CardContent>
        </Card>
      )}

      {reviews.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">Peer Reviews</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {reviews.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-bold">
                    {r.reviewer?.firstName} {r.reviewer?.lastName} — Score: {r.weightedScore ?? '-'}
                  </span>
                  <Badge tone="info">{r.recommendation}</Badge>
                </div>
                <p className="text-slate-700 dark:text-slate-300">{r.commentsForAuthor}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <h2 className="text-sm font-bold">Status Timeline</h2>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {article.statusHistory?.map((h: any) => (
            <div key={h.id} className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
              <span>
                <strong>{h.toStatus}</strong> — {h.note}
              </span>
              <span className="text-slate-400">{formatDate(h.createdAt, lang)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
