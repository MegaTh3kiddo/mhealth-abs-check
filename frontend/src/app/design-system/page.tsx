'use client';

import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, Files, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import {
  Alert,
  Avatar,
  Badge,
  BulkActionBar,
  Button,
  ButtonGroup,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  ConfirmationDialog,
  DataColumn,
  DataTable,
  Drawer,
  DropdownMenu,
  EmptyState,
  ErrorState,
  FileUploader,
  FilterToolbar,
  FormField,
  IconButton,
  Input,
  LoadingState,
  Modal,
  PageContainer,
  PageHeader,
  ProgressIndicator,
  RadioGroup,
  ScoreIndicator,
  SearchInput,
  Select,
  SplitWorkspace,
  StatCard,
  StatusBadge,
  Stepper,
  Switch,
  Tabs,
  Textarea,
  Timeline,
  Tooltip,
  useToast,
} from '@/design-system';

const SAMPLE_ROWS = [
  { id: '1', code: 'mhealth7-03750449', title: 'اثربخشی مداخلات سلامت دیجیتال در حفظ پیوستگی مراقبت', score: 92.5, status: 'ACCEPTED' },
  { id: '2', code: 'mhealth7-03530441', title: 'ارتباط رفتار حرکتی ۲۴ ساعته با پرفشاری خون', score: 78.0, status: 'UNDER_REVIEW' },
  { id: '3', code: 'mhealth7-03530435', title: 'پایش از دور مبتنی بر تلفن هوشمند در بیماران IBD', score: 61.5, status: 'MINOR_REVISION' },
];

