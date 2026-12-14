'use client';

import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  RotateCcw,
  UserCheck,
  ArrowRight,
  ArrowLeft,
  Calendar,
  Ban,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Badge, StatusBadge, Timeline, cn } from '@/design-system';
import { labelDecision, labelStatus, type Lang } from '@/i18n/dictionaries';

export type WorkflowStageId =
  | 'SUBMISSION'
  | 'INITIAL_SCREENING'
  | 'REVIEWER_ASSIGNMENT'
  | 'PEER_REVIEW'
  | 'REVISION'
  | 'SCIENTIFIC_DECISION'
  | 'FINAL_OUTCOME';

export interface WorkflowStageDef {
  id: WorkflowStageId;
  order: number;
  titleFa: string;
  titleEn: string;
  descFa: string;
  descEn: string;
}

export const WORKFLOW_STAGES: WorkflowStageDef[] = [
  {
    id: 'SUBMISSION',
    order: 1,
    titleFa: 'ثبت مقاله',
    titleEn: 'Submission',
    descFa: 'ثبت مشخصات، چکیده ساختاریافته و بارگذاری فایل‌ها',
    descEn: 'Metadata, structured abstract, and file upload',
  },
  {
    id: 'INITIAL_SCREENING',
    order: 2,
    titleFa: 'بررسی اولیه',
    titleEn: 'Initial Screening',
    descFa: 'کنترل فنی قالب، ناشناس‌سازی و غربالگری اولیه دبیر',
    descEn: 'Technical check, anonymization, and editorial screening',
  },
  {
    id: 'REVIEWER_ASSIGNMENT',
    order: 3,
    titleFa: 'تخصیص داور',
    titleEn: 'Reviewer Assignment',
    descFa: 'انتخاب داوران تخصصی و ارسال دعوت‌نامه داوری',
    descEn: 'Selecting domain reviewers and sending invitations',
  },
  {
    id: 'PEER_REVIEW',
    order: 4,
    titleFa: 'داوری علمی',
    titleEn: 'Peer Review',
    descFa: 'ارزیابی همتا و ثبت امتیاز معیارهای رسمی',
    descEn: 'Double-blind peer evaluation and criterion scoring',
  },
  {
    id: 'REVISION',
    order: 5,
    titleFa: 'اصلاحات',
    titleEn: 'Revision',
    descFa: 'اصلاح مقاله توسط نویسنده و ارسال نسخه جدید',
    descEn: 'Author revisions and resubmission when requested',
  },
  {
    id: 'SCIENTIFIC_DECISION',
    order: 6,
    titleFa: 'تصمیم‌گیری علمی',
    titleEn: 'Scientific Decision',
    descFa: 'جمع‌بندی امتیازها و ثبت رأی نهایی دبیر یا کمیته علمی',
    descEn: 'Score synthesis and final editorial/committee decision',
  },
  {
    id: 'FINAL_OUTCOME',
    order: 7,
    titleFa: 'اعلام نتیجه',
    titleEn: 'Final Outcome',
    descFa: 'اعلام نتیجه، صدور گواهی یا آماده‌سازی برای انتشار',
    descEn: 'Outcome notice, certificate, or production/publication',
  },
];

export interface WorkflowStageInfo {
  stageId: WorkflowStageId;
  stageIndex: number;
  stageLabel: string;
  responsibleRole: string;
  nextAction: string;
  blockingCondition: string | null;
  branchType: 'normal' | 'revision' | 'rejected' | 'withdrawn' | 'accepted';
}

