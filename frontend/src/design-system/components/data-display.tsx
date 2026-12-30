'use client';

import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, Columns3 } from 'lucide-react';
import { cn } from '../utilities/cn';
import { Button } from './primitives';
import { EmptyState, ErrorState, LoadingState } from './feedback';

/* ============================================================
 * StatCard & Metric
 * ============================================================ */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
  href?: string;
}) {
  const toneValue: Record<string, string> = {
    default: 'text-foreground',
    primary: 'text-primary',
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-danger',
    info: 'text-info',
  };
  const body = (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface p-4 shadow-xs transition-colors hover:border-border-strong">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
        <p className={cn('mt-1.5 text-2xl font-bold tabular-nums', toneValue[tone])}>{value}</p>
        {hint && <p className="mt-1 truncate text-xs text-subtle-foreground">{hint}</p>}
      </div>
      {icon && (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-muted text-muted-foreground">
          {icon}
        </div>
      )}
    </div>
  );
  if (href) {
    return (
      <a href={href} className="block focus-visible:outline-none">
        {body}
      </a>
    );
  }
  return body;
}

/* ============================================================
 * KeyValueList
 * ============================================================ */
export function KeyValueList({
  items,
  columns = 2,
}: {
  items: Array<{ label: string; value: React.ReactNode; dir?: 'ltr' | 'rtl' }>;
  columns?: 1 | 2 | 3;
}) {
  const cols = columns === 1 ? 'grid-cols-1' : columns === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2';
  return (
    <dl className={cn('grid gap-x-6 gap-y-3', cols)}>
      {items.map((item, i) => (
        <div key={i} className="border-b border-border/60 pb-2">
          <dt className="text-xs font-medium text-muted-foreground">{item.label}</dt>
          <dd dir={item.dir} className="mt-0.5 text-sm font-medium text-foreground">
            {item.value || '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ============================================================
 * Progress & Score Indicators
 * ============================================================ */
export function ProgressIndicator({
  value,
  max = 100,
  label,
  tone = 'primary',
}: {
  value: number;
  max?: number;
  label?: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger';
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  const barColors = {
    primary: 'bg-primary',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger-solid',
  };
  return (
    <div className="space-y-1">
      {label && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-medium tabular-nums text-foreground">{pct}%</span>
        </div>
      )}
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
        <div className={cn('h-full rounded-full transition-all duration-base', barColors[tone])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function ScoreIndicator({
  raw,
  max,
  normalized,
  rawLabel = 'Raw',
  normLabel = 'Normalized',
}: {
  raw: number;
  max: number;
  normalized?: number;
  rawLabel?: string;
  normLabel?: string;
}) {
  const norm = normalized ?? (max > 0 ? Math.round((raw / max) * 1000) / 10 : 0);
  return (
    <div className="inline-flex items-center gap-3 rounded-md border border-border bg-surface-muted/50 px-3 py-1.5 text-xs">
      <div>
        <span className="text-muted-foreground">{rawLabel}: </span>
        <span dir="ltr" className="inline-block font-semibold tabular-nums text-foreground">
          {raw} / {max}
        </span>
      </div>
      <span className="h-3.5 w-px bg-border-strong" aria-hidden="true" />
      <div>
        <span className="text-muted-foreground">{normLabel}: </span>
        <span className="font-semibold tabular-nums text-primary">{norm}%</span>
      </div>
    </div>
  );
}

/* ============================================================
 * Tabs
 * ============================================================ */
export interface TabItem {
  key: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export function Tabs({
  items,
  activeKey,
  onChange,
  variant = 'underline',
}: {
  items: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  variant?: 'underline' | 'pills';
}) {
  if (variant === 'pills') {
    return (
      <div role="tablist" className="flex flex-wrap gap-1.5 rounded-lg border border-border bg-surface-muted/50 p-1">
        {items.map((item) => {
          const active = item.key === activeKey;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.key)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'bg-surface text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[11px] tabular-nums">{item.count}</span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border">
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-medium transition-colors',
              active
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:border-border-strong hover:text-foreground',
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================
 * Stepper
 * ============================================================ */
export function Stepper({
  steps,
  currentStep,
  onStepClick,
}: {
  steps: Array<{ key: string | number; label: string }>;
  currentStep: number;
  onStepClick?: (index: number) => void;
}) {
  return (
    <ol className="grid grid-cols-1 gap-2 sm:grid-cols-4">
      {steps.map((s, idx) => {
        const stepNum = idx + 1;
        const done = stepNum < currentStep;
        const active = stepNum === currentStep;
        return (
          <li key={s.key}>
            <button
              type="button"
              disabled={!onStepClick}
              onClick={() => onStepClick?.(stepNum)}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg border px-3 py-2.5 text-start text-xs transition-colors',
                active
                  ? 'border-primary bg-primary-soft text-primary-soft-foreground'
                  : done
                    ? 'border-success/30 bg-success-soft/40 text-foreground'
                    : 'border-border bg-surface text-muted-foreground',
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : done
                      ? 'bg-success text-white'
                      : 'bg-surface-muted text-muted-foreground',
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : stepNum}
              </span>
              <span className="truncate font-medium">{s.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/* ============================================================
 * Pagination
 * ============================================================ */
export function Pagination({
  page,
  totalPages,
  totalItems,
  onPageChange,
  prevLabel = 'Previous',
  nextLabel = 'Next',
}: {
  page: number;
  totalPages: number;
  totalItems?: number;
  onPageChange: (nextPage: number) => void;
  prevLabel?: string;
  nextLabel?: string;
}) {
  if (totalPages <= 1 && !totalItems) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground">
      <div className="tabular-nums">
        {page} / {Math.max(1, totalPages)}
        {typeof totalItems === 'number' && <span className="ms-2">({totalItems})</span>}
      </div>
      <div className="flex items-center gap-1.5">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronRight className="h-3.5 w-3.5 ltr:hidden" />
          <ChevronLeft className="h-3.5 w-3.5 rtl:hidden" />
          {prevLabel}
        </Button>
        <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          {nextLabel}
          <ChevronLeft className="h-3.5 w-3.5 ltr:hidden" />
          <ChevronRight className="h-3.5 w-3.5 rtl:hidden" />
        </Button>
      </div>
    </div>
  );
}

/* ============================================================
 * Enterprise DataTable
 * ============================================================ */
export interface DataColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  align?: 'start' | 'center' | 'end';
  width?: string;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No records',
  emptyDescription,
  emptyAction,
  selectable = false,
  selectedKeys,
  onSelectionChange,
  onRowClick,
  density = 'comfortable',
  toolbar,
  pagination,
  columnToggleLabel,
  enableColumnToggle = false,
}: {
  data: T[];
  columns: DataColumn<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  selectable?: boolean;
  selectedKeys?: string[];
  onSelectionChange?: (keys: string[]) => void;
  onRowClick?: (row: T) => void;
  density?: 'compact' | 'comfortable';
  toolbar?: React.ReactNode;
  pagination?: React.ReactNode;
  columnToggleLabel?: string;
  enableColumnToggle?: boolean;
}) {
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [hiddenCols, setHiddenCols] = useState<string[]>([]);

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenCols.includes(c.key)),
    [columns, hiddenCols],
  );

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return data;
    const copy = [...data];
    copy.sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (av === bv) return 0;
      const cmp = av < bv ? -1 : 1;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [data, columns, sortKey, sortDir]);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const allKeys = sortedData.map(rowKey);
  const allSelected = selectable && allKeys.length > 0 && allKeys.every((k) => selectedKeys?.includes(k));
  const cellPad = density === 'compact' ? 'px-3 py-2' : 'px-4 py-3';

  if (loading) return <LoadingState rows={5} />;
  if (error) return <ErrorState title={error} onRetry={onRetry} />;

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-xs">
      {(toolbar || enableColumnToggle) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0 flex-1">{toolbar}</div>
          {enableColumnToggle && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setColMenuOpen((o) => !o)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                <Columns3 className="h-3.5 w-3.5" />
                <span>{columnToggleLabel || 'Columns'}</span>
              </button>
              {colMenuOpen && (
                <div className="absolute end-0 top-full z-dropdown mt-1.5 w-48 rounded-lg border border-border bg-surface-elevated p-2 shadow-md">
                  {columns.map((c) => {
                    const visible = !hiddenCols.includes(c.key);
                    return (
                      <label key={c.key} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-surface-muted">
                        <input
                          type="checkbox"
                          checked={visible}
                          disabled={visible && visibleColumns.length <= 2}
                          onChange={() =>
                            setHiddenCols((prev) =>
                              prev.includes(c.key) ? prev.filter((k) => k !== c.key) : [...prev, c.key],
                            )
                          }
                          className="h-3.5 w-3.5 accent-primary"
                        />
                        <span className="truncate">{c.header}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {sortedData.length === 0 ? (
        <div className="p-6">
          <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
        </div>
      ) : (
        <div className="w-full max-w-full overflow-x-auto">
          <table className="w-full border-collapse text-start text-sm">
            <thead className="sticky top-0 z-10 border-b border-border bg-surface-muted/80 text-xs font-semibold text-muted-foreground backdrop-blur-sm">
              <tr>
                {selectable && (
                  <th className={cn('w-10 text-center', cellPad)}>
                    <input
                      type="checkbox"
                      aria-label="Select all rows"
                      checked={allSelected}
                      onChange={() => {
                        if (!onSelectionChange) return;
                        onSelectionChange(allSelected ? [] : allKeys);
                      }}
                    />
                  </th>
                )}
                {visibleColumns.map((col) => {
                  const alignCls = col.align === 'center' ? 'text-center' : col.align === 'end' ? 'text-end' : 'text-start';
                  return (
                    <th key={col.key} style={col.width ? { width: col.width } : undefined} className={cn('whitespace-nowrap', cellPad, alignCls)}>
                      {col.sortable && col.sortValue ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                        >
                          <span>{col.header}</span>
                          {sortKey === col.key ? (
                            sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-45" />
                          )}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {sortedData.map((row) => {
                const key = rowKey(row);
                const checked = selectedKeys?.includes(key) || false;
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      'transition-colors hover:bg-surface-muted/50',
                      checked && 'bg-primary-soft/40',
                      onRowClick && 'cursor-pointer',
                    )}
                  >
                    {selectable && (
                      <td className={cn('text-center', cellPad)} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select row ${key}`}
                          checked={checked}
                          onChange={() => {
                            if (!onSelectionChange) return;
                            const cur = selectedKeys || [];
                            onSelectionChange(checked ? cur.filter((x) => x !== key) : [...cur, key]);
                          }}
                        />
                      </td>
                    )}
                    {visibleColumns.map((col) => {
                      const alignCls = col.align === 'center' ? 'text-center' : col.align === 'end' ? 'text-end' : 'text-start';
                      return (
                        <td key={col.key} className={cn('align-middle text-foreground', cellPad, alignCls)}>
                          {col.render(row)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pagination}
    </div>
  );
}
