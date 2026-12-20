'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Badge, Button, Card, CardContent, Input, PageContainer,
  PageHeader, Select, Stepper, Textarea } from '@/components/ui';

export default function SubmitArticlePage() {
  const { activeTenantId, user, lang, hasPermission } = useAuth();
  const router = useRouter();
  const fa = lang === 'fa';
  const canCreate = hasPermission('article:create');
  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState<Array<{ id: string; name: string; nameFa?: string }>>([]);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileTitle, setFileTitle] = useState('');
  const [fileKind, setFileKind] = useState('ANONYMOUS_MANUSCRIPT');
  const [hasCoi, setHasCoi] = useState(false);
  const [hasFunding, setHasFunding] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    title: '',
    titleFa: '',
    abstract: '',
    articleType: 'Original Article',
    categoryId: '',
    keywords: '',
    conflictOfInterest: 'None declared',
    fundingInfo: '',
    ethicalStatement: '',
    coverLetter: '',
    coAuthors: [
      {
        order: 1,
        firstName: user?.firstName || '',
        lastName: user?.lastName || '',
        email: user?.email || '',
        affiliation: user?.university || '',
        orcid: user?.orcid || '',
        isCorresponding: true,
      },
    ],
  });

  useEffect(() => {
    if (!activeTenantId || !canCreate) return;
    apiFetch<any[]>(`/tenants/${activeTenantId}/categories`, { skipAuth: true })
      .then(setCategories)
      .catch(() => {});
  }, [activeTenantId, canCreate]);

  if (!canCreate) {
    return (
      <PageContainer className="space-y-4">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <ShieldAlert className="h-8 w-8 text-warning" />
            <h2 className="text-base font-bold text-foreground">
              {fa ? 'این بخش برای نقش شما فعال نیست' : 'Submission Not Available for Your Role'}
            </h2>
            <p className="max-w-md text-xs text-muted-foreground">
              {fa
                ? 'حساب کاربری داور نیازی به ارسال مقاله ندارد. برای مشاهده و ارزیابی مقالات خود وارد میز کار داوری شوید.'
                : 'Reviewer accounts do not submit articles. Visit your Reviewer Workspace to review assigned manuscripts.'}
            </p>
            <Link href={hasPermission('review:submit') ? '/reviewer' : '/'}>
              <Button size="sm">
                {hasPermission('review:submit')
                  ? fa ? 'ورود به میز کار داوری' : 'Go to Reviewer Workspace'
                  : fa ? 'بازگشت به پیشخوان' : 'Back to Dashboard'}
              </Button>
            </Link>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  const saveDraft = async () => {
    setErr('');
    setMsg('');
    const payload = {
      title: form.title,
      titleFa: form.titleFa || undefined,
      abstract: form.abstract,
      articleType: form.articleType,
      categoryId: form.categoryId || undefined,
      keywords: form.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
      conflictOfInterest: form.conflictOfInterest,
      fundingInfo: form.fundingInfo,
      ethicalStatement: form.ethicalStatement,
      coverLetter: form.coverLetter,
      authors: form.coAuthors,
    };
    const res = draftId
      ? await apiFetch<any>(`/articles/${draftId}`, { method: 'PATCH', body: JSON.stringify(payload) })
      : await apiFetch<any>('/articles', { method: 'POST', body: JSON.stringify(payload) });
    setDraftId(res.id);
    setMsg(`Draft saved (${res.trackingCode})`);
    return res.id as string;
  };

  const handleFinalSubmit = async () => {
    setErr('');
    try {
      const id = await saveDraft();
      if (file) {
        const fd = new FormData();
        fd.append('kind', fileKind);
        if (fileTitle.trim()) fd.append('title', fileTitle.trim());
        fd.append('file', file);
        await apiFetch(`/articles/${id}/files`, { method: 'POST', body: fd });
      }
      await apiFetch(`/articles/${id}/submit`, { method: 'POST' });
      router.push(`/articles/${id}`);
    } catch (e: any) {
      setErr(e.message || 'Submission failed');
    }
  };

  const wordCount = form.abstract.trim() ? form.abstract.trim().split(/\s+/).length : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title={fa ? 'ارسال مقاله و چکیده علمی' : 'Submit Academic Manuscript'}
        description={fa ? 'فرآیند چهارمرحله‌ای ارسال مقاله همراه با ذخیره خودکار پیش‌نویس' : 'Four-step submission wizard with draft persistence'}
        actions={
          <Button variant="outline" size="sm" onClick={() => void saveDraft()}>
            {fa ? 'ذخیره پیش‌نویس' : 'Save Draft'}
          </Button>
        }
      />

      <Stepper
        currentStep={step}
        onStepClick={(s) => setStep(s)}
        steps={[
          { key: 1, label: fa ? 'مشخصات و چکیده' : 'Title & Abstract' },
          { key: 2, label: fa ? 'نویسندگان' : 'Authors' },
          { key: 3, label: fa ? 'اخلاق و تعارض منافع' : 'Ethics & COI' },
          { key: 4, label: fa ? 'فایل‌ها و ارسال نهایی' : 'Files & Submit' },
        ]}
      />

      <Card>
        <CardContent className="space-y-4 pt-5">
        {msg && <div className="rounded bg-emerald-50 p-2.5 text-xs text-emerald-700">{msg}</div>}
        {err && <div className="rounded bg-rose-50 p-2.5 text-xs text-rose-700">{err}</div>}

        {step === 1 && (
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{fa ? 'عنوان انگلیسی مقاله *' : 'Article Title *'}</label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{fa ? 'عنوان فارسی (اختیاری)' : 'Persian Title (Optional)'}</label>
              <Input value={form.titleFa} onChange={(e) => setForm({ ...form, titleFa: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">{fa ? 'نوع مطالعه' : 'Article Type'}</label>
                <Select value={form.articleType} onChange={(e) => setForm({ ...form, articleType: e.target.value })}>
                  <option value="Original Article">{fa ? 'پژوهشی اصیل (Original Article)' : 'Original Article'}</option>
                  <option value="Systematic Review">{fa ? 'مروری نظام‌مند (Systematic Review)' : 'Systematic Review'}</option>
                  <option value="Meta-Analysis">{fa ? 'فراتحلیل (Meta-Analysis)' : 'Meta-Analysis'}</option>
                  <option value="Scoping Review">{fa ? 'مروری حوزه‌ای (Scoping Review)' : 'Scoping Review'}</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{fa ? 'محور تخصصی' : 'Category'}</label>
                <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  <option value="">{fa ? '-- انتخاب محور --' : '-- Select --'}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {fa ? c.nameFa || c.name : c.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold">{fa ? 'متن چکیده *' : 'Abstract *'}</label>
                <Badge tone={wordCount > 500 ? 'warning' : 'neutral'} className="tabular-nums">
                  {wordCount} {fa ? 'کلمه' : 'words'}
                </Badge>
              </div>
              <Textarea rows={5} value={form.abstract} onChange={(e) => setForm({ ...form, abstract: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{fa ? 'کلمات کلیدی (با کاما جدا کنید)' : 'Keywords (comma-separated)'}</label>
              <Input
                value={form.keywords}
                onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                placeholder={fa ? 'مثلاً: سلامت دیجیتال، کارآزمایی بالینی، پایش از دور' : 'e.g. clinical informatics, digital health, outcomes'}
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            {form.coAuthors.map((a, idx) => (
              <div key={idx} className="space-y-2.5 rounded-lg border border-border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    {idx === 0
                      ? fa
                        ? 'نویسنده اول / مسئول'
                        : 'Primary / Corresponding Author'
                      : fa
                        ? `نویسنده همکار ${idx + 1}`
                        : `Co-Author ${idx + 1}`}
                  </span>
                  {form.coAuthors.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      className="text-danger hover:bg-danger-soft"
                      onClick={() => {
                        const next = form.coAuthors
                          .filter((_, i) => i !== idx)
                          .map((item, newIdx) => ({ ...item, order: newIdx + 1 }));
                        setForm({ ...form, coAuthors: next });
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 me-1" />
                      {fa ? 'حذف نویسنده' : 'Remove'}
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Input
                    placeholder={fa ? 'نام' : 'First Name'}
                    value={a.firstName}
                    onChange={(e) => {
                      const next = [...form.coAuthors];
                      next[idx].firstName = e.target.value;
                      setForm({ ...form, coAuthors: next });
                    }}
                  />
                  <Input
                    placeholder={fa ? 'نام خانوادگی' : 'Last Name'}
                    value={a.lastName}
                    onChange={(e) => {
                      const next = [...form.coAuthors];
                      next[idx].lastName = e.target.value;
                      setForm({ ...form, coAuthors: next });
                    }}
                  />
                  <Input
                    placeholder={fa ? 'ایمیل' : 'Email'}
                    value={a.email}
                    onChange={(e) => {
                      const next = [...form.coAuthors];
                      next[idx].email = e.target.value;
                      setForm({ ...form, coAuthors: next });
                    }}
                  />
                  <Input
                    placeholder={fa ? 'دانشگاه / وابستگی' : 'Affiliation'}
                    value={a.affiliation}
                    onChange={(e) => {
                      const next = [...form.coAuthors];
                      next[idx].affiliation = e.target.value;
                      setForm({ ...form, coAuthors: next });
                    }}
                  />
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setForm({
                  ...form,
                  coAuthors: [
                    ...form.coAuthors,
                    {
                      order: form.coAuthors.length + 1,
                      firstName: '',
                      lastName: '',
                      email: '',
                      affiliation: '',
                      orcid: '',
                      isCorresponding: false,
                    },
                  ],
                })
              }
            >
              <Plus className="h-3.5 w-3.5 me-1" />
              {fa ? 'افزودن نویسنده همکار' : 'Add Co-Author'}
            </Button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={hasCoi} onChange={(e) => setHasCoi(e.target.checked)} />
              <span>{fa ? 'تعارض منافع (Conflict of Interest) وجود دارد' : 'Declare a Conflict of Interest'}</span>
            </label>
            {hasCoi && (
              <div>
                <label className="mb-1 block text-xs font-semibold">{fa ? 'شرح بیانیه تعارض منافع *' : 'Conflict of Interest Details *'}</label>
                <Input value={form.conflictOfInterest} onChange={(e) => setForm({ ...form, conflictOfInterest: e.target.value })} />
              </div>
            )}

            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={hasFunding} onChange={(e) => setHasFunding(e.target.checked)} />
              <span>{fa ? 'پژوهش دارای حمایت مالی / گرنت است' : 'This research received funding'}</span>
            </label>
            {hasFunding && (
              <div>
                <label className="mb-1 block text-xs font-semibold">{fa ? 'اطلاعات حمایت مالی و کد گرنت *' : 'Funding & Grant Details *'}</label>
                <Input value={form.fundingInfo} onChange={(e) => setForm({ ...form, fundingInfo: e.target.value })} />
              </div>
            )}

            {form.articleType === 'Original Article' && (
              <div>
                <label className="mb-1 block text-xs font-semibold">{fa ? 'کد اخلاق و ملاحظات اخلاقی پژوهش اصیل' : 'Ethics Approval Code & Statement'}</label>
                <Textarea rows={2} value={form.ethicalStatement} onChange={(e) => setForm({ ...form, ethicalStatement: e.target.value })} />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold">{fa ? 'نامه پوششی برای سردبیر (Cover Letter)' : 'Cover Letter'}</label>
              <Textarea rows={3} value={form.coverLetter} onChange={(e) => setForm({ ...form, coverLetter: e.target.value })} />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
              {fa
                ? 'نکته محرمانگی: در همایش‌های داوری دوسوکور، لطفاً نسخه بدون نام نویسندگان (Anonymous Manuscript) را بارگذاری کنید تا فرآیند داوری بدون تأخیر آغاز شود.'
                : 'Blind review notice: For double-blind events, upload an anonymized manuscript without author names or affiliations.'}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{fa ? 'انتخاب فایل (PDF / DOCX)' : 'Select File (PDF / DOCX)'}</label>
              <Input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setFile(f);
                  if (f && !fileTitle) setFileTitle(f.name.replace(/\.[^.]+$/, ''));
                }}
              />
            </div>
            {file && (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface-muted/30 p-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">{fa ? 'عنوان فایل' : 'File Title'}</label>
                  <Input
                    placeholder={fa ? 'مثلاً متن کامل بدون نام نویسنده' : 'e.g. Blinded Full Manuscript'}
                    value={fileTitle}
                    onChange={(e) => setFileTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">{fa ? 'نوع فایل' : 'File Type'}</label>
                  <Select value={fileKind} onChange={(e) => setFileKind(e.target.value)}>
                  <option value="ANONYMOUS_MANUSCRIPT">{fa ? 'نسخه بدون نام نویسنده (داوری)' : 'Anonymous Manuscript'}</option>
                  <option value="MAIN_MANUSCRIPT">{fa ? 'نسخه اصلی با نام نویسندگان' : 'Main Manuscript'}</option>
                  <option value="COVER_LETTER">{fa ? 'نامه همراه (Cover Letter)' : 'Cover Letter'}</option>
                  <option value="SUPPLEMENTARY">{fa ? 'فایل پیوست / مکمل' : 'Supplementary File'}</option>
                </Select>
              </div>
            </div>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
          <Button variant="outline" disabled={step === 1} onClick={() => setStep((s) => s - 1)}>
            {fa ? 'مرحله قبل' : 'Back'}
          </Button>
          <span className="text-xs font-medium tabular-nums text-muted-foreground">
            {fa ? `مرحله ${step} از ۴` : `Step ${step} of 4`}
          </span>
          {step < 4 ? (
            <Button onClick={() => setStep((s) => s + 1)}>{fa ? 'مرحله بعد' : 'Next'}</Button>
          ) : (
            <Button onClick={() => void handleFinalSubmit()}>{fa ? 'ثبت و ارسال نهایی مقاله' : 'Submit Manuscript'}</Button>
          )}
        </div>
      </CardContent>
    </Card>
    </div>
  );
}
