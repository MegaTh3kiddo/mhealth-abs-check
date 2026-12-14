'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CalendarClock,
  CheckCircle2,
  FolderKanban,
  Plus,
  Settings2,
  Shield,
  Sliders,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  FormField,
  Input,
  Modal,
  PageContainer,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '@/design-system';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { labelReviewMode } from '@/i18n/dictionaries';
import { formatDate } from '@/lib/date';

interface ConferencePolicy {
  autoRouteAfterScreening: boolean;
  reviewerAssignmentMode: 'PRE_ASSIGNED_ONLY' | 'OPEN_POOL' | 'HYBRID';
  maxReviewsPerReviewer: number; // 0 = unlimited
  reviewersCanSeeEachOther: boolean;
  defaultReviewStyle: 'TWO_PASS' | 'THREE_PASS_TIEBREAKER' | 'TWO_PASS_PLUS_AI';
}

const DEFAULT_POLICY: ConferencePolicy = {
  autoRouteAfterScreening: false,
  reviewerAssignmentMode: 'PRE_ASSIGNED_ONLY',
  maxReviewsPerReviewer: 0,
  reviewersCanSeeEachOther: false,
  defaultReviewStyle: 'THREE_PASS_TIEBREAKER',
};

export default function ConferencesPage() {
  const { tenants, activeTenantId, setActiveTenantId, refreshMe, hasPermission, lang } = useAuth();
  const fa = lang === 'fa';
  const router = useRouter();
  const { toast } = useToast();

  const canManage = hasPermission('tenant:manage');
  const canReadSystemSettings = hasPermission('audit:view');
  const [policies, setPolicies] = useState<Record<string, ConferencePolicy>>({});

  // Create conference modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newConf, setNewConf] = useState({
    type: 'CONFERENCE',
    slug: '',
    name: '',
    nameFa: '',
    reviewMode: 'DOUBLE_BLIND',
    defaultReviewDays: 14,
    submissionDeadline: '',
    description: '',
  });

  // Policy / Settings modal
  const [editTenant, setEditTenant] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    nameFa: '',
    reviewMode: 'DOUBLE_BLIND',
    defaultReviewDays: 14,
    submissionDeadline: '',
    aiAssistantEnabled: false,
  });
  const [editPolicy, setEditPolicy] = useState<ConferencePolicy>(DEFAULT_POLICY);
  const [saving, setSaving] = useState(false);

  const loadPolicies = async () => {
    if (!canReadSystemSettings) return;
    try {
      const settings = await apiFetch<Array<{ key: string; value: any }>>('/audit-logs/system-settings');
      const map: Record<string, ConferencePolicy> = {};
      for (const s of settings || []) {
        if (s.key.startsWith('conference_policy_')) {
          const tid = s.key.replace('conference_policy_', '');
          map[tid] = { ...DEFAULT_POLICY, ...(s.value || {}) };
        }
      }
      setPolicies(map);
    } catch {
      // Non-admin roles do not have audit:view; silently fall back to defaults
    }
  };

  useEffect(() => {
    void loadPolicies();
  }, [canReadSystemSettings]);

  const handleEnterConference = (tenantId: string) => {
    setActiveTenantId(tenantId);
    toast({
      tone: 'success',
      title: fa ? 'دوره فعال تغییر کرد' : 'Active conference switched',
    });
    router.push('/');
  };

  const openEditModal = (tn: any) => {
    setEditTenant(tn);
    setEditForm({
      name: tn.name || '',
      nameFa: tn.nameFa || '',
      reviewMode: tn.reviewMode || 'DOUBLE_BLIND',
      defaultReviewDays: tn.defaultReviewDays || 14,
      submissionDeadline: tn.submissionDeadline ? String(tn.submissionDeadline).slice(0, 10) : '',
      aiAssistantEnabled: Boolean(tn.aiAssistantEnabled),
    });
    setEditPolicy(policies[tn.id] || DEFAULT_POLICY);
  };

  const handleSaveSettings = async () => {
    if (!editTenant) return;
    setSaving(true);
    try {
      await apiFetch(`/tenants/${editTenant.id}`, {
        method: 'PATCH',
        tenantId: editTenant.id,
        body: JSON.stringify({
          name: editForm.name,
          nameFa: editForm.nameFa,
          reviewMode: editForm.reviewMode,
          defaultReviewDays: Number(editForm.defaultReviewDays) || 14,
          submissionDeadline: editForm.submissionDeadline || '',
          aiAssistantEnabled: editForm.aiAssistantEnabled,
        }),
      });
      await apiFetch(`/audit-logs/system-settings/conference_policy_${editTenant.id}`, {
        method: 'PUT',
        body: JSON.stringify({ value: editPolicy }),
      });
      toast({
        tone: 'success',
        title: fa ? 'تنظیمات و سیاست‌های کنگره ذخیره شد' : 'Conference settings and policies saved',
      });
      setEditTenant(null);
      await Promise.all([refreshMe(), loadPolicies()]);
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to save settings' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateConference = async () => {
    setSaving(true);
    try {
      const created = await apiFetch<any>('/tenants', {
        method: 'POST',
        body: JSON.stringify({
          ...newConf,
          defaultReviewDays: Number(newConf.defaultReviewDays) || 14,
          submissionDeadline: newConf.submissionDeadline || undefined,
        }),
      });
      toast({
        tone: 'success',
        title: fa ? 'کنگره / رویداد جدید ایجاد شد' : 'New conference/event created',
      });
      setCreateOpen(false);
      setNewConf({
        type: 'CONFERENCE',
        slug: '',
        name: '',
        nameFa: '',
        reviewMode: 'DOUBLE_BLIND',
        defaultReviewDays: 14,
        submissionDeadline: '',
        description: '',
      });
      await refreshMe();
      if (created?.id) setActiveTenantId(created.id);
    } catch (e: any) {
      toast({ tone: 'error', title: e.message || 'Failed to create conference' });
    } finally {
      setSaving(false);
    }
  };

  const assignmentModeLabel = (mode: ConferencePolicy['reviewerAssignmentMode']) => {
    if (mode === 'PRE_ASSIGNED_ONLY') return fa ? 'تخصیص از قبل توسط دبیر' : 'Pre-assigned by Editor';
    if (mode === 'OPEN_POOL') return fa ? 'انتخاب آزاد توسط داوران مجاز' : 'Open Pool for Reviewers';
    return fa ? 'ترکیبی (تخصیص + انتخاب آزاد)' : 'Hybrid';
  };

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title={fa ? 'کنگره‌ها، همایش‌ها و رویدادها' : 'Conferences, Journals & Events'}
        description={
          fa
            ? 'انتخاب رویداد فعال برای ورود، مشاهده مهلت ارسال مقاله، و تنظیم سیاست‌های تخصیص داور، سقف داوری و استایل ارزیابی'
            : 'Select an active conference/event, inspect submission deadlines, and configure reviewer limits and review styles'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/review-events">
              <Button variant="outline" size="sm">
                <Sliders className="h-4 w-4 me-1.5" />
                {fa ? 'تنظیم استایل داوری و محرمانگی' : 'Review Styles & Visibility'}
              </Button>
            </Link>
            {canManage && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4 me-1.5" />
                {fa ? 'افزودن کنگره / رویداد جدید' : 'New Conference / Event'}
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {tenants.map((tn: any) => {
          const isActive = tn.id === activeTenantId;
          const policy = policies[tn.id] || DEFAULT_POLICY;
          const deadlineDate = tn.submissionDeadline ? new Date(tn.submissionDeadline) : null;
          const isDeadlinePassed = deadlineDate ? deadlineDate.getTime() < Date.now() : false;

          return (
            <Card
              key={tn.id}
              className={isActive ? 'border-primary ring-1 ring-primary/30' : undefined}
            >
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={tn.type === 'CONFERENCE' ? 'info' : 'neutral'}>
                        {tn.type === 'CONFERENCE' ? (fa ? 'کنگره / همایش' : 'Conference') : fa ? 'نشریه علمی' : 'Journal'}
                      </Badge>
                      {isActive && (
                        <Badge tone="success">
                          <CheckCircle2 className="h-3 w-3 me-1" />
                          {fa ? 'رویداد فعال فعلی' : 'Currently Active'}
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="text-base pt-1">
                      {fa ? tn.nameFa || tn.name : tn.name}
                    </CardTitle>
                    {tn.nameFa && fa && (
                      <div className="text-xs text-muted-foreground" dir="ltr">{tn.name}</div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {canManage && (
                      <Button variant="outline" size="sm" onClick={() => openEditModal(tn)}>
                        <Settings2 className="h-3.5 w-3.5 me-1" />
                        {fa ? 'تنظیمات و مهلت‌ها' : 'Settings'}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant={isActive ? 'secondary' : 'primary'}
                      onClick={() => handleEnterConference(tn.id)}
                    >
                      <span>{isActive ? (fa ? 'ورود به پیشخوان' : 'Open Dashboard') : (fa ? 'انتخاب و ورود' : 'Enter Event')}</span>
                      {fa ? <ArrowLeft className="h-3.5 w-3.5 ms-1" /> : <ArrowRight className="h-3.5 w-3.5 ms-1" />}
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 rounded-lg border border-border bg-surface-muted/30 p-3">
                  <div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <CalendarClock className="h-3 w-3" />
                      {fa ? 'مهلت ارسال مقاله' : 'Submission Deadline'}
                    </div>
                    <div className={`font-semibold mt-0.5 ${isDeadlinePassed ? 'text-danger' : 'text-foreground'}`}>
                      {deadlineDate
                        ? formatDate(deadlineDate.toISOString(), lang)
                        : fa
                          ? 'باز (بدون محدودیت)'
                          : 'Open (No deadline)'}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Shield className="h-3 w-3" />
                      {fa ? 'حالت داوری' : 'Review Mode'}
                    </div>
                    <div className="font-semibold mt-0.5">{labelReviewMode(tn.reviewMode, lang)}</div>
                  </div>

                  <div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Bot className="h-3 w-3" />
                      {fa ? 'دستیار هوش مصنوعی' : 'AI Assistant'}
                    </div>
                    <div className="font-semibold mt-0.5">
                      {tn.aiAssistantEnabled ? (fa ? 'فعال' : 'Enabled') : fa ? 'غیرفعال' : 'Disabled'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <Badge tone="neutral">
                    {fa ? `مهلت داور: ${tn.defaultReviewDays || 14} روز` : `Review Window: ${tn.defaultReviewDays || 14}d`}
                  </Badge>
                  <Badge tone="neutral">
                    {assignmentModeLabel(policy.reviewerAssignmentMode)}
                  </Badge>
                  <Badge tone="neutral">
                    {policy.maxReviewsPerReviewer > 0
                      ? fa
                        ? `سقف هر داور: ${policy.maxReviewsPerReviewer} مقاله`
                        : `Max ${policy.maxReviewsPerReviewer} / reviewer`
                      : fa
                        ? 'تعداد داوری هر داور: نامحدود'
                        : 'Reviewer Cap: Unlimited'}
                  </Badge>
                  <Badge tone={policy.autoRouteAfterScreening ? 'info' : 'neutral'}>
                    {policy.autoRouteAfterScreening
                      ? fa
                        ? 'ارسال خودکار به صف داوری'
                        : 'Auto-route to review'
                      : fa
                        ? 'ارجاع دستی توسط دبیر'
                        : 'Manual editor routing'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Create New Conference / Event Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={fa ? 'ایجاد کنگره، همایش یا نشریه جدید' : 'Create New Conference / Journal'}
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button size="sm" disabled={saving || !newConf.slug || !newConf.name} onClick={handleCreateConference}>
              <FolderKanban className="h-3.5 w-3.5 me-1.5" />
              {fa ? 'ایجاد رویداد' : 'Create Event'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label={fa ? 'نوع رویداد' : 'Event Type'}>
            <Select value={newConf.type} onChange={(e) => setNewConf({ ...newConf, type: e.target.value })}>
              <option value="CONFERENCE">{fa ? 'کنگره / همایش علمی' : 'Scientific Conference'}</option>
              <option value="JOURNAL">{fa ? 'نشریه / ژورنال علمی' : 'Scientific Journal'}</option>
            </Select>
          </FormField>
          <FormField label={fa ? 'شناسه یکتا (Slug انگلیسی)' : 'Unique Slug'} required>
            <Input
              dir="ltr"
              placeholder="e.g. ai-health-2026"
              value={newConf.slug}
              onChange={(e) => setNewConf({ ...newConf, slug: e.target.value })}
            />
          </FormField>
          <FormField label={fa ? 'عنوان فارسی رویداد' : 'Persian Name'}>
            <Input
              value={newConf.nameFa}
              onChange={(e) => setNewConf({ ...newConf, nameFa: e.target.value })}
              placeholder={fa ? 'مثلاً: نخستین کنگره هوش مصنوعی در پزشکی' : ''}
            />
          </FormField>
          <FormField label={fa ? 'عنوان انگلیسی رویداد' : 'English Name'} required>
            <Input
              dir="ltr"
              value={newConf.name}
              onChange={(e) => setNewConf({ ...newConf, name: e.target.value })}
              placeholder="1st National AI in Medicine Congress"
            />
          </FormField>
          <FormField label={fa ? 'حالت محرمانگی داوری' : 'Review Blindness Mode'}>
            <Select value={newConf.reviewMode} onChange={(e) => setNewConf({ ...newConf, reviewMode: e.target.value })}>
              <option value="DOUBLE_BLIND">{fa ? 'داوری دوسوکور' : 'Double-Blind'}</option>
              <option value="SINGLE_BLIND">{fa ? 'داوری تک‌سوکور' : 'Single-Blind'}</option>
              <option value="OPEN">{fa ? 'داوری باز' : 'Open Review'}</option>
            </Select>
          </FormField>
          <FormField label={fa ? 'مهلت ارسال مقاله (اختیاری)' : 'Submission Deadline'}>
            <Input
              type="date"
              dir="ltr"
              value={newConf.submissionDeadline}
              onChange={(e) => setNewConf({ ...newConf, submissionDeadline: e.target.value })}
            />
          </FormField>
          <FormField label={fa ? 'مهلت پیش‌فرض داور (روز)' : 'Default Review Window (Days)'}>
            <Input
              type="number"
              dir="ltr"
              value={newConf.defaultReviewDays}
              onChange={(e) => setNewConf({ ...newConf, defaultReviewDays: Number(e.target.value) })}
            />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label={fa ? 'توضیحات کوتاه' : 'Description'}>
              <Textarea
                rows={2}
                value={newConf.description}
                onChange={(e) => setNewConf({ ...newConf, description: e.target.value })}
              />
            </FormField>
          </div>
        </div>
      </Modal>

      {/* Edit Deadlines & Policies Modal */}
      <Modal
        open={Boolean(editTenant)}
        onClose={() => setEditTenant(null)}
        title={fa ? 'تنظیمات مهلت ارسال، سقف داور و سیاست‌های داوری' : 'Conference Deadlines & Review Policies'}
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditTenant(null)}>
              {fa ? 'انصراف' : 'Cancel'}
            </Button>
            <Button size="sm" disabled={saving} onClick={handleSaveSettings}>
              {fa ? 'ذخیره تنظیمات دوره' : 'Save Settings'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label={fa ? 'عنوان فارسی' : 'Persian Name'}>
              <Input value={editForm.nameFa} onChange={(e) => setEditForm({ ...editForm, nameFa: e.target.value })} />
            </FormField>
            <FormField label={fa ? 'عنوان انگلیسی' : 'English Name'}>
              <Input dir="ltr" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
            </FormField>
            <FormField label={fa ? 'تا کی می‌توان مقاله اضافه کرد؟ (مهلت ارسال)' : 'Submission Deadline'}>
              <Input
                type="date"
                dir="ltr"
                value={editForm.submissionDeadline}
                onChange={(e) => setEditForm({ ...editForm, submissionDeadline: e.target.value })}
              />
            </FormField>
            <FormField label={fa ? 'مهلت هر داور برای بررسی (روز)' : 'Default Review Days'}>
              <Input
                type="number"
                dir="ltr"
                value={editForm.defaultReviewDays}
                onChange={(e) => setEditForm({ ...editForm, defaultReviewDays: Number(e.target.value) })}
              />
            </FormField>
            <FormField label={fa ? 'حالت محرمانگی داوری' : 'Review Mode'}>
              <Select value={editForm.reviewMode} onChange={(e) => setEditForm({ ...editForm, reviewMode: e.target.value })}>
                <option value="DOUBLE_BLIND">{fa ? 'داوری دوسوکور' : 'Double-Blind'}</option>
                <option value="SINGLE_BLIND">{fa ? 'داوری تک‌سوکور' : 'Single-Blind'}</option>
                <option value="OPEN">{fa ? 'داوری باز' : 'Open Review'}</option>
              </Select>
            </FormField>
            <FormField label={fa ? 'نحوه ورود مقاله به لیست داوران' : 'Reviewer Assignment Mode'}>
              <Select
                value={editPolicy.reviewerAssignmentMode}
                onChange={(e) =>
                  setEditPolicy({
                    ...editPolicy,
                    reviewerAssignmentMode: e.target.value as ConferencePolicy['reviewerAssignmentMode'],
                  })
                }
              >
                <option value="PRE_ASSIGNED_ONLY">{fa ? 'فقط تخصیص از قبل توسط دبیر (پیشنهادی)' : 'Pre-assigned by Editor'}</option>
                <option value="OPEN_POOL">{fa ? 'داوران مجاز از لیست انتخاب کنند' : 'Open Pool Selection'}</option>
                <option value="HYBRID">{fa ? 'ترکیبی (تخصیص دبیر + انتخاب آزاد)' : 'Hybrid'}</option>
              </Select>
            </FormField>
            <FormField label={fa ? 'سقف تعداد مقاله برای هر داور (۰ = نامحدود)' : 'Max Reviews per Reviewer (0 = Unlimited)'}>
              <Input
                type="number"
                min={0}
                dir="ltr"
                value={editPolicy.maxReviewsPerReviewer}
                onChange={(e) => setEditPolicy({ ...editPolicy, maxReviewsPerReviewer: Number(e.target.value) || 0 })}
              />
            </FormField>
            <FormField label={fa ? 'استایل پیش‌فرض داوری' : 'Default Review Style'}>
              <Select
                value={editPolicy.defaultReviewStyle}
                onChange={(e) =>
                  setEditPolicy({
                    ...editPolicy,
                    defaultReviewStyle: e.target.value as ConferencePolicy['defaultReviewStyle'],
                  })
                }
              >
                <option value="TWO_PASS">{fa ? 'دو داور انسانی (دست اول و دوم)' : '2 Human Passes'}</option>
                <option value="THREE_PASS_TIEBREAKER">{fa ? 'دو داور + داور سوم حل اختلاف' : '2 Passes + 3rd Tie-Breaker'}</option>
                <option value="TWO_PASS_PLUS_AI">{fa ? 'دو داور انسانی + دستیار هوش مصنوعی' : '2 Passes + AI Advisory'}</option>
              </Select>
            </FormField>
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-surface-muted/30 p-3 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={editPolicy.autoRouteAfterScreening}
                onChange={(e) => setEditPolicy({ ...editPolicy, autoRouteAfterScreening: e.target.checked })}
              />
              <span>
                {fa
                  ? 'ارسال خودکار مقالات به صف تخصیص داور بلافاصله پس از تأیید بررسی اولیه'
                  : 'Automatically route manuscripts to reviewer queue after initial screening'}
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={editPolicy.reviewersCanSeeEachOther}
                onChange={(e) => setEditPolicy({ ...editPolicy, reviewersCanSeeEachOther: e.target.checked })}
              />
              <span>
                {fa
                  ? 'داوران اول، دوم و سوم بتوانند پس از ثبت رأی خود، نظر یکدیگر را مشاهده کنند'
                  : 'Allow Pass 1/2/3 reviewers to view each other’s comments after submission'}
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={editForm.aiAssistantEnabled}
                onChange={(e) => setEditForm({ ...editForm, aiAssistantEnabled: e.target.checked })}
              />
              <span>
                {fa
                  ? 'فعال‌سازی داوری کمکی هوش مصنوعی (AI) در این کنگره'
                  : 'Enable AI-assisted evaluation for this conference'}
              </span>
            </label>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
