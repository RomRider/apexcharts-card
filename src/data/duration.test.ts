import { describe, expect, it } from 'vitest';
import {
  addDuration,
  bucketStarts,
  historyStart,
  offsetMs,
  offsetPointTime,
  offsetWindow,
  parseDuration,
  parseOffset,
  shortestDuration,
  subtractDuration,
} from './duration';
import { moment } from '../card/const';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const TZ = 'Europe/Paris';

// A wall-clock time in Paris, as a timestamp
const paris = (iso: string): number => moment.tz(iso, TZ).valueOf();
const isoParis = (ts: number): string => moment.tz(ts, TZ).format('YYYY-MM-DD HH:mm');

describe('parseDuration', () => {
  it('keeps the fixed length of durations which are not calendar units', () => {
    expect(parseDuration('1h', 'p')).toEqual({ ms: HOUR });
    expect(parseDuration('1h30', 'p')).toEqual({ ms: 90 * MINUTE });
    expect(parseDuration('25min', 'p')).toEqual({ ms: 25 * MINUTE });
    expect(parseDuration('1.5d', 'p')).toEqual({ ms: 1.5 * DAY });
    expect(parseDuration('1d12h', 'p')).toEqual({ ms: 1.5 * DAY });
  });

  it('recognises a whole number of days, weeks, months or years', () => {
    expect(parseDuration('1d', 'p').calendar).toEqual({ count: 1, unit: 'day' });
    expect(parseDuration('2 days', 'p').calendar).toEqual({ count: 2, unit: 'day' });
    expect(parseDuration('1w', 'p').calendar).toEqual({ count: 1, unit: 'week' });
    expect(parseDuration('1month', 'p').calendar).toEqual({ count: 1, unit: 'month' });
    expect(parseDuration('3mo', 'p').calendar).toEqual({ count: 3, unit: 'month' });
    expect(parseDuration('2 Months', 'p').calendar).toEqual({ count: 2, unit: 'month' });
    expect(parseDuration('1y', 'p').calendar).toEqual({ count: 1, unit: 'year' });
    expect(parseDuration('1year', 'p').calendar).toEqual({ count: 1, unit: 'year' });
  });

  it('does not take minutes for months', () => {
    expect(parseDuration('1m', 'p')).toEqual({ ms: MINUTE });
    expect(parseDuration('1M', 'p')).toEqual({ ms: MINUTE });
    expect(parseDuration('10ms', 'p')).toEqual({ ms: 10 });
  });

  it('rejects invalid durations', () => {
    expect(() => parseDuration('foo', 'series[0].group_by.duration')).toThrow(
      "'series[0].group_by.duration: foo' is not a valid range of time",
    );
  });
});

describe('subtractDuration', () => {
  it('subtracts fixed durations in ms', () => {
    expect(subtractDuration(10 * HOUR, parseDuration('1h', 'p'), 1, TZ)).toBe(9 * HOUR);
    expect(subtractDuration(10 * HOUR, parseDuration('1h', 'p'), 3, TZ)).toBe(7 * HOUR);
  });

  it('follows the length of each month', () => {
    const month = parseDuration('1month', 'p');
    expect(isoParis(subtractDuration(paris('2026-03-01 00:00'), month, 1, TZ))).toBe('2026-02-01 00:00');
    expect(isoParis(subtractDuration(paris('2026-03-01 00:00'), month, 2, TZ))).toBe('2026-01-01 00:00');
    expect(isoParis(subtractDuration(paris('2026-01-01 00:00'), month, 1, TZ))).toBe('2025-12-01 00:00');
  });

  it('keeps the wall-clock time across a DST change', () => {
    const day = parseDuration('1d', 'p');
    // 2026-03-29 is 23h long in Paris
    expect(isoParis(subtractDuration(paris('2026-03-30 00:00'), day, 1, TZ))).toBe('2026-03-29 00:00');
    expect(isoParis(subtractDuration(paris('2026-03-30 00:00'), day, 2, TZ))).toBe('2026-03-28 00:00');
  });

  it('counts each step from the anchor, so short months do not shift the next ones', () => {
    const month = parseDuration('1month', 'p');
    const end = paris('2026-03-31 12:00');
    expect(isoParis(subtractDuration(end, month, 1, TZ))).toBe('2026-02-28 12:00');
    expect(isoParis(subtractDuration(end, month, 2, TZ))).toBe('2026-01-31 12:00');
  });
});

