import { describe, expect, it } from 'vitest';
import { moment } from '../card/const';
import { ChartCardSeriesConfig, StatisticValue } from '../types/types';
import { periodStart, pointsToDate, sumToDate, toDateKind } from './to-date';

const TZ = 'Europe/Paris';
const at = (date: string) => moment.tz(date, TZ).valueOf();
const HOUR = 3600000;

describe('toDateKind, how a series counts up to a moment of its bucket', () => {
  const serie = (config: object) => ({ group_by: { func: 'raw' }, show: { in_header: true }, ...config }) as ChartCardSeriesConfig;
  const live = true;

  it('recomputes the bucket from the points for a group_by that adds up', () => {
    ['sum', 'delta', 'diff', 'increase'].forEach((func) =>
      expect(toDateKind(serie({ group_by: { func, duration: '1d' } }), undefined, live)).toBe('group_by'),
    );
  });

  it('adds up hourly statistics for changes by day, week or month', () => {
    ['day', 'week', 'month'].forEach((period) =>
      expect(toDateKind(serie({ statistics: { type: 'change', period } }), period as 'day', live)).toBe('statistics'),
    );
  });

  it('is nothing for levels, a change within the hour, nor a header showing the raw state', () => {
    expect(toDateKind(serie({ group_by: { func: 'avg', duration: '1d' } }), undefined, live)).toBeUndefined();
    expect(toDateKind(serie({ group_by: { func: 'last', duration: '1d' } }), undefined, live)).toBeUndefined();
    expect(toDateKind(serie({ statistics: { type: 'mean', period: 'day' } }), 'day', live)).toBeUndefined();
    expect(toDateKind(serie({ statistics: { type: 'change', period: 'day' } }), 'hour', live)).toBeUndefined();
    expect(toDateKind(serie({ group_by: { func: 'sum', duration: '1d' }, show: { in_header: 'raw' } }), undefined, live)).toBeUndefined();
    expect(toDateKind(serie({}), undefined, live)).toBeUndefined();
  });

  it('is nothing when the chart shows a past period, whose last bucket is whole', () => {
    expect(toDateKind(serie({ group_by: { func: 'sum', duration: '1d' } }), undefined, false)).toBeUndefined();
    expect(toDateKind(serie({ statistics: { type: 'change', period: 'day' } }), 'day', false)).toBeUndefined();
  });

  it('is nothing for generated data, whose buckets are whole, future ones too', () => {
    expect(toDateKind(serie({ group_by: { func: 'sum', duration: '1d' }, data_generator: 'return []' }), undefined, live)).toBeUndefined();
  });
});

describe('periodStart, where the statistics period holding a moment starts', () => {
  it('is the day, the week from Monday, or the month, in the time zone', () => {
    expect(periodStart(at('2026-12-09 14:37'), 'day', TZ)).toBe(at('2026-12-09 00:00'));
    expect(periodStart(at('2026-12-09 14:37'), 'week', TZ)).toBe(at('2026-12-07 00:00'));
    expect(periodStart(at('2026-12-09 14:37'), 'month', TZ)).toBe(at('2026-12-01 00:00'));
  });

  it('is the period before for a moment right on its end: a whole period', () => {
    expect(periodStart(at('2026-12-10 00:00'), 'day', TZ)).toBe(at('2026-12-09 00:00'));
  });

  it('cuts hours and 5 minutes in UTC, as Home Assistant does: at half past in India', () => {
    const india = (date: string) => moment.tz(date, 'Asia/Kolkata').valueOf();
    expect(periodStart(india('2026-12-09 14:47'), 'hour', 'Asia/Kolkata')).toBe(india('2026-12-09 14:30'));
    expect(periodStart(india('2026-12-09 14:30'), 'hour', 'Asia/Kolkata')).toBe(india('2026-12-09 13:30'));
    expect(periodStart(india('2026-12-09 14:47'), '5minute', 'Asia/Kolkata')).toBe(india('2026-12-09 14:45'));
  });
});

describe('sumToDate, the change of hourly statistics up to a moment', () => {
  const row = (start: number, change: number | null) => ({ start, end: start + HOUR, change }) as StatisticValue;
  const day = at('2026-12-09 00:00');

  it("adds the whole hours before it only, as Home Assistant's own rows of the period now hold", () => {
    const rows = [row(day, 1), row(day + HOUR, 2), row(day + 2 * HOUR, 4)];
    expect(sumToDate(rows, day + 2 * HOUR)).toBe(3);
    expect(sumToDate(rows, day + 2.25 * HOUR)).toBe(3);
  });

  it('is nothing before the first whole hour of the period, which Home Assistant has no row for yet', () => {
    expect(sumToDate([row(day, 1)], day + 0.5 * HOUR)).toBeNull();
  });

  it('skips the hours without a change, and is nothing without any', () => {
    expect(sumToDate([row(day, null), row(day + HOUR, 2)], day + 2 * HOUR)).toBe(2);
    expect(sumToDate([row(day, null)], day + HOUR)).toBeNull();
    expect(sumToDate([], day + HOUR)).toBeNull();
  });
});

describe('pointsToDate, the points of a bucket up to a moment', () => {
  const points: [number, number | null][] = [
    [0, 10],
    [100, 12],
    [150, null],
    [200, 15],
    [300, 20],
  ];

  it('keeps the points from the start of the bucket to the moment', () => {
    expect(pointsToDate(points, 100, 250, false)).toEqual([
      [100, 12],
      [150, null],
      [200, 15],
    ]);
  });

  it('starts with nothing carried in when the bucket has no point yet, as the chart does', () => {
    expect(pointsToDate(points, 120, 140, true)).toEqual([]);
  });

  it('starts with the last state before the bucket with start_with_last', () => {
    expect(pointsToDate(points, 120, 250, true)).toEqual([
      [120, 12],
      [150, null],
      [200, 15],
    ]);
  });
});
