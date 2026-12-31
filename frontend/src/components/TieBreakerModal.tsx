'use client';

import React, { useEffect, useState } from 'react';
import { Bot, Eye, EyeOff, Scale, Shuffle, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatDateOnly } from '@/lib/date';
import { Alert, Badge, Button, FormField, Input, Modal, Select, Textarea } from '@/components/ui';

interface TieBreakerModalProps {
  open: boolean;
  onClose: () => void;
  tenantId: string;
  articleIds: string[];
  lang: 'fa' | 'en';
  onSuccess: (summaryText: string) => void;
}

export function TieBreakerModal({ open, onClose, tenantId, articleIds, lang, onSuccess }: TieBreakerModalProps) {
  const fa = lang === 'fa';
  const [reviewers, setReviewers] = useState<any[]>([]);
  const [selectedReviewerIds, setSelectedReviewerIds] = useState<string[]>([]);
  const [randomFromPool, setRandomFromPool] = useState<boolean>(true);
  const [assignmentRole, setAssignmentRole] = useState<'THIRD_REVIEWER' | 'TIE_BREAKER'>('THIRD_REVIEWER');
  const [canSeeAiResults, setCanSeeAiResults] = useState<boolean>(false);
  const [canSeePriorHumanReviews, setCanSeePriorHumanReviews] = useState<boolean>(false);
  const [dueDate, setDueDate] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open || !tenantId) return;
    setErr('');
    setNote('');
    apiFetch<any>('/reviews/assignment-matrix', { tenantId })
      .then((m) => {
        const list = m?.reviewers || [];
        setReviewers(list);
        if (selectedReviewerIds.length === 0 && list.length > 0) {
          setSelectedReviewerIds(list.map((r: any) => r.id));
        }
      })
      .catch(() => {});
  }, [open, tenantId]);

  const handleSubmit = async () => {
    if (articleIds.length === 0) {
      setErr(fa ? 'حداقل یک مقاله انتخاب کنید.' : 'Select at least one article.');
      return;
    }
    if (selectedReviewerIds.length === 0) {
      setErr(fa ? 'حداقل یک داور انتخاب کنید.' : 'Select at least one reviewer.');
      return;
    }
    setSubmitting(true);
    setErr('');
    try {
      const res = await apiFetch<any>('/reviews/assignments/tie-breaker', {
        method: 'POST',
        tenantId,
        body: JSON.stringify({
          articleIds,
          reviewerIds: selectedReviewerIds,
          randomFromPool,
          assignmentRole,
          canSeeAiResults,
          canSeePriorHumanReviews,
          dueDate: dueDate || undefined,
          note: note.trim() || undefined,
        }),
      });
      const visSummary = fa
        ? `${canSeeAiResults ? 'AI قابل مشاهده' : 'AI مخفی'} | ${canSeePriorHumanReviews ? 'نظرات داوران قبلی قابل مشاهده' : 'نظرات قبلی مخفی'}`
        : `${canSeeAiResults ? 'AI visible' : 'AI hidden'} | ${canSeePriorHumanReviews ? 'Prior reviews visible' : 'Prior reviews hidden'}`;
      onSuccess(
        fa
          ? `ارسال به داور سوم / حل اختلاف انجام شد: ${res.assignedCount} تخصیص موفق${res.failedCount ? ` (${res.failedCount} مورد بدون داور جدید مجاز)` : ''} — ${visSummary}. (در مانیتور عملیات گروهی ثبت شد)`
          : `Sent to 3rd/Tie-Breaker reviewer: ${res.assignedCount} assigned${res.failedCount ? ` (${res.failedCount} skipped)` : ''} — ${visSummary}.`,
      );
      onClose();
    } catch (e: any) {
      setErr(e?.message || 'Failed to assign 3rd reviewer');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={fa ? `ارسال به داور سوم / داور حل اختلاف (${articleIds.length} مقاله)` : `Send to 3rd / Tie-Breaker Reviewer (${articleIds.length} articles)`}
    >
      <div className="space-y-4 text-xs">
        {err && <Alert tone="error">{err}</Alert>}

        {/* Visibility policy controls */}
        <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 font-bold text-foreground">
            <Eye className="h-4 w-4 text-primary" />
            <span>{fa ? 'سطح دسترسی این داور به ارزیابی‌های قبلی' : 'Prior Evaluation Visibility for This Reviewer'}</span>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-border bg-card p-2.5 hover:bg-muted/30">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={canSeeAiResults}
              onChange={(e) => setCanSeeAiResults(e.target.checked)}
            />
            <div className="flex-1">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <Bot className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>{fa ? 'اجازه مشاهده نتیجه و کارنامه هوش مصنوعی (AI)' : 'Allow viewing AI evaluation & score'}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {canSeeAiResults
                  ? fa ? 'داور سوم نمره و خلاصه تحلیل AI را در میز کار خود می‌بیند.' : 'This reviewer will see the saved AI score & criteria summary.'
                  : fa ? 'نتیجه هوش مصنوعی کاملاً مخفی می‌ماند (داوری کور).' : 'AI results stay completely hidden (blind).'}
              </p>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-border bg-card p-2.5 hover:bg-muted/30">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={canSeePriorHumanReviews}
              onChange={(e) => setCanSeePriorHumanReviews(e.target.checked)}
            />
            <div className="flex-1">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                {canSeePriorHumanReviews ? <Eye className="h-3.5 w-3.5 text-teal-600" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
                <span>{fa ? 'اجازه مشاهده نمرات و نظرات داوران انسانی قبلی (به‌صورت ناشناس)' : 'Allow viewing prior human reviews (anonymized)'}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {canSeePriorHumanReviews
                  ? fa ? 'نمرات و نظرات داوران قبلی بدون نمایش نام آن‌ها (داور ۱، داور ۲) نمایش داده می‌شود.' : 'Prior reviewers’ scores and comments are shown anonymized (Reviewer 1, Reviewer 2).'
                  : fa ? 'نظرات و نمرات داوران قبلی کاملاً مخفی می‌ماند.' : 'Prior human reviews remain completely hidden.'}
              </p>
            </div>
          </label>
        </div>

        {/* Role, Mode & Deadline */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label={fa ? 'عنوان نقش داور' : 'Assignment Role'}>
            <Select value={assignmentRole} onChange={(e) => setAssignmentRole(e.target.value as any)}>
              <option value="THIRD_REVIEWER">{fa ? 'داور سوم (Third Reviewer)' : 'Third Reviewer'}</option>
              <option value="TIE_BREAKER">{fa ? 'داور حل اختلاف (Tie-Breaker)' : 'Tie-Breaker Reviewer'}</option>
            </Select>
          </FormField>
          <FormField label={fa ? 'مهلت داوری (اختیاری)' : 'Deadline (optional)'} hint={fa && dueDate ? `تاریخ شمسی: ${formatDateOnly(dueDate, 'fa')}` : undefined}>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </FormField>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 font-medium">
          <input
            type="checkbox"
            checked={randomFromPool}
            onChange={(e) => setRandomFromPool(e.target.checked)}
          />
          <Shuffle className="h-3.5 w-3.5 text-primary" />
          <span>
            {fa
              ? 'انتخاب تصادفی و متعادل یک داور جدید از بین داوران تیک‌خورده برای هر مقاله (با حذف خودکار داوران قبلی همان مقاله)'
              : 'Randomly pick 1 new least-loaded reviewer per article from checked pool (auto-skips prior reviewers & COI)'}
          </span>
        </label>

        {/* Reviewer selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold">
              <Users className="h-3.5 w-3.5 text-primary" />
              {fa ? `انتخاب داوران (${selectedReviewerIds.length} از ${reviewers.length})` : `Select Reviewers (${selectedReviewerIds.length}/${reviewers.length})`}
            </span>
            <div className="flex gap-2">
              <button type="button" className="text-primary hover:underline" onClick={() => setSelectedReviewerIds(reviewers.map((r) => r.id))}>
                {fa ? 'همه' : 'All'}
              </button>
              <button type="button" className="text-muted-foreground hover:underline" onClick={() => setSelectedReviewerIds([])}>
                {fa ? 'هیچ‌کدام' : 'None'}
              </button>
            </div>
          </div>
          <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
            {reviewers.map((r) => {
              const checked = selectedReviewerIds.includes(r.id);
              return (
                <label key={r.id} className="flex cursor-pointer items-center justify-between rounded px-2 py-1 hover:bg-muted/40">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedReviewerIds((prev) =>
                          e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id),
                        )
                      }
                    />
                    <span className="font-medium">
                      {`${r.firstNameFa || r.firstName || ''} ${r.lastNameFa || r.lastName || ''}`.trim() || r.email}
                    </span>
                  </div>
                  <Badge tone="neutral">{fa ? `بار فعلی: ${r._count?.reviewAssignments ?? 0}` : `Load: ${r._count?.reviewAssignments ?? 0}`}</Badge>
                </label>
              );
            })}
          </div>
        </div>

        <FormField label={fa ? 'یادداشت برای داور سوم (اختیاری)' : 'Note for Reviewer (optional)'}>
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={fa ? 'مثلاً: به دلیل اختلاف نمره بالا بین ارزیابی‌های قبلی، لطفاً بررسی مجدد انجام دهید.' : 'e.g., High discrepancy detected between prior evaluations.'}
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={onClose}>
            {fa ? 'انصراف' : 'Cancel'}
          </Button>
          <Button variant="primary" size="sm" onClick={handleSubmit} disabled={submitting || selectedReviewerIds.length === 0}>
            <Scale className="h-3.5 w-3.5" />
            {submitting
              ? fa ? 'در حال ارسال...' : 'Sending...'
              : fa ? `ارسال ${articleIds.length} مقاله به داور سوم` : `Send ${articleIds.length} Articles`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