describe('historyStart', () => {
  it('matches the fixed-length computation', () => {
    const hour = parseDuration('1h', 'p');
    // 4h range: 4 buckets, plus one before
    expect(historyStart(0, 4 * HOUR, hour, TZ)).toBe(-HOUR);
    // 4h30 range: 5 buckets anchored on the end (the first starts at -0.5h), plus one before
    expect(historyStart(0, 4.5 * HOUR, hour, TZ)).toBe(-1.5 * HOUR);
    expect(historyStart(HOUR, HOUR, hour, TZ)).toBe(0);
  });

  it('starts one month before the first month bucket', () => {
    const month = parseDuration('1month', 'p');
    // span: end: month, graph_span: 1y -> 2026-01-01 .. 2027-01-01 (start is 1 ms after)
    const start = paris('2026-01-01 00:00') + 1;
    const end = paris('2027-01-01 00:00');
    expect(isoParis(historyStart(start, end, month, TZ))).toBe('2025-12-01 00:00');
  });
});

describe('bucketStarts', () => {
  it('matches the fixed-length buckets', () => {
    const hour = parseDuration('1h', 'p');
    expect(bucketStarts(0, 4 * HOUR, hour, TZ)).toEqual([0, HOUR, 2 * HOUR, 3 * HOUR, 4 * HOUR]);
    // anchored on the end
    expect(bucketStarts(0, 3.5 * HOUR, hour, TZ)).toEqual([0.5 * HOUR, 1.5 * HOUR, 2.5 * HOUR, 3.5 * HOUR]);
  });

  it('starts every bucket on the first day of a month', () => {
    const month = parseDuration('1month', 'p');
    const starts = bucketStarts(paris('2025-12-01 00:00'), paris('2027-01-01 00:00'), month, TZ);
    expect(starts.map(isoParis)).toEqual([
      '2025-12-01 00:00',
      '2026-01-01 00:00',
      '2026-02-01 00:00',
      '2026-03-01 00:00',
      '2026-04-01 00:00',
      '2026-05-01 00:00',
      '2026-06-01 00:00',
      '2026-07-01 00:00',
      '2026-08-01 00:00',
      '2026-09-01 00:00',
      '2026-10-01 00:00',
      '2026-11-01 00:00',
      '2026-12-01 00:00',
      '2027-01-01 00:00',
    ]);
  });

  it('starts every day bucket at midnight across DST changes', () => {
    const day = parseDuration('1d', 'p');
    const starts = bucketStarts(paris('2026-03-27 00:00'), paris('2026-03-31 00:00'), day, TZ);
    expect(starts.map(isoParis)).toEqual([
      '2026-03-27 00:00',
      '2026-03-28 00:00',
      '2026-03-29 00:00',
      '2026-03-30 00:00',
      '2026-03-31 00:00',
    ]);
  });
});

describe('shortestDuration', () => {
  it('picks the shortest duration', () => {
    const month = parseDuration('1month', 'p');
    const day = parseDuration('1d', 'p');
    expect(shortestDuration([month, day])).toBe(day);
    expect(shortestDuration([month])).toBe(month);
    expect(shortestDuration([])).toBeUndefined();
  });
});