export default function DesignSystemShowcasePage() {
  const { lang, hasPermission } = useAuth();
  const fa = lang === 'fa';
  const { toast } = useToast();

  const [tab, setTab] = useState('tokens');
  const [switchOn, setSwitchOn] = useState(true);
  const [search, setSearch] = useState('');
  const [radioVal, setRadioVal] = useState('ACCEPT');
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!hasPermission('rbac:manage') && !hasPermission('users:manage')) {
    return (
      <PageContainer>
        <ErrorState
          title={fa ? 'دسترسی محدود' : 'Restricted Access'}
          description={fa ? 'مستندات سیستم طراحی فقط برای مدیران سامانه قابل مشاهده است.' : 'Design System documentation is restricted to administrators.'}
        />
      </PageContainer>
    );
  }

  const columns: DataColumn<any>[] = [
    { key: 'code', header: fa ? 'کد مقاله' : 'Tracking Code', sortable: true, sortValue: (r) => r.code, render: (r) => <span className="ds-code text-primary">{r.code}</span> },
    { key: 'title', header: fa ? 'عنوان' : 'Title', render: (r) => <span className="font-medium">{r.title}</span> },
    { key: 'score', header: fa ? 'نمره' : 'Score', align: 'center', sortable: true, sortValue: (r) => r.score, render: (r) => <span className="tabular-nums font-semibold">{r.score}%</span> },
    { key: 'status', header: fa ? 'وضعیت' : 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <PageContainer>
      <PageHeader
        title={fa ? 'سیستم طراحی MHealth (مستندات زنده)' : 'MHealth Enterprise Design System'}
        description={
          fa
            ? 'توکن‌های رنگ، تایپوگرافی دوزبانه (Vazirmatn / Inter)، کامپوننت‌های پایه، جدول داده و الگوهای بازخورد'
            : 'Semantic tokens, bilingual typography, reusable components, data tables, and feedback states.'
        }
        actions={
          <Button size="sm" onClick={() => toast({ tone: 'success', title: fa ? 'نمونه اعلان موفق' : 'Sample success toast' })}>
            {fa ? 'نمایش Toast' : 'Trigger Toast'}
          </Button>
        }
      />

      <Tabs
        activeKey={tab}
        onChange={setTab}
        items={[
          { key: 'tokens', label: fa ? 'رنگ و تایپوگرافی' : 'Tokens & Type' },
          { key: 'controls', label: fa ? 'دکمه‌ها و فرم‌ها' : 'Buttons & Forms' },
          { key: 'data', label: fa ? 'جداول و نمایش داده' : 'Data & Tables' },
          { key: 'feedback', label: fa ? 'وضعیت‌ها و دیالوگ' : 'Feedback & Overlays' },
          { key: 'patterns', label: fa ? 'الگوها و چیدمان' : 'Patterns & Layouts' },
        ]}
      />

      {tab === 'tokens' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{fa ? 'پالت معنایی (Semantic Colors)' : 'Semantic Color Tokens'}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3 text-xs">
              {[
                { name: 'Primary', cls: 'bg-primary text-primary-foreground' },
                { name: 'Primary Soft', cls: 'bg-primary-soft text-primary-soft-foreground' },
                { name: 'Accent Navy', cls: 'bg-accent text-accent-foreground' },
                { name: 'Surface', cls: 'bg-surface border border-border text-foreground' },
                { name: 'Surface Muted', cls: 'bg-surface-muted text-foreground' },
                { name: 'Success', cls: 'bg-success-soft text-success' },
                { name: 'Warning', cls: 'bg-warning-soft text-warning' },
                { name: 'Danger', cls: 'bg-danger-soft text-danger' },
                { name: 'Info', cls: 'bg-info-soft text-info' },
              ].map((sw) => (
                <div key={sw.name} className={`rounded-md p-3 font-medium ${sw.cls}`}>
                  {sw.name}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{fa ? 'مقیاس تایپوگرافی' : 'Typography Scale'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <div className="ds-display">Display · عنوان نمایشی (28px)</div>
              <div className="ds-title">Page Title · عنوان صفحه (20px)</div>
              <div className="ds-heading">Section Heading · سرعنوان بخش (16px)</div>
              <div className="ds-body">Body · متن استاندارد فارسی با خوانایی بالا و فاصله خطوط متعادل</div>
              <div className="ds-caption text-muted-foreground">Caption · توضیحات تکمیلی و برچسب‌ها (12px)</div>
              <div className="ds-code text-primary">MHEALTH-2026-03750449</div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'controls' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{fa ? 'دکمه‌ها و نشانگرها' : 'Buttons & Badges'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button variant="primary">Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
                <Button loading>Loading</Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <IconButton label="Add" variant="outline"><Plus className="h-4 w-4" /></IconButton>
                <IconButton label="Delete" variant="danger"><Trash2 className="h-4 w-4" /></IconButton>
                <ButtonGroup>
                  <Button size="sm" variant="outline">Day</Button>
                  <Button size="sm" variant="outline">Week</Button>
                  <Button size="sm" variant="outline">Month</Button>
                </ButtonGroup>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone="neutral">Neutral</Badge>
                <Badge tone="primary" dot>Primary</Badge>
                <StatusBadge status="ACCEPTED" />
                <StatusBadge status="MINOR_REVISION" />
                <StatusBadge status="REJECTED" />
                <StatusBadge status="UNDER_REVIEW" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{fa ? 'فیلدهای فرم' : 'Form Controls'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <FormField label={fa ? 'جستجو' : 'Search'}>
                <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} placeholder={fa ? 'جستجو...' : 'Search...'} />
              </FormField>
              <FormField label={fa ? 'عنوان مقاله' : 'Article Title'} required error={fa ? 'نمونه پیام خطا' : 'Sample validation error'}>
                <Input error defaultValue="Invalid input" />
              </FormField>
              <FormField label={fa ? 'انتخابگر' : 'Select'}>
                <Select><option>Systematic Review (Max 75)</option></Select>
              </FormField>
              <FormField label={fa ? 'توضیحات' : 'Textarea'}>
                <Textarea rows={2} placeholder="..." />
              </FormField>
              <div className="flex flex-wrap items-center gap-5 pt-1">
                <Checkbox defaultChecked label={fa ? 'تایید شرایط' : 'Accept terms'} />
                <Switch checked={switchOn} onCheckedChange={setSwitchOn} label={fa ? 'حالت فعال' : 'Active toggle'} />
                <Avatar name="Dr. Bahmani" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'data' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label={fa ? 'کل مقالات' : 'Submissions'} value={128} tone="primary" icon={<Files className="h-4 w-4" />} />
            <StatCard label={fa ? 'پذیرفته‌شده' : 'Accepted'} value={64} tone="success" icon={<CheckCircle2 className="h-4 w-4" />} />
            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <ScoreIndicator raw={71} max={75} />
              <ProgressIndicator value={71} max={75} label={fa ? 'امتیاز مکتسبه' : 'Score completion'} tone="success" />
            </div>
          </div>
          <Stepper
            currentStep={2}
            steps={[
              { key: 1, label: fa ? 'مشخصات' : 'Metadata' },
              { key: 2, label: fa ? 'چکیده' : 'Abstract' },
              { key: 3, label: fa ? 'نویسندگان' : 'Authors' },
              { key: 4, label: fa ? 'فایل‌ها' : 'Files' },
            ]}
          />
          <DataTable data={SAMPLE_ROWS} columns={columns} rowKey={(r) => r.id} selectable enableColumnToggle columnToggleLabel={fa ? 'ستون‌ها' : 'Columns'} />
        </div>
      )}

      {tab === 'feedback' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Alert tone="info" title="Information">System operating normally with ClamAV &amp; Redis active.</Alert>
            <Alert tone="warning" title="Double-Blind">Author identities are hidden from reviewers.</Alert>
            <Alert tone="success" title="Saved">All changes have been persisted.</Alert>
            <Alert tone="error" title="Error">Unable to process request.</Alert>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setModalOpen(true)}>{fa ? 'باز کردن دیالوگ' : 'Open Modal'}</Button>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>{fa ? 'دیالوگ تایید حذف' : 'Confirmation Dialog'}</Button>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <LoadingState rows={3} />
            <EmptyState title={fa ? 'داده‌ای یافت نشد' : 'No Data'} description={fa ? 'با افزودن رکورد جدید شروع کنید.' : 'Start by adding a record.'} />
            <ErrorState title={fa ? 'خطای اتصال' : 'Connection Error'} onRetry={() => toast({ tone: 'info', title: 'Retrying...' })} />
          </div>
          <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={fa ? 'نمونه مودال' : 'Sample Modal'}>
            <p className="text-xs text-muted-foreground">Modal body content using semantic tokens and Escape-key dismissal.</p>
          </Modal>
          <ConfirmationDialog
            open={confirmOpen}
            onClose={() => setConfirmOpen(false)}
            onConfirm={() => {
              setConfirmOpen(false);
              toast({ tone: 'success', title: 'Confirmed' });
            }}
            title={fa ? 'تایید عملیات حساس' : 'Confirm Sensitive Action'}
            description={fa ? 'آیا از انجام این عملیات اطمینان دارید؟' : 'Are you sure you want to proceed?'}
          />
        </div>
      )}

      {tab === 'patterns' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{fa ? 'انتخابگر رادیویی، منو و راهنما' : 'RadioGroup, Dropdown & Tooltip'}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <RadioGroup
                  name="ds-demo"
                  columns={2}
                  value={radioVal}
                  onChange={setRadioVal}
                  options={[
                    { value: 'ACCEPT', label: fa ? 'پذیرش' : 'Accept', description: fa ? 'مناسب چاپ' : 'Ready for publication' },
                    { value: 'REVISION', label: fa ? 'اصلاحات' : 'Revision', description: fa ? 'نیازمند بازبینی' : 'Needs changes' },
                  ]}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <DropdownMenu
                    trigger={
                      <Button size="sm" variant="outline">
                        {fa ? 'منوی عملیات' : 'Actions Menu'}
                        <ChevronDown className="h-3.5 w-3.5" />
                      </Button>
                    }
                    items={[
                      { key: 'open', label: fa ? 'باز کردن کشو' : 'Open Drawer', onClick: () => setDrawerOpen(true) },
                      { key: 'toast', label: fa ? 'نمایش اعلان' : 'Show Toast', onClick: () => toast({ tone: 'info', title: 'Menu action' }) },
                    ]}
                  />
                  <Tooltip content={fa ? 'نمره بر اساس سقف مطالعه نرمال می‌شود' : 'Normalized by study ceiling'}>
                    <Button size="sm" variant="ghost">{fa ? 'راهنمای شناور (Tooltip)' : 'Hover Tooltip'}</Button>
                  </Tooltip>
                  <Button size="sm" onClick={() => setDrawerOpen(true)}>{fa ? 'باز کردن Drawer' : 'Open Drawer'}</Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{fa ? 'تایم‌لاین و بارگذاری فایل' : 'Timeline & FileUploader'}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Timeline
                  items={[
                    { id: '1', title: fa ? 'ثبت مقاله' : 'Submitted', meta: '1405/09/23', tone: 'primary' },
                    { id: '2', title: fa ? 'تکمیل داوری' : 'Reviews Complete', meta: '1405/09/25', tone: 'success' },
                  ]}
                />
                <FileUploader
                  label={fa ? 'فایل نمونه را بکشید یا کلیک کنید' : 'Drop sample file or click'}
                  hint="PDF, DOCX (Max 15MB)"
                  onFiles={(files) => toast({ tone: 'info', title: `${files.length} file(s) selected` })}
                />
              </CardContent>
            </Card>
          </div>

          <FilterToolbar
            search={<SearchInput value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} placeholder={fa ? 'نوار فیلتر استاندارد...' : 'Standard FilterToolbar...'} className="w-64" />}
            actions={<Button size="xs" variant="outline">{fa ? 'خروجی' : 'Export'}</Button>}
          />

          <BulkActionBar
            count={2}
            label={fa ? '۲ مورد انتخاب‌شده' : '2 selected'}
            onClear={() => {}}
            actions={<Button size="xs">{fa ? 'اقدام گروهی' : 'Bulk Action'}</Button>}
          />

          <SplitWorkspace
            primaryTitle={fa ? 'پنل اول' : 'Primary Pane'}
            secondaryTitle={fa ? 'پنل دوم' : 'Secondary Pane'}
            primary={<Card><CardContent className="py-8 text-center text-xs text-muted-foreground">{fa ? 'پنل قابل تغییر اندازه (راست/چپ)' : 'Resizable Left/Right Pane'}</CardContent></Card>}
            secondary={<Card><CardContent className="py-8 text-center text-xs text-muted-foreground">{fa ? 'پنل ارزیابی یا جزئیات' : 'Evaluation / Detail Pane'}</CardContent></Card>}
          />

          <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={fa ? 'نمونه کشوی جزئیات' : 'Sample Detail Drawer'}>
            <p className="text-xs text-muted-foreground">{fa ? 'محتوای کشوی کناری با پشتیبانی کامل از RTL و حالت تاریک.' : 'Side drawer content with RTL and dark mode support.'}</p>
          </Drawer>
        </div>
      )}
    </PageContainer>
  );
}
