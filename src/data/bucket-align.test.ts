import { describe, expect, it } from 'vitest';
import { alignBuckets, groupedAxis } from './bucket-align';
import { Duration, parseDuration } from './duration';
import { EntityCachePoints } from '../types/types';
import { moment } from '../card/const';

const HOUR = 3600 * 1000;
const T0 = Date.UTC(2026, 11, 9);
const TZ = 'Europe/Paris';
const paris = (iso: string): number => moment.tz(iso, TZ).valueOf();
const isoParis = (ts: number): string => moment.tz(ts, TZ).format('YYYY-MM-DD HH:mm');
const fixed = (ms: number): Duration => ({ ms });

describe('alignBuckets', () => {
  const data: EntityCachePoints = [
    [T0, 1],
    [T0 + HOUR, null],
    [T0 + 2 * HOUR, 3],
  ];

  it('keeps the bucket start with align start or without align', () => {
    expect(alignBuckets(data, fixed(HOUR), 'start')).toEqual(data);
    expect(alignBuckets(data, fixed(HOUR), undefined)).toEqual(data);
  });

  it('moves each bucket to its middle with align middle', () => {
    expect(alignBuckets(data, fixed(HOUR), 'middle')).toEqual([
      [T0 + HOUR / 2, 1],
      [T0 + 1.5 * HOUR, null],
      [T0 + 2.5 * HOUR, 3],
    ]);
  });

  it('keeps what follows the value of a point (#1237)', () => {
    expect(alignBuckets([[T0, 1, { label: 'a' }] as never], fixed(HOUR), 'end')).toEqual([[T0 + HOUR, 1, { label: 'a' }]]);
  });

  it('moves each bucket to its end with align end', () => {
    expect(alignBuckets(data, fixed(HOUR), 'end')).toEqual([
      [T0 + HOUR, 1],
      [T0 + 2 * HOUR, null],
      [T0 + 3 * HOUR, 3],
    ]);
  });

  it('puts a month bucket in the middle of its own month', () => {
    const months: EntityCachePoints = [
      [paris('2026-02-01 00:00'), 28],
      [paris('2026-03-01 00:00'), 31],
      [paris('2026-04-01 00:00'), 30],
    ];
    expect(alignBuckets(months, parseDuration('1month', ''), 'middle', TZ).map(([x]) => isoParis(x))).toEqual([
      '2026-02-15 00:00',
      // March is 31 days less one hour (DST change on the 29th)
      '2026-03-16 11:30',
      '2026-04-16 00:00',
    ]);
    expect(alignBuckets(months, parseDuration('1month', ''), 'end', TZ).map(([x]) => isoParis(x))).toEqual([
      '2026-03-01 00:00',
      '2026-04-01 00:00',
      '2026-05-01 00:00',
    ]);
  });

  it('does not change the data it is given', () => {
    const copy = data.map((p) => [...p]);
    alignBuckets(data, fixed(HOUR), 'middle');
    expect(data).toEqual(copy);
  });
});

describe('groupedAxis', () => {
  const start = T0;
  const end = T0 + 24 * HOUR;
  const hours = { duration: fixed(HOUR) };

  it('is the whole chart when not every series is grouped', () => {
    expect(groupedAxis(start, end, undefined)).toEqual({ min: start, max: end });
  });

  it('ends at the start of the last bucket when every series is aligned to the start', () => {
    expect(groupedAxis(start, end, [hours, { duration: fixed(2 * HOUR), align: 'start' }])).toEqual({ min: start, max: end - HOUR });
  });

  it('is the whole chart when a series is aligned to the middle or the end of its buckets', () => {
    expect(groupedAxis(start, end, [{ ...hours, align: 'middle' }])).toEqual({ min: start, max: end });
    expect(groupedAxis(start, end, [hours, { ...hours, align: 'end' }])).toEqual({ min: start, max: end });
  });

  it('counts calendar durations back from the end', () => {
    const { max } = groupedAxis(paris('2026-01-01 00:00'), paris('2027-01-01 00:00'), [{ duration: parseDuration('1month', '') }], TZ);
    expect(isoParis(max)).toBe('2026-12-01 00:00');
  });

  describe('with statistics, whose periods follow the calendar and not the end of the chart (#1355)', () => {
    const days = { duration: parseDuration('1d', ''), column: true };

    it('ends at the last period, even less than a period before the end', () => {
      const last = end - 10 * HOUR;
      expect(groupedAxis(start, end, [{ ...days, align: 'start', ends: [start - HOUR, last] }])).toEqual({ min: start, max: last });
      // The latest of the series, grouped ones too
      expect(groupedAxis(start, end, [{ ...days, align: 'start', ends: [start - HOUR, last] }, hours]).max).toBe(end - HOUR);
    });

    it('never ends before the last column, whatever its align', () => {
      expect(groupedAxis(start, end, [{ ...days, align: 'middle', ends: [start, end + 2 * HOUR] }]).max).toBe(end + 2 * HOUR);
      expect(groupedAxis(start, end, [{ ...days, align: 'middle', ends: [start, end - 2 * HOUR] }]).max).toBe(end);
    });

    it('starts at the first column when it is drawn at the start or the end of its period', () => {
      const ends: [number, number] = [start + 9 * HOUR, end];
      expect(groupedAxis(start, end, [{ ...days, align: 'end', ends }]).min).toBe(start + 9 * HOUR);
      expect(groupedAxis(start, end, [{ ...days, align: 'start', ends }]).min).toBe(start + 9 * HOUR);
      // The earliest of the series
      expect(groupedAxis(start, end, [{ ...days, align: 'end', ends }, { ...days, align: 'end', ends: [start + HOUR, end] }]).min).toBe(start + HOUR);
    });

    it('keeps its start with the default align, or with a series that draws something else there', () => {
      const ends: [number, number] = [start + 9 * HOUR, end];
      expect(groupedAxis(start, end, [{ ...days, align: 'middle', ends }]).min).toBe(start);
      expect(groupedAxis(start, end, [{ ...days, align: 'end', ends }, hours]).min).toBe(start);
    });

    it('is not moved by a line, which reaches both edges', () => {
      const line = { ...days, column: false, align: 'end' as const, ends: [start + 9 * HOUR, end + 9 * HOUR] as [number, number] };
      expect(groupedAxis(start, end, [line])).toEqual({ min: start, max: end });
    });

    it('is never empty: ApexCharts makes up an axis of several days', () => {
      expect(groupedAxis(start, end, [{ ...days, align: 'end', ends: [end + HOUR, end + HOUR] }])).toEqual({ min: start, max: end + HOUR });
    });

    it('is on the only column of a chart shorter than its period, which started before it', () => {
      const before = start - HOUR;
      expect(groupedAxis(start, end, [{ ...days, align: 'start', ends: [before, before] }])).toEqual({ min: before, max: before });
    });

    it('ignores a column the chart has no date for (29 February a year later)', () => {
      expect(groupedAxis(start, end, [{ ...days, align: 'end', ends: [undefined, undefined] }])).toEqual({ min: start, max: end });
    });
  });
});