describe('parseDuration with a sign', () => {
  it('keeps the sign of calendar durations', () => {
    expect(parseDuration('-1month', 'p').calendar).toEqual({ count: -1, unit: 'month' });
    expect(parseDuration('- 2 months', 'p').calendar).toEqual({ count: -2, unit: 'month' });
    expect(parseDuration('+1y', 'p').calendar).toEqual({ count: 1, unit: 'year' });
    expect(parseDuration('-1d', 'p').calendar).toEqual({ count: -1, unit: 'day' });
    expect(parseDuration('-1month', 'p').ms).toBeLessThan(0);
  });

  it('keeps the sign of fixed durations', () => {
    expect(parseDuration('-1h', 'p')).toEqual({ ms: -HOUR });
    expect(parseDuration('+30min', 'p')).toEqual({ ms: 30 * MINUTE });
  });
});

describe('addDuration', () => {
  it('adds fixed durations in ms', () => {
    expect(addDuration(10 * HOUR, parseDuration('-1h', 'p'), TZ)).toBe(9 * HOUR);
    expect(addDuration(10 * HOUR, parseDuration('1h', 'p'), TZ)).toBe(11 * HOUR);
  });

  it('adds calendar durations', () => {
    expect(isoParis(addDuration(paris('2026-01-31 12:00'), parseDuration('1month', 'p'), TZ))).toBe('2026-02-28 12:00');
    expect(isoParis(addDuration(paris('2026-03-01 00:00'), parseDuration('-1month', 'p'), TZ))).toBe(
      '2026-02-01 00:00',
    );
    expect(isoParis(addDuration(paris('2025-01-01 00:00'), parseDuration('-1y', 'p'), TZ))).toBe('2024-01-01 00:00');
  });
});

describe('offsetMs', () => {
  it('is the duration itself for fixed durations', () => {
    expect(offsetMs(paris('2026-03-01 00:00'), parseDuration('-1h', 'p'), TZ)).toBe(-HOUR);
    expect(offsetMs(paris('2026-03-01 00:00'), parseDuration('-36h', 'p'), TZ)).toBe(-36 * HOUR);
  });

  it('is the length of the month before the start for -1month', () => {
    expect(offsetMs(paris('2026-03-01 00:00'), parseDuration('-1month', 'p'), TZ)).toBe(-28 * DAY);
    expect(offsetMs(paris('2026-02-01 00:00'), parseDuration('-1month', 'p'), TZ)).toBe(-31 * DAY);
    // October 2026 holds the end of DST in Paris: 31 days and 1 hour
    expect(offsetMs(paris('2026-11-01 00:00'), parseDuration('-1month', 'p'), TZ)).toBe(-31 * DAY - HOUR);
  });

  it('counts leap years for -1y', () => {
    expect(offsetMs(paris('2025-01-01 00:00'), parseDuration('-1y', 'p'), TZ)).toBe(-366 * DAY);
    expect(offsetMs(paris('2026-01-01 00:00'), parseDuration('-1y', 'p'), TZ)).toBe(-365 * DAY);
  });

  it('follows DST for -1d', () => {
    // 2026-03-29 is 23h long in Paris
    expect(offsetMs(paris('2026-03-30 00:00'), parseDuration('-1d', 'p'), TZ)).toBe(-23 * HOUR);
  });
});

describe('parseOffset', () => {
  it('needs a sign', () => {
    expect(() => parseOffset('1month', 'span.offset')).toThrow(
      "'span.offset: 1month' should start with a '+' or a '-'",
    );
  });

  it('parses calendar and fixed offsets', () => {
    expect(parseOffset('-1month', 'p').calendar).toEqual({ count: -1, unit: 'month' });
    expect(parseOffset('+2h', 'p')).toEqual({ ms: 2 * HOUR });
  });
});

