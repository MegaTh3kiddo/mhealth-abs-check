'use client';

import { useEffect, useRef } from 'react';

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
  window.location.reload();
}

export function BuildVersionWatcher() {
  const initialBuildIdRef = useRef<string | null>(null);
  const pendingReloadBuildRef = useRef<string | null>(null);

  useEffect(() => {
    // Clean up any leftover _v param from previous build
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('_v')) {
        url.searchParams.delete('_v');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore
    }

    const isActivelyTyping = () => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || (el as HTMLElement).isContentEditable;
    };

    const triggerReloadIfSafe = (serverBuildId: string) => {
      try {
        if (sessionStorage.getItem(RELOAD_GUARD_KEY) === serverBuildId) return;
      } catch {
        // ignore
      }
      if (isActivelyTyping()) {
        pendingReloadBuildRef.current = serverBuildId;
        return;
      }
      void hardReload(serverBuildId);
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
        if (!serverBuildId || serverBuildId === 'dev') return;

        if (!initialBuildIdRef.current) {
          initialBuildIdRef.current = serverBuildId;
          return;
        }

        if (serverBuildId !== initialBuildIdRef.current) {
          triggerReloadIfSafe(serverBuildId);
        }
      } catch {
        // ignore transient errors during restart
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void checkVersion();
    };
    const onFocus = () => void checkVersion();
    const onFocusOut = () => {
      if (pendingReloadBuildRef.current && !isActivelyTyping()) {
        const nextId = pendingReloadBuildRef.current;
        pendingReloadBuildRef.current = null;
        void hardReload(nextId);
      }
    };

    // Auto-recover from Next.js ChunkLoadError after a fresh deploy
    const onChunkError = (event: ErrorEvent | PromiseRejectionEvent) => {
      const msg =
        'message' in event
          ? String(event.message || '')
          : String((event as PromiseRejectionEvent).reason?.message || (event as PromiseRejectionEvent).reason || '');
      if (
        msg.includes('ChunkLoadError') ||
        msg.includes('Loading chunk') ||
        msg.includes('Failed to fetch dynamically imported module')
      ) {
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

    void checkVersion();
    const interval = setInterval(() => void checkVersion(), 60000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    document.addEventListener('focusout', onFocusOut);
    window.addEventListener('error', onChunkError);
    window.addEventListener('unhandledrejection', onChunkError);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('error', onChunkError);
      window.removeEventListener('unhandledrejection', onChunkError);
    };
  }, []);

  return null;
}
