'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Bot,
  Command,
  FilePlus2,
  Files,
  Globe,
  Languages,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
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
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; titleFa?: string; message?: string; isRead: boolean; createdAt: string }>>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  const isPublicAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/register');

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
          id: 'overview',
          titleFa: 'نمای کلی',
          titleEn: 'Overview',
          items: [
            { href: '/', label: t.nav.dashboard, icon: LayoutDashboard, show: true },
            { href: '/submit', label: t.nav.submit, icon: FilePlus2, show: hasPermission('article:create') },
            { href: '/articles', label: t.nav.articles, icon: Files, show: true },
          ],
        },
        {
          id: 'scientific',
          titleFa: 'فرآیند داوری علمی',
          titleEn: 'Scientific Review',
          items: [
            { href: '/assignments', label: t.nav.assignments, icon: Users, show: hasPermission('review:invite') },
            { href: '/review-events', label: t.nav.reviewEvents, icon: Layers, show: hasPermission('forms:manage') },
            { href: '/ai-dashboard', label: t.nav.aiDashboard, icon: Bot, show: hasPermission('ai:use') },
            { href: '/translator', label: t.nav.translator, icon: Languages, show: hasPermission('stage:check') },
            { href: '/reviewer', label: t.nav.reviewer, icon: UserCheck, show: hasPermission('review:submit') },
            { href: '/decisions', label: t.nav.decisions, icon: Scale, show: hasPermission('article:view_all') },
          ],
        },
        {
          id: 'system',
          titleFa: 'مدیریت و پیکربندی',
          titleEn: 'Administration',
          items: [
            {
              href: '/admin',
              label: t.nav.admin,
              icon: ShieldCheck,
              show: hasPermission('rbac:manage') || hasPermission('users:manage') || hasPermission('tenant:manage'),
            },
            { href: '/settings', label: t.nav.settings, icon: Settings, show: true },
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
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
              M
            </span>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-bold text-foreground">MHealth</div>
              <div className="truncate text-[11px] text-muted-foreground">
                {fa ? 'سامانه داوری علمی' : 'Peer Review'}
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
              const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={isCompact ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors duration-fast',
                    isCompact && 'justify-center px-0',
                    active
                      ? 'bg-primary-soft text-primary-soft-foreground font-semibold'
                      : 'text-sidebar-foreground hover:bg-surface-muted hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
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
                {primaryRole ? (fa ? primaryRole.nameFa : primaryRole.name) : 'User'}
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
                const modeLabel = fa
                  ? tn.reviewMode === 'DOUBLE_BLIND'
                    ? 'دوسوکور'
                    : tn.reviewMode === 'SINGLE_BLIND'
                      ? 'تک‌سوکور'
                      : 'باز'
                  : tn.reviewMode;
                return (
                  <option key={tn.id} value={tn.id}>
                    {fa ? tn.nameFa || tn.name : tn.name} ({modeLabel})
                  </option>
                );
              })}
            </Select>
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
                  className="absolute end-0 z-modal mt-2 w-72 rounded-lg border border-border bg-surface p-2 text-xs shadow-lg"
                >
                  <div className="flex items-center justify-between border-b border-border px-2.5 py-2">
                    <span className="font-semibold text-foreground">{fa ? 'اعلان‌های اخیر' : 'Recent Notifications'}</span>
                    <Link href="/settings" onClick={() => setNotifOpen(false)} className="text-[11px] font-medium text-primary hover:underline">
                      {fa ? 'تنظیمات' : 'Settings'}
                    </Link>
                  </div>
                  <div className="max-h-60 divide-y divide-border/60 overflow-y-auto">
                    {notifications.length > 0 ? (
                      notifications.map((n) => (
                        <div key={n.id} className={cn('px-2.5 py-2', !n.isRead && 'bg-primary-soft/40')}>
                          <div className="font-medium text-foreground">{fa ? n.titleFa || n.title : n.title}</div>
                          {n.message && <div className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{n.message}</div>}
                        </div>
                      ))
                    ) : (
                      <div className="px-2.5 py-6 text-center text-muted-foreground">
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
                <span className="hidden text-xs font-medium text-foreground md:inline">{displayName}</span>
                <Badge tone="primary" className="hidden sm:inline-flex">{primaryRole?.code || 'USER'}</Badge>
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

        <main className="mx-auto w-full max-w-content flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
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
