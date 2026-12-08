import { describe, expect, it } from 'vitest';
import { columnBucketMs, padColumnBuckets, MAX_PADDED_BUCKETS } from './column-buckets';
import { ChartCardSeriesConfig } from './types';
import { EntityCachePoints } from './types';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const DEC_1 = Date.UTC(2026, 11, 1);
// With every series grouped, the card ends the chart at the start of the last bucket
const DEC_31 = Date.UTC(2026, 11, 31);

function serie(options: Record<string, unknown> = {}): ChartCardSeriesConfig {
  return {
    entity: 'sensor.test',
    type: 'column',
    group_by: { func: 'raw', duration: '1h', fill: 'last' },
    ...options,
  } as unknown as ChartCardSeriesConfig;
}

describe('columnBucketMs', () => {
  it('is the `group_by` duration', () => {
    expect(columnBucketMs(serie({ group_by: { func: 'max', duration: '1d', fill: 'last' } }))).toBe(DAY);
  });

  it('is undefined for raw data', () => {
    expect(columnBucketMs(serie())).toBeUndefined();
  });

  it('is the statistics period when they are fixed length', () => {
    expect(columnBucketMs(serie({ statistics: { period: '5minute' } }))).toBe(5 * 60 * 1000);
    expect(columnBucketMs(serie({ statistics: { period: 'hour' } }))).toBe(HOUR);
    expect(columnBucketMs(serie({ statistics: {} }))).toBe(HOUR);
    expect(columnBucketMs(serie({ statistics: { period: 'day' } }))).toBe(DAY);
    expect(columnBucketMs(serie({ statistics: { period: 'week' } }))).toBe(7 * DAY);
  });

  it('is undefined for monthly statistics, which have no fixed length', () => {
    expect(columnBucketMs(serie({ statistics: { period: 'month' } }))).toBeUndefined();
  });

  it('uses `group_by` over the statistics period', () => {
    expect(
      columnBucketMs(
        serie({ statistics: { period: 'hour' }, group_by: { func: 'sum', duration: '1d', fill: 'last' } }),
      ),
    ).toBe(DAY);
  });
});

describe('padColumnBuckets', () => {
  it('fills the rest of the chart with empty buckets after a lone bucket (#1130)', () => {
    const padded = padColumnBuckets([[DEC_1, 10]], DAY, DEC_1, DEC_31);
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
      DAY,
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
    expect(padColumnBuckets(data, DAY, DEC_1, DEC_31)).toEqual(data);
  });

  it('keeps a bucket that starts before the chart but ends inside it, and one that starts at its end', () => {
    // the chart starts at 1 Dec 13:30, as it does when the browser and Home Assistant are in different timezones
    const min = DEC_1 + 13.5 * HOUR;
    const padded = padColumnBuckets([[DEC_1 + 5 * DAY, 1]], DAY, min, DEC_31);
    expect(padded[0]).toEqual([DEC_1, null]);
    expect(padded[padded.length - 1]).toEqual([DEC_1 + 30 * DAY, null]);
    expect(padded).toHaveLength(31);
  });

  it('adds nothing outside the chart', () => {
    const padded = padColumnBuckets([[DEC_1, 1]], DAY, DEC_1 + 1, DEC_1 + DAY - 1);
    expect(padded).toEqual([[DEC_1, 1]]);
  });

  it('does not change the data it is given', () => {
    const data: EntityCachePoints = [[DEC_1, 10]];
    padColumnBuckets(data, DAY, DEC_1, DEC_31);
    expect(data).toEqual([[DEC_1, 10]]);
  });

  it('returns empty data as is', () => {
    expect(padColumnBuckets([], DAY, DEC_1, DEC_31)).toEqual([]);
  });

  it('does nothing without a usable bucket size', () => {
    const data: EntityCachePoints = [[DEC_1, 10]];
    expect(padColumnBuckets(data, 0, DEC_1, DEC_31)).toEqual(data);
    expect(padColumnBuckets(data, -DAY, DEC_1, DEC_31)).toEqual(data);
    expect(padColumnBuckets(data, NaN, DEC_1, DEC_31)).toEqual(data);
  });

  it('does nothing when the chart would hold too many buckets', () => {
    const data: EntityCachePoints = [[DEC_1, 10]];
    const max = DEC_1 + (MAX_PADDED_BUCKETS + 1) * HOUR;
    expect(padColumnBuckets(data, HOUR, DEC_1, max)).toEqual(data);
  });
});
