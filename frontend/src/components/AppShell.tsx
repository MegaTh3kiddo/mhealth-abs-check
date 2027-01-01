'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  Bot,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Command,
  FilePlus2,
  Files,
  FolderKanban,
  Globe,
  HelpCircle,
  Inbox,
  Languages,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Scale,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/date';
import { useAuth } from '@/lib/auth-context';
import { labelReviewMode, labelRole } from '@/i18n/dictionaries';
import { ContextualPageHelp } from '@/components/ContextualPageHelp';
import { Avatar, Badge, Modal, SearchInput, Select, cn } from '@/design-system';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  show: boolean;
}

interface NavGroup {
  id: string;
  titleFa: string;
  titleEn: string;
  items: NavItem[];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    tenants,
    activeTenantId,
    setActiveTenantId,
    lang,
    setLang,
    t,
    theme,
    toggleTheme,
    loading,
    logout,
    hasPermission,
  } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const fa = lang === 'fa';

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [currentSearch, setCurrentSearch] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    Array<{
      id: string;
      title: string;
      titleFa?: string | null;
      body?: string | null;
      bodyFa?: string | null;
      message?: string | null;
      link?: string | null;
      isRead: boolean;
      createdAt: string;
    }>
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  const isPublicAuthRoute =
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/result-check');

  useEffect(() => {
    setMobileOpen(false);
    if (typeof window !== 'undefined') {
      setCurrentSearch(window.location.search.replace(/^\?/, ''));
    }
  }, [pathname]);

  useEffect(() => {
    if (!loading && !user && !isPublicAuthRoute) {
      router.push('/login');
    }
  }, [loading, user, isPublicAuthRoute, router]);

  useEffect(() => {
    setMobileOpen(false);
    setProfileMenuOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!profileMenuOpen && !notifOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileMenuOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [profileMenuOpen, notifOpen]);

  useEffect(() => {
    if (!user) return;
    apiFetch<Array<{ id: string; title: string; titleFa?: string; message?: string; isRead: boolean; createdAt: string }>>('/notifications')
      .then((list) => {
        setNotifications(list.slice(0, 6));
        setUnreadCount(list.filter((n) => !n.isRead).length);
      })
      .catch(() => {});
  }, [user, pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navGroups: NavGroup[] = useMemo(
    () =>
      [
        {
          id: 'workspace',
          titleFa: 'فضای کاری من',
          titleEn: 'My Workspace',
          items: [
            { href: '/', label: t.nav.dashboard, icon: LayoutDashboard, show: true },
            { href: '/inbox', label: t.nav.inbox, icon: Inbox, show: true },
            { href: '/submit', label: t.nav.submit, icon: FilePlus2, show: hasPermission('article:create') },
          ],
        },
        {
          id: 'scientific',
          titleFa: 'مدیریت فرآیند علمی',
          titleEn: 'Scientific Workflow',
          items: [
            {
              href: '/articles',
              label:
                hasPermission('article:view_all') || hasPermission('review:submit') || hasPermission('review:invite')
                  ? fa ? 'مقالات دریافتی' : 'Received Articles'
                  : fa ? 'مقالات ارسالی من' : 'My Submitted Articles',
              icon: Files,
              show: true,
            },
            { href: '/assignments', label: t.nav.assignments, icon: Users, show: hasPermission('review:invite') },
            {
              href: '/review-tracking',
              label: fa ? 'پیگیری وضعیت داوری‌ها' : 'Review Tracking',
              icon: Activity,
              show: hasPermission('article:view_all') || hasPermission('review:invite'),
            },
            { href: '/reviewer', label: t.nav.reviewer, icon: UserCheck, show: hasPermission('review:submit') },
            { href: '/decisions', label: t.nav.decisions, icon: Scale, show: hasPermission('article:view_all') },
            {
              href: '/articles?status=ACCEPTED',
              label: fa ? 'نتایج نهایی' : 'Final Results',
              icon: CheckCircle2,
              show: hasPermission('article:view_all'),
            },
          ],
        },
        {
          id: 'conference',
          titleFa: 'مدیریت همایش و فرم‌ها',
          titleEn: 'Conference & Forms',
          items: [
            {
              href: '/admin?tab=tenants',
              label: fa ? 'دوره‌های همایش' : 'Conference Editions',
              icon: CalendarClock,
              show: hasPermission('tenant:manage'),
            },
            {
              href: '/admin?tab=forms',
              label: fa ? 'فرم‌های داوری علمی' : 'Review Forms',
              icon: ClipboardList,
              show: hasPermission('forms:manage') || hasPermission('tenant:manage'),
            },
            { href: '/ai-dashboard', label: t.nav.aiDashboard, icon: Bot, show: hasPermission('ai:use') },
            {
              href: '/ai-comparison',
              label: fa ? 'مقایسه AI و داوران' : 'AI vs Human Analytics',
              icon: BarChart3,
              show: hasPermission('article:view_all'),
            },
          ],
        },
        {
          id: 'system',
          titleFa: 'مدیریت سامانه و گزارش‌ها',
          titleEn: 'System & Reports',
          items: [
            {
              href: '/admin?tab=users',
              label: fa ? 'کاربران و داوران' : 'Users & Reviewers',
              icon: Users,
              show: hasPermission('users:manage'),
            },
            {
              href: '/admin?tab=rbac',
              label: fa ? 'نقش‌ها و دسترسی‌ها' : 'Roles & Permissions',
              icon: ShieldCheck,
              show: hasPermission('rbac:manage'),
            },
            {
              href: '/admin?tab=reports',
              label: fa ? 'گزارش‌ها و گواهی‌ها' : 'Reports & Certificates',
              icon: BarChart3,
              show: hasPermission('report:view') || hasPermission('tenant:manage'),
            },
            {
              href: '/admin?tab=automations',
              label: fa ? 'اتوماسیون و تاریخچه' : 'Automations & Audit',
              icon: Award,
              show: hasPermission('tenant:manage') || hasPermission('rbac:manage'),
            },
            { href: '/settings', label: t.nav.settings, icon: Settings, show: true },
          ],
        },
        {
          id: 'help',
          titleFa: 'راهنما و استانداردها',
          titleEn: 'Help & Standards',
          items: [
            { href: '/help', label: t.nav.help, icon: HelpCircle, show: true },
            {
              href: '/design-system',
              label: fa ? 'سیستم طراحی (UI)' : 'Design System',
              icon: Palette,
              show: hasPermission('tenant:manage') || hasPermission('rbac:manage'),
            },
          ],
        },
      ]
        .map((g) => ({ ...g, items: g.items.filter((i) => i.show) }))
        .filter((g) => g.items.length > 0),
    [t, hasPermission, fa],
  );

  const flatNav = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);
  const filteredPalette = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return flatNav;
    return flatNav.filter((i) => i.label.toLowerCase().includes(q) || i.href.toLowerCase().includes(q));
  }, [flatNav, paletteQuery]);

  if (isPublicAuthRoute) {
    return <>{children}</>;
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        {t.common.loading}
      </div>
    );
  }

  const displayName = fa
    ? `${user.firstNameFa || user.firstName} ${user.lastNameFa || user.lastName}`.trim()
    : `${user.firstName} ${user.lastName}`.trim();

  const primaryRole = user.roles[0];

  const renderNavContent = (isCompact: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex h-topbar shrink-0 items-center justify-between border-b border-border px-3.5">
        {!isCompact && (
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <img src="/davar-logo.jpg" alt="Davar Logo" className="h-7 w-7 shrink-0 rounded-md" />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-bold text-foreground">
                {fa ? 'داور' : 'Davar'}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {fa ? 'سامانه هوشمند داوری علمی' : 'Academic Peer Review'}
              </div>
            </div>
          </Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="hidden h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted hover:text-foreground lg:inline-flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? (fa ? 'باز کردن منو' : 'Expand') : fa ? 'جمع کردن منو' : 'Collapse'}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav aria-label="Main navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        {navGroups.map((group) => (
          <div key={group.id} className="space-y-1">
            {!isCompact && (
              <div className="px-2.5 pb-1 ds-overline text-subtle-foreground">
                {fa ? group.titleFa : group.titleEn}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const [itemPath, itemQuery] = item.href.split('?');
              const active = itemQuery
                ? pathname === itemPath && currentSearch.includes(itemQuery)
                : (pathname === itemPath && !currentSearch) || (itemPath !== '/' && pathname.startsWith(`${itemPath}/`) && !itemQuery);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setCurrentSearch(itemQuery || '')}
                  title={isCompact ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-all duration-fast',
                    isCompact && 'justify-center px-0',
                    active
                      ? 'bg-surface text-foreground font-semibold shadow-xs border border-border/80'
                      : 'text-sidebar-foreground border border-transparent hover:bg-surface/60 hover:text-foreground',
                  )}
                >
                  <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User & Logout footer */}
      <div className="border-t border-border p-2.5">
        {!isCompact && (
          <div className="mb-2 flex items-center gap-2.5 rounded-md bg-surface-muted/60 px-2.5 py-2">
            <Avatar name={displayName} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-foreground">{displayName}</div>
              <div className="truncate text-[11px] text-muted-foreground">
                {primaryRole ? (fa ? primaryRole.nameFa || labelRole(primaryRole.name, 'fa') : primaryRole.name) : 'User'}
              </div>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push('/login');
          }}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-danger hover:bg-danger-soft',
            isCompact && 'justify-center px-0',
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCompact && <span>{t.nav.logout}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 border-e border-border bg-sidebar transition-all duration-base lg:block',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-modal flex bg-overlay/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-72 max-w-[82vw] border-e border-border bg-sidebar shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-sticky flex h-topbar items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border text-foreground hover:bg-surface-muted lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <Select
              aria-label={fa ? 'دوره فعال کنگره' : 'Active Conference Edition'}
              value={activeTenantId}
              onChange={(e) => setActiveTenantId(e.target.value)}
              className="h-control-sm max-w-[200px] text-xs sm:max-w-xs"
            >
              {tenants.map((tn) => {
                const modeLabel = labelReviewMode(tn.reviewMode, lang);
                return (
                  <option key={tn.id} value={tn.id}>
                    {fa ? tn.nameFa || tn.name : tn.name} ({modeLabel})
                  </option>
                );
              })}
            </Select>
            <Link
              href="/conferences"
              className="hidden h-control-sm shrink-0 whitespace-nowrap items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground shadow-xs hover:border-border-strong hover:bg-surface-muted sm:inline-flex"
              title={fa ? 'مشاهده و انتخاب کنگره‌ها و رویدادها' : 'Browse & switch conferences'}
            >
              <FolderKanban className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>{fa ? 'همه رویدادها' : 'All Events'}</span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                setPaletteQuery('');
                setPaletteOpen(true);
              }}
              className="hidden h-8 items-center gap-2 rounded-md border border-border bg-surface-muted/60 px-2.5 text-xs text-muted-foreground hover:border-border-strong hover:text-foreground md:inline-flex"
            >
              <Command className="h-3.5 w-3.5" />
              <span>{fa ? 'پرش سریع...' : 'Quick jump...'}</span>
              <kbd dir="ltr" className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-mono text-subtle-foreground">⌘K</kbd>
            </button>

            <div ref={notifMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-expanded={notifOpen}
                aria-haspopup="menu"
                aria-label={fa ? 'اعلان‌ها' : 'Notifications'}
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 end-0.5 rounded-full bg-danger-solid px-1.5 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div
                  role="menu"
                  className="absolute end-0 z-modal mt-2 w-80 sm:w-96 rounded-xl border border-border bg-surface p-2 text-xs shadow-xl"
                >
                  <div className="flex items-center justify-between border-b border-border px-2.5 py-2">
                    <div className="flex items-center gap-1.5">
                      <Bell className="h-3.5 w-3.5 text-primary" />
                      <span className="font-semibold text-foreground">{fa ? 'اعلان‌های اخیر' : 'Recent Notifications'}</span>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-danger-solid/15 px-1.5 py-0.5 text-[10px] font-bold text-danger-solid tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiFetch('/notifications/read-all', { method: 'PATCH' });
                              setNotifications((prev) => prev.map((x) => ({ ...x, isRead: true })));
                              setUnreadCount(0);
                            } catch {}
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                        >
                          <CheckCheck className="h-3 w-3" />
                          <span>{fa ? 'خواندن همه' : 'Mark all read'}</span>
                        </button>
                      )}
                      <Link href="/settings" onClick={() => setNotifOpen(false)} className="text-[11px] font-medium text-primary hover:underline">
                        {fa ? 'تنظیمات' : 'Settings'}
                      </Link>
                    </div>
                  </div>
                  <div className="max-h-96 divide-y divide-border/60 overflow-y-auto">
                    {notifications.length > 0 ? (
                      notifications.map((n) => {
                        const rawTitle = n.title || '';
                        const rawFa = n.titleFa || '';
                        const localizeTitle = () => {
                          if (!fa) return rawTitle;
                          if (rawFa && !/^(Review |Pending |Editorial |Article |Status )/i.test(rawFa)) return rawFa;
                          const t = rawTitle;
                          if (/^Review deadline approaching:\s*/i.test(t)) return `نزدیک شدن به مهلت داوری مقاله ${t.replace(/^Review deadline approaching:\s*/i, '')}`;
                          if (/^Review overdue:\s*/i.test(t)) return `گذشتن از مهلت داوری مقاله ${t.replace(/^Review overdue:\s*/i, '')}`;
                          if (/^Pending review invitation:\s*/i.test(t)) return `دعوت‌نامه داوری در انتظار پاسخ: ${t.replace(/^Pending review invitation:\s*/i, '')}`;
                          if (/^Review Invitation:\s*/i.test(t)) return `دعوت به داوری مقاله ${t.replace(/^Review Invitation:\s*/i, '')}`;
                          if (/^Review Reminder:\s*/i.test(t)) return `یادآوری مهلت داوری مقاله ${t.replace(/^Review Reminder:\s*/i, '')}`;
                          if (/^Review Reopened:\s*/i.test(t)) return `بازگشایی داوری مقاله ${t.replace(/^Review Reopened:\s*/i, '')} جهت اصلاح`;
                          if (/^Editorial decision pending:\s*/i.test(t)) return `تصمیم نهایی در انتظار ثبت: ${t.replace(/^Editorial decision pending:\s*/i, '')}`;
                          if (/^Editorial Decision:\s*/i.test(t)) return `تصمیم نهایی هیئت تحریریه: ${t.replace(/^Editorial Decision:\s*/i, '')}`;
                          return rawFa || rawTitle;
                        };
                        const localizeBody = () => {
                          if (!fa) return n.body || n.message || '';
                          if (n.bodyFa) return n.bodyFa;
                          const b = n.body || n.message || '';
                          if (!b) return '';
                          const mDue = b.match(/^Your review for "(.+)" is due on ([0-9-]+)\.?$/i);
                          if (mDue) return `مهلت داوری مقاله «${mDue[1]}» نزدیک است (سررسید: ${mDue[2]}).`;
                          const mOver = b.match(/^Your review for "(.+)" was due on ([0-9-]+)\.?$/i);
                          if (mOver) return `مهلت داوری مقاله «${mOver[1]}» به پایان رسیده است (سررسید: ${mOver[2]}).`;
                          const mPend = b.match(/^Please accept or decline the review invitation for "(.+)"\.?$/i);
                          if (mPend) return `لطفاً به دعوت‌نامه داوری مقاله «${mPend[1]}» پاسخ دهید.`;
                          const mInv = b.match(/^You have been invited to review "(.+)"\.?$/i);
                          if (mInv) return `شما به داوری مقاله «${mInv[1]}» دعوت شده‌اید.`;
                          const mRem = b.match(/^Your review is due on ([0-9-]+)\.?$/i);
                          if (mRem) return `یادآوری تکمیل داوری (مهلت: ${mRem[1]}).`;
                          const mDec = b.match(/^Reviews are complete for "(.+)"\. Please record an editorial decision\.?$/i);
                          if (mDec) return `داوری‌های مقاله «${mDec[1]}» تکمیل شده است؛ لطفاً تصمیم نهایی را ثبت کنید.`;
                          return b;
                        };

                        const combined = `${rawTitle} ${rawFa}`.toLowerCase();
                        const visual =
                          combined.includes('overdue') || combined.includes('گذشتن از مهلت')
                            ? { Icon: AlertTriangle, cls: 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300', bar: 'border-s-2 border-s-rose-500' }
                            : combined.includes('approaching') || combined.includes('reminder') || combined.includes('نزدیک') || combined.includes('یادآوری')
                              ? { Icon: Clock, cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300', bar: 'border-s-2 border-s-amber-500' }
                              : combined.includes('reopen') || combined.includes('بازگشایی')
                                ? { Icon: RotateCcw, cls: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300', bar: 'border-s-2 border-s-violet-500' }
                                : combined.includes('decision') || combined.includes('تصمیم')
                                  ? { Icon: Scale, cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300', bar: 'border-s-2 border-s-emerald-500' }
                                  : combined.includes('invitation') || combined.includes('دعوت')
                                    ? { Icon: Mail, cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300', bar: 'border-s-2 border-s-sky-500' }
                                    : { Icon: CheckCircle2, cls: 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300', bar: 'border-s-2 border-s-teal-500' };

                        const NotifIcon = visual.Icon;
                        const displayBody = localizeBody();
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.isRead) {
                                apiFetch(`/notifications/${n.id}/read`, { method: 'PATCH' }).catch(() => {});
                                setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
                                setUnreadCount((c) => Math.max(0, c - 1));
                              }
                              setNotifOpen(false);
                              const targetHref =
                                n.link ||
                                (combined.includes('decision') || combined.includes('تصمیم')
                                  ? '/decisions'
                                  : combined.includes('review') || combined.includes('invitation') || combined.includes('داوری') || combined.includes('دعوت')
                                    ? '/reviewer'
                                    : '/inbox');
                              router.push(targetHref);
                            }}
                            className={cn(
                              'flex w-full items-start gap-2.5 px-2.5 py-2.5 text-start transition-colors hover:bg-surface-muted/60',
                              visual.bar,
                              !n.isRead && 'bg-primary-soft/35',
                            )}
                          >
                            <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', visual.cls)}>
                              <NotifIcon className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-1.5">
                                <span className="font-semibold leading-snug text-foreground">{localizeTitle()}</span>
                                {!n.isRead && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                              </div>
                              {displayBody && (
                                <div className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">{displayBody}</div>
                              )}
                              {n.createdAt && (
                                <div className="mt-1 text-[10px] text-subtle-foreground tabular-nums">{formatDate(n.createdAt, lang)}</div>
                              )}
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="px-2.5 py-8 text-center text-muted-foreground">
                        {fa ? 'اعلان جدیدی وجود ندارد' : 'No new notifications'}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLang(lang === 'fa' ? 'en' : 'fa')}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              aria-label={fa ? 'Switch to English' : 'تغییر به فارسی'}
            >
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{fa ? 'EN' : 'فا'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <div ref={profileMenuRef} className="relative border-s border-border ps-2.5">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                aria-label={fa ? 'منوی حساب کاربری' : 'Account menu'}
                className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-surface-muted"
              >
                <Avatar name={displayName} size="sm" />
                <div className="hidden text-start leading-tight md:block">
                  <div className="text-xs font-semibold text-foreground">{displayName}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {primaryRole ? (fa ? primaryRole.nameFa || labelRole(primaryRole.name, 'fa') : primaryRole.name) : 'User'}
                  </div>
                </div>
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute end-0 mt-2 w-64 rounded-lg border border-border bg-surface p-2 text-xs shadow-lg animate-pop-in z-modal"
                >
                  <div className="border-b border-border px-2.5 py-2">
                    <div className="font-semibold text-foreground">{displayName}</div>
                    <div className="ds-code mt-0.5 truncate text-muted-foreground">{user.email}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {user.roles.map((r, i) => (
                        <Badge key={i} tone="neutral">{fa ? r.nameFa : r.name}</Badge>
                      ))}
                    </div>
                  </div>

                  <div className="py-1">
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-md px-2.5 py-2 text-foreground hover:bg-surface-muted"
                    >
                      <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{fa ? 'پروفایل و تنظیمات امنیت' : 'Profile & Security Settings'}</span>
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        toggleTheme();
                        setProfileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-foreground hover:bg-surface-muted"
                    >
                      {theme === 'light' ? <Moon className="h-3.5 w-3.5 text-muted-foreground" /> : <Sun className="h-3.5 w-3.5 text-muted-foreground" />}
                      <span>{theme === 'light' ? (fa ? 'حالت تاریک' : 'Dark Mode') : fa ? 'حالت روشن' : 'Light Mode'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setLang(lang === 'fa' ? 'en' : 'fa');
                        setProfileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-foreground hover:bg-surface-muted"
                    >
                      <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{lang === 'fa' ? 'Switch to English' : 'تغییر زبان به فارسی'}</span>
                    </button>
                  </div>

                  <div className="border-t border-border pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setProfileMenuOpen(false);
                        await logout();
                        router.push('/login');
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 font-medium text-danger hover:bg-danger-soft"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t.nav.logout}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <ContextualPageHelp pathname={pathname} />

        <main className="mx-auto w-full min-w-0 max-w-content flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">{children}</main>

        <footer className="mt-auto border-t border-border/70 bg-surface/60 px-4 py-3 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <img src="/davar-logo.jpg" alt="Davar" className="h-4 w-4 rounded-sm opacity-90" />
              <span className="font-medium text-foreground/80">
                {fa ? 'سامانه هوشمند داوری علمی داور (Davar)' : 'Davar — Intelligent Peer Review Platform'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span>
                {fa ? 'طراحی‌شده توسط تیم نستور لبز (Nestor Labs)' : 'Designed by the Nestor Labs team.'}
              </span>
              <span className="text-border">•</span>
              <span dir="ltr" className="font-mono text-[11px] text-muted-foreground/80">
                Designed by the Nestor Labs team.
              </span>
            </div>
          </div>
        </footer>
      </div>

      {/* Quick Command Palette */}
      <Modal
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        title={fa ? 'دسترسی سریع به بخش‌ها' : 'Quick Navigation'}
        size="sm"
      >
        <div className="space-y-3">
          <SearchInput
            autoFocus
            value={paletteQuery}
            onChange={(e) => setPaletteQuery(e.target.value)}
            onClear={() => setPaletteQuery('')}
            placeholder={fa ? 'نام صفحه یا مسیر...' : 'Type a page name or route...'}
          />
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {filteredPalette.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => {
                    setPaletteOpen(false);
                    router.push(item.href);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span>{item.label}</span>
                  </span>
                  <span className="ds-code text-subtle-foreground">{item.href}</span>
                </button>
              );
            })}
            {filteredPalette.length === 0 && (
              <p className="py-6 text-center text-xs text-muted-foreground">
                {fa ? 'صفحه‌ای یافت نشد.' : 'No matching route.'}
              </p>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
