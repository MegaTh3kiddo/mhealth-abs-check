import type { Lang } from '@/i18n/dictionaries';

export function formatDate(utcIso: string | Date | null | undefined, lang: Lang = 'fa'): string {
  if (!utcIso) return '-';
  const d = typeof utcIso === 'string' ? new Date(utcIso) : utcIso;
  if (Number.isNaN(d.getTime())) return '-';

  const locale = lang === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatDateOnly(utcIso: string | Date | null | undefined, lang: Lang = 'fa'): string {
  if (!utcIso) return '-';
  const d = typeof utcIso === 'string' ? new Date(utcIso) : utcIso;
  if (Number.isNaN(d.getTime())) return '-';

  const locale = lang === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: '2-digit',
  }).format(d);
}