describe('offsetWindow', () => {
  const window = (start: string, end: string, offset: string) => {
    const res = offsetWindow(paris(start) + 1, paris(end), parseDuration(offset, 'p'), TZ);
    return [isoParis(res.start), isoParis(res.end)];
  };

  it('moves fixed offsets as they are', () => {
    expect(window('2026-03-10 00:00', '2026-03-11 00:00', '-1d')).toEqual(['2026-03-09 00:00', '2026-03-10 00:00']);
    expect(window('2026-03-10 00:00', '2026-03-11 00:00', '-12h')).toEqual(['2026-03-09 12:00', '2026-03-10 12:00']);
  });

  it('stops at the end of a shorter previous month', () => {
    // December drawn with November's data: nothing from December itself
    expect(window('2026-12-01 00:00', '2027-01-01 00:00', '-1month')).toEqual(['2026-11-01 00:00', '2026-12-01 00:00']);
    expect(window('2026-03-01 00:00', '2026-04-01 00:00', '-1month')).toEqual(['2026-02-01 00:00', '2026-03-01 00:00']);
  });

  it('takes the whole of a longer previous month: offsetPointTime drops the days the chart has no date for', () => {
    expect(window('2026-11-01 00:00', '2026-12-01 00:00', '-1month')).toEqual(['2026-10-01 00:00', '2026-11-01 00:00']);
  });

  it('gives group_by calendar months over the previous year, 29 February in its February (#1210)', () => {
    // group_by counts its buckets back from the end of the window: a window cut on 31 December gave buckets
    // from the 31st, 30th... of each month
    const res = offsetWindow(paris('2025-01-01 00:00'), paris('2026-01-01 00:00'), parseDuration('-1y', 'p'), TZ);
    const starts = bucketStarts(res.start, res.end, parseDuration('1month', 'p'), TZ).map(isoParis);
    expect(starts.slice(0, 4)).toEqual(['2024-01-01 00:00', '2024-02-01 00:00', '2024-03-01 00:00', '2024-04-01 00:00']);
    expect(starts[starts.length - 1]).toBe('2025-01-01 00:00');
    // The February bucket is drawn on the 1st, a date every year has
    expect(offsetPointTime(paris(starts[1]), parseDuration('-1y', 'p'), TZ)).toBe(paris('2025-02-01 00:00'));
  });

  it('takes the whole previous year, leap or not', () => {
    // 2028 is a leap year, 2027 is not
    expect(window('2028-01-01 00:00', '2029-01-01 00:00', '-1y')).toEqual(['2027-01-01 00:00', '2028-01-01 00:00']);
    expect(window('2025-01-01 00:00', '2026-01-01 00:00', '-1y')).toEqual(['2024-01-01 00:00', '2025-01-01 00:00']);
  });
});

describe('offsetPointTime', () => {
  const drawnAt = (iso: string, offset: string) => {
    const ts = offsetPointTime(paris(iso), parseOffset(offset, 'p'), TZ);
    return ts === undefined ? undefined : isoParis(ts);
  };

  it('moves fixed offsets as they are', () => {
    expect(drawnAt('2026-03-10 05:00', '-12h')).toBe('2026-03-10 17:00');
  });

  it('draws each point on the same date of the next period (#1210)', () => {
    // 2028 is a leap year: the month starts of 2027 stay on the 1st, before and after 29 February
    expect(drawnAt('2027-02-01 00:00', '-1y')).toBe('2028-02-01 00:00');
    expect(drawnAt('2027-03-01 00:00', '-1y')).toBe('2028-03-01 00:00');
    expect(drawnAt('2024-03-01 00:00', '-1y')).toBe('2025-03-01 00:00');
    expect(drawnAt('2024-12-01 00:00', '-1y')).toBe('2025-12-01 00:00');
    expect(drawnAt('2026-02-15 13:30', '-1month')).toBe('2026-03-15 13:30');
    // Across a DST change: the same wall-clock time
    expect(drawnAt('2026-03-28 12:00', '-1d')).toBe('2026-03-29 12:00');
  });

  it('drops the points the chart has no date for', () => {
    // 29 February in a year that has none, the end of a month longer than the next one
    expect(drawnAt('2024-02-29 00:00', '-1y')).toBeUndefined();
    expect(drawnAt('2024-02-29 18:00', '-1y')).toBeUndefined();
    expect(drawnAt('2026-01-29 00:00', '-1month')).toBeUndefined();
    expect(drawnAt('2026-01-31 12:00', '-1month')).toBeUndefined();
    expect(drawnAt('2026-01-28 23:00', '-1month')).toBe('2026-02-28 23:00');
  });
});
