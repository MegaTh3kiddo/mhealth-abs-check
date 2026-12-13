'use client';

import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ListFilter } from 'lucide-react';
import { cn } from '../utilities/cn';
import { Badge, BadgeTone, Button, SearchInput } from './primitives';
import { EmptyState } from './feedback';
import { Modal } from './overlay';

export interface PickerItem {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: BadgeTone;
  disabled?: boolean;
  disabledReason?: string;
}

export function ItemPickerModal({
  open,
  onClose,
  title,
  description,
  items,
  selectedIds,
  onConfirm,
  mode = 'multiple',
  searchPlaceholder = 'Search...',
  emptyText = 'No available items',
  confirmLabel = 'Confirm Selection',
  cancelLabel = 'Cancel',
  selectAllLabel = 'Select All',
  clearLabel = 'Clear',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  items: PickerItem[];
  selectedIds: string[];
  onConfirm: (nextIds: string[]) => void;
  mode?: 'single' | 'multiple';
  searchPlaceholder?: string;
  emptyText?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  selectAllLabel?: string;
  clearLabel?: string;
}) {
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<string[]>(selectedIds);
  const wasOpenRef = React.useRef(false);

  React.useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDraft(selectedIds);
      setQuery('');
    }
    wasOpenRef.current = open;
  }, [open, selectedIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        (i.subtitle || '').toLowerCase().includes(q) ||
        (i.badge || '').toLowerCase().includes(q),
    );
  }, [items, query]);

  const toggle = (id: string) => {
    if (mode === 'single') {
      setDraft([id]);
    } else {
      setDraft((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground tabular-nums">
            {draft.length} / {items.length}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              {cancelLabel}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                onConfirm(draft);
                onClose();
              }}
            >
              {confirmLabel} ({draft.length})
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            className="flex-1"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            placeholder={searchPlaceholder}
          />
          {mode === 'multiple' && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setDraft(items.filter((i) => !i.disabled).map((i) => i.id))}
              >
                {selectAllLabel}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft([])}>
                {clearLabel}
              </Button>
            </>
          )}
        </div>

        <div className="max-h-80 divide-y divide-border/70 overflow-y-auto rounded-lg border border-border">
          {filtered.map((item) => {
            const active = draft.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => toggle(item.id)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-start text-xs transition-colors',
                  active ? 'bg-primary-soft/60 text-foreground' : 'hover:bg-surface-muted/60',
                  item.disabled && 'cursor-not-allowed opacity-50',
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border-strong bg-surface',
                    )}
                  >
                    {active && <Check className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">{item.title}</div>
                    {item.subtitle && <div className="truncate text-[11px] text-muted-foreground">{item.subtitle}</div>}
                    {item.disabled && item.disabledReason && (
                      <div className="text-[11px] text-danger">{item.disabledReason}</div>
                    )}
                  </div>
                </div>
                {item.badge && <Badge tone={item.badgeTone || 'neutral'}>{item.badge}</Badge>}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="p-6">
              <EmptyState title={emptyText} />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function PickerTrigger({
  label,
  placeholder,
  count,
  onClick,
  icon,
  className,
}: {
  label?: string;
  placeholder: string;
  count?: number;
  onClick: () => void;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-control-md w-full items-center justify-between gap-2 rounded-md border border-input bg-surface px-3 text-start text-xs transition-colors hover:border-border-strong focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20',
        className,
      )}
    >
      <span className="flex min-w-0 items-center gap-2 truncate">
        {icon || <ListFilter className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
        <span className={cn('truncate', label ? 'font-medium text-foreground' : 'text-subtle-foreground')}>
          {label || placeholder}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        {typeof count === 'number' && count > 0 && <Badge tone="primary">{count}</Badge>}
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </span>
    </button>
  );
}
