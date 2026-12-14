'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GripVertical, X } from 'lucide-react';
import { cn } from '../utilities/cn';
import { Button } from '../components/primitives';

/** Constrains page content to a consistent max width and vertical rhythm. */
export function PageContainer({
  children,
  size = 'xl',
  className,
}: {
  children: React.ReactNode;
  size?: 'lg' | 'xl' | 'full';
  className?: string;
}) {
  const maxW = size === 'lg' ? 'max-w-5xl' : size === 'xl' ? 'max-w-[1440px]' : 'max-w-none';
  return <div className={cn('mx-auto w-full space-y-6', maxW, className)}>{children}</div>;
}

/** Section heading with optional description and right-aligned action. */
export function SectionHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0 space-y-0.5">
        <h2 className="ds-heading text-foreground">{title}</h2>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Two-column detail layout: primary content + sticky metadata/action rail. */
export function DetailLayout({
  main,
  aside,
  className,
}: {
  main: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('grid grid-cols-1 gap-6 lg:grid-cols-12', className)}>
      <div className={cn('min-w-0 space-y-5', aside ? 'lg:col-span-8' : 'lg:col-span-12')}>{main}</div>
      {aside && <aside className="min-w-0 space-y-4 lg:col-span-4">{aside}</aside>}
    </div>
  );
}

/** Settings layout with a compact section navigation rail on desktop. */
export function SettingsLayout({
  nav,
  children,
  className,
}: {
  nav: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('grid grid-cols-1 gap-6 lg:grid-cols-12', className)}>
      <nav className="lg:col-span-3">{nav}</nav>
      <div className="min-w-0 space-y-5 lg:col-span-9">{children}</div>
    </div>
  );
}

/**
 * Resizable dual-pane workspace for desktop with tabbed switching on mobile.
 * Ideal for side-by-side manuscript reading and structured evaluation.
 */
export function SplitWorkspace({
  primaryTitle,
  secondaryTitle,
  primary,
  secondary,
  defaultSplit = 52,
  minPercent = 32,
  maxPercent = 68,
  className,
}: {
  primaryTitle: string;
  secondaryTitle: string;
  primary: React.ReactNode;
  secondary: React.ReactNode;
  defaultSplit?: number;
  minPercent?: number;
  maxPercent?: number;
  className?: string;
}) {
  const [split, setSplit] = useState(defaultSplit);
  const [mobilePane, setMobilePane] = useState<'primary' | 'secondary'>('primary');
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const onMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const isRtl = getComputedStyle(containerRef.current).direction === 'rtl';
      const relX = isRtl ? rect.right - e.clientX : e.clientX - rect.left;
      const pct = Math.min(maxPercent, Math.max(minPercent, (relX / rect.width) * 100));
      setSplit(Math.round(pct * 10) / 10);
    },
    [minPercent, maxPercent],
  );

  const stopDrag = useCallback(() => {
    draggingRef.current = false;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }, []);

  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', stopDrag);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', stopDrag);
    };
  }, [onMouseMove, stopDrag]);

  return (
    <div className={cn('space-y-3', className)}>
      {/* Mobile pane switcher */}
      <div className="flex rounded-lg border border-border bg-surface-muted p-1 lg:hidden" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'primary'}
          onClick={() => setMobilePane('primary')}
          className={cn(
            'flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
            mobilePane === 'primary' ? 'bg-surface text-foreground shadow-xs' : 'text-muted-foreground',
          )}
        >
          {primaryTitle}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'secondary'}
          onClick={() => setMobilePane('secondary')}
          className={cn(
            'flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
            mobilePane === 'secondary' ? 'bg-surface text-foreground shadow-xs' : 'text-muted-foreground',
          )}
        >
          {secondaryTitle}
        </button>
      </div>

      {/* Desktop split + mobile active pane */}
      <div ref={containerRef} className="flex flex-col lg:flex-row lg:items-stretch lg:gap-0">
        <div
          style={{ ['--split-w' as any]: `${split}%` }}
          className={cn(
            'min-w-0 lg:w-[var(--split-w)] lg:shrink-0',
            mobilePane === 'primary' ? 'block' : 'hidden lg:block',
          )}
        >
          {primary}
        </div>

        {/* Resizable divider on lg+ */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panels"
          tabIndex={0}
          onMouseDown={() => {
            draggingRef.current = true;
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setSplit((s) => Math.max(minPercent, s - 3));
            if (e.key === 'ArrowRight') setSplit((s) => Math.min(maxPercent, s + 3));
          }}
          className="hidden w-3 shrink-0 cursor-col-resize items-center justify-center text-muted-foreground/50 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:flex"
        >
          <GripVertical className="h-4 w-4" />
        </div>

        <div className={cn('min-w-0 flex-1', mobilePane === 'secondary' ? 'block' : 'hidden lg:block')}>
          {secondary}
        </div>
      </div>
    </div>
  );
}

/** Consistent search + filter + action toolbar for tables and lists. */
export function FilterToolbar({
  search,
  filters,
  actions,
  className,
}: {
  search?: React.ReactNode;
  filters?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-2.5', className)}>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {search}
        {filters}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Sticky/inline selection bar for bulk operations. */
export function BulkActionBar({
  count,
  label,
  onClear,
  clearLabel = 'Clear',
  actions,
  className,
}: {
  count: number;
  label: string;
  onClear: () => void;
  clearLabel?: string;
  actions: React.ReactNode;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary-soft px-4 py-2.5 text-xs',
        className,
      )}
    >
      <div className="flex items-center gap-2.5 font-semibold text-primary-soft-foreground">
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] tabular-nums text-primary-foreground">
          {count}
        </span>
        <span>{label}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <Button size="xs" variant="ghost" onClick={onClear}>
          <X className="h-3.5 w-3.5" />
          {clearLabel}
        </Button>
      </div>
    </div>
  );
}
