import { describe, expect, it } from 'vitest';
import { chartBuckets, columnBucketDuration, padColumnBuckets, MAX_PADDED_BUCKETS } from './column-buckets';
import { ChartCardSeriesConfig } from '../types/types';
import { EntityCachePoints } from '../types/types';
import { Duration, parseDuration } from './duration';
import { moment } from '../card/const';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const DEC_1 = Date.UTC(2026, 11, 1);
// With every series grouped, the card ends the chart at the start of the last bucket
const DEC_31 = Date.UTC(2026, 11, 31);

const fixed = (ms: number): Duration => ({ ms });
const TZ = 'Europe/Paris';
const paris = (iso: string): number => moment.tz(iso, TZ).valueOf();
const isoParis = (ts: number): string => moment.tz(ts, TZ).format('YYYY-MM-DD');

function serie(options: Record<string, unknown> = {}): ChartCardSeriesConfig {
  return {
    entity: 'sensor.test',
    type: 'column',
    group_by: { func: 'raw', duration: '1h', fill: 'last' },
    ...options,
  } as unknown as ChartCardSeriesConfig;
}

describe('columnBucketDuration', () => {
  it('is the `group_by` duration', () => {
    expect(columnBucketDuration(serie({ group_by: { func: 'max', duration: '1d', fill: 'last' } }))?.ms).toBe(DAY);
  });

  it('is undefined for raw data', () => {
    expect(columnBucketDuration(serie())).toBeUndefined();
  });

  it('is the statistics period when they are fixed length', () => {
    expect(columnBucketDuration(serie({ statistics: { period: '5minute' } }))?.ms).toBe(5 * 60 * 1000);
    expect(columnBucketDuration(serie({ statistics: { period: 'hour' } }))?.ms).toBe(HOUR);
    expect(columnBucketDuration(serie({ statistics: {} }))?.ms).toBe(HOUR);
    expect(columnBucketDuration(serie({ statistics: { period: 'day' } }))?.ms).toBe(DAY);
    expect(columnBucketDuration(serie({ statistics: { period: 'week' } }))?.ms).toBe(7 * DAY);
  });

  it('is the period the statistics were loaded with, when it is another one', () => {
    const picked = serie({ statistics: { period: '5minute' } });
    expect(columnBucketDuration(picked, 'hour')?.ms).toBe(HOUR);
    expect(chartBuckets([picked], true, () => 'hour')?.map((b) => b.duration.ms)).toEqual([HOUR]);
  });

  it('is one calendar month for monthly statistics', () => {
    expect(columnBucketDuration(serie({ statistics: { period: 'month' } }))?.calendar).toEqual({
      count: 1,
      unit: 'month',
    });
  });

  it('is calendar-aware for `group_by` durations in months', () => {
    expect(
      columnBucketDuration(serie({ group_by: { func: 'sum', duration: '1month', fill: 'last' } }))?.calendar,
    ).toEqual({ count: 1, unit: 'month' });
  });

  it('uses `group_by` over the statistics period', () => {
    expect(
      columnBucketDuration(
        serie({ statistics: { period: 'hour' }, group_by: { func: 'sum', duration: '1d', fill: 'last' } }),
      )?.ms,
    ).toBe(DAY);
  });
});

describe('chartBuckets', () => {
  const daily = { group_by: { func: 'sum', duration: '1d', fill: 'last', align: 'middle' } };

  it('is undefined unless every series is grouped or from statistics', () => {
    expect(chartBuckets([serie(daily), serie()], true)).toBeUndefined();
    expect(chartBuckets([], true)).toBeUndefined();
  });

  it('gives group_by buckets with their align, or none when the data is not aligned yet', () => {
    expect(chartBuckets([serie(daily)], true)?.map((b) => [b.duration.ms, b.align])).toEqual([[DAY, 'middle']]);
    expect(chartBuckets([serie(daily)], false)?.map((b) => b.align)).toEqual([undefined]);
  });

  it('gives statistics periods with their align, the middle by default, aligned or not: the data already is', () => {
    const buckets = chartBuckets(
      [serie({ statistics: { period: 'day', align: 'start' } }), serie({ statistics: { period: 'day' } })],
      false,
    );
    expect(buckets?.map((b) => [b.duration.ms, b.align])).toEqual([
      [DAY, 'start'],
      [DAY, 'middle'],
    ]);
  });
});