export function getWorkflowStageInfo(
  status: string,
  lang: Lang,
  opts?: {
    finalDecision?: string | null;
    completedReviewsCount?: number;
    requiredReviewsCount?: number;
    currentRound?: number;
  }
): WorkflowStageInfo {
  const isFa = lang === 'fa';
  const completed = opts?.completedReviewsCount ?? 0;
  const required = opts?.requiredReviewsCount ?? 2;
  const round = opts?.currentRound ?? 1;

  switch (status) {
    case 'DRAFT':
      return {
        stageId: 'SUBMISSION',
        stageIndex: 0,
        stageLabel: isFa ? 'ثبت مقاله (پیش‌نویس)' : 'Submission (Draft)',
        responsibleRole: isFa ? 'نویسنده' : 'Author',
        nextAction: isFa ? 'تکمیل فرم و ارسال نهایی مقاله' : 'Complete metadata and submit manuscript',
        blockingCondition: isFa ? 'مقاله هنوز ارسال نهایی نشده است.' : 'Manuscript has not been submitted yet.',
        branchType: 'normal',
      };
    case 'SUBMITTED':
      return {
        stageId: 'INITIAL_SCREENING',
        stageIndex: 1,
        stageLabel: isFa ? 'بررسی اولیه' : 'Initial Screening',
        responsibleRole: isFa ? 'دبیر فنی / دبیر علمی' : 'Technical / Scientific Editor',
        nextAction: isFa ? 'انجام بررسی فنی فایل‌ها و ناشناس‌سازی' : 'Perform technical check and anonymization',
        blockingCondition: null,
        branchType: 'normal',
      };
    case 'TECHNICAL_CHECK':
      return {
        stageId: 'INITIAL_SCREENING',
        stageIndex: 1,
        stageLabel: isFa ? 'بررسی فنی' : 'Technical Check',
        responsibleRole: isFa ? 'دبیر فنی' : 'Technical Editor',
        nextAction: isFa ? 'تأیید قالب، فایل بدون نام نویسنده و ارجاع به غربالگری' : 'Approve technical compliance and advance to screening',
        blockingCondition: null,
        branchType: 'normal',
      };
    case 'INITIAL_SCREENING':
    case 'AWAITING_EDITOR_ASSIGNMENT':
      return {
        stageId: 'INITIAL_SCREENING',
        stageIndex: 1,
        stageLabel: isFa ? 'غربالگری اولیه و تخصیص دبیر' : 'Initial Screening & Editor Assignment',
        responsibleRole: isFa ? 'سردبیر / مدیر همایش' : 'Editor-in-Chief / Admin',
        nextAction: isFa ? 'تأیید تناسب علمی و ارجاع به مرحله تخصیص داور' : 'Verify scope fit and assign scientific editor/reviewers',
        blockingCondition: null,
        branchType: 'normal',
      };
    case 'AWAITING_REVIEWER_ASSIGNMENT':
      return {
        stageId: 'REVIEWER_ASSIGNMENT',
        stageIndex: 2,
        stageLabel: isFa ? 'تخصیص داور' : 'Reviewer Assignment',
        responsibleRole: isFa ? 'دبیر علمی' : 'Associate / Chief Editor',
        nextAction: isFa ? 'انتخاب حداقل ۲ داور تخصصی و ارسال دعوت‌نامه' : 'Select at least 2 domain reviewers and send invitations',
        blockingCondition: isFa ? 'هنوز داور کافی برای مقاله دعوت نشده است.' : 'Sufficient reviewers have not been invited yet.',
        branchType: 'normal',
      };
    case 'REVIEWER_INVITATION':
      return {
        stageId: 'REVIEWER_ASSIGNMENT',
        stageIndex: 2,
        stageLabel: isFa ? 'در انتظار پاسخ داوران' : 'Awaiting Reviewer Response',
        responsibleRole: isFa ? 'داوران دعوت‌شده' : 'Invited Reviewers',
        nextAction: isFa ? 'پاسخ داور به دعوت‌نامه (پذیرش یا رد)' : 'Reviewers accept or decline invitations',
        blockingCondition: isFa ? 'تا زمان پذیرش دعوت‌نامه، داوری آغاز نمی‌شود.' : 'Evaluation waits until invitations are accepted.',
        branchType: 'normal',
      };
    case 'UNDER_REVIEW':
      return {
        stageId: 'PEER_REVIEW',
        stageIndex: 3,
        stageLabel: isFa ? `داوری علمی (دور ${round})` : `Peer Review (Round ${round})`,
        responsibleRole: isFa ? 'داوران علمی' : 'Reviewers',
        nextAction: isFa ? 'تکمیل فرم ارزیابی و ثبت امتیاز توسط داوران' : 'Complete evaluation rubrics and submit reviews',
        blockingCondition:
          completed < required
            ? isFa
              ? `تاکنون ${completed} از ${required} داوری تکمیل شده است.`
              : `${completed} of ${required} reviews completed so far.`
            : null,
        branchType: 'normal',
      };
    case 'REVIEW_COMPLETED':
    case 'AWAITING_DECISION':
      return {
        stageId: 'SCIENTIFIC_DECISION',
        stageIndex: 5,
        stageLabel: isFa ? 'تصمیم‌گیری علمی' : 'Scientific Decision',
        responsibleRole: isFa ? 'دبیر علمی / کمیته علمی' : 'Scientific Editor / Committee',
        nextAction: isFa ? 'بررسی امتیازهای نرمال‌شده و ثبت تصمیم نهایی' : 'Review normalized scores and record final decision',
        blockingCondition: null,
        branchType: 'normal',
      };
    case 'MINOR_REVISION':
    case 'MAJOR_REVISION':
      return {
        stageId: 'REVISION',
        stageIndex: 4,
        stageLabel: status === 'MINOR_REVISION' ? (isFa ? 'اصلاح جزئی' : 'Minor Revision') : isFa ? 'اصلاح کلی' : 'Major Revision',
        responsibleRole: isFa ? 'نویسنده' : 'Author',
        nextAction: isFa ? 'بارگذاری نسخه اصلاح‌شده و پاسخ به نظرات داوران' : 'Upload revised manuscript and response to reviewers',
        blockingCondition: isFa ? 'فرآیند تا ارسال نسخه اصلاحی توسط نویسنده متوقف است.' : 'Workflow is paused pending author revision.',
        branchType: 'revision',
      };
    case 'RESUBMITTED':
      return {
        stageId: 'REVIEWER_ASSIGNMENT',
        stageIndex: 2,
        stageLabel: isFa ? `ارسال مجدد نسخه اصلاحی (دور ${Math.max(2, round)})` : `Resubmitted (Round ${Math.max(2, round)})`,
        responsibleRole: isFa ? 'دبیر علمی' : 'Scientific Editor',
        nextAction: isFa ? 'ارجاع نسخه اصلاح‌شده به داوران یا تصمیم‌گیری مستقیم' : 'Route revised manuscript for re-review or direct decision',
        blockingCondition: null,
        branchType: 'revision',
      };
    case 'ACCEPTED':
    case 'IN_PRODUCTION':
    case 'PUBLISHED':
    case 'ARCHIVED':
      return {
        stageId: 'FINAL_OUTCOME',
        stageIndex: 6,
        stageLabel: opts?.finalDecision
          ? labelDecision(opts.finalDecision, lang)
          : labelStatus(status, lang),
        responsibleRole: isFa ? 'دبیرخانه همایش / نویسنده' : 'Conference Office / Author',
        nextAction:
          status === 'ACCEPTED'
            ? isFa
              ? 'آماده‌سازی فایل نهایی چاپ/ارائه و دریافت گواهی'
              : 'Prepare final presentation/camera-ready file and certificate'
            : isFa
              ? 'فرآیند داوری و اعلام نتیجه تکمیل شده است.'
              : 'Scientific review and outcome notification completed.',
        blockingCondition: null,
        branchType: 'accepted',
      };
    case 'REJECTED':
      return {
        stageId: 'FINAL_OUTCOME',
        stageIndex: 6,
        stageLabel: isFa ? 'رد مقاله' : 'Rejected',
        responsibleRole: isFa ? 'پایان فرآیند' : 'Closed',
        nextAction: isFa ? 'پرونده بسته شده است؛ نویسنده می‌تواند بازخورد داوران را مشاهده کند.' : 'Closed; author may inspect anonymized reviewer feedback.',
        blockingCondition: isFa ? 'مقاله در فرآیند علمی پذیرفته نشد.' : 'Manuscript was not accepted.',
        branchType: 'rejected',
      };
    case 'WITHDRAWN':
      return {
        stageId: 'FINAL_OUTCOME',
        stageIndex: 6,
        stageLabel: isFa ? 'انصراف نویسنده' : 'Withdrawn',
        responsibleRole: isFa ? 'پایان فرآیند' : 'Closed',
        nextAction: isFa ? 'مقاله به درخواست نویسنده از چرخه داوری خارج شده است.' : 'Manuscript withdrawn from review by author.',
        blockingCondition: isFa ? 'پرونده به صورت دائم متوقف شده است.' : 'Submission permanently withdrawn.',
        branchType: 'withdrawn',
      };
    default:
      return {
        stageId: 'SUBMISSION',
        stageIndex: 0,
        stageLabel: labelStatus(status, lang),
        responsibleRole: isFa ? 'دبیر علمی' : 'Editor',
        nextAction: isFa ? 'بررسی وضعیت پرونده' : 'Inspect submission status',
        blockingCondition: null,
        branchType: 'normal',
      };
  }
}

