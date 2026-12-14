'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/date';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  FloatingActionBar,
  Input,
  LoadingState,
  PageContainer,
  PageHeader,
  SearchInput,
  StatusBadge,
  useToast,
} from '@/design-system';

export default function AssignmentsPage() {
  const { activeTenantId, lang, hasPermission } = useAuth();
  const fa = lang === 'fa';
  const { toast } = useToast();

  const [matrix, setMatrix] = useState<{ articles: any[]; reviewers: any[] }>({ articles: [], reviewers: [] });
  const [selectedArticles, setSelectedArticles] = useState<string[]>([]);
  const [selectedReviewers, setSelectedReviewers] = useState<string[]>([]);
  const [articleSearch, setArticleSearch] = useState('');
  const [reviewerSearch, setReviewerSearch] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    if (!activeTenantId || !hasPermission('review:invite')) return;
    setLoading(true);
    setErr(null);
    try {
      const data = await apiFetch<{ articles: any[]; reviewers: any[] }>('/reviews/assignment-matrix', {
        tenantId: activeTenantId,
      });
      setMatrix(data);
    } catch (e: any) {
      setErr(e.message || 'Failed to load assignment matrix');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [activeTenantId]);

  const toggle = (list: string[], setList: (v: string[]) => void, id: string) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    if (!q) return matrix.articles;
    return matrix.articles.filter(
      (a) =>
        (a.trackingCode || '').toLowerCase().includes(q) ||
        (a.titleFa || '').toLowerCase().includes(q) ||
        (a.title || '').toLowerCase().includes(q),
    );
  }, [matrix.articles, articleSearch]);

  const filteredReviewers = useMemo(() => {
    const q = reviewerSearch.trim().toLowerCase();
    if (!q) return matrix.reviewers;
    return matrix.reviewers.filter(
      (r) =>
        (r.firstName || '').toLowerCase().includes(q) ||
        (r.lastName || '').toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.discipline || '').toLowerCase().includes(q),
    );
  }, [matrix.reviewers, reviewerSearch]);

  const handleBulkAssign = async () => {
    try {
      const res = await apiFetch<any>('/reviews/assignments/bulk', {
        method: 'POST',
        body: JSON.stringify({
          articleIds: selectedArticles,
          reviewerIds: selectedReviewers,
          dueDate: new Date(dueDate).toISOString(),
        }),
      });
      toast({
        tone: 'success',
        title: fa
          ? `${res.total} تخصیص داور ثبت و دعوت‌نامه ارسال شد`
          : `Processed ${res.total} reviewer assignments`,
      });
      setSelectedArticles([]);
      setSelectedReviewers([]);
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Bulk assignment failed' });
    }
  };

  if (loading) return <LoadingState rows={6} />;
  if (err) return <ErrorState title={err} onRetry={() => void load()} />;

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title={fa ? 'تخصیص داوران و ماتریس بار کاری' : 'Reviewer Assignment & Workload Matrix'}
        description={
          fa
            ? 'مقالات و داوران را انتخاب کرده و دعوت‌نامه داوری را به‌صورت تکی یا گروهی با در نظر گرفتن ظرفیت ارسال کنید.'
            : 'Select manuscripts and reviewers to dispatch invitations with balanced workload.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">{fa ? 'مهلت داوری:' : 'Due Date:'}</span>
            <Input type="date" className="h-control-sm w-40" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            <Button size="sm" disabled={!selectedArticles.length || !selectedReviewers.length} onClick={() => void handleBulkAssign()}>
              {fa
                ? `تخصیص (${selectedArticles.length} مقاله × ${selectedReviewers.length} داور)`
                : `Assign (${selectedArticles.length} × ${selectedReviewers.length})`}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Articles */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>{fa ? `فهرست مقالات (${filteredArticles.length})` : `Manuscripts (${filteredArticles.length})`}</CardTitle>
            <SearchInput
              className="w-full sm:w-64"
              value={articleSearch}
              onChange={(e) => setArticleSearch(e.target.value)}
              onClear={() => setArticleSearch('')}
              placeholder={fa ? 'جستجو کد یا عنوان...' : 'Search code or title...'}
            />
          </CardHeader>
          <CardContent className="divide-y divide-border/70 p-0">
            {filteredArticles.map((a) => {
              const assignments = a.reviewRounds?.[0]?.assignments || [];
              const checked = selectedArticles.includes(a.id);
              return (
                <div
                  key={a.id}
                  className={`space-y-2 px-5 py-3.5 transition-colors ${checked ? 'bg-primary-soft/35' : 'hover:bg-surface-muted/50'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <label className="flex min-w-0 cursor-pointer items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(selectedArticles, setSelectedArticles, a.id)}
                        className="mt-1"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/articles/${a.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ds-code font-medium text-primary hover:underline"
                          >
                            {a.trackingCode}
                          </Link>
                          <span className="truncate text-sm font-medium text-foreground">{fa ? a.titleFa || a.title : a.title}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">{a.articleType}</div>
                      </div>
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/articles/${a.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={fa ? 'باز کردن مقاله در تب جدید' : 'Open article in new tab'}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary-soft"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>{fa ? 'باز کردن' : 'Open'}</span>
                      </Link>
                      <StatusBadge status={a.status} label={labelStatus(a.status, lang)} />
                    </div>
                  </div>

                  {assignments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 ps-6">
                      {assignments.map((asg: any) => (
                        <Badge key={asg.id} tone={asg.review ? 'success' : 'info'}>
                          {asg.reviewer?.firstName} {asg.reviewer?.lastName} ({formatDate(asg.dueDate, lang)})
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {!filteredArticles.length && (
              <div className="p-6">
                <EmptyState title={fa ? 'مقاله‌ای یافت نشد' : 'No manuscripts found'} />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Reviewers Workload */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>{fa ? `داوران و ظرفیت (${filteredReviewers.length})` : `Reviewers & Workload (${filteredReviewers.length})`}</CardTitle>
            <SearchInput
              className="w-full sm:w-52"
              value={reviewerSearch}
              onChange={(e) => setReviewerSearch(e.target.value)}
              onClear={() => setReviewerSearch('')}
              placeholder={fa ? 'جستجوی داور...' : 'Filter reviewers...'}
            />
          </CardHeader>
          <CardContent className="divide-y divide-border/70 p-0">
            {filteredReviewers.map((r) => {
              const checked = selectedReviewers.includes(r.id);
              const atCap = r.activeLoad >= r.maxAssignments;
              return (
                <label
                  key={r.id}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-5 py-3 transition-colors ${
                    checked ? 'bg-primary-soft/35' : 'hover:bg-surface-muted/50'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <input type="checkbox" checked={checked} onChange={() => toggle(selectedReviewers, setSelectedReviewers, r.id)} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {r.firstName} {r.lastName}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">{r.discipline || r.email}</div>
                    </div>
                  </div>
                  <Badge tone={atCap ? 'danger' : 'neutral'} className="tabular-nums">
                    {r.activeLoad} / {r.maxAssignments}
                  </Badge>
                </label>
              );
            })}
            {!filteredReviewers.length && (
              <div className="p-6">
                <EmptyState title={fa ? 'داوری یافت نشد' : 'No reviewers found'} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <FloatingActionBar
        open={selectedArticles.length > 0 || selectedReviewers.length > 0}
        countLabel={
          fa
            ? `${selectedArticles.length} مقاله × ${selectedReviewers.length} داور`
            : `${selectedArticles.length} articles × ${selectedReviewers.length} reviewers`
        }
        onClear={() => {
          setSelectedArticles([]);
          setSelectedReviewers([]);
        }}
        clearLabel={fa ? 'لغو انتخاب' : 'Clear'}
      >
        <span className="text-xs text-muted-foreground">{fa ? 'مهلت:' : 'Due:'}</span>
        <Input type="date" className="h-control-sm w-36 text-xs" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        <Button size="sm" disabled={!selectedArticles.length || !selectedReviewers.length} onClick={() => void handleBulkAssign()}>
          {fa ? 'تخصیص و ارسال دعوت‌نامه' : 'Assign & Invite'}
        </Button>
      </FloatingActionBar>
    </PageContainer>
  );
}
