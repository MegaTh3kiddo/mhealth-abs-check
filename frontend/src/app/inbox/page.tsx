'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Inbox as InboxIcon,
  UserCheck,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
  SearchInput,
  StatusBadge,
  Tabs,
} from '@/design-system';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { labelInvitationStatus, labelStatus } from '@/i18n/dictionaries';
import { formatDate } from '@/lib/date';
import { getWorkflowStageInfo } from '@/components/ArticleWorkflow';

type TaskPriority = 'HIGH' | 'MEDIUM' | 'NORMAL';

interface DerivedTask {
  id: string;
  title: string;
  articleTitle: string;
  trackingCode: string;
  requiredAction: string;
  priority: TaskPriority;
  deadline?: string | null;
  status: string;
  statusLabel: string;
  responsibleRole: string;
  href: string;
  actionLabel: string;
  category: 'screening' | 'assignment' | 'review' | 'decision' | 'revision';
}

export default function TaskInboxPage() {
  const { user, activeTenantId, lang, hasPermission } = useAuth();
  const fa = lang === 'fa';

  const [loading, setLoading] = useState(true);
  const [articles, setArticles] = useState<any[]>([]);
  const [workspace, setWorkspace] = useState<{ invitations: any[]; assignments: any[] }>({
    invitations: [],
    assignments: [],
  });
  const [tab, setTab] = useState<string>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!activeTenantId || !user) return;
    setLoading(true);
    const promises: Promise<any>[] = [
      apiFetch<any>('/articles?limit=100', { tenantId: activeTenantId }).catch(() => ({ items: [] })),
    ];
    if (hasPermission('review:submit')) {
      promises.push(
        apiFetch<any>('/reviews/my-workspace', { tenantId: activeTenantId }).catch(() => ({
          invitations: [],
          assignments: [],
        }))
      );
    } else {
      promises.push(Promise.resolve({ invitations: [], assignments: [] }));
    }

    Promise.all(promises)
      .then(([artRes, wsRes]) => {
        setArticles(artRes?.items || []);
        setWorkspace({
          invitations: wsRes?.invitations || [],
          assignments: wsRes?.assignments || [],
        });
      })
      .finally(() => setLoading(false));
  }, [activeTenantId, user, hasPermission]);

  const tasks = useMemo<DerivedTask[]>(() => {
    const list: DerivedTask[] = [];
    const canViewAll = hasPermission('article:view_all');
    const canScreen = hasPermission('stage:check') || hasPermission('article:technical_check');
    const canInvite = hasPermission('review:invite');
    const canDecide = hasPermission('article:decide') || hasPermission('article:view_all');
    const canReview = hasPermission('review:submit');

    // 1. Reviewer tasks from /reviews/my-workspace
    if (canReview) {
      for (const inv of workspace.invitations) {
        if (inv.status === 'PENDING') {
          const art = inv.round?.article || inv.article || {};
          list.push({
            id: `inv-${inv.id}`,
            title: fa ? 'پاسخ به دعوت‌نامه داوری علمی' : 'Respond to Peer Review Invitation',
            articleTitle: (fa ? art.titleFa || art.title : art.title) || '—',
            trackingCode: art.trackingCode || '—',
            requiredAction: fa ? 'مشاهده چکیده و پذیرش یا عدم پذیرش داوری' : 'Preview abstract and accept or decline review',
            priority: 'HIGH',
            deadline: inv.dueDate || inv.dueAt || inv.expiresAt,
            status: 'PENDING',
            statusLabel: labelInvitationStatus('PENDING', lang),
            responsibleRole: fa ? 'داور علمی' : 'Reviewer',
            href: '/reviewer',
            actionLabel: fa ? 'مشاهده و پاسخ به دعوت' : 'Respond to Invitation',
            category: 'review',
          });
        }
      }

      for (const asg of workspace.assignments) {
        const isReopened = Boolean(asg.review && asg.review.isLocked === false);
        if ((!asg.review && !asg.completedAt) || isReopened) {
          const art = asg.round?.article || asg.article || {};
          const due = asg.dueDate || asg.dueAt;
          const overdue = due ? new Date(due).getTime() < Date.now() : false;
          list.push({
            id: `rev-${asg.id}`,
            title: isReopened
              ? fa
                ? 'داوری بازگشایی‌شده جهت اصلاح و ثبت مجدد'
                : 'Reopened Review (Edit & Resubmit)'
              : overdue
                ? fa
                  ? 'داوری علمی (مهلت گذشته)'
                  : 'Peer Review (Overdue)'
                : fa
                  ? 'انجام داوری علمی مقاله'
                  : 'Complete Peer Review',
            articleTitle: (fa ? art.titleFa || art.title : art.title) || '—',
            trackingCode: art.trackingCode || '—',
            requiredAction: isReopened
              ? fa
                ? 'اصلاح چک‌لیست/نمرات طبق تذکر دبیر و ثبت نهایی مجدد'
                : 'Edit review per editor note and resubmit'
              : fa
                ? 'مطالعه چکیده/فایل و ثبت امتیاز معیارها و نظر داوری'
                : 'Evaluate manuscript criteria and submit review',
            priority: isReopened || overdue ? 'HIGH' : 'MEDIUM',
            deadline: due,
            status: 'UNDER_REVIEW',
            statusLabel: isReopened
              ? (fa ? 'بازگشایی‌شده' : 'Reopened')
              : (fa ? 'در انتظار تکمیل داوری' : 'Pending Review'),
            responsibleRole: fa ? 'داور علمی' : 'Reviewer',
            href: `/reviewer`,
            actionLabel: isReopened
              ? (fa ? 'اصلاح و ثبت مجدد' : 'Edit & Resubmit')
              : (fa ? 'شروع / ادامه داوری' : 'Open Review Workspace'),
            category: 'review',
          });
        }
      }
    }

    // 2. Editorial / Technical / Author tasks derived from /articles
    for (const a of articles) {
      const stageInfo = getWorkflowStageInfo(a.status, lang);
      const titleText = (fa ? a.titleFa || a.title : a.title) || a.trackingCode;

      if (canScreen && ['SUBMITTED', 'TECHNICAL_CHECK', 'INITIAL_SCREENING'].includes(a.status)) {
        list.push({
          id: `scr-${a.id}`,
          title: fa ? 'بررسی اولیه و کنترل فنی مقاله' : 'Initial Screening & Technical Check',
          articleTitle: titleText,
          trackingCode: a.trackingCode,
          requiredAction: stageInfo.nextAction,
          priority: 'HIGH',
          deadline: null,
          status: a.status,
          statusLabel: labelStatus(a.status, lang),
          responsibleRole: stageInfo.responsibleRole,
          href: `/articles/${a.id}`,
          actionLabel: fa ? 'بررسی اولیه مقاله' : 'Screen Article',
          category: 'screening',
        });
      } else if (
        canInvite &&
        ['AWAITING_EDITOR_ASSIGNMENT', 'AWAITING_REVIEWER_ASSIGNMENT', 'RESUBMITTED'].includes(a.status)
      ) {
        list.push({
          id: `asg-${a.id}`,
          title:
            a.status === 'RESUBMITTED'
              ? fa
                ? 'ارجاع نسخه اصلاح‌شده به داوران'
                : 'Route Revised Manuscript to Reviewers'
              : fa
                ? 'تخصیص داور تخصصی به مقاله'
                : 'Assign Reviewers to Manuscript',
          articleTitle: titleText,
          trackingCode: a.trackingCode,
          requiredAction: stageInfo.nextAction,
          priority: 'HIGH',
          deadline: null,
          status: a.status,
          statusLabel: labelStatus(a.status, lang),
          responsibleRole: stageInfo.responsibleRole,
          href: `/assignments?articleId=${a.id}`,
          actionLabel: fa ? 'تخصیص داور' : 'Assign Reviewers',
          category: 'assignment',
        });
      } else if (canDecide && ['REVIEW_COMPLETED', 'AWAITING_DECISION'].includes(a.status)) {
        list.push({
          id: `dec-${a.id}`,
          title: fa ? 'ثبت تصمیم علمی نهایی' : 'Record Final Scientific Decision',
          articleTitle: titleText,
          trackingCode: a.trackingCode,
          requiredAction: stageInfo.nextAction,
          priority: 'HIGH',
          deadline: null,
          status: a.status,
          statusLabel: labelStatus(a.status, lang),
          responsibleRole: stageInfo.responsibleRole,
          href: '/decisions',
          actionLabel: fa ? 'تصمیم‌گیری علمی' : 'Make Decision',
          category: 'decision',
        });
      } else if (
        a.submitterId === user?.id &&
        ['DRAFT', 'MINOR_REVISION', 'MAJOR_REVISION'].includes(a.status)
      ) {
        list.push({
          id: `aut-${a.id}`,
          title:
            a.status === 'DRAFT'
              ? fa
                ? 'تکمیل و ارسال پیش‌نویس مقاله'
                : 'Complete & Submit Draft'
              : fa
                ? 'ارسال نسخه اصلاح‌شده مقاله'
                : 'Submit Revised Manuscript',
          articleTitle: titleText,
          trackingCode: a.trackingCode,
          requiredAction: stageInfo.nextAction,
          priority: a.status === 'DRAFT' ? 'NORMAL' : 'HIGH',
          deadline: null,
          status: a.status,
          statusLabel: labelStatus(a.status, lang),
          responsibleRole: fa ? 'نویسنده' : 'Author',
          href: `/articles/${a.id}`,
          actionLabel:
            a.status === 'DRAFT'
              ? fa
                ? 'ادامه و ارسال مقاله'
                : 'Continue Submission'
              : fa
                ? 'ارسال نسخه اصلاحی'
                : 'Upload Revision',
          category: 'revision',
        });
      } else if (canViewAll && a.status === 'REVIEWER_INVITATION') {
        list.push({
          id: `wait-${a.id}`,
          title: fa ? 'پیگیری دعوت‌نامه‌های در انتظار پاسخ' : 'Follow Up Pending Reviewer Invitations',
          articleTitle: titleText,
          trackingCode: a.trackingCode,
          requiredAction: stageInfo.nextAction,
          priority: 'MEDIUM',
          deadline: null,
          status: a.status,
          statusLabel: labelStatus(a.status, lang),
          responsibleRole: stageInfo.responsibleRole,
          href: `/assignments?articleId=${a.id}`,
          actionLabel: fa ? 'مدیریت دعوت‌ها' : 'Manage Invitations',
          category: 'assignment',
        });
      }
    }

    const weight = { HIGH: 0, MEDIUM: 1, NORMAL: 2 };
    return list.sort((a, b) => weight[a.priority] - weight[b.priority]);
  }, [articles, workspace, hasPermission, user?.id, fa, lang]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((item) => {
      if (tab !== 'all' && item.category !== tab) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.articleTitle.toLowerCase().includes(q) ||
        item.trackingCode.toLowerCase().includes(q)
      );
    });
  }, [tasks, tab, search]);

  const priorityBadge = (p: TaskPriority) => {
    if (p === 'HIGH') return <Badge tone="danger">{fa ? 'اقدام فوری' : 'Urgent'}</Badge>;
    if (p === 'MEDIUM') return <Badge tone="warning">{fa ? 'مهم' : 'Medium'}</Badge>;
    return <Badge tone="neutral">{fa ? 'عادی' : 'Normal'}</Badge>;
  };

  const tabItems = [
    { key: 'all', label: `${fa ? 'همه وظایف' : 'All Tasks'} (${tasks.length})` },
    { key: 'review', label: `${fa ? 'داوری علمی' : 'Reviews'} (${tasks.filter((t) => t.category === 'review').length})` },
    { key: 'screening', label: `${fa ? 'بررسی اولیه' : 'Screening'} (${tasks.filter((t) => t.category === 'screening').length})` },
    { key: 'assignment', label: `${fa ? 'تخصیص داور' : 'Assignments'} (${tasks.filter((t) => t.category === 'assignment').length})` },
    { key: 'decision', label: `${fa ? 'تصمیم علمی' : 'Decisions'} (${tasks.filter((t) => t.category === 'decision').length})` },
    { key: 'revision', label: `${fa ? 'اصلاحات / پیش‌نویس' : 'Revisions / Drafts'} (${tasks.filter((t) => t.category === 'revision').length})` },
  ];

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title={fa ? 'کارتابل و وظایف من' : 'My Task Inbox'}
        description={
          fa
            ? 'صف یکپارچه کارهای نیازمند اقدام بر اساس نقش و وضعیت واقعی پرونده‌های علمی'
            : 'Unified actionable queue derived from live manuscript workflow states and your role permissions'
        }
        actions={
          <Link href="/help">
            <Button variant="outline" size="sm">
              {fa ? 'راهنمای فرآیند' : 'Workflow Guide'}
            </Button>
          </Link>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs items={tabItems} activeKey={tab} onChange={setTab} />
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={fa ? 'جستجو بر اساس کد رهگیری یا عنوان...' : 'Search by tracking ID or title...'}
          className="sm:w-72"
        />
      </div>

      {loading ? (
        <LoadingState />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-10 w-10 text-success" />}
          title={fa ? 'کارتابل شما پاک است!' : 'Your inbox is clear!'}
          description={
            fa
              ? 'در حال حاضر هیچ وظیفه فوری یا معوقی برای نقش شما ثبت نشده است.'
              : 'No pending or overdue workflow tasks require your action right now.'
          }
          action={
            <Link href="/articles">
              <Button variant="outline" size="sm">
                <InboxIcon className="h-4 w-4 me-1.5" />
                {fa ? 'مشاهده مقالات ارسالی' : 'Browse Submissions'}
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => (
            <Card key={task.id} className="transition-colors hover:border-border-strong">
              <CardContent className="p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {priorityBadge(task.priority)}
                      <span dir="ltr" className="font-mono text-xs font-semibold text-primary">
                        {task.trackingCode}
                      </span>
                      <StatusBadge status={task.status} label={task.statusLabel} />
                    </div>

                    <div className="text-sm font-semibold text-foreground">{task.title}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {fa ? 'مقاله: ' : 'Article: '}
                      <span className="text-foreground font-medium">{task.articleTitle}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5 text-primary" />
                        {task.requiredAction}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="h-3.5 w-3.5" />
                        {task.responsibleRole}
                      </span>
                      {task.deadline && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {fa ? 'مهلت: ' : 'Due: '}
                          {formatDate(task.deadline, lang)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link href={task.href}>
                      <Button size="sm">
                        <span>{task.actionLabel}</span>
                        {fa ? <ArrowLeft className="h-3.5 w-3.5 ms-1.5" /> : <ArrowRight className="h-3.5 w-3.5 ms-1.5" />}
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
