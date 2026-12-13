'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import { Badge, Button, Card, CardContent, CardHeader, Input, Select, Textarea } from '@/components/ui';

export default function ReviewerWorkspacePage() {
  const { activeTenantId, lang } = useAuth();
  const [ws, setWs] = useState<{ invitations: any[]; assignments: any[] }>({ invitations: [], assignments: [] });
  const [forms, setForms] = useState<any[]>([]);
  const [activeAssignment, setActiveAssignment] = useState<any>(null);
  const [recommendation, setRecommendation] = useState('ACCEPT');
  const [commentsForAuthor, setCommentsForAuthor] = useState('');
  const [confidentialComments, setConfidentialComments] = useState('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState('');

  const load = async () => {
    if (!activeTenantId) return;
    const [workspace, formList] = await Promise.all([
      apiFetch<any>('/reviews/my-workspace', { tenantId: activeTenantId }),
      apiFetch<any[]>('/reviews/forms', { tenantId: activeTenantId }),
    ]);
    setWs(workspace);
    setForms(formList);
  };

  useEffect(() => {
    void load();
  }, [activeTenantId]);

  const activeForm = forms[0];

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}

      <Card>
        <CardHeader>
          <h1 className="text-base font-bold">Review Invitations</h1>
        </CardHeader>
        <CardContent className="space-y-3">
          {ws.invitations.map((inv) => (
            <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
              <div>
                <div className="font-bold">{inv.round.article.title}</div>
                <div className="text-xs text-slate-500">
                  {inv.round.article.trackingCode} | Due: {formatDate(inv.dueDate, lang)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="info">{inv.status}</Badge>
                {inv.status === 'PENDING' && (
                  <>
                    <Button
                      size="sm"
                      onClick={async () => {
                        await apiFetch(`/reviews/invitations/${inv.id}/respond`, {
                          method: 'POST',
                          body: JSON.stringify({ accept: true }),
                        });
                        setMsg('Invitation accepted');
                        await load();
                      }}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await apiFetch(`/reviews/invitations/${inv.id}/respond`, {
                          method: 'POST',
                          body: JSON.stringify({ accept: false, declineNote: 'Busy' }),
                        });
                        await load();
                      }}
                    >
                      Decline
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
          {!ws.invitations.length && <p className="text-xs text-slate-400">No invitations.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-base font-bold">Assigned Reviews</h2>
        </CardHeader>
        <CardContent className="space-y-3">
          {ws.assignments.map((a) => (
            <div key={a.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
              <div>
                <div className="font-bold">{a.round.article.title}</div>
                <div className="text-xs text-slate-500">{a.round.article.trackingCode}</div>
              </div>
              {a.review ? (
                <Badge tone="success">Completed ({a.review.weightedScore})</Badge>
              ) : (
                <Button size="sm" onClick={() => setActiveAssignment(a)}>
                  Complete Review Form
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {activeAssignment && activeForm && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">
              {activeForm.name} — {activeAssignment.round.article.trackingCode}
            </h2>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeForm.questions.map((q: any) => (
              <div key={q.id} className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
                <span className="text-xs font-medium">
                  {lang === 'fa' ? q.labelFa || q.label : q.label} (weight: {q.weight})
                </span>
                <Input
                  type="number"
                  min={1}
                  max={activeForm.scaleMax}
                  className="w-24"
                  value={scores[q.id] ?? 5}
                  onChange={(e) => setScores({ ...scores, [q.id]: Number(e.target.value) })}
                />
              </div>
            ))}
            <div>
              <label className="mb-1 block text-xs font-semibold">Recommendation</label>
              <Select value={recommendation} onChange={(e) => setRecommendation(e.target.value)}>
                <option value="ACCEPT">Accept</option>
                <option value="MINOR_REVISION">Accept with Minor Revision</option>
                <option value="MAJOR_REVISION">Major Revision Required</option>
                <option value="REJECT">Reject</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Comments for Author *</label>
              <Textarea rows={3} value={commentsForAuthor} onChange={(e) => setCommentsForAuthor(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Confidential Comments for Editor</label>
              <Textarea rows={2} value={confidentialComments} onChange={(e) => setConfidentialComments(e.target.value)} />
            </div>
            <Button
              onClick={async () => {
                await apiFetch(`/reviews/assignments/${activeAssignment.id}/submit`, {
                  method: 'POST',
                  body: JSON.stringify({
                    formId: activeForm.id,
                    recommendation,
                    commentsForAuthor,
                    confidentialComments,
                    answers: activeForm.questions.map((q: any) => ({
                      questionId: q.id,
                      numericValue: scores[q.id] ?? 5,
                    })),
                  }),
                });
                setActiveAssignment(null);
                setMsg('Review submitted successfully');
                await load();
              }}
            >
              Submit Review
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
