import { describe, expect, it } from 'vitest';
import { spanDates } from './span';
import { parseDuration } from './duration';
import { moment } from '../card/const';
import { ChartCardSpanExtConfig } from '../types/types-config';

const HOUR = 3600 * 1000;
const TZ = 'Europe/Paris';
const paris = (iso: string): number => moment.tz(iso, TZ).valueOf();
const isoParis = (d: Date): string => moment.tz(d.getTime(), TZ).format('YYYY-MM-DD HH:mm:ss.SSS');
const dur = (s: string) => parseDuration(s, 'p');

function span(
  now: string,
  graphSpan: string,
  spanConfig?: { start?: 'day' | 'month' | 'year' | 'isoWeek'; end?: 'day' | 'month' | 'year'; offset?: string },
) {
  const { start, end } = spanDates(
    paris(now),
    dur(graphSpan),
    spanConfig,
    spanConfig?.offset ? dur(spanConfig.offset) : undefined,
    TZ,
  );
  return [isoParis(start), isoParis(end)];
}

describe('spanDates', () => {
  it('ends now without span (fixed graph_span)', () => {
    const now = paris('2026-03-15 12:00');
    const { start, end } = spanDates(now, dur('24h'), undefined, undefined, TZ);
    expect(end.getTime()).toBe(now);
    expect(start.getTime()).toBe(now - 24 * HOUR);
  });

  it('ends now without span (calendar graph_span)', () => {
    expect(span('2026-03-15 12:00', '1month')).toEqual(['2026-02-15 12:00:00.000', '2026-03-15 12:00:00.000']);
  });

  it('covers the whole month with span end: month', () => {
    expect(span('2026-03-15 12:00', '1month', { end: 'month' })).toEqual([
      '2026-03-01 00:00:00.000',
      '2026-04-01 00:00:00.000',
    ]);
    expect(span('2026-02-15 12:00', '1month', { end: 'month' })).toEqual([
      '2026-02-01 00:00:00.000',
      '2026-03-01 00:00:00.000',
    ]);
  });

  it('covers the whole month with span start: month', () => {
    expect(span('2026-02-15 12:00', '1month', { start: 'month' })).toEqual([
      '2026-02-01 00:00:00.000',
      '2026-03-01 00:00:00.000',
    ]);
  });

  it('covers the whole year with span end: year', () => {
    expect(span('2026-03-15 12:00', '1y', { end: 'year' })).toEqual([
      '2026-01-01 00:00:00.000',
      '2027-01-01 00:00:00.000',
    ]);
  });

  it('covers several whole months', () => {
    expect(span('2026-03-15 12:00', '3month', { end: 'month' })).toEqual([
      '2026-01-01 00:00:00.000',
      '2026-04-01 00:00:00.000',
    ]);
  });

  it('covers a whole DST day with span end: day', () => {
    expect(span('2026-03-29 10:00', '1d', { end: 'day' })).toEqual([
      '2026-03-29 00:00:00.000',
      '2026-03-30 00:00:00.000',
    ]);
  });

  it('keeps fixed graph_span as they were', () => {
    // 2026-03-29 is 23h long: 24h from midnight ends at 01:00 the next day
    expect(span('2026-03-29 10:00', '24h', { start: 'day' })).toEqual([
      '2026-03-29 00:00:00.000',
      '2026-03-30 01:00:00.000',
    ]);
  });

  it('moves the whole span by a calendar offset', () => {
    expect(span('2026-03-15 12:00', '1month', { end: 'month', offset: '-1month' })).toEqual([
      '2026-02-01 00:00:00.000',
      '2026-03-01 00:00:00.000',
    ]);
    expect(span('2026-03-15 12:00', '1y', { end: 'year', offset: '-1y' })).toEqual([
      '2025-01-01 00:00:00.000',
      '2026-01-01 00:00:00.000',
    ]);
  });

  it('moves the span by a fixed offset as before', () => {
    expect(span('2026-03-15 12:00', '1d', { end: 'day', offset: '-12h' })).toEqual([
      '2026-03-14 12:00:00.000',
      '2026-03-15 12:00:00.000',
    ]);
  });
});

describe('spanDates, first day of the week', () => {
  const week = (now: string, weekStart: number | undefined, spanConfig: ChartCardSpanExtConfig) => {
    const { start, end } = spanDates(paris(now), dur('1w'), spanConfig, undefined, TZ, weekStart);
    return [isoParis(start).slice(0, 16), isoParis(end).slice(0, 16)];
  };

  it('week starts on the day given, Monday by default', () => {
    const now = '2026-12-15 12:00'; // a Tuesday
    for (const spanConfig of [{ start: 'week' }, { end: 'week' }] as const) {
      expect(week(now, 0, spanConfig)).toEqual(['2026-12-13 00:00', '2026-12-20 00:00']);
      expect(week(now, 1, spanConfig)).toEqual(['2026-12-14 00:00', '2026-12-21 00:00']);
      expect(week(now, 6, spanConfig)).toEqual(['2026-12-12 00:00', '2026-12-19 00:00']);
      expect(week(now, undefined, spanConfig)).toEqual(['2026-12-14 00:00', '2026-12-21 00:00']);
    }
  });

  it('the first and the last day are in the same week', () => {
    expect(week('2026-12-13 00:00', 0, { start: 'week' })[0]).toBe('2026-12-13 00:00');
    expect(week('2026-12-19 23:59', 0, { start: 'week' })[0]).toBe('2026-12-13 00:00');
    expect(week('2026-12-13 23:59', 1, { start: 'week' })[0]).toBe('2026-12-07 00:00');
  });

  it('keeps midnight when the clock changes during the week', () => {
    // Sunday, March 29 and October 25
    expect(week('2026-03-31 12:00', 0, { start: 'week' })).toEqual(['2026-03-29 00:00', '2026-04-05 00:00']);
    expect(week('2026-10-27 12:00', 0, { end: 'week' })).toEqual(['2026-10-25 00:00', '2026-11-01 00:00']);
  });

  it('isoWeek stays on Monday', () => {
    expect(week('2026-12-15 12:00', 0, { start: 'isoWeek' })).toEqual(['2026-12-14 00:00', '2026-12-21 00:00']);
    expect(week('2026-12-15 12:00', 0, { end: 'isoWeek' })).toEqual(['2026-12-14 00:00', '2026-12-21 00:00']);
  });
});
