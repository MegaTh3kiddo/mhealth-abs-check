'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

const CLIENT_BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID || '';
const RELOAD_GUARD_KEY = 'davar_reloaded_build_id';

async function hardReload(targetBuildId?: string) {
  try {
    if (targetBuildId) {
      sessionStorage.setItem(RELOAD_GUARD_KEY, targetBuildId);
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore storage/cache errors
  }
  const url = new URL(window.location.href);
  url.searchParams.set('_v', targetBuildId || String(Date.now()));
  window.location.replace(url.toString());
}

export function BuildVersionWatcher() {
  const [pendingBuildId, setPendingBuildId] = useState<string | null>(null);

  useEffect(() => {
    // Clean up temporary cache-bust query param after reload
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('_v')) {
        url.searchParams.delete('_v');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore
    }

    if (!CLIENT_BUILD_ID) return;

    const isUserActivelyEditing = () => {
      const path = window.location.pathname;
      if (path.startsWith('/reviewer') || path.startsWith('/submit') || path.startsWith('/translator')) {
        return true;
      }
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || (el as HTMLElement).isContentEditable;
    };

    const checkVersion = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const res = await fetch(`/version?t=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { buildId?: string };
        const serverBuildId = data?.buildId;
        if (!serverBuildId || serverBuildId === 'dev' || serverBuildId === CLIENT_BUILD_ID) return;

        // Prevent reload loops if browser proxy still serves stale HTML
        try {
          if (sessionStorage.getItem(RELOAD_GUARD_KEY) === serverBuildId) {
            setPendingBuildId(serverBuildId);
            return;
          }
        } catch {
          // ignore
        }

        if (isUserActivelyEditing()) {
          setPendingBuildId(serverBuildId);
        } else {
          void hardReload(serverBuildId);
        }
      } catch {
        // ignore transient network errors during deploy restart
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void checkVersion();
    };
    const onFocus = () => void checkVersion();

    // Auto-recover from Next.js ChunkLoadError after a fresh deploy
    const onChunkError = (event: ErrorEvent | PromiseRejectionEvent) => {
      const msg =
        'message' in event
          ? String(event.message || '')
          : String((event as PromiseRejectionEvent).reason?.message || (event as PromiseRejectionEvent).reason || '');
      if (msg.includes('ChunkLoadError') || msg.includes('Loading chunk') || msg.includes('Failed to fetch dynamically imported module')) {
        try {
          const lastChunkReload = Number(sessionStorage.getItem('davar_chunk_reload_at') || '0');
          if (Date.now() - lastChunkReload > 15000) {
            sessionStorage.setItem('davar_chunk_reload_at', String(Date.now()));
            void hardReload();
          }
        } catch {
          void hardReload();
        }
      }
    };

    const initialTimer = setTimeout(() => void checkVersion(), 5000);
    const interval = setInterval(() => void checkVersion(), 60000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('error', onChunkError);
    window.addEventListener('unhandledrejection', onChunkError);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('error', onChunkError);
      window.removeEventListener('unhandledrejection', onChunkError);
    };
  }, []);

  if (!pendingBuildId) return null;

  return (
    <div
      role="status"
      dir="rtl"
      className="fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-3 rounded-xl border border-primary/40 bg-surface-elevated px-4 py-2.5 text-xs shadow-lg"
    >
      <span className="font-medium text-foreground">
        نسخه جدید سامانه منتشر شد؛ برای بارگذاری تغییرات بروزرسانی کنید.
      </span>
      <button
        type="button"
        onClick={() => void hardReload(pendingBuildId)}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        <span>بروزرسانی الان</span>
      </button>
    </div>
  );
}
