'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Bot,
  FilePlus2,
  Files,
  Globe,
  Languages,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Scale,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Badge, Select } from './ui';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, tenants, activeTenantId, setActiveTenantId, lang, setLang, t, theme, toggleTheme, loading, logout, hasPermission } =
    useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!loading && !user && !pathname.startsWith('/login') && !pathname.startsWith('/register')) {
      router.push('/login');
    }
  }, [loading, user, pathname, router]);

  useEffect(() => {
    if (!user) return;
    apiFetch<Array<{ isRead: boolean }>>('/notifications')
      .then((list) => setUnreadCount(list.filter((n) => !n.isRead).length))
      .catch(() => {});
  }, [user, pathname]);

  if (pathname.startsWith('/login') || pathname.startsWith('/register')) {
    return <>{children}</>;
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        {t.common.loading}
      </div>
    );
  }

  const navItems = [
    { href: '/', label: t.nav.dashboard, icon: LayoutDashboard, show: true },
    { href: '/submit', label: t.nav.submit, icon: FilePlus2, show: hasPermission('article:create') },
    { href: '/articles', label: t.nav.articles, icon: Files, show: true },
    { href: '/assignments', label: t.nav.assignments, icon: Users, show: hasPermission('review:invite') },
    { href: '/review-events', label: t.nav.reviewEvents, icon: Layers, show: hasPermission('forms:manage') },
    { href: '/ai-dashboard', label: t.nav.aiDashboard, icon: Bot, show: hasPermission('ai:use') },
    { href: '/translator', label: t.nav.translator, icon: Languages, show: hasPermission('stage:check') },
    { href: '/decisions', label: t.nav.decisions, icon: Scale, show: hasPermission('article:view_all') },
    { href: '/reviewer', label: t.nav.reviewer, icon: UserCheck, show: hasPermission('review:submit') },
    {
      href: '/admin',
      label: t.nav.admin,
      icon: ShieldCheck,
      show: hasPermission('rbac:manage') || hasPermission('users:manage') || hasPermission('tenant:manage'),
    },
    { href: '/settings', label: t.nav.settings, icon: Settings, show: true },
  ].filter((item) => item.show);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <aside
        className={`flex flex-col border-e border-slate-200 bg-white transition-all dark:border-slate-800 dark:bg-slate-900 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          {!collapsed && <span className="truncate text-sm font-bold text-teal-700 dark:text-teal-400">PeerReview</span>}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle Sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <button
            onClick={async () => {
              await logout();
              router.push('/login');
            }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{t.nav.logout}</span>}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <Select
              value={activeTenantId}
              onChange={(e) => setActiveTenantId(e.target.value)}
              className="max-w-xs"
            >
              {tenants.map((tn) => (
                <option key={tn.id} value={tn.id}>
                  {lang === 'fa' ? tn.nameFa || tn.name : tn.name} ({tn.reviewMode})
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/settings"
              className="relative rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 end-0.5 rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>

            <button
              onClick={() => setLang(lang === 'fa' ? 'en' : 'fa')}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang === 'fa' ? 'EN' : 'فا'}
            </button>

            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle Theme"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-xs font-semibold">
                {user.firstName} {user.lastName}
              </span>
              <Badge tone="info">{user.roles[0]?.code || 'USER'}</Badge>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
