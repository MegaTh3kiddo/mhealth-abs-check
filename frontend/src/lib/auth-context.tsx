'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { dictionaries, Lang } from '@/i18n/dictionaries';
import { apiFetch, getStoredTokens, setStoredTokens } from '@/lib/api';

export interface TenantInfo {
  id: string;
  slug: string;
  name: string;
  nameFa?: string;
  type: 'JOURNAL' | 'CONFERENCE';
  reviewMode: 'SINGLE_BLIND' | 'DOUBLE_BLIND' | 'OPEN';
  publicResultLookupEnabled?: boolean;
}

export interface AuthUserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  firstNameFa?: string;
  lastNameFa?: string;
  university?: string;
  organizationName?: string;
  discipline?: string;
  researchFields?: string[];
  degree?: string;
  orcid?: string;
  twoFactorEnabled: boolean;
  roles: Array<{ code: string; name: string; nameFa: string; tenantId: string | null }>;
  permissions: string[];
  tenants: TenantInfo[];
}

interface AuthContextValue {
  user: AuthUserProfile | null;
  tenants: TenantInfo[];
  activeTenantId: string;
  setActiveTenantId: (id: string) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (typeof dictionaries)['fa'] | (typeof dictionaries)['en'];
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  loading: boolean;
  refreshMe: () => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (perm: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [tenants, setTenants] = useState<TenantInfo[]>([]);
  const [activeTenantId, setActiveTenantIdState] = useState<string>('');
  const [lang, setLangState] = useState<Lang>('fa');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [loading, setLoading] = useState(true);

  const setActiveTenantId = (id: string) => {
    setActiveTenantIdState(id);
    if (typeof window !== 'undefined') localStorage.setItem('pr_tenant_id', id);
  };

  const setLang = (next: Lang) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('pr_lang', next);
      document.documentElement.lang = next;
      document.documentElement.dir = next === 'fa' ? 'rtl' : 'ltr';
    }
  };

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (typeof window !== 'undefined') {
        localStorage.setItem('pr_theme', next);
        document.documentElement.classList.toggle('dark', next === 'dark');
      }
      return next;
    });
  };

  const refreshMe = async () => {
    try {
      const { accessToken } = getStoredTokens();
      const [publicTenants, me] = await Promise.all([
        apiFetch<TenantInfo[]>('/tenants', { skipAuth: true }),
        accessToken ? apiFetch<AuthUserProfile>('/auth/me').catch(() => null) : Promise.resolve(null),
      ]);
      setTenants(publicTenants);
      setUser(me);
      const savedTenant = typeof window !== 'undefined' ? localStorage.getItem('pr_tenant_id') : null;
      const defaultTenant = savedTenant || me?.tenants?.[0]?.id || publicTenants?.[0]?.id || '';
      if (defaultTenant) setActiveTenantId(defaultTenant);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredTokens(null, null);
    setUser(null);
  };

  const hasPermission = (perm: string) => {
    if (!user) return false;
    if (user.roles.some((r) => r.code === 'SUPER_ADMIN')) return true;
    return user.permissions.includes(perm);
  };

  useEffect(() => {
    const savedLang = (localStorage.getItem('pr_lang') as Lang) || 'fa';
    setLang(savedLang);
    const savedTheme = (localStorage.getItem('pr_theme') as 'light' | 'dark') || 'light';
    setTheme(savedTheme);
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');
    void refreshMe();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        tenants,
        activeTenantId,
        setActiveTenantId,
        lang,
        setLang,
        t: dictionaries[lang],
        theme,
        toggleTheme,
        loading,
        refreshMe,
        logout,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
