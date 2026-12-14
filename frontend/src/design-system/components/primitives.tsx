'use client';

import React, { useId } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { cn } from '../utilities/cn';

/* ============================================================
 * Surfaces (Card)
 * ============================================================ */
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-surface text-foreground shadow-xs',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5', className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('text-sm font-semibold text-foreground', className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-xs text-muted-foreground', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5', className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-muted/40 px-5 py-3', className)}
      {...props}
    />
  );
}

/* ============================================================
 * Buttons
 * ============================================================ */
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary-hover shadow-xs',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary-hover',
  outline: 'border border-border-strong bg-surface text-foreground hover:bg-surface-muted',
  ghost: 'bg-transparent text-muted-foreground hover:bg-surface-muted hover:text-foreground',
  danger: 'bg-danger-solid text-white hover:opacity-90 shadow-xs',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  xs: 'h-7 px-2 text-xs gap-1 rounded-md',
  sm: 'h-control-sm px-2.5 text-xs gap-1.5 rounded-md',
  md: 'h-control-md px-3.5 text-sm gap-2 rounded-md',
  lg: 'h-control-lg px-4 text-sm gap-2 rounded-lg',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  children,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-medium transition-colors duration-fast ease-standard',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
        'disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  label: string;
}

export function IconButton({
  variant = 'ghost',
  size = 'md',
  label,
  className,
  type = 'button',
  children,
  ...props
}: IconButtonProps) {
  const iconSizes: Record<ButtonSize, string> = {
    xs: 'h-7 w-7 rounded-md',
    sm: 'h-8 w-8 rounded-md',
    md: 'h-9 w-9 rounded-md',
    lg: 'h-10 w-10 rounded-lg',
  };
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center transition-colors duration-fast ease-standard',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        'disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        iconSizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function ButtonGroup({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="group"
      className={cn('inline-flex items-center [&>button:not(:first-child)]:rounded-s-none [&>button:not(:last-child)]:rounded-e-none [&>button:not(:first-child)]:border-s-0', className)}
      {...props}
    />
  );
}

/* ============================================================
 * Form Controls
 * ============================================================ */
const CONTROL_BASE =
  'w-full rounded-md border border-input bg-surface px-3 text-sm text-foreground placeholder:text-subtle-foreground transition-colors duration-fast focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-foreground';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export function Input({ className, error, ...props }: InputProps) {
  return (
    <input
      aria-invalid={error || undefined}
      className={cn(
        CONTROL_BASE,
        'h-control-md py-1.5',
        error && 'border-danger-solid focus:border-danger-solid focus:ring-danger-solid/20',
        className,
      )}
      {...props}
    />
  );
}

export interface SearchInputProps extends Omit<InputProps, 'type'> {
  onClear?: () => void;
}

export function SearchInput({ value, onClear, className, ...props }: SearchInputProps) {
  const hasValue = typeof value === 'string' ? value.length > 0 : Boolean(value);
  return (
    <div className={cn('relative flex items-center', className)}>
      <Search className="pointer-events-none absolute start-3 h-4 w-4 text-subtle-foreground" aria-hidden="true" />
      <Input value={value} className="ps-9 pe-8" {...props} />
      {hasValue && onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute end-2 rounded p-1 text-subtle-foreground hover:bg-surface-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export function Textarea({ className, error, ...props }: TextareaProps) {
  return (
    <textarea
      aria-invalid={error || undefined}
      className={cn(
        CONTROL_BASE,
        'min-h-[84px] py-2',
        error && 'border-danger-solid focus:border-danger-solid focus:ring-danger-solid/20',
        className,
      )}
      {...props}
    />
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export function Select({ className, error, children, ...props }: SelectProps) {
  return (
    <select
      aria-invalid={error || undefined}
      className={cn(
        CONTROL_BASE,
        'h-control-md py-1.5',
        error && 'border-danger-solid focus:border-danger-solid focus:ring-danger-solid/20',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Checkbox({
  label,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: React.ReactNode }) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2 text-sm text-foreground select-none', className)}>
      <input type="checkbox" className="h-4 w-4 rounded border-input text-primary focus:ring-ring" {...props} />
      {label && <span>{label}</span>}
    </label>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  disabled,
}: {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  label?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2.5 text-sm select-none', disabled && 'opacity-50 cursor-not-allowed')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors duration-fast',
          checked ? 'bg-primary' : 'bg-border-strong',
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-fast',
            checked ? 'ltr:translate-x-4 rtl:-translate-x-4' : 'translate-x-0',
          )}
        />
      </button>
      {label && <span className="text-foreground">{label}</span>}
    </label>
  );
}

export function FieldLabel({
  htmlFor,
  required,
  children,
  className,
}: {
  htmlFor?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={cn('mb-1.5 block text-xs font-medium text-foreground', className)}>
      {children}
      {required && <span className="ms-0.5 text-danger">*</span>}
    </label>
  );
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 text-xs text-danger">
      {message}
    </p>
  );
}

export function FormField({
  label,
  required,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn('space-y-1', className)}>
      <FieldLabel htmlFor={id} required={required}>
        {label}
      </FieldLabel>
      {children}
      {hint && !error && <p className="text-xs text-subtle-foreground">{hint}</p>}
      <FieldError message={error} />
    </div>
  );
}

/* ============================================================
 * Badges, Avatar, Separator
 * ============================================================ */
export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-surface-muted text-muted-foreground border-border',
  primary: 'bg-primary-soft text-primary-soft-foreground border-primary/20',
  success: 'bg-success-soft text-success border-success/20',
  warning: 'bg-warning-soft text-warning border-warning/20',
  danger: 'bg-danger-soft text-danger border-danger/20',
  info: 'bg-info-soft text-info border-info/20',
};

export function Badge({
  tone = 'neutral',
  dot = false,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const dotColors: Record<BadgeTone, string> = {
    neutral: 'bg-muted-foreground',
    primary: 'bg-primary',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    info: 'bg-info',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        BADGE_TONES[tone],
        className,
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', dotColors[tone])} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const s = (status || '').toUpperCase();
  let tone: BadgeTone = 'neutral';
  if (['ACCEPTED', 'ACCEPT', 'ACCEPT_ORAL', 'ACCEPT_POSTER', 'PUBLISHED', 'CLEAN', 'COMPLETED', 'ACTIVE', 'RESOLVED'].includes(s)) {
    tone = 'success';
  } else if (['REJECTED', 'REJECT', 'INFECTED', 'FAILED', 'ERROR', 'OVERDUE'].includes(s)) {
    tone = 'danger';
  } else if (['MINOR_REVISION', 'MAJOR_REVISION', 'ACCEPT_WITH_REVISION', 'PENDING', 'TRIGGERED', 'AWAITING_DECISION', 'PENDING_COMMITTEE'].includes(s)) {
    tone = 'warning';
  } else if (['UNDER_REVIEW', 'SUBMITTED', 'RESUBMITTED', 'REVIEW_COMPLETED', 'IN_PRODUCTION', 'ASSIGNED'].includes(s)) {
    tone = 'info';
  }
  return (
    <Badge tone={tone} dot>
      {label || status}
    </Badge>
  );
}

export function Avatar({
  name,
  size = 'md',
  className,
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const initials = (name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
  const sizes = { sm: 'h-7 w-7 text-[11px]', md: 'h-8 w-8 text-xs', lg: 'h-10 w-10 text-sm' };
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary-soft-foreground border border-primary/20',
        sizes[size],
        className,
      )}
    >
      {initials || 'U'}
    </span>
  );
}

export function Separator({ className }: { className?: string }) {
  return <hr className={cn('border-t border-border', className)} />;
}
