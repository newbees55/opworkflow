import { format, formatDistanceToNowStrict, isValid, parseISO, startOfDay } from 'date-fns';

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const nowISO = (): string => new Date().toISOString();
export const todayStr = (): string => format(new Date(), 'yyyy-MM-dd');

let datePattern = 'dd MMM yyyy';
export function setDatePattern(p: string): void {
  datePattern = p;
}

export function fmtDate(value: string | undefined, pattern: string = datePattern): string {
  if (!value) return '—';
  const d = parseISO(value);
  return isValid(d) ? format(d, pattern) : '—';
}

export function fmtDateTime(value: string | undefined): string {
  if (!value) return '—';
  const d = parseISO(value);
  return isValid(d) ? format(d, 'dd MMM yyyy, HH:mm') : '—';
}

export function timeAgo(value: string): string {
  const d = parseISO(value);
  return isValid(d) ? `${formatDistanceToNowStrict(d)} ago` : '';
}

/** True when a yyyy-MM-dd date is before today. */
export function isOverdue(dateStr: string | undefined): boolean {
  if (!dateStr) return false;
  const d = parseISO(dateStr);
  return isValid(d) && d < startOfDay(new Date());
}
