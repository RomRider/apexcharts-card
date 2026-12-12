import { describe, expect, it } from 'vitest';
import { alignBuckets, groupedChartEnd } from './bucket-align';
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

describe('groupedChartEnd', () => {
  const end = T0 + 24 * HOUR;

  it('is the end of the chart when not every series is grouped', () => {
    expect(groupedChartEnd(end, undefined)).toBe(end);
  });

  it('is the start of the last bucket when every series is aligned to the start', () => {
    expect(groupedChartEnd(end, [{ duration: fixed(HOUR) }, { duration: fixed(2 * HOUR), align: 'start' }])).toBe(
      end - HOUR,
    );
  });

  it('is the end of the chart when a series is aligned to the middle or the end of its buckets', () => {
    expect(groupedChartEnd(end, [{ duration: fixed(HOUR), align: 'middle' }])).toBe(end);
    expect(groupedChartEnd(end, [{ duration: fixed(HOUR) }, { duration: fixed(HOUR), align: 'end' }])).toBe(end);
  });

  it('counts calendar durations back from the end', () => {
    expect(isoParis(groupedChartEnd(paris('2027-01-01 00:00'), [{ duration: parseDuration('1month', '') }], TZ))).toBe(
      '2026-12-01 00:00',
    );
  });
});
