'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BookOpen, CheckCircle2, HelpCircle, Shield, Scale, UserCheck, FileText } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageContainer,
  PageHeader,
  StatusBadge,
  Tabs,
} from '@/design-system';
import { useAuth } from '@/lib/auth-context';
import { STATUS_LABELS, labelStatus } from '@/i18n/dictionaries';
import { WORKFLOW_STAGES } from '@/components/ArticleWorkflow';

type RoleGuideKey = 'superadmin' | 'confadmin' | 'editor' | 'techeditor' | 'reviewer' | 'author';

export default function HelpGuidePage() {
  const { lang, user, hasPermission } = useAuth();
  const fa = lang === 'fa';

  const isSuper = hasPermission('system:manage') || hasPermission('rbac:manage');
  const myRoleKeys: RoleGuideKey[] = isSuper
    ? ['superadmin', 'confadmin', 'editor', 'techeditor', 'reviewer', 'author']
    : (() => {
        const keys: RoleGuideKey[] = [];
        if (hasPermission('tenant:manage')) keys.push('confadmin');
        if (hasPermission('article:decide') || hasPermission('review:invite')) keys.push('editor');
        if (hasPermission('article:technical_check')) keys.push('techeditor');
        if (hasPermission('review:submit')) keys.push('reviewer');
        if (!keys.length || hasPermission('article:create')) keys.push('author');
        return Array.from(new Set(keys));
      })();

  const [roleTab, setRoleTab] = useState<RoleGuideKey>(myRoleKeys[0] || 'author');

  const allRoleTabs: Array<{ key: RoleGuideKey; label: string }> = [
    { key: 'superadmin', label: fa ? 'مدیر سامانه' : 'Super Admin' },
    { key: 'confadmin', label: fa ? 'مدیر همایش / سردبیر' : 'Conference Admin / EIC' },
    { key: 'editor', label: fa ? 'دبیر علمی' : 'Scientific Editor' },
    { key: 'techeditor', label: fa ? 'دبیر فنی' : 'Technical Editor' },
    { key: 'reviewer', label: fa ? 'داور علمی' : 'Reviewer' },
    { key: 'author', label: fa ? 'نویسنده' : 'Author' },
  ];
  const roleTabs = allRoleTabs.filter((t) => myRoleKeys.includes(t.key));
  const activeRoleKey: RoleGuideKey = roleTabs.some((t) => t.key === roleTab) ? roleTab : (roleTabs[0]?.key || 'author');

  const roleDetails: Record<
    RoleGuideKey,
    {
      title: string;
      summary: string;
      responsibilities: string[];
      dailySteps: string[];
      primaryRoute: string;
      primaryLabel: string;
    }
  > = {
    superadmin: {
      title: fa ? 'مدیر کل سامانه (Super Admin)' : 'Super Administrator',
      summary: fa
        ? 'نظارت بر تمام دوره‌های همایش، نقش‌ها، ماتریس دسترسی (RBAC)، گزارش‌های ممیزی و تنظیمات کلان سامانه.'
        : 'Manages all conference editions, RBAC matrix, system-wide audit logs, and global configuration.',
      responsibilities: fa
        ? [
            'تعریف و پیکربندی دوره‌های همایش (حالت داوری دوسوکور/تک‌سوکور و مهلت‌ها)',
            'مدیریت نقش‌ها و مجوزهای دسترسی (RBAC)',
            'پایش لاگ‌های امنیتی و ممیزی تغییرات',
          ]
        : ['Configure conference editions and blind modes', 'Manage RBAC roles and permissions', 'Audit system activity and security logs'],
      dailySteps: fa
        ? ['بررسی پیشخوان و چک‌لیست راه‌اندازی همایش', 'تأیید حساب دبیران و داوران در مدیریت کاربران', 'بررسی گزارش‌های خروجی اکسل/CSV']
        : ['Review setup checklist on Dashboard', 'Approve editor/reviewer accounts', 'Export analytics and audit logs'],
      primaryRoute: '/admin?tab=rbac',
      primaryLabel: fa ? 'ورود به نقش‌ها و دسترسی‌ها' : 'Open RBAC Settings',
    },
    confadmin: {
      title: fa ? 'مدیر همایش (Conference Admin)' : 'Conference Administrator',
      summary: fa
        ? 'راهبری عملیاتی همایش فعال، مدیریت محورهای علمی، فرم‌های داوری، ورود گروهی مقالات و پایش مهلت‌ها.'
        : 'Runs active conference operations, scientific tracks, review forms, Excel imports, and deadline monitoring.',
      responsibilities: fa
        ? [
            'تنظیم محورهای موضوعی و فرم‌های داوری رسمی',
            'مدیریت حساب داوران و دبیران همایش',
            'پیگیری موارد معوق در کارتابل و پیشخوان',
          ]
        : ['Configure tracks and review forms', 'Manage reviewer/editor roster', 'Monitor overdue reviews and bottlenecks'],
      dailySteps: fa
        ? ['بررسی کارت‌های اقدام فوری در پیشخوان', 'رفع مقالات بدون داور در صفحه تخصیص داور', 'پایش یادآورهای خودکار']
        : ['Check urgent actions on Dashboard', 'Resolve unassigned articles', 'Monitor automated reminders'],
      primaryRoute: '/admin?tab=tenants',
      primaryLabel: fa ? 'تنظیمات دوره همایش' : 'Conference Settings',
    },
    editor: {
      title: fa ? 'دبیر علمی / سردبیر (Scientific Editor)' : 'Scientific Editor / Editor-in-Chief',
      summary: fa
        ? 'غربالگری علمی مقالات، انتخاب حداقل ۲ داور تخصصی برای هر مقاله، پیگیری تکمیل داوری و ثبت تصمیم علمی نهایی.'
        : 'Screens manuscripts, assigns domain reviewers, tracks evaluation progress, and records final scientific decisions.',
      responsibilities: fa
        ? [
            'بررسی تناسب مقاله با محورهای همایش',
            'تخصیص داور تخصصی متناسب با نوع مطالعه',
            'جمع‌بندی امتیازهای نرمال‌شده و ثبت تصمیم نهایی (پذیرش، اصلاح یا رد)',
          ]
        : ['Verify scope fit', 'Assign qualified reviewers', 'Synthesize normalized scores and issue final decision'],
      dailySteps: fa
        ? ['باز کردن کارتابل و مشاهده مقالات در انتظار تخصیص داور', 'دعوت داوران در بخش تخصیص داور', 'ثبت رأی نهایی در مرکز تصمیم علمی']
        : ['Open Task Inbox for unassigned manuscripts', 'Invite reviewers in Assignments', 'Record decisions in Decision Center'],
      primaryRoute: '/decisions',
      primaryLabel: fa ? 'ورود به مرکز تصمیم علمی' : 'Open Decision Center',
    },
    techeditor: {
      title: fa ? 'دبیر فنی (Technical Editor)' : 'Technical Editor',
      summary: fa
        ? 'کنترل ساختار چکیده، رعایت ناشناس‌سازی فایل‌ها در داوری دوسوکور و آماده‌سازی مقالات برای داوری علمی.'
        : 'Verifies abstract structure, file formatting, and double-blind anonymization before peer review.',
      responsibilities: fa
        ? [
            'بررسی فایل‌های ارسالی از نظر نبود نام نویسندگان (در حالت دوسوکور)',
            'تأیید فرمت فایل PDF/Word و تکمیل متادیتا',
            'ارسال مقاله به مرحله غربالگری علمی یا درخواست اصلاح فنی',
          ]
        : ['Verify blind anonymization in uploaded files', 'Check document formatting', 'Advance to screening or request technical correction'],
      dailySteps: fa
        ? ['مشاهده صف بررسی اولیه و فنی', 'بررسی جزئیات و فایل‌های مقاله', 'ثبت نتیجه کنترل فنی']
        : ['Review Initial Screening queue', 'Inspect manuscript files', 'Advance article to screening'],
      primaryRoute: '/translator',
      primaryLabel: fa ? 'ورود به صف بررسی اولیه' : 'Open Initial Screening',
    },
    reviewer: {
      title: fa ? 'داور علمی (Reviewer)' : 'Peer Reviewer',
      summary: fa
        ? 'پاسخ به دعوت‌نامه‌های داوری، اعلام نبود تعارض منافع و ارزیابی دقیق مقاله بر اساس فرم معیارهای رسمی.'
        : 'Responds to review invitations, declares conflict-of-interest status, and evaluates manuscripts using official rubrics.',
      responsibilities: fa
        ? [
            'پذیرش یا رد به‌موقع دعوت‌نامه‌های داوری',
            'ارزیابی بی‌طرفانه مقاله بر اساس معیارهای کمی و کیفی فرم داوری',
            'ثبت پیشنهاد مشورتی (پذیرش، اصلاح جزئی/کلی یا رد) و نظر سازنده برای نویسنده',
          ]
        : ['Accept or decline invitations promptly', 'Score rubric criteria objectively', 'Provide constructive comments and advisory recommendation'],
      dailySteps: fa
        ? ['پاسخ به دعوت‌نامه‌های جدید در میز کار داوری', 'مطالعه فایل مقاله در نمای دوتایی', 'ذخیره پیش‌نویس یا ثبت نهایی داوری']
        : ['Respond to invitations in Reviewer Workspace', 'Inspect manuscript in split viewer', 'Save draft or submit final evaluation'],
      primaryRoute: '/reviewer',
      primaryLabel: fa ? 'ورود به میز کار داوری' : 'Open Reviewer Workspace',
    },
    author: {
      title: fa ? 'نویسنده / پژوهشگر (Author)' : 'Author / Researcher',
      summary: fa
        ? 'ارسال مقاله جدید، پیگیری وضعیت لحظه‌ای پرونده در ۷ مرحله فرآیند علمی، ارسال نسخه اصلاح‌شده و مشاهده نتیجه نهایی.'
        : 'Submits manuscripts, tracks real-time progress across 7 scientific stages, uploads revisions, and views final outcomes.',
      responsibilities: fa
        ? [
            'تکمیل دقیق چکیده ساختاریافته و اطلاعات نویسندگان',
            'بارگذاری فایل اصلی بدون نام نویسنده (برای داوری دوسوکور)',
            'پاسخ به درخواست‌های اصلاح جزئی یا کلی در مهلت مقرر',
          ]
        : ['Complete structured abstract and author metadata', 'Upload anonymized manuscript for blind review', 'Submit revisions within deadline'],
      dailySteps: fa
        ? ['ارسال مقاله جدید از منوی «ارسال مقاله جدید»', 'پیگیری وضعیت از «مقالات ارسالی» یا «کارتابل»', 'در صورت نیاز، بارگذاری نسخه اصلاحی']
        : ['Submit via Submit Article', 'Track progress in Submissions or Inbox', 'Upload revised version if requested'],
      primaryRoute: '/submit',
      primaryLabel: fa ? 'ارسال مقاله جدید' : 'Submit New Article',
    },
  };

  const activeGuide = roleDetails[roleTab];

  const concepts = fa
    ? [
        {
          q: 'داوری دوسوکور (Double-Blind) چیست؟',
          a: 'در داوری دوسوکور، هویت نویسندگان برای داور و هویت داوران برای نویسندگان مخفی می‌ماند تا قضاوت علمی کاملاً بی‌طرفانه انجام شود.',
        },
        {
          q: 'امتیاز نرمال‌شده (Normalized Score) چگونه محاسبه می‌شود؟',
          a: 'برای مقایسه عادلانه مقالاتی که با فرم‌های داوری یا سقف امتیاز متفاوت ارزیابی شده‌اند، مجموع امتیاز معیارهای پاسخ‌داده‌شده (به جز موارد نامرتبط / N/A) به مقیاس ۰ تا ۱۰۰ تبدیل می‌شود.',
        },
        {
          q: 'تفاوت «پیشنهاد داور» با «تصمیم علمی نهایی» چیست؟',
          a: 'پیشنهاد داور (مانند پذیرش یا اصلاح کلی) یک نظر مشورتی است؛ اما تصمیم علمی نهایی توسط دبیر یا کمیته علمی و با در نظر گرفتن تمام داوری‌ها و سیاست همایش ثبت می‌شود.',
        },
        {
          q: 'دور داوری (Review Round) و اصلاح مقاله چیست؟',
          a: 'اگر دبیر برای مقاله «اصلاح جزئی» یا «اصلاح کلی» ثبت کند، نویسنده نسخه اصلاح‌شده را ارسال می‌کند و در صورت نیاز دور داوری دوم (یا سوم) آغاز می‌شود.',
        },
      ]
    : [
        {
          q: 'What is Double-Blind Peer Review?',
          a: 'Neither authors nor reviewers see each other’s identity, ensuring unbiased scientific evaluation.',
        },
        {
          q: 'How is Normalized Score calculated?',
          a: 'Scores from applicable rubric criteria (excluding N/A items) are normalized to a 0–100 scale for fair comparison across study types.',
        },
        {
          q: 'What is the difference between Reviewer Recommendation and Editorial Decision?',
          a: 'A reviewer recommendation is advisory; the final scientific decision is issued by the Scientific Editor or Committee.',
        },
        {
          q: 'What happens during Revision and multiple Review Rounds?',
          a: 'When Minor or Major Revision is requested, the author uploads a revised version which can enter a new review round.',
        },
      ];

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title={fa ? 'راهنمای استفاده از سامانه' : 'Platform User Guide'}
        description={
          fa
            ? 'آشنایی با مسئولیت هر نقش، مراحل ۷گانه فرآیند داوری علمی، واژه‌نامه وضعیت‌ها و پرسش‌های متداول'
            : 'Role responsibilities, 7-stage scientific workflow, status glossary, and frequently asked questions'
        }
        actions={
          <Link href="/inbox">
            <Button variant="outline" size="sm">
              {fa ? 'بازگشت به کارتابل' : 'Back to Inbox'}
            </Button>
          </Link>
        }
      />

      {/* Seasonal / Congress Occasion Banner */}
      <div className="rounded-xl border border-primary/25 bg-gradient-to-l from-primary/10 via-surface to-surface p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">{fa ? 'ویژه هفتمین کنگره ملی سلامت همراه (MHealth7)' : '7th National mHealth Congress Edition'}</Badge>
              <span className="font-bold text-foreground">
                {fa ? 'مرکز تحقیقات سیاست‌گذاری سلامت' : 'Health Policy Research Center'}
              </span>
            </div>
            <p className="text-muted-foreground">
              {fa
                ? 'این راهنما متناسب با سطح دسترسی و نقش فعلی شما نمایش داده می‌شود تا تنها دستورالعمل‌های مرتبط با وظایفتان را مشاهده کنید.'
                : 'This guide automatically filters instructions to match your current role and permissions.'}
            </p>
          </div>
          <img src="/davar-logo.jpg" alt="Davar" className="h-10 w-10 rounded-lg border border-border object-cover" />
        </div>
      </div>

      {/* Role-Specific Guidance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCheck className="h-4 w-4 text-primary" />
            {fa ? 'راهنمای اختصاصی نقش فعلی شما' : 'Guide for Your Current Role'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {roleTabs.length > 1 && (
            <Tabs items={roleTabs} activeKey={activeRoleKey} onChange={(k) => setRoleTab(k as RoleGuideKey)} />
          )}

          <div className="rounded-lg border border-border bg-surface-muted/30 p-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-foreground">{activeGuide.title}</h3>
                <p className="text-xs text-muted-foreground mt-1">{activeGuide.summary}</p>
              </div>
              <Link href={activeGuide.primaryRoute}>
                <Button size="sm">{activeGuide.primaryLabel}</Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-primary" />
                  {fa ? 'مسئولیت‌های اصلی' : 'Primary Responsibilities'}
                </div>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {activeGuide.responsibilities.map((r, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0 mt-0.5" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-primary" />
                  {fa ? 'گردش کار روزانه' : 'Daily Workflow'}
                </div>
                <ol className="space-y-1.5 text-xs text-muted-foreground">
                  {activeGuide.dailySteps.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Badge tone="neutral" className="shrink-0">{i + 1}</Badge>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 7 Scientific Workflow Stages */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Scale className="h-4 w-4 text-primary" />
            {fa ? 'مراحل ۷گانه فرآیند علمی مقاله' : '7-Stage Scientific Manuscript Lifecycle'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {WORKFLOW_STAGES.map((st) => (
              <div key={st.id} className="rounded-lg border border-border p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <Badge tone="info">{st.order}</Badge>
                </div>
                <div className="text-xs font-bold">{fa ? st.titleFa : st.titleEn}</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {fa ? st.descFa : st.descEn}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Concepts & FAQ */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="h-4 w-4 text-primary" />
            {fa ? 'مفاهیم کلیدی و پرسش‌های متداول' : 'Key Concepts & FAQ'}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {concepts.map((c, idx) => (
            <Alert key={idx} tone="info" title={c.q}>
              {c.a}
            </Alert>
          ))}
        </CardContent>
      </Card>

      {/* Status Glossary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-primary" />
            {fa ? 'واژه‌نامه وضعیت‌های مقاله' : 'Manuscript Status Glossary'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {Object.keys(STATUS_LABELS).map((st) => (
              <div key={st} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs">
                <StatusBadge status={st} label={labelStatus(st, lang)} />
                <span className="text-muted-foreground">{fa ? STATUS_LABELS[st].en : STATUS_LABELS[st].fa}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
