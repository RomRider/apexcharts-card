import { HomeAssistant } from 'custom-card-helpers';

// The dates and hours of the calendar's pop-up, shown and typed in the user's Home Assistant format: the browser's own
// fields only know the browser's. Dates are YYYY-MM-DD and hours HH:mm; a text that makes neither is kept as typed.

type DatePart = 'day' | 'month' | 'year';

export interface DateStyle {
  order: DatePart[];
  separator: string;
}

const ORDERS: Record<string, DatePart[]> = {
  DMY: ['day', 'month', 'year'],
  MDY: ['month', 'day', 'year'],
  YMD: ['year', 'month', 'day'],
};

/** The order and separator of the user's dates, as Home Assistant does: the separator is always their language's */
export function dateStyle(locale: HomeAssistant['locale'] | undefined, lang: string): DateStyle {
  const format: string | undefined = locale?.date_format;
  const language = format === 'system' ? navigator.language : locale?.language || lang;
  const parts = new Intl.DateTimeFormat(`${language}-u-ca-gregory-nu-latn`, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date());
  return {
    order: ORDERS[format ?? ''] ?? parts.map((p) => p.type).filter((type): type is DatePart => ORDERS.DMY.includes(type as DatePart)),
    // Some languages add spaces or direction marks
    separator: parts.find((p) => p.type === 'literal')?.value.match(/[./-]/)?.[0] ?? '/',
  };
}

export function isDateField(value: string): boolean {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : undefined;
  // 31 February is another day
  return !!date && !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isTimeField(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function formatDateField(value: string, { order, separator }: DateStyle): string {
  if (!isDateField(value)) return value;
  const [year, month, day] = value.split('-');
  const parts = { year, month, day };
  return order.map((part) => parts[part]).join(separator);
}

export function parseDateField(text: string, { order }: DateStyle): string {
  const value = text.trim();
  const numbers = value.match(/\d+/g) ?? [];
  if (numbers.length !== 3) return value;
  const part = (name: DatePart) => numbers[order.indexOf(name)].padStart(2, '0');
  const year = part('year');
  const date = `${year.length === 2 ? `20${year}` : year}-${part('month')}-${part('day')}`;
  return isDateField(date) ? date : value;
}

export function formatTimeField(value: string, hours12: boolean): string {
  if (!hours12 || !isTimeField(value)) return value;
  const [hours, minutes] = value.split(':');
  return `${Number(hours) % 12 || 12}:${minutes} ${Number(hours) < 12 ? 'AM' : 'PM'}`;
}

/** Reads both 24 and 12 hours, whichever is shown: `13:21`, `1321`, `1:21 pm`, `1 pm` */
export function parseTimeField(text: string): string {
  const value = text.trim();
  const match = value.match(/^(\d{1,2})(?:[:.h]?(\d{2}))?\s*(?:([ap])\.?m\.?)?$/i);
  if (!match) return value;
  const [, hours, minutes = '00', half] = match;
  let hour = Number(hours);
  if (half) {
    if (hour < 1 || hour > 12) return value;
    hour = (hour % 12) + (half.toLowerCase() === 'p' ? 12 : 0);
  }
  const time = `${String(hour).padStart(2, '0')}:${minutes}`;
  return isTimeField(time) ? time : value;
}
