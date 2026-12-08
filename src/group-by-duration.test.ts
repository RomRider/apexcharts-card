import { describe, expect, it } from 'vitest';
import {
  bucketStarts,
  historyStart,
  parseGroupByDuration,
  shortestDuration,
  subtractDuration,
} from './group-by-duration';
import { moment } from './const';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const TZ = 'Europe/Paris';

// A wall-clock time in Paris, as a timestamp
const paris = (iso: string): number => moment.tz(iso, TZ).valueOf();
const isoParis = (ts: number): string => moment.tz(ts, TZ).format('YYYY-MM-DD HH:mm');

describe('parseGroupByDuration', () => {
  it('keeps the fixed length of durations which are not calendar units', () => {
    expect(parseGroupByDuration('1h', 'p')).toEqual({ ms: HOUR });
    expect(parseGroupByDuration('1h30', 'p')).toEqual({ ms: 90 * MINUTE });
    expect(parseGroupByDuration('25min', 'p')).toEqual({ ms: 25 * MINUTE });
    expect(parseGroupByDuration('1.5d', 'p')).toEqual({ ms: 1.5 * DAY });
    expect(parseGroupByDuration('1d12h', 'p')).toEqual({ ms: 1.5 * DAY });
  });

  it('recognises a whole number of days, weeks, months or years', () => {
    expect(parseGroupByDuration('1d', 'p').calendar).toEqual({ count: 1, unit: 'day' });
    expect(parseGroupByDuration('2 days', 'p').calendar).toEqual({ count: 2, unit: 'day' });
    expect(parseGroupByDuration('1w', 'p').calendar).toEqual({ count: 1, unit: 'week' });
    expect(parseGroupByDuration('1month', 'p').calendar).toEqual({ count: 1, unit: 'month' });
    expect(parseGroupByDuration('3mo', 'p').calendar).toEqual({ count: 3, unit: 'month' });
    expect(parseGroupByDuration('2 Months', 'p').calendar).toEqual({ count: 2, unit: 'month' });
    expect(parseGroupByDuration('1y', 'p').calendar).toEqual({ count: 1, unit: 'year' });
    expect(parseGroupByDuration('1year', 'p').calendar).toEqual({ count: 1, unit: 'year' });
  });

  it('does not take minutes for months', () => {
    expect(parseGroupByDuration('1m', 'p')).toEqual({ ms: MINUTE });
    expect(parseGroupByDuration('1M', 'p')).toEqual({ ms: MINUTE });
    expect(parseGroupByDuration('10ms', 'p')).toEqual({ ms: 10 });
  });

  it('rejects invalid durations', () => {
    expect(() => parseGroupByDuration('foo', 'series[0].group_by.duration')).toThrow(
      "'series[0].group_by.duration: foo' is not a valid range of time",
    );
  });
});

describe('subtractDuration', () => {
  it('subtracts fixed durations in ms', () => {
    expect(subtractDuration(10 * HOUR, parseGroupByDuration('1h', 'p'), 1, TZ)).toBe(9 * HOUR);
    expect(subtractDuration(10 * HOUR, parseGroupByDuration('1h', 'p'), 3, TZ)).toBe(7 * HOUR);
  });

  it('follows the length of each month', () => {
    const month = parseGroupByDuration('1month', 'p');
    expect(isoParis(subtractDuration(paris('2026-03-01 00:00'), month, 1, TZ))).toBe('2026-02-01 00:00');
    expect(isoParis(subtractDuration(paris('2026-03-01 00:00'), month, 2, TZ))).toBe('2026-01-01 00:00');
    expect(isoParis(subtractDuration(paris('2026-01-01 00:00'), month, 1, TZ))).toBe('2025-12-01 00:00');
  });

  it('keeps the wall-clock time across a DST change', () => {
    const day = parseGroupByDuration('1d', 'p');
    // 2026-03-29 is 23h long in Paris
    expect(isoParis(subtractDuration(paris('2026-03-30 00:00'), day, 1, TZ))).toBe('2026-03-29 00:00');
    expect(isoParis(subtractDuration(paris('2026-03-30 00:00'), day, 2, TZ))).toBe('2026-03-28 00:00');
  });

  it('counts each step from the anchor, so short months do not shift the next ones', () => {
    const month = parseGroupByDuration('1month', 'p');
    const end = paris('2026-03-31 12:00');
    expect(isoParis(subtractDuration(end, month, 1, TZ))).toBe('2026-02-28 12:00');
    expect(isoParis(subtractDuration(end, month, 2, TZ))).toBe('2026-01-31 12:00');
  });
});

describe('historyStart', () => {
  it('matches the fixed-length computation', () => {
    const hour = parseGroupByDuration('1h', 'p');
    // 4h range: 4 buckets, plus one before
    expect(historyStart(0, 4 * HOUR, hour, TZ)).toBe(-HOUR);
    // 4h30 range: 5 buckets anchored on the end (the first starts at -0.5h), plus one before
    expect(historyStart(0, 4.5 * HOUR, hour, TZ)).toBe(-1.5 * HOUR);
    expect(historyStart(HOUR, HOUR, hour, TZ)).toBe(0);
  });

  it('starts one month before the first month bucket', () => {
    const month = parseGroupByDuration('1month', 'p');
    // span: end: month, graph_span: 1y -> 2026-01-01 .. 2027-01-01 (start is 1 ms after)
    const start = paris('2026-01-01 00:00') + 1;
    const end = paris('2027-01-01 00:00');
    expect(isoParis(historyStart(start, end, month, TZ))).toBe('2025-12-01 00:00');
  });
});

describe('bucketStarts', () => {
  it('matches the fixed-length buckets', () => {
    const hour = parseGroupByDuration('1h', 'p');
    expect(bucketStarts(0, 4 * HOUR, hour, TZ)).toEqual([0, HOUR, 2 * HOUR, 3 * HOUR, 4 * HOUR]);
    // anchored on the end
    expect(bucketStarts(0, 3.5 * HOUR, hour, TZ)).toEqual([0.5 * HOUR, 1.5 * HOUR, 2.5 * HOUR, 3.5 * HOUR]);
  });

  it('starts every bucket on the first day of a month', () => {
    const month = parseGroupByDuration('1month', 'p');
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
    const day = parseGroupByDuration('1d', 'p');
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
    const month = parseGroupByDuration('1month', 'p');
    const day = parseGroupByDuration('1d', 'p');
    expect(shortestDuration([month, day])).toBe(day);
    expect(shortestDuration([month])).toBe(month);
    expect(shortestDuration([])).toBeUndefined();
  });
});