export interface ArticleWorkflowProps {
  status: string;
  lang: Lang;
  finalDecision?: string | null;
  currentRound?: number;
  completedReviewsCount?: number;
  requiredReviewsCount?: number;
  deadline?: string | null;
  statusHistory?: Array<{
    id: string;
    fromStatus?: string | null;
    toStatus: string;
    note?: string | null;
    createdAt: string;
    changedBy?: { firstName?: string; lastName?: string } | null;
  }>;
  compact?: boolean;
}

export function ArticleWorkflow({
  status,
  lang,
  finalDecision,
  currentRound = 1,
  completedReviewsCount = 0,
  requiredReviewsCount = 2,
  deadline,
  statusHistory = [],
  compact = false,
}: ArticleWorkflowProps) {
  const isFa = lang === 'fa';
  const info = getWorkflowStageInfo(status, lang, {
    finalDecision,
    completedReviewsCount,
    requiredReviewsCount,
    currentRound,
  });

  const hasRevisionHistory =
    status === 'MINOR_REVISION' ||
    status === 'MAJOR_REVISION' ||
    status === 'RESUBMITTED' ||
    statusHistory.some((h) => ['MINOR_REVISION', 'MAJOR_REVISION', 'RESUBMITTED'].includes(h.toStatus));

  const visibleStages = WORKFLOW_STAGES.filter((s) => {
    if (s.id === 'REVISION' && !hasRevisionHistory && info.stageIndex !== 4) {
      return true;
    }
    return true;
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-base">
              {isFa ? 'مسیر فرآیند علمی مقاله' : 'Scientific Manuscript Workflow'}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {isFa
                ? 'نمایش مرحله فعلی، نقش مسئول، اقدام بعدی و شاخه‌های اصلاح یا تصمیم نهایی'
                : 'Current stage, responsible role, next required action, and revision/outcome branches'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {currentRound > 1 && (
              <Badge tone="info">
                <RotateCcw className="h-3 w-3 me-1" />
                {isFa ? `دور داوری ${currentRound}` : `Review Round ${currentRound}`}
              </Badge>
            )}
            <StatusBadge status={status} label={labelStatus(status, lang)} />
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 7-Stage Stepper with Non-Linear Branch Indicators */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {visibleStages.map((stage, idx) => {
            const isCompleted =
              info.branchType === 'rejected' || info.branchType === 'withdrawn'
                ? idx < info.stageIndex && stage.id !== 'REVISION'
                : idx < info.stageIndex && (stage.id !== 'REVISION' || hasRevisionHistory);
            const isCurrent = stage.id === info.stageId;
            const isSkippedRevision =
              stage.id === 'REVISION' && !hasRevisionHistory && info.stageIndex > 4;

            let stateTone = 'border-border bg-muted/20 text-muted-foreground';
            if (isCurrent) {
              if (info.branchType === 'rejected') {
                stateTone = 'border-destructive/60 bg-destructive/10 text-destructive ring-1 ring-destructive/30';
              } else if (info.branchType === 'withdrawn') {
                stateTone = 'border-border bg-muted text-foreground ring-1 ring-border';
              } else if (info.branchType === 'revision') {
                stateTone = 'border-warning/60 bg-warning/10 text-warning-foreground ring-1 ring-warning/30';
              } else if (info.branchType === 'accepted') {
                stateTone = 'border-success/60 bg-success/10 text-success ring-1 ring-success/30';
              } else {
                stateTone = 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30';
              }
            } else if (isCompleted) {
              stateTone = 'border-success/30 bg-success/5 text-foreground';
            } else if (isSkippedRevision) {
              stateTone = 'border-dashed border-border/60 bg-transparent text-muted-foreground/60';
            }

            return (
              <div
                key={stage.id}
                className={cn(
                  'rounded-lg border p-2.5 flex flex-col justify-between gap-1.5 transition-colors',
                  stateTone
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold tabular-nums">
                    {stage.order}
                  </span>
                  {isCurrent ? (
                    info.branchType === 'rejected' ? (
                      <XCircle className="h-3.5 w-3.5 text-destructive" />
                    ) : info.branchType === 'withdrawn' ? (
                      <Ban className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : info.branchType === 'revision' ? (
                      <RotateCcw className="h-3.5 w-3.5 text-warning" />
                    ) : info.branchType === 'accepted' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-primary" />
                    )
                  ) : isCompleted ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-border" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-semibold leading-snug">
                    {isFa ? stage.titleFa : stage.titleEn}
                  </div>
                  {!compact && (
                    <div className="text-[10px] opacity-80 leading-tight mt-0.5 line-clamp-2">
                      {isSkippedRevision
                        ? isFa
                          ? 'بدون نیاز به اصلاح'
                          : 'No revision needed'
                        : isFa
                          ? stage.descFa
                          : stage.descEn}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Current Responsibility, Next Action, Deadline & Blocking Notice */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-lg border border-border bg-muted/20 p-3">
          <div className="flex items-start gap-2.5">
            <UserCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] text-muted-foreground">
                {isFa ? 'نقش مسئول در این مرحله' : 'Responsible Role'}
              </div>
              <div className="text-xs font-semibold mt-0.5">{info.responsibleRole}</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            {isFa ? (
              <ArrowLeft className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            ) : (
              <ArrowRight className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            )}
            <div>
              <div className="text-[11px] text-muted-foreground">
                {isFa ? 'اقدام بعدی مورد نیاز' : 'Required Next Action'}
              </div>
              <div className="text-xs font-semibold mt-0.5">{info.nextAction}</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Calendar className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] text-muted-foreground">
                {isFa ? 'مهلت / وضعیت پیشرفت' : 'Deadline / Progress'}
              </div>
              <div className="text-xs font-medium mt-0.5">
                {deadline
                  ? new Date(deadline).toLocaleDateString(isFa ? 'fa-IR' : 'en-US')
                  : status === 'UNDER_REVIEW'
                    ? isFa
                      ? `${completedReviewsCount} از ${requiredReviewsCount} داوری ثبت شده`
                      : `${completedReviewsCount} of ${requiredReviewsCount} reviews submitted`
                    : isFa
                      ? 'طبق زمان‌بندی همایش'
                      : 'Per conference schedule'}
              </div>
            </div>
          </div>
        </div>

        {info.blockingCondition && (
          <div className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground">
            <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
            <span>
              <strong>{isFa ? 'شرط توقف / انتظار: ' : 'Blocking Condition: '}</strong>
              {info.blockingCondition}
            </span>
          </div>
        )}

        {/* Non-linear History Timeline when not compact */}
        {!compact && statusHistory.length > 0 && (
          <div className="pt-2 border-t border-border">
            <div className="text-xs font-semibold text-muted-foreground mb-2">
              {isFa ? 'تاریخچه انتقال وضعیت‌ها' : 'Transition History'}
            </div>
            <Timeline
              items={statusHistory.slice(0, 6).map((h) => ({
                id: h.id,
                title: h.fromStatus
                  ? `${labelStatus(h.fromStatus, lang)} → ${labelStatus(h.toStatus, lang)}`
                  : labelStatus(h.toStatus, lang),
                description: h.note || undefined,
                timestamp: new Date(h.createdAt).toLocaleString(isFa ? 'fa-IR' : 'en-US'),
                actor: h.changedBy ? `${h.changedBy.firstName || ''} ${h.changedBy.lastName || ''}`.trim() : undefined,
                variant:
                  h.toStatus === 'ACCEPTED' || h.toStatus === 'PUBLISHED'
                    ? 'success'
                    : h.toStatus === 'REJECTED'
                      ? 'destructive'
                      : h.toStatus.includes('REVISION')
                        ? 'warning'
                        : 'default',
              }))}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
