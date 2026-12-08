import { moment } from './const';
import { validateInterval } from './utils';

export type CalendarUnit = 'day' | 'week' | 'month' | 'year';

/**
 * A `group_by` duration. `ms` is its length, as parse-duration gives it (a month is 365.25 days / 12).
 * `calendar` is set when the duration is a whole number of days, weeks, months or years: buckets then
 * follow the calendar (months of 28 to 31 days, days of 23 or 25 hours on DST changes) instead of `ms`.
 */
export interface GroupByDuration {
  ms: number;
  calendar?: { count: number; unit: CalendarUnit };
}

// Unit names parse-duration accepts for these units, lower case and without a plural `s`
const CALENDAR_UNITS: Record<string, CalendarUnit> = {
  d: 'day',
  day: 'day',
  w: 'week',
  wk: 'week',
  week: 'week',
  mo: 'month',
  mth: 'month',
  month: 'month',
  y: 'year',
  yr: 'year',
  year: 'year',
};

function calendarUnit(name: string): CalendarUnit | undefined {
  const lower = name.toLowerCase();
  return CALENDAR_UNITS[lower] ?? (lower.endsWith('s') ? CALENDAR_UNITS[lower.slice(0, -1)] : undefined);
}

export function parseGroupByDuration(duration: string, prefix: string): GroupByDuration {
  const ms = validateInterval(duration, prefix);
  const match = /^\s*(\d+)\s*([a-zA-Z]+)\s*$/.exec(duration);
  const unit = match ? calendarUnit(match[2]) : undefined;
  const count = match ? parseInt(match[1], 10) : 0;
  if (unit && count > 0) return { ms, calendar: { count, unit } };
  return { ms };
}

/**
 * `ts` moved back by `times` durations. Calendar durations are counted in `timezone` (the browser's when
 * undefined), from `ts` each time: 3 months before 31 March is 31 December, not 28 December.
 */
export function subtractDuration(ts: number, duration: GroupByDuration, times: number, timezone?: string): number {
  if (!duration.calendar) return ts - times * duration.ms;
  const m = timezone ? moment.tz(ts, timezone) : moment(ts);
  return m.subtract(times * duration.calendar.count, duration.calendar.unit).valueOf();
}

/**
 * Bucket start times from `end` back to `start`, oldest first: `end`, `end` minus one duration, ... down to
 * the last one at or after `start`.
 */
export function bucketStarts(start: number, end: number, duration: GroupByDuration, timezone?: string): number[] {
  const res: number[] = [];
  if (!(duration.ms > 0)) return res;
  for (let i = 0; ; i++) {
    const ts = subtractDuration(end, duration, i, timezone);
    if (ts < start) break;
    res.push(ts);
  }
  return res.reverse();
}

/**
 * Where to fetch history from to group `start`..`end`: one duration before the first bucket that starts at or
 * before `start`, so that the value carried into the first bucket is known.
 */
export function historyStart(start: number, end: number, duration: GroupByDuration, timezone?: string): number {
  if (!(duration.ms > 0)) return start;
  if (!duration.calendar) {
    const range = end - start;
    const nbBuckets = Math.ceil(range / duration.ms);
    return end - (nbBuckets + 1) * duration.ms;
  }
  let i = 0;
  while (subtractDuration(end, duration, i, timezone) > start) i++;
  return subtractDuration(end, duration, i + 1, timezone);
}

/** The shortest of `durations`, or undefined when there are none. */
export function shortestDuration(durations: GroupByDuration[]): GroupByDuration | undefined {
  return durations.reduce<GroupByDuration | undefined>((acc, d) => (!acc || d.ms < acc.ms ? d : acc), undefined);
}
