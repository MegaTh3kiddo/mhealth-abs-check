'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Pencil, UserPlus } from 'lucide-react';
import { labelStatus } from '@/i18n/dictionaries';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate, formatDateOnly } from '@/lib/date';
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
  FormField,
  Input,
  LoadingState,
  Modal,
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
  const [perfStats, setPerfStats] = useState<any[]>([]);
  const [selectedArticles, setSelectedArticles] = useState<string[]>([]);
  const [selectedReviewers, setSelectedReviewers] = useState<string[]>([]);
  const [articleSearch, setArticleSearch] = useState('');
  const [studyTypeFilter, setStudyTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [assignCountFilter, setAssignCountFilter] = useState('');
  const [matchDomain, setMatchDomain] = useState(true);
  const [pairingSecond, setPairingSecond] = useState(false);
  const [reviewerSearch, setReviewerSearch] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [reviewersPerArticle, setReviewersPerArticle] = useState(2);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [creatingReviewer, setCreatingReviewer] = useState(false);
  const [quickCreds, setQuickCreds] = useState<{ email: string; password: string } | null>(null);
  const [capWarnOpen, setCapWarnOpen] = useState(false);
  const [capWarnList, setCapWarnList] = useState<Array<{ name: string; current: number; adding: number; max: number }>>([]);
  const [editCapTarget, setEditCapTarget] = useState<{ id: string; name: string; maxConcurrent: number } | null>(null);
  const [savingCap, setSavingCap] = useState(false);
  const [pendingSummary, setPendingSummary] = useState<{
    totalPending: number;
    byDueDate: Array<{ dueDate: string; count: number }>;
    byReviewer: Array<{ reviewerId: string; name: string; email: string; pendingCount: number; maxConcurrent: number; earliestDueDate: string }>;
  }>({ totalPending: 0, byDueDate: [], byReviewer: [] });
  const [bulkDueFrom, setBulkDueFrom] = useState('');
  const [bulkDueTo, setBulkDueTo] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [bulkDueIncludeActive, setBulkDueIncludeActive] = useState(false);
  const [savingBulkDue, setSavingBulkDue] = useState(false);
  const [reassignTarget, setReassignTarget] = useState<{ reviewerId: string; name: string; pendingCount: number } | null>(null);
  const [reassignToIds, setReassignToIds] = useState<string[]>([]);
  const [reassignDueDate, setReassignDueDate] = useState('');
  const [savingReassign, setSavingReassign] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<{ reviewerId: string; name: string; pendingCount: number } | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [quickReviewer, setQuickReviewer] = useState({
    firstName: '',
    lastName: '',
    email: '',
    discipline: '',
    password: '',
  });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    if (!activeTenantId || !hasPermission('review:invite')) return;
    setLoading(true);
    setErr(null);
    try {
      const [data, perf, pSum] = await Promise.all([
        apiFetch<{ articles: any[]; reviewers: any[] }>('/reviews/assignment-matrix', {
          tenantId: activeTenantId,
        }),
        apiFetch<any[]>('/reviews/performance', { tenantId: activeTenantId }).catch(() => []),
        apiFetch<any>('/reviews/pending-summary', { tenantId: activeTenantId }).catch(() => ({
          totalPending: 0,
          byDueDate: [],
          byReviewer: [],
        })),
      ]);
      setMatrix(data);
      setPerfStats(perf || []);
      setPendingSummary(pSum || { totalPending: 0, byDueDate: [], byReviewer: [] });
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

  const studyTypes = useMemo(() => {
    const set = new Set<string>();
    for (const a of matrix.articles) {
      if (a.articleType) set.add(a.articleType);
    }
    return Array.from(set).sort();
  }, [matrix.articles]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const a of matrix.articles) {
      const cName = fa ? a.category?.nameFa || a.category?.name : a.category?.name || a.category?.nameFa;
      if (cName) set.add(cName);
    }
    return Array.from(set).sort();
  }, [matrix.articles, fa]);

  const duplicateTitles = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of matrix.articles) {
      const k = String(a.title || a.titleFa || '').trim().toLowerCase();
      if (!k) continue;
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    const dups = new Set<string>();
    for (const [k, cnt] of counts.entries()) {
      if (cnt > 1) dups.add(k);
    }
    return dups;
  }, [matrix.articles]);

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    return matrix.articles.filter((a) => {
      if (studyTypeFilter && a.articleType !== studyTypeFilter) return false;
      if (categoryFilter) {
        const cName = fa ? a.category?.nameFa || a.category?.name : a.category?.name || a.category?.nameFa;
        if (cName !== categoryFilter) return false;
      }
      const asgs = a.reviewRounds?.[0]?.assignments || [];
      const invs = a.reviewRounds?.[0]?.invitations || [];
      const revCount = asgs.length + invs.length;
      const doneCount = asgs.filter((x: any) => Boolean(x.review)).length;
      if (assignCountFilter === '0' && revCount !== 0) return false;
      if (assignCountFilter === '1' && revCount !== 1) return false;
      if (assignCountFilter === 'completed_1' && !(doneCount === 1 && revCount === 1)) return false;
      if (assignCountFilter === '2+' && revCount < 2) return false;
      if (assignCountFilter === 'out_of_scope' && !a.isOutOfScope) return false;
      if (assignCountFilter === 'dup' && !duplicateTitles.has(String(a.title || a.titleFa || '').trim().toLowerCase())) return false;
      if (!q) return true;
      const authorStr = (a.authors || []).map((au: any) => `${au.firstName} ${au.lastName} ${au.email}`).join(' ').toLowerCase();
      return (
        (a.trackingCode || '').toLowerCase().includes(q) ||
        (a.titleFa || '').toLowerCase().includes(q) ||
        (a.title || '').toLowerCase().includes(q) ||
        authorStr.includes(q)
      );
    });
  }, [matrix.articles, articleSearch, studyTypeFilter, categoryFilter, assignCountFilter, duplicateTitles, fa]);

  const filteredReviewers = useMemo(() => {
    const q = reviewerSearch.trim().toLowerCase();
    if (!q) return matrix.reviewers;
    return matrix.reviewers.filter(
      (r) =>
        (r.firstName || '').toLowerCase().includes(q) ||
        (r.lastName || '').toLowerCase().includes(q) ||
        (r.firstNameFa || '').toLowerCase().includes(q) ||
        (r.lastNameFa || '').toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.discipline || '').toLowerCase().includes(q),
    );
  }, [matrix.reviewers, reviewerSearch]);

  const allFilteredArticlesSelected =
    filteredArticles.length > 0 && filteredArticles.every((a) => selectedArticles.includes(a.id));

  const toggleAllFilteredArticles = () => {
    if (allFilteredArticlesSelected) {
      const ids = new Set(filteredArticles.map((a) => a.id));
      setSelectedArticles(selectedArticles.filter((id) => !ids.has(id)));
    } else {
      setSelectedArticles(Array.from(new Set([...selectedArticles, ...filteredArticles.map((a) => a.id)])));
    }
  };

  const executeBulkAssign = async () => {
    try {
      const res = await apiFetch<any>('/reviews/assignments/bulk', {
        method: 'POST',
        body: JSON.stringify({
          articleIds: selectedArticles,
          reviewerIds: selectedReviewers,
          dueDate: new Date(dueDate).toISOString(),
        }),
      });
      const invitedCount = res.invitedCount ?? res.total ?? 0;
      const skippedCoi = res.skippedCoiCount ?? 0;
      toast({
        tone: skippedCoi > 0 && invitedCount === 0 ? 'error' : 'success',
        title: fa
          ? `${invitedCount} تخصیص ثبت شد${skippedCoi > 0 ? ` — ${skippedCoi} مورد به دلیل تعارض منافع (نویسنده/ارسال‌کننده) رد شد` : ''}`
          : `Assigned ${invitedCount}${skippedCoi > 0 ? ` (${skippedCoi} skipped due to COI)` : ''}`,
      });
      setSelectedArticles([]);
      setSelectedReviewers([]);
      setCapWarnOpen(false);
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Bulk assignment failed' });
    }
  };

  const handleBulkAssign = async () => {
    const adding = selectedArticles.length;
    const overloaded = matrix.reviewers
      .filter((r) => selectedReviewers.includes(r.id))
      .map((r) => {
        const current = r.activeWorkload ?? r.activeLoad ?? 0;
        const max = r.maxConcurrent ?? r.maxAssignments ?? 22;
        const name = fa
          ? `${r.firstNameFa || r.firstName} ${r.lastNameFa || r.lastName}`.trim()
          : `${r.firstName} ${r.lastName}`.trim();
        return { name, current, adding, max };
      })
      .filter((x) => x.current >= x.max || x.current + x.adding > x.max);

    if (overloaded.length > 0) {
      setCapWarnList(overloaded);
      setCapWarnOpen(true);
      return;
    }
    await executeBulkAssign();
  };

  const handleBulkDueDateUpdate = async () => {
    if (!bulkDueTo) return;
    setSavingBulkDue(true);
    try {
      const res = await apiFetch<any>('/reviews/invitations/bulk-due-date', {
        method: 'POST',
        body: JSON.stringify({
          newDueDate: new Date(`${bulkDueTo}T00:00:00.000Z`).toISOString(),
          fromDueDate: bulkDueFrom || undefined,
          includeActiveAssignments: bulkDueIncludeActive,
        }),
      });
      toast({
        tone: 'success',
        title: fa
          ? `مهلت ${res.updatedInvitations} دعوت‌نامه${res.updatedAssignments ? ` و ${res.updatedAssignments} تخصیص فعال` : ''} بروزرسانی شد`
          : `Updated ${res.updatedInvitations} invitations${res.updatedAssignments ? ` and ${res.updatedAssignments} active assignments` : ''}`,
      });
      setBulkDueFrom('');
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to update due dates' });
    } finally {
      setSavingBulkDue(false);
    }
  };

  const handleConfirmReassign = async () => {
    if (!reassignTarget || reassignToIds.length === 0) return;
    setSavingReassign(true);
    try {
      const res = await apiFetch<any>('/reviews/invitations/reassign', {
        method: 'POST',
        body: JSON.stringify({
          fromReviewerId: reassignTarget.reviewerId,
          toReviewerIds: reassignToIds,
          newDueDate: reassignDueDate ? new Date(`${reassignDueDate}T00:00:00.000Z`).toISOString() : undefined,
        }),
      });
      toast({
        tone: res.failedCount > 0 && res.movedCount === 0 ? 'error' : 'success',
        title: fa
          ? `${res.movedCount} دعوت‌نامه جابه‌جا شد${res.failedCount > 0 ? ` (${res.failedCount} مورد ناموفق/COI)` : ''}`
          : `Reassigned ${res.movedCount}${res.failedCount > 0 ? ` (${res.failedCount} failed/COI)` : ''}`,
      });
      setReassignTarget(null);
      setReassignToIds([]);
      setReassignDueDate('');
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to reassign invitations' });
    } finally {
      setSavingReassign(false);
    }
  };

  const handleRevokeOneInvitation = async (invitationId: string) => {
    try {
      await apiFetch(`/reviews/invitations/${invitationId}/revoke-one`, { method: 'POST' });
      toast({ tone: 'success', title: fa ? 'دعوت‌نامه حذف شد' : 'Invitation revoked' });
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to revoke invitation' });
    }
  };

  const handleAutoAcceptForReviewer = async (reviewerId: string, name: string) => {
    try {
      const res = await apiFetch<any>('/reviews/invitations/accept-all', {
        method: 'POST',
        body: JSON.stringify({ reviewerId }),
      });
      toast({
        tone: 'success',
        title: fa
          ? `${res.acceptedCount} دعوت‌نامه برای «${name}» مستقیماً فعال شد`
          : `Activated ${res.acceptedCount} assignments for ${name}`,
      });
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to auto-accept' });
    }
  };

  const handleCopyReminderMessage = (r: { name: string; email: string; pendingCount: number; earliestDueDate: string }) => {
    const jalaliDue = formatDateOnly(r.earliestDueDate, 'fa');
    const msg = `سلام ${r.name} عزیز\nوقت بخیر؛ تعداد ${r.pendingCount} چکیده مقاله در سامانه داوری کنگره سلامت همراه برای شما ارسال شده است.\nلطفاً حداکثر تا تاریخ ${jalaliDue} با ورود به سامانه نسبت به پذیرش و داوری آن‌ها اقدام فرمایید:\nhttps://davar.nestorlabs.ir/login\nایمیل ورود: ${r.email}\nبا سپاس از همکاری ارزشمند شما`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(msg).catch(() => {});
    }
    toast({ tone: 'success', title: fa ? `پیام آماده برای «${r.name}» کپی شد` : `Message copied for ${r.name}` });
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      const res = await apiFetch<any>('/reviews/invitations/revoke', {
        method: 'POST',
        body: JSON.stringify({ reviewerId: revokeTarget.reviewerId }),
      });
      toast({
        tone: 'success',
        title: fa
          ? `${res.revokedCount} دعوت‌نامه در انتظار لغو شد`
          : `Revoked ${res.revokedCount} pending invitations`,
      });
      setRevokeTarget(null);
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to revoke invitations' });
    } finally {
      setRevoking(false);
    }
  };

  const handleSaveCapacity = async () => {
    if (!editCapTarget) return;
    const val = Math.max(1, Math.min(500, Number(editCapTarget.maxConcurrent) || 22));
    setSavingCap(true);
    try {
      await apiFetch(`/users/${editCapTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ maxAssignments: val }),
      });
      toast({
        tone: 'success',
        title: fa
          ? `سقف ظرفیت «${editCapTarget.name}» به ${val} تغییر کرد`
          : `Updated capacity for ${editCapTarget.name} to ${val}`,
      });
      setEditCapTarget(null);
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to update capacity' });
    } finally {
      setSavingCap(false);
    }
  };

  const handleAutoRandomAssign = async () => {
    try {
      const res = await apiFetch<any>('/reviews/assignments/auto-random', {
        method: 'POST',
        body: JSON.stringify({
          articleIds: selectedArticles,
          reviewerIds: selectedReviewers,
          reviewersPerArticle,
          onlyUnassigned: true,
          matchDomain,
          dueDate: new Date(dueDate).toISOString(),
        }),
      });
      toast({
        tone: res.failedCount > 0 && res.assignedCount === 0 ? 'error' : 'success',
        title: fa
          ? `توزیع ${matchDomain ? 'هوشمند ' : 'تصادفی '}انجام شد: ${res.assignedCount} تخصیص بدون تعارض منافع${res.failedCount > 0 ? ` (${res.failedCount} مورد ناموفق/تعارض منافع)` : ''}`
          : `Assigned ${res.assignedCount} (${res.failedCount} failed/COI)`,
      });
      setSelectedArticles([]);
      setSelectedReviewers([]);
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Random assignment failed' });
    }
  };

  const handlePairSecondReviewer = async () => {
    if (!selectedReviewers.length) {
      toast({ tone: 'error', title: fa ? 'حداقل یک داور را برای داوری دوم انتخاب کنید' : 'Select at least one reviewer' });
      return;
    }
    setPairingSecond(true);
    try {
      const res = await apiFetch<any>('/reviews/assignments/pair-second', {
        method: 'POST',
        body: JSON.stringify({
          articleIds: selectedArticles.length > 0 ? selectedArticles : undefined,
          reviewerIds: selectedReviewers,
          onlyCompletedOne: true,
          matchDomain,
          dueDate: new Date(dueDate).toISOString(),
        }),
      });
      toast({
        tone: res.failedCount > 0 && res.assignedCount === 0 ? 'error' : 'success',
        title: fa
          ? `${res.assignedCount} مقاله تک‌داوری به داور دوم ارسال شد${res.skippedCount ? ` (${res.skippedCount} مورد واجد شرایط نبود)` : ''}${res.failedCount ? ` • ${res.failedCount} ناموفق` : ''}`
          : `Paired ${res.assignedCount} single-review articles (${res.failedCount} failed)`,
      });
      setSelectedArticles([]);
      setSelectedReviewers([]);
      await load();
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Pairing failed' });
    } finally {
      setPairingSecond(false);
    }
  };

  const handleQuickAddReviewer = async () => {
    if (!quickReviewer.firstName.trim() || !quickReviewer.lastName.trim() || !quickReviewer.email.trim()) {
      toast({
        tone: 'error',
        title: fa ? 'نام، نام خانوادگی و ایمیل الزامی است' : 'First name, last name, and email are required',
      });
      return;
    }
    setCreatingReviewer(true);
    try {
      const payload: any = {
        firstName: quickReviewer.firstName.trim(),
        lastName: quickReviewer.lastName.trim(),
        firstNameFa: quickReviewer.firstName.trim(),
        lastNameFa: quickReviewer.lastName.trim(),
        email: quickReviewer.email.trim().toLowerCase(),
        discipline: quickReviewer.discipline.trim() || undefined,
        roleCode: 'REVIEWER',
        maxConcurrent: 22,
        tenantId: activeTenantId,
      };
      if (quickReviewer.password.trim()) {
        payload.password = quickReviewer.password.trim();
      }
      const created = await apiFetch<any>('/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (created?.generatedPassword) {
        if (navigator?.clipboard?.writeText) {
          navigator.clipboard.writeText(created.generatedPassword).catch(() => {});
        }
        setQuickCreds({ email: created.email, password: created.generatedPassword });
        toast({
          tone: 'success',
          title: fa
            ? `داور «${created.firstName} ${created.lastName}» اضافه شد — رمز تصادفی کپی شد`
            : `Reviewer ${created.email} added — random password copied`,
        });
      } else {
        setQuickAddOpen(false);
        setQuickCreds(null);
        toast({
          tone: 'success',
          title: fa ? `داور «${created.firstName} ${created.lastName}» اضافه شد` : `Reviewer ${created.email} added`,
        });
      }
      setQuickReviewer({ firstName: '', lastName: '', email: '', discipline: '', password: '' });
      await load();
      if (created?.id) {
        setSelectedReviewers((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
      }
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to add reviewer' });
    } finally {
      setCreatingReviewer(false);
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
            {hasPermission('article:view_all') && hasPermission('review:invite') && (
              <Link href="/admin?tab=oversight">
                <Button size="sm" variant="outline">
                  {fa ? 'گزارش داوران غیرفعال و نمرات' : 'Reviewer & Score Oversight'}
                </Button>
              </Link>
            )}
            <span className="text-xs font-medium text-muted-foreground">{fa ? 'مهلت داوری:' : 'Due Date:'}</span>
            <Input type="date" className="h-control-sm w-40" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            {fa && dueDate && (
              <Badge tone="info" className="text-[11px]">{formatDateOnly(dueDate, 'fa')}</Badge>
            )}
            <select
              value={reviewersPerArticle}
              onChange={(e) => setReviewersPerArticle(Number(e.target.value))}
              className="h-control-sm rounded-md border border-border bg-surface px-2 text-xs text-foreground"
              title={fa ? 'تعداد داور به ازای هر مقاله در توزیع تصادفی' : 'Reviewers per article for random split'}
            >
              <option value={1}>{fa ? '۱ داور / مقاله' : '1 rev / article'}</option>
              <option value={2}>{fa ? '۲ داور / مقاله' : '2 rev / article'}</option>
              <option value={3}>{fa ? '۳ داور / مقاله' : '3 rev / article'}</option>
            </select>
            <Button size="sm" variant="outline" disabled={!selectedArticles.length || !selectedReviewers.length} onClick={() => void handleAutoRandomAssign()}>
              {fa
                ? `توزیع تصادفی (${selectedArticles.length} مقاله × ${reviewersPerArticle} داور)`
                : `Random Split (${selectedArticles.length} × ${reviewersPerArticle})`}
            </Button>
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
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={allFilteredArticlesSelected}
                  onChange={toggleAllFilteredArticles}
                />
                <CardTitle>{fa ? `فهرست مقالات (${filteredArticles.length})` : `Manuscripts (${filteredArticles.length})`}</CardTitle>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={assignCountFilter}
                onChange={(e) => setAssignCountFilter(e.target.value)}
                className="h-control-sm rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
              >
                <option value="">{fa ? 'همه وضعیت‌های تخصیص' : 'All assignment states'}</option>
                <option value="0">{fa ? 'بدون داور (۰)' : 'Unassigned (0)'}</option>
                <option value="1">{fa ? '۱ داور (نیاز به دوم)' : '1 reviewer'}</option>
                <option value="completed_1">{fa ? 'تک‌داوری ثبت‌شده (آماده داور دوم)' : '1 completed (ready to pair)'}</option>
                <option value="2+">{fa ? 'کامل (۲+ داور)' : '2+ reviewers'}</option>
                <option value="out_of_scope">{fa ? 'اعلام‌شده خارج از محور' : 'Out of scope'}</option>
                <option value="dup">{fa ? 'مشکوک به تکراری' : 'Duplicate title?'}</option>
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-control-sm rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
              >
                <option value="">{fa ? 'همه محورها' : 'All tracks'}</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={studyTypeFilter}
                onChange={(e) => setStudyTypeFilter(e.target.value)}
                className="h-control-sm rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
              >
                <option value="">{fa ? 'همه انواع مطالعه' : 'All study types'}</option>
                {studyTypes.map((st) => (
                  <option key={st} value={st}>
                    {fa ? st.split('(')[0].trim() : st}
                  </option>
                ))}
              </select>
              <SearchInput
                className="w-full sm:w-56"
                value={articleSearch}
                onChange={(e) => setArticleSearch(e.target.value)}
                onClear={() => setArticleSearch('')}
                placeholder={fa ? 'جستجو کد، عنوان یا نویسنده...' : 'Search code, title, author...'}
              />
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-border/70 p-0">
            {filteredArticles.map((a) => {
              const assignments = a.reviewRounds?.[0]?.assignments || [];
              const pendingInvitations = a.reviewRounds?.[0]?.invitations || [];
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
                          <span dir="auto" className="line-clamp-2 break-words text-sm font-medium leading-snug text-foreground">{fa ? a.titleFa || a.title : a.title}</span>
                          {duplicateTitles.has(String(a.title || a.titleFa || '').trim().toLowerCase()) && (
                            <span className="shrink-0 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                              {fa ? 'تکراری؟' : 'Dup?'}
                            </span>
                          )}
                          {a.isOutOfScope && (
                            <span
                              title={a.outOfScopeReason || ''}
                              className="shrink-0 rounded border border-rose-300 bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800"
                            >
                              {fa ? 'خارج از محور' : 'Out of Scope'}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {a.articleType || '—'}
                          {(a.category?.nameFa || a.category?.name) ? ` • ${fa ? a.category.nameFa || a.category.name : a.category.name}` : ''}
                        </div>
                        {a.authors?.length > 0 && (
                          <div className="mt-0.5 text-[11px] text-muted-foreground/85" dir="auto">
                            {fa ? 'نویسندگان: ' : 'Authors: '}
                            {a.authors
                              .map((au: any) => `${au.firstName || ''} ${au.lastName || ''}`.replace(/\s+-\s*$/, '').trim())
                              .filter(Boolean)
                              .join(fa ? '، ' : ', ')}
                          </div>
                        )}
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

                  {(assignments.length > 0 || pendingInvitations.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 ps-6">
                      {assignments.map((asg: any) => (
                        <Badge key={asg.id} tone={asg.review ? 'success' : 'info'}>
                          {fa
                            ? `${asg.reviewer?.firstNameFa || asg.reviewer?.firstName || ''} ${asg.reviewer?.lastNameFa || asg.reviewer?.lastName || ''}`.trim()
                            : `${asg.reviewer?.firstName || ''} ${asg.reviewer?.lastName || ''}`.trim()}{' '}
                          ({asg.review ? (fa ? 'داوری‌شده' : 'done') : formatDateOnly(asg.dueDate, lang)})
                        </Badge>
                      ))}
                      {pendingInvitations.map((inv: any) => (
                        <Badge key={inv.id} tone="warning">
                          <span>
                            {fa
                              ? `${inv.reviewer?.firstNameFa || inv.reviewer?.firstName || ''} ${inv.reviewer?.lastNameFa || inv.reviewer?.lastName || ''}`.trim()
                              : `${inv.reviewer?.firstName || ''} ${inv.reviewer?.lastName || ''}`.trim()}{' '}
                            ({fa ? `در انتظار — ${formatDateOnly(inv.dueDate, 'fa')}` : `pending — ${formatDateOnly(inv.dueDate, 'en')}`})
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleRevokeOneInvitation(inv.id)}
                            className="ms-1.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full hover:bg-amber-200/80"
                            title={fa ? 'لغو فقط همین دعوت‌نامه' : 'Revoke this invitation'}
                          >
                            ×
                          </button>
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
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>{fa ? `داوران و ظرفیت (${filteredReviewers.length})` : `Reviewers & Workload (${filteredReviewers.length})`}</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              {hasPermission('users:manage') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setQuickCreds(null);
                    setQuickAddOpen(true);
                  }}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{fa ? 'افزودن سریع داور' : 'Quick Add'}</span>
                </Button>
              )}
              <SearchInput
                className="w-full sm:w-44"
                value={reviewerSearch}
                onChange={(e) => setReviewerSearch(e.target.value)}
                onClear={() => setReviewerSearch('')}
                placeholder={fa ? 'جستجوی داور...' : 'Filter reviewers...'}
              />
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-border/70 p-0">
            {filteredReviewers.map((r) => {
              const checked = selectedReviewers.includes(r.id);
              const loadCount = r.activeWorkload ?? r.activeLoad ?? 0;
              const maxCap = r.maxConcurrent ?? r.maxAssignments ?? 22;
              const atCap = loadCount >= maxCap;
              const rName = fa
                ? `${r.firstNameFa || r.firstName} ${r.lastNameFa || r.lastName}`.trim()
                : `${r.firstName} ${r.lastName}`.trim();
              return (
                <div
                  key={r.id}
                  className={`flex items-center justify-between gap-2 px-5 py-3 transition-colors ${
                    checked ? 'bg-primary-soft/35' : 'hover:bg-surface-muted/50'
                  }`}
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                    <input type="checkbox" checked={checked} onChange={() => toggle(selectedReviewers, setSelectedReviewers, r.id)} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">{rName}</div>
                      <div className="truncate text-xs text-muted-foreground">{r.discipline || r.email}</div>
                    </div>
                  </label>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span title={fa ? 'داوری فعال / حداکثر ظرفیت' : 'Active reviews / Max capacity'}>
                      <Badge tone={atCap ? 'danger' : 'neutral'} className="tabular-nums">
                        {`${loadCount} / ${maxCap}`}
                      </Badge>
                    </span>
                    {hasPermission('users:manage') && (
                      <button
                        type="button"
                        onClick={() => setEditCapTarget({ id: r.id, name: rName, maxConcurrent: maxCap })}
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-border text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                        title={fa ? 'تغییر سقف ظرفیت داور' : 'Edit reviewer capacity'}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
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

      {/* Reviewer Evaluation & Performance Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            {fa ? `ارزیابی عملکرد داوران (${perfStats.length})` : `Reviewer Performance Metrics (${perfStats.length})`}
          </CardTitle>
          <span className="text-xs text-muted-foreground">
            {fa
              ? 'پایش تعداد داوری، نرخ تحویل به‌موقع، میانگین اختلاف نمره با AI و میانگین اختلاف با داور دوم'
              : 'Track review count, on-time rate, avg gap vs. AI, and avg gap vs. peer reviewers'}
          </span>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-xs">
            <thead className="border-y border-border bg-surface-muted/60 text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 text-start">{fa ? 'نام داور' : 'Reviewer'}</th>
                <th className="px-4 py-2.5 text-start">{fa ? 'رشته / تخصص' : 'Discipline'}</th>
                <th className="px-4 py-2.5 text-center">{fa ? 'تعداد داوری تکمیل‌شده' : 'Completed'}</th>
                <th className="px-4 py-2.5 text-center">{fa ? 'تحویل به‌موقع' : 'On-Time Rate'}</th>
                <th className="px-4 py-2.5 text-center">{fa ? 'میانگین اختلاف با AI' : 'Avg Gap vs AI'}</th>
                <th className="px-4 py-2.5 text-center">{fa ? 'میانگین اختلاف با داور دوم' : 'Avg Gap vs Peer'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {perfStats.map((p) => (
                <tr key={p.id} className="hover:bg-surface-muted/30">
                  <td className="px-4 py-2.5 font-medium text-foreground">
                    {p.name}
                    <div className="text-[11px] text-muted-foreground">{p.email}</div>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {p.discipline || '—'}
                    {p.researchFields?.length > 0 && (
                      <div className="mt-0.5 flex flex-wrap gap-1">
                        {p.researchFields.slice(0, 3).map((rf: string, idx: number) => (
                          <Badge key={idx} tone="neutral">{rf}</Badge>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-center font-semibold tabular-nums">
                    {p.completedCount}
                    {p.activeCount > 0 && (
                      <span className="ms-1 text-[11px] font-normal text-muted-foreground">({p.activeCount} فعال)</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-center tabular-nums">
                    {p.onTimeRate !== null ? (
                      <Badge tone={p.onTimeRate >= 80 ? 'success' : p.onTimeRate >= 50 ? 'warning' : 'danger'}>
                        {p.onTimeRate}% ({p.onTimeCount}/{p.completedCount})
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-center tabular-nums">
                    {p.avgGapVsAi !== null ? (
                      <Badge tone={p.avgGapVsAi >= 15 ? 'warning' : 'info'}>{p.avgGapVsAi}%</Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-center tabular-nums">
                    {p.avgGapVsOtherReviewer !== null ? (
                      <Badge tone={p.avgGapVsOtherReviewer >= 15 ? 'warning' : 'info'}>{p.avgGapVsOtherReviewer}%</Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {!perfStats.length && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-muted-foreground">
                    {fa ? 'هنوز داده‌ای برای ارزیابی عملکرد داوران ثبت نشده است.' : 'No reviewer performance data yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Pending Invitations Management Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>
              {fa
                ? `مدیریت دعوت‌نامه‌های در انتظار (${pendingSummary.totalPending})`
                : `Pending Invitations Manager (${pendingSummary.totalPending})`}
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {fa
                ? 'تغییر گروهی مهلت داوری، لغو دعوت‌نامه‌های در انتظار و بازتخصیص مساوی (ضد تعارض منافع) بین داوران دیگر'
                : 'Bulk update due dates, revoke pending invitations, or reassign evenly with COI protection'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkDueFrom}
              onChange={(e) => setBulkDueFrom(e.target.value)}
              className="h-control-sm rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            >
              <option value="">{fa ? 'همه تاریخ‌های فعلی' : 'All current due dates'}</option>
              {pendingSummary.byDueDate.map((d) => (
                <option key={d.dueDate} value={d.dueDate}>
                  {fa ? `${formatDateOnly(d.dueDate, 'fa')} (${d.count})` : `${d.dueDate} (${d.count})`}
                </option>
              ))}
            </select>
            <span className="text-xs text-muted-foreground">{fa ? '←' : '→'}</span>
            <Input type="date" className="h-control-sm w-36 text-xs" value={bulkDueTo} onChange={(e) => setBulkDueTo(e.target.value)} />
            {fa && bulkDueTo && <Badge tone="info" className="text-[11px]">{formatDateOnly(bulkDueTo, 'fa')}</Badge>}
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={bulkDueIncludeActive}
                onChange={(e) => setBulkDueIncludeActive(e.target.checked)}
              />
              <span>{fa ? 'شامل داوری‌های پذیرفته‌شده' : 'Include active'}</span>
            </label>
            <Button size="sm" variant="outline" disabled={savingBulkDue || !bulkDueTo} onClick={() => void handleBulkDueDateUpdate()}>
              {savingBulkDue ? (fa ? 'در حال ثبت...' : 'Updating...') : (fa ? 'تغییر گروهی مهلت' : 'Update Due Date')}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 p-0">
          {pendingSummary.byDueDate.length > 0 && (
            <div className="flex flex-wrap gap-2 border-b border-border/70 px-5 py-3">
              {pendingSummary.byDueDate.map((d) => (
                <Badge key={d.dueDate} tone="info" className="tabular-nums">
                  {fa ? `${formatDateOnly(d.dueDate, 'fa')}: ${d.count} دعوت‌نامه` : `${d.dueDate}: ${d.count} pending`}
                </Badge>
              ))}
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-border bg-surface-muted/60 text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 text-start">{fa ? 'نام داور' : 'Reviewer'}</th>
                  <th className="px-4 py-2.5 text-center">{fa ? 'دعوت در انتظار' : 'Pending'}</th>
                  <th className="px-4 py-2.5 text-center">{fa ? 'نزدیک‌ترین مهلت' : 'Earliest Due'}</th>
                  <th className="px-4 py-2.5 text-end">{fa ? 'عملیات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {pendingSummary.byReviewer.map((r) => (
                  <tr key={r.reviewerId} className="hover:bg-surface-muted/30">
                    <td className="px-4 py-2.5 font-medium text-foreground">
                      {r.name}
                      <div className="text-[11px] text-muted-foreground">{r.email}</div>
                    </td>
                    <td className="px-4 py-2.5 text-center tabular-nums">
                      <Badge tone="warning">{r.pendingCount}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-center tabular-nums text-muted-foreground">
                      {r.earliestDueDate < new Date().toISOString().slice(0, 10) ? (
                        <Badge tone="danger">{fa ? `تأخیر — ${formatDateOnly(r.earliestDueDate, 'fa')}` : `Overdue (${r.earliestDueDate})`}</Badge>
                      ) : (
                        formatDateOnly(r.earliestDueDate, lang)
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-end">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCopyReminderMessage(r)}
                        >
                          {fa ? 'کپی پیام' : 'Copy Msg'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleAutoAcceptForReviewer(r.reviewerId, r.name)}
                        >
                          {fa ? 'تخصیص مستقیم' : 'Auto-Accept'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setReassignTarget({ reviewerId: r.reviewerId, name: r.name, pendingCount: r.pendingCount });
                            setReassignToIds([]);
                            setReassignDueDate('');
                          }}
                        >
                          {fa ? 'بازتخصیص' : 'Reassign'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setRevokeTarget({ reviewerId: r.reviewerId, name: r.name, pendingCount: r.pendingCount })}
                        >
                          {fa ? 'لغو همه' : 'Revoke'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!pendingSummary.byReviewer.length && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-muted-foreground">
                      {fa ? 'هیچ دعوت‌نامه در انتظاری وجود ندارد.' : 'No pending invitations.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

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
        {fa && dueDate && (
          <Badge tone="info" className="text-[11px]">{formatDateOnly(dueDate, 'fa')}</Badge>
        )}
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-foreground">
          <input type="checkbox" checked={matchDomain} onChange={(e) => setMatchDomain(e.target.checked)} />
          <span>{fa ? 'تطبیق هوشمند محور/تخصص' : 'Smart domain match'}</span>
        </label>
        <Button size="sm" variant="outline" disabled={!selectedReviewers.length || pairingSecond} onClick={() => void handlePairSecondReviewer()}>
          {pairingSecond ? (fa ? 'در حال ارسال...' : 'Pairing...') : (fa ? 'تک‌داوری ← داور دوم' : 'Pair 2nd Reviewer')}
        </Button>
        <Button size="sm" variant="outline" disabled={!selectedArticles.length || !selectedReviewers.length} onClick={() => void handleAutoRandomAssign()}>
          {fa ? 'توزیع تصادفی (ضد تعارض منافع)' : 'Random Balanced (COI-safe)'}
        </Button>
        <Button size="sm" disabled={!selectedArticles.length || !selectedReviewers.length} onClick={() => void handleBulkAssign()}>
          {fa ? 'تخصیص همه به همه' : 'Assign All'}
        </Button>
      </FloatingActionBar>
      <Modal
        open={quickAddOpen}
        onClose={() => {
          setQuickAddOpen(false);
          setQuickCreds(null);
        }}
        title={fa ? 'افزودن سریع داور جدید' : 'Quick Add Reviewer'}
        size="md"
        footer={
          quickCreds ? (
            <Button
              size="sm"
              onClick={() => {
                setQuickAddOpen(false);
                setQuickCreds(null);
              }}
            >
              {fa ? 'بستن' : 'Close'}
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={() => setQuickAddOpen(false)}>
                {fa ? 'انصراف' : 'Cancel'}
              </Button>
              <Button size="sm" disabled={creatingReviewer} onClick={() => void handleQuickAddReviewer()}>
                <UserPlus className="h-3.5 w-3.5" />
                {creatingReviewer ? (fa ? 'در حال ثبت...' : 'Adding...') : (fa ? 'ثبت داور' : 'Add Reviewer')}
              </Button>
            </>
          )
        }
      >
        {quickCreds ? (
          <div className="space-y-3 text-sm">
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
              {fa
                ? 'داور با موفقیت ایجاد شد و به لیست داوران اضافه و انتخاب شد. اطلاعات ورود را یادداشت و برای ایشان ارسال کنید:'
                : 'Reviewer created and selected. Share these login details securely:'}
            </div>
            <div className="space-y-2 rounded-md border border-border bg-surface-muted/50 p-3 text-xs" dir="ltr">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Email:</span>
                <span className="font-mono font-semibold">{quickCreds.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Password:</span>
                <span className="font-mono font-semibold">{quickCreds.password}</span>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const txt = `Email: ${quickCreds.email}\nPassword: ${quickCreds.password}`;
                navigator?.clipboard?.writeText(txt).catch(() => {});
                toast({ tone: 'success', title: fa ? 'ایمیل و رمز کپی شد' : 'Credentials copied' });
              }}
            >
              {fa ? 'کپی ایمیل و رمز عبور' : 'Copy Email & Password'}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label={fa ? 'نام' : 'First Name'} required>
              <Input
                value={quickReviewer.firstName}
                onChange={(e) => setQuickReviewer({ ...quickReviewer, firstName: e.target.value })}
                placeholder={fa ? 'مثلاً علی' : 'e.g. Ali'}
              />
            </FormField>
            <FormField label={fa ? 'نام خانوادگی' : 'Last Name'} required>
              <Input
                value={quickReviewer.lastName}
                onChange={(e) => setQuickReviewer({ ...quickReviewer, lastName: e.target.value })}
                placeholder={fa ? 'مثلاً رضایی' : 'e.g. Rezaei'}
              />
            </FormField>
            <FormField label={fa ? 'ایمیل' : 'Email'} required>
              <Input
                dir="ltr"
                type="email"
                value={quickReviewer.email}
                onChange={(e) => setQuickReviewer({ ...quickReviewer, email: e.target.value })}
                placeholder="reviewer@example.com"
              />
            </FormField>
            <FormField label={fa ? 'رشته / تخصص (اختیاری)' : 'Discipline (optional)'}>
              <Input
                value={quickReviewer.discipline}
                onChange={(e) => setQuickReviewer({ ...quickReviewer, discipline: e.target.value })}
                placeholder={fa ? 'مثلاً سلامت دیجیتال' : 'e.g. Digital Health'}
              />
            </FormField>
            <div className="sm:col-span-2">
              <FormField label={fa ? 'رمز عبور (اختیاری — خالی = تولید تصادفی)' : 'Password (optional — blank = auto-generate)'}>
                <Input
                  dir="ltr"
                  type="text"
                  value={quickReviewer.password}
                  onChange={(e) => setQuickReviewer({ ...quickReviewer, password: e.target.value })}
                  placeholder={fa ? 'خالی بگذارید تا رمز رندوم ساخته شود' : 'Leave blank to auto-generate'}
                />
              </FormField>
            </div>
          </div>
        )}
      </Modal>
      {/* Capacity Override Warning Modal */}
      <Modal
        open={capWarnOpen}
        onClose={() => setCapWarnOpen(false)}
        title={fa ? 'هشدار: تکمیل یا عبور از سقف ظرفیت داور' : 'Warning: Reviewer Capacity Reached'}
        size="md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCapWarnOpen(false)}>
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button size="sm" onClick={() => void executeBulkAssign()}>
              {fa ? 'تایید و تخصیص به هر حال' : 'Confirm & Assign Anyway'}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            {fa
              ? 'حواست باشه! ظرفیت داور(های) زیر پر شده یا با این تخصیص از سقف مجاز رد میشه. اگر مطمئنی می‌تونی دستی اضافه کنی:'
              : 'Heads up! The following reviewer(s) are at or will exceed their capacity. You can still confirm to assign manually:'}
          </div>
          <ul className="space-y-1.5 text-xs">
            {capWarnList.map((item, idx) => (
              <li key={idx} className="flex items-center justify-between rounded border border-border bg-surface-muted/40 px-3 py-2">
                <span className="font-medium text-foreground">{item.name}</span>
                <Badge tone="danger" className="tabular-nums">
                  {fa
                    ? `فعلی: ${item.current} + جدید: ${item.adding} = ${item.current + item.adding} (سقف: ${item.max})`
                    : `${item.current} + ${item.adding} = ${item.current + item.adding} / ${item.max}`}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      </Modal>

      {/* Edit Reviewer Capacity Modal */}
      <Modal
        open={Boolean(editCapTarget)}
        onClose={() => setEditCapTarget(null)}
        title={fa ? 'تنظیم سقف ظرفیت داور' : 'Edit Reviewer Capacity'}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditCapTarget(null)}>
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button size="sm" disabled={savingCap} onClick={() => void handleSaveCapacity()}>
              {savingCap ? (fa ? 'در حال ذخیره...' : 'Saving...') : (fa ? 'ذخیره سقف' : 'Save Capacity')}
            </Button>
          </>
        }
      >
        {editCapTarget && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-muted-foreground">
              {fa ? `داور: ${editCapTarget.name}` : `Reviewer: ${editCapTarget.name}`}
            </p>
            <FormField label={fa ? 'حداکثر تعداد داوری هم‌زمان (۱ تا ۵۰۰)' : 'Max concurrent reviews (1–500)'} required>
              <Input
                type="number"
                min={1}
                max={500}
                value={editCapTarget.maxConcurrent}
                onChange={(e) => setEditCapTarget({ ...editCapTarget, maxConcurrent: Number(e.target.value) })}
              />
            </FormField>
          </div>
        )}
      </Modal>
      {/* Reassign Pending Invitations Modal */}
      <Modal
        open={Boolean(reassignTarget)}
        onClose={() => setReassignTarget(null)}
        title={fa ? 'بازتخصیص دعوت‌نامه‌های در انتظار' : 'Reassign Pending Invitations'}
        size="md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setReassignTarget(null)}>
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button size="sm" disabled={savingReassign || !reassignToIds.length} onClick={() => void handleConfirmReassign()}>
              {savingReassign ? (fa ? 'در حال جابه‌جایی...' : 'Reassigning...') : (fa ? 'تایید و بازتخصیص مساوی' : 'Confirm & Reassign')}
            </Button>
          </>
        }
      >
        {reassignTarget && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-muted-foreground">
              {fa
                ? `جابه‌جایی ${reassignTarget.pendingCount} دعوت‌نامه در انتظار از «${reassignTarget.name}» به داوران انتخاب‌شده (با چک تعارض منافع و تقسیم مساوی):`
                : `Move ${reassignTarget.pendingCount} pending invitations from ${reassignTarget.name} evenly (COI-safe):`}
            </p>
            <FormField label={fa ? 'مهلت جدید (اختیاری — خالی = حفظ مهلت فعلی)' : 'New due date (optional)'}>
              <Input type="date" value={reassignDueDate} onChange={(e) => setReassignDueDate(e.target.value)} />
            </FormField>
            <div className="max-h-60 space-y-1.5 overflow-y-auto rounded-md border border-border p-2">
              {matrix.reviewers
                .filter((r) => r.id !== reassignTarget.reviewerId)
                .map((r) => {
                  const rName = fa
                    ? `${r.firstNameFa || r.firstName} ${r.lastNameFa || r.lastName}`.trim()
                    : `${r.firstName} ${r.lastName}`.trim();
                  const checked = reassignToIds.includes(r.id);
                  return (
                    <label key={r.id} className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 hover:bg-surface-muted/50">
                      <span className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setReassignToIds(checked ? reassignToIds.filter((id) => id !== r.id) : [...reassignToIds, r.id])
                          }
                        />
                        <span className="font-medium text-foreground">{rName}</span>
                      </span>
                      <Badge tone="neutral" className="tabular-nums">
                        {(r.activeWorkload ?? 0)} / {(r.maxConcurrent ?? 22)}
                      </Badge>
                    </label>
                  );
                })}
            </div>
          </div>
        )}
      </Modal>

      {/* Revoke Pending Invitations Confirmation Modal */}
      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title={fa ? 'تایید لغو دعوت‌نامه‌های در انتظار' : 'Confirm Revoke Pending Invitations'}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setRevokeTarget(null)}>
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button size="sm" disabled={revoking} onClick={() => void handleConfirmRevoke()}>
              {revoking ? (fa ? 'در حال لغو...' : 'Revoking...') : (fa ? 'تایید و لغو همه' : 'Confirm Revoke')}
            </Button>
          </>
        }
      >
        {revokeTarget && (
          <p className="text-sm text-muted-foreground">
            {fa
              ? `آیا مطمئنی که می‌خواهی همه‌ی ${revokeTarget.pendingCount} دعوت‌نامه در انتظار «${revokeTarget.name}» لغو بشن؟ داوری‌های پذیرفته‌شده یا تکمیل‌شده دست نمی‌خورن.`
              : `Revoke all ${revokeTarget.pendingCount} pending invitations for ${revokeTarget.name}? Accepted or completed reviews will not be touched.`}
          </p>
        )}
      </Modal>
    </PageContainer>
  );
}
