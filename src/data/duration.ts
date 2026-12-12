import { moment } from '../card/const';
import { validateInterval, validateOffset } from '../utils/utils';

export type CalendarUnit = 'day' | 'week' | 'month' | 'year';

/**
 * A duration from the config (`group_by.duration`, `graph_span`, `offset`...). `ms` is its length, as
 * parse-duration gives it (a month is 365.25 days / 12), negative for `-1h`. `calendar` is set when the
 * duration is a whole number of days, weeks, months or years: it then follows the calendar (months of 28 to
 * 31 days, days of 23 or 25 hours on DST changes) instead of `ms`. Its `count` has the duration's sign.
 */
export interface Duration {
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

export function parseDuration(duration: string, prefix: string): Duration {
  const ms = validateInterval(duration, prefix);
  const match = /^\s*([+-]?)\s*(\d+)\s*([a-zA-Z]+)\s*$/.exec(duration);
  const unit = match ? calendarUnit(match[3]) : undefined;
  const count = match ? parseInt(match[2], 10) * (match[1] === '-' ? -1 : 1) : 0;
  if (unit && count !== 0) return { ms, calendar: { count, unit } };
  return { ms };
}

/** An offset (`span.offset`, a series `offset`): a duration starting with `+` or `-`. */
export function parseOffset(offset: string, prefix: string): Duration {
  validateOffset(offset, prefix);
  return parseDuration(offset, prefix);
}

/**
 * `ts` moved back by `times` durations. Calendar durations are counted in `timezone` (the browser's when
 * undefined), from `ts` each time: 3 months before 31 March is 31 December, not 28 December.
 */
export function subtractDuration(ts: number, duration: Duration, times: number, timezone?: string): number {
  if (!duration.calendar) return ts - times * duration.ms;
  const m = timezone ? moment.tz(ts, timezone) : moment(ts);
  return m.subtract(times * duration.calendar.count, duration.calendar.unit).valueOf();
}

/** `ts` moved by `duration` (back in time when it is negative), counted in `timezone` like subtractDuration. */
export function addDuration(ts: number, duration: Duration, timezone?: string): number {
  return subtractDuration(ts, duration, -1, timezone);
}

/**
 * How far an `offset` moves a window that starts at `start`, in ms. Calendar offsets are counted from
 * `start`: `-1month` from 1 March is 28 days back (February), from 1 February 31 days. The whole window then
 * moves by that same amount, so it keeps its length.
 */
export function offsetMs(start: number, offset: Duration, timezone?: string): number {
  return addDuration(start, offset, timezone) - start;
}

/**
 * The window a series with `offset` shows over the chart's `start`..`end`. A calendar offset moves both ends by
 * the calendar (`-1y` over 2025 is all of 2024, leap day included): offsetPointTime then draws each point on its
 * own date and drops the ones the chart has no date for. `shift` is how far the window's start moves, in ms.
 */
export function offsetWindow(
  start: number,
  end: number,
  offset: Duration,
  timezone?: string,
): { start: number; end: number; shift: number } {
  const shift = offsetMs(start, offset, timezone);
  return {
    start: start + shift,
    end: offset.calendar ? addDuration(end, offset, timezone) : end + shift,
    shift,
  };
}

/**
 * Where a point at `ts` of a series with `offset` is drawn: moved back by the offset. A calendar offset keeps the
 * date (1 March 2024 is drawn on 1 March 2025 with `-1y`, whatever the length of the year in between), so that
 * columns of both series land on the same buckets (#1210). undefined for a point the chart has no date for:
 * 29 February in a year without one, 31 January in the February drawn with `-1month`.
 */
export function offsetPointTime(ts: number, offset: Duration, timezone?: string): number | undefined {
  if (!offset.calendar) return ts - offset.ms;
  const moved = subtractDuration(ts, offset, 1, timezone);
  // moment clamps a date the other period doesn't have (29 February) to the last one it has: no way back
  return addDuration(moved, offset, timezone) === ts ? moved : undefined;
}

/**
 * Bucket start times from `end` back to `start`, oldest first: `end`, `end` minus one duration, ... down to
 * the last one at or after `start`.
 */
export function bucketStarts(start: number, end: number, duration: Duration, timezone?: string): number[] {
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
export function historyStart(start: number, end: number, duration: Duration, timezone?: string): number {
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
export function shortestDuration(durations: Duration[]): Duration | undefined {
  return durations.reduce<Duration | undefined>((acc, d) => (!acc || d.ms < acc.ms ? d : acc), undefined);
}
