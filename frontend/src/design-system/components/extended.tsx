'use client';

import React, { useEffect, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { cn } from '../utilities/cn';

/** Accessible radio card/list group. */
export function RadioGroup({
  name,
  value,
  onChange,
  options,
  columns = 1,
  className,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string; description?: string; disabled?: boolean }>;
  columns?: 1 | 2 | 3;
  className?: string;
}) {
  const gridCls = columns === 3 ? 'sm:grid-cols-3' : columns === 2 ? 'sm:grid-cols-2' : 'grid-cols-1';
  return (
    <div role="radiogroup" className={cn('grid grid-cols-1 gap-2', gridCls, className)}>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <label
            key={opt.value}
            className={cn(
              'flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs transition-colors',
              active
                ? 'border-primary bg-primary-soft/60 text-foreground'
                : 'border-border bg-surface text-foreground hover:bg-surface-muted/50',
              opt.disabled && 'cursor-not-allowed opacity-50',
            )}
          >
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={active}
              disabled={opt.disabled}
              onChange={() => onChange(opt.value)}
              className="mt-0.5 h-4 w-4 accent-primary"
            />
            <span className="min-w-0">
              <span className="block font-semibold">{opt.label}</span>
              {opt.description && <span className="mt-0.5 block text-[11px] text-muted-foreground">{opt.description}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}

/** Lightweight accessible dropdown menu with outside-click & Escape dismissal. */
export function DropdownMenu({
  trigger,
  items,
  align = 'end',
  className,
}: {
  trigger: React.ReactNode;
  items: Array<{
    key: string;
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    tone?: 'default' | 'danger';
    disabled?: boolean;
  }>;
  align?: 'start' | 'end';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={cn('relative inline-block', className)}>
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div
          role="menu"
          className={cn(
            'absolute top-full z-dropdown mt-1.5 min-w-44 rounded-lg border border-border bg-surface-elevated p-1 shadow-md',
            align === 'end' ? 'end-0' : 'start-0',
          )}
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className={cn(
                'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-start text-xs font-medium transition-colors disabled:opacity-45',
                item.tone === 'danger'
                  ? 'text-danger hover:bg-danger-soft'
                  : 'text-foreground hover:bg-surface-muted',
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** CSS-driven accessible tooltip wrapper. */
export function Tooltip({
  content,
  children,
  className,
}: {
  content: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn('group relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full start-1/2 z-tooltip mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-sm transition-opacity duration-fast group-hover:opacity-100 group-focus-within:opacity-100 rtl:translate-x-1/2"
      >
        {content}
      </span>
    </span>
  );
}

/** Chronological audit / workflow timeline. */
export function Timeline({
  items,
  className,
}: {
  items: Array<{
    id: string;
    title: string;
    meta?: string;
    description?: string;
    badge?: React.ReactNode;
    tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  }>;
  className?: string;
}) {
  const dotCls = {
    default: 'bg-muted-foreground',
    primary: 'bg-primary',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
  };
  return (
    <ol className={cn('relative space-y-4 border-s border-border ps-5', className)}>
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span
            className={cn(
              'absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-surface',
              dotCls[item.tone || 'default'],
            )}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground">{item.title}</span>
            {item.badge}
            {item.meta && <span className="text-[11px] tabular-nums text-muted-foreground">{item.meta}</span>}
          </div>
          {item.description && <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>}
        </li>
      ))}
    </ol>
  );
}

/** Drag-and-drop or click file uploader surface. */
export function FileUploader({
  label,
  hint,
  accept,
  multiple = false,
  disabled = false,
  onFiles,
  className,
}: {
  label: string;
  hint?: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  className?: string;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (disabled) return;
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length) onFiles(files);
      }}
      onClick={() => !disabled && inputRef.current?.click()}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors',
        dragging ? 'border-primary bg-primary-soft/50' : 'border-border bg-surface-muted/40 hover:border-border-strong',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) onFiles(files);
          e.target.value = '';
        }}
      />
      <UploadCloud className="mb-2 h-6 w-6 text-primary" />
      <p className="text-xs font-semibold text-foreground">{label}</p>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
