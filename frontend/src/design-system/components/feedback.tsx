'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Inbox, RefreshCw, X } from 'lucide-react';
import { cn } from '../utilities/cn';
import { Button } from './primitives';

/* ============================================================
 * Toast System
 * ============================================================ */
export type ToastTone = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (opts: { title: string; description?: string; tone?: ToastTone }) => void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback((opts: { title: string; description?: string; tone?: ToastTone }) => {
    const id = Math.random().toString(36).slice(2);
    setItems((prev) => [...prev, { id, title: opts.title, description: opts.description, tone: opts.tone || 'info' }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((x) => x.id !== id));
    }, 4500);
  }, []);

  const dismiss = (id: string) => setItems((prev) => prev.filter((x) => x.id !== id));

  const toneStyles: Record<ToastTone, string> = {
    success: 'border-success/30 bg-surface text-foreground',
    error: 'border-danger/30 bg-surface text-foreground',
    warning: 'border-warning/30 bg-surface text-foreground',
    info: 'border-info/30 bg-surface text-foreground',
  };

  const icons: Record<ToastTone, React.ReactNode> = {
    success: <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />,
    error: <AlertCircle className="h-4 w-4 shrink-0 text-danger" />,
    warning: <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />,
    info: <Info className="h-4 w-4 shrink-0 text-info" />,
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 end-4 z-toast flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-start gap-2.5 rounded-lg border p-3.5 shadow-md animate-pop-in',
              toneStyles[item.tone],
            )}
          >
            {icons[item.tone]}
            <div className="min-w-0 flex-1 text-xs">
              <div className="font-semibold text-foreground">{item.title}</div>
              {item.description && <div className="mt-0.5 text-muted-foreground">{item.description}</div>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-subtle-foreground hover:bg-surface-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/* ============================================================
 * Alert & Banner
 * ============================================================ */
export function Alert({
  tone = 'info',
  title,
  children,
  action,
  className,
}: {
  tone?: ToastTone;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const styles: Record<ToastTone, string> = {
    success: 'border-success/25 bg-success-soft text-success',
    error: 'border-danger/25 bg-danger-soft text-danger',
    warning: 'border-warning/25 bg-warning-soft text-warning',
    info: 'border-info/25 bg-info-soft text-info',
  };
  const icons: Record<ToastTone, React.ReactNode> = {
    success: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />,
    error: <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />,
    warning: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />,
    info: <Info className="mt-0.5 h-4 w-4 shrink-0" />,
  };
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs', styles[tone], className)}
    >
      <div className="flex items-start gap-2.5">
        {icons[tone]}
        <div>
          {title && <div className="font-semibold">{title}</div>}
          <div className={title ? 'mt-0.5 opacity-90' : ''}>{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* ============================================================
 * Empty, Error, Loading & Skeleton States
 * ============================================================ */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('ds-skeleton h-4 w-full', className)} />;
}

export function LoadingState({ rows = 4, label }: { rows?: number; label?: string }) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-5" aria-busy="true">
      {label && <p className="text-xs text-muted-foreground">{label}</p>}
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface-muted/30 px-6 py-10 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-muted-foreground">
        {icon || <Inbox className="h-5 w-5" />}
      </div>
      <h4 className="text-sm font-semibold text-foreground">{title}</h4>
      {description && <p className="mt-1 max-w-md text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel = 'Retry',
}: {
  title: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-lg border border-danger/25 bg-danger-soft/40 px-6 py-8 text-center"
    >
      <AlertCircle className="mb-2 h-6 w-6 text-danger" />
      <h4 className="text-sm font-semibold text-foreground">{title}</h4>
      {description && <p className="mt-1 max-w-md text-xs text-muted-foreground">{description}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

/* ============================================================
 * Floating Bulk Action Bar
 * ============================================================ */
export function FloatingActionBar({
  open,
  countLabel,
  onClear,
  clearLabel = 'Clear',
  children,
  className,
}: {
  open: boolean;
  countLabel: string;
  onClear?: () => void;
  clearLabel?: string;
  children: React.ReactNode;
  className?: string;
}) {
  if (!open) return null;
  return (
    <div
      role="region"
      aria-label={countLabel}
      className={cn(
        'sticky bottom-4 z-overlay mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/35 bg-surface/95 px-4 py-3 shadow-lg backdrop-blur-md animate-pop-in',
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground tabular-nums">
          {countLabel}
        </span>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            title={clearLabel}
            aria-label={clearLabel}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-surface-muted hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{clearLabel}</span>
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