describe('padColumnBuckets', () => {
  it('fills the rest of the chart with empty buckets after a lone bucket (#1130)', () => {
    const padded = padColumnBuckets([[DEC_1, 10]], fixed(DAY), DEC_1, DEC_31);
    expect(padded).toHaveLength(31);
    expect(padded[0]).toEqual([DEC_1, 10]);
    padded.slice(1).forEach((point, i) => {
      expect(point).toEqual([DEC_1 + (i + 1) * DAY, null]);
    });
  });

  it('pads before the first bucket and after the last one', () => {
    const padded = padColumnBuckets(
      [
        [DEC_1 + 10 * DAY, 1],
        [DEC_1 + 11 * DAY, 2],
      ],
      fixed(DAY),
      DEC_1,
      DEC_31,
    );
    expect(padded).toHaveLength(31);
    expect(padded[0]).toEqual([DEC_1, null]);
    expect(padded[9]).toEqual([DEC_1 + 9 * DAY, null]);
    expect(padded[10]).toEqual([DEC_1 + 10 * DAY, 1]);
    expect(padded[11]).toEqual([DEC_1 + 11 * DAY, 2]);
    expect(padded[12]).toEqual([DEC_1 + 12 * DAY, null]);
    expect(padded[30]).toEqual([DEC_1 + 30 * DAY, null]);
  });

  it('leaves gaps between buckets alone', () => {
    const data: EntityCachePoints = [
      [DEC_1, 1],
      [DEC_1 + 2 * DAY, 2],
      [DEC_1 + 30 * DAY, 3],
    ];
    expect(padColumnBuckets(data, fixed(DAY), DEC_1, DEC_31)).toEqual(data);
  });

  it('keeps a bucket that starts before the chart but ends inside it, and one that starts at its end', () => {
    // the chart starts at 1 Dec 13:30, as it does when the browser and Home Assistant are in different timezones
    const min = DEC_1 + 13.5 * HOUR;
    const padded = padColumnBuckets([[DEC_1 + 5 * DAY, 1]], fixed(DAY), min, DEC_31);
    expect(padded[0]).toEqual([DEC_1, null]);
    expect(padded[padded.length - 1]).toEqual([DEC_1 + 30 * DAY, null]);
    expect(padded).toHaveLength(31);
  });

  it('adds nothing outside the chart', () => {
    const padded = padColumnBuckets([[DEC_1, 1]], fixed(DAY), DEC_1 + 1, DEC_1 + DAY - 1);
    expect(padded).toEqual([[DEC_1, 1]]);
  });

  it('does not change the data it is given', () => {
    const data: EntityCachePoints = [[DEC_1, 10]];
    padColumnBuckets(data, fixed(DAY), DEC_1, DEC_31);
    expect(data).toEqual([[DEC_1, 10]]);
  });

  it('returns empty data as is', () => {
    expect(padColumnBuckets([], fixed(DAY), DEC_1, DEC_31)).toEqual([]);
  });

  it('does nothing without a usable bucket size', () => {
    const data: EntityCachePoints = [[DEC_1, 10]];
    expect(padColumnBuckets(data, fixed(0), DEC_1, DEC_31)).toEqual(data);
    expect(padColumnBuckets(data, fixed(-DAY), DEC_1, DEC_31)).toEqual(data);
    expect(padColumnBuckets(data, fixed(NaN), DEC_1, DEC_31)).toEqual(data);
  });

  it('does nothing when the chart would hold too many buckets', () => {
    const data: EntityCachePoints = [[DEC_1, 10]];
    const max = DEC_1 + (MAX_PADDED_BUCKETS + 1) * HOUR;
    expect(padColumnBuckets(data, fixed(HOUR), DEC_1, max)).toEqual(data);
  });

  it('pads with one bucket per calendar month', () => {
    const month = parseDuration('1month', 'p');
    // A year of monthly buckets, with data in March only; the chart ends at the start of the last bucket
    const padded = padColumnBuckets(
      [[paris('2026-03-01'), 5]],
      month,
      paris('2026-01-01') + 1,
      paris('2026-12-01'),
      TZ,
    );
    expect(padded.map((p) => isoParis(p[0]))).toEqual([
      '2026-01-01',
      '2026-02-01',
      '2026-03-01',
      '2026-04-01',
      '2026-05-01',
      '2026-06-01',
      '2026-07-01',
      '2026-08-01',
      '2026-09-01',
      '2026-10-01',
      '2026-11-01',
      '2026-12-01',
    ]);
    expect(padded[2]).toEqual([paris('2026-03-01'), 5]);
  });

  it('pads days at midnight across DST changes', () => {
    const day = parseDuration('1d', 'p');
    const padded = padColumnBuckets([[paris('2026-03-28'), 5]], day, paris('2026-03-27'), paris('2026-03-31'), TZ);
    expect(padded.map((p) => moment.tz(p[0], TZ).format('YYYY-MM-DD HH:mm'))).toEqual([
      '2026-03-27 00:00',
      '2026-03-28 00:00',
      '2026-03-29 00:00',
      '2026-03-30 00:00',
      '2026-03-31 00:00',
    ]);
  });
});
