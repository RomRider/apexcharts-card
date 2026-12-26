import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GraphEntry from './graphEntry';
import { moment } from '../card/const';
import { fillSeries } from '../card/card-defaults';
import { fillXY } from '../series/xy';
import { EntityCachePoints, EntityEntryCache, HistoryBuckets } from '../types/types';

const HOUR = 3600 * 1000;
// Fixed point in the past, so that fill: last / zero (which only fill buckets <= now) always apply
const T0 = Date.UTC(2024, 0, 1);

function makeEntry(groupBy: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): any {
  return new GraphEntry(
    0,
    24 * HOUR,
    false,
    {
      entity: 'sensor.test',
      group_by: { func: 'avg', duration: '1h', fill: 'last', start_with_last: false, ...groupBy },
      ...extra,
    } as any,
    undefined,
  );
}

function history(data: EntityCachePoints): EntityEntryCache {
  return { span: 0, card_version: 'test', last_fetched: new Date(T0), data };
}

function bucketize(entry: any, data: EntityCachePoints, hours = 4): HistoryBuckets {
  return entry._dataBucketer(history(data), new Date(T0), new Date(T0 + hours * HOUR));
}

// The pre-optimisation implementation: for each point, scan every bucket. Used as a reference.
function referenceAssign(buckets: HistoryBuckets, data: EntityCachePoints) {
  data.forEach((entry) => {
    buckets.some((bucket, index) => {
      if (bucket.timestamp > entry[0] && index > 0) {
        if (entry[0] >= buckets[index - 1].timestamp) {
          buckets[index - 1].data.push(entry);
          return true;
        }
      }
      return false;
    });
  });
}

// Small deterministic PRNG so that failures are reproducible
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('GraphEntry._dataBucketer', () => {
  it('creates one bucket per group_by duration, without the first and last ones', () => {
    // Range T0..T0+4h gives buckets at T0, +1h, +2h, +3h, +4h; the first and last are dropped
    const buckets = bucketize(makeEntry({ fill: 'zero' }), [], 4);
    expect(buckets.map((b) => b.timestamp)).toEqual([T0 + HOUR, T0 + 2 * HOUR, T0 + 3 * HOUR]);
  });

  it('puts each point in the bucket that starts at or before it', () => {
    const data: EntityCachePoints = [
      [T0 + HOUR, 1], // exactly on a bucket start
      [T0 + HOUR + 30 * 60 * 1000, 2],
      [T0 + 2 * HOUR - 1, 3], // last millisecond of the bucket
      [T0 + 2 * HOUR, 4],
      [T0 + 3 * HOUR + 10, 5],
    ];
    const buckets = bucketize(makeEntry(), data);
    expect(buckets).toEqual([
      { timestamp: T0 + HOUR, data: [data[0], data[1], data[2]] },
      { timestamp: T0 + 2 * HOUR, data: [data[3]] },
      { timestamp: T0 + 3 * HOUR, data: [data[4]] },
    ]);
  });

  it('drops points before the first bucket and at or after the start of the last one', () => {
    const data: EntityCachePoints = [
      [T0 - HOUR, 1], // before the range
      [T0 + 2 * HOUR, 2],
      [T0 + 4 * HOUR, 3], // start of the last bucket
      [T0 + 10 * HOUR, 4], // after the range
    ];
    const buckets = bucketize(makeEntry(), data);
    const all = buckets.flatMap((b) => b.data);
    expect(all).toContainEqual(data[1]);
    expect(all).not.toContainEqual(data[0]);
    expect(all).not.toContainEqual(data[2]);
    expect(all).not.toContainEqual(data[3]);
  });

  it('handles points that are not in chronological order', () => {
    const data: EntityCachePoints = [
      [T0 + 3 * HOUR + 5, 3],
      [T0 + HOUR + 5, 1],
      [T0 + 2 * HOUR + 5, 2],
    ];
    const buckets = bucketize(makeEntry(), data);
    expect(buckets.map((b) => b.data)).toEqual([[data[1]], [data[2]], [data[0]]]);
  });

  it('fills empty buckets with the last value (fill: last)', () => {
    const buckets = bucketize(makeEntry({ fill: 'last' }), [
      [T0 + 1, 7], // lands in the first bucket, which is dropped afterwards but sets the last value
      [T0 + 3 * HOUR + 1, 9],
    ]);
    expect(buckets).toEqual([
      { timestamp: T0 + HOUR, data: [[T0 + HOUR, 7]] },
      { timestamp: T0 + 2 * HOUR, data: [[T0 + 2 * HOUR, 7]] },
      { timestamp: T0 + 3 * HOUR, data: [[T0 + 3 * HOUR + 1, 9]] },
    ]);
  });

  it('fills empty buckets with 0 (fill: zero)', () => {
    const buckets = bucketize(makeEntry({ fill: 'zero' }), [[T0 + 2 * HOUR + 1, 5]]);
    expect(buckets).toEqual([
      { timestamp: T0 + HOUR, data: [[T0 + HOUR, 0]] },
      { timestamp: T0 + 2 * HOUR, data: [[T0 + 2 * HOUR + 1, 5]] },
      { timestamp: T0 + 3 * HOUR, data: [[T0 + 3 * HOUR, 0]] },
    ]);
  });

  it('fills empty buckets with null and removes trailing nulls (fill: null)', () => {
    const buckets = bucketize(makeEntry({ fill: 'null' }), [[T0 + 2 * HOUR + 1, 5]]);
    expect(buckets).toEqual([
      { timestamp: T0 + HOUR, data: [[T0 + HOUR, null]] },
      { timestamp: T0 + 2 * HOUR, data: [[T0 + 2 * HOUR + 1, 5]] },
    ]);
  });

  it('starts each bucket with the previous bucket last value (start_with_last)', () => {
    const buckets = bucketize(makeEntry({ start_with_last: true }), [
      [T0 + 1, 1],
      [T0 + HOUR + 1, 2],
      [T0 + 2 * HOUR, 3], // on the bucket start: still starts from the state before it
      [T0 + 3 * HOUR + 1, 4],
    ]);
    expect(buckets).toEqual([
      {
        timestamp: T0 + HOUR,
        data: [
          [T0 + HOUR, 1],
          [T0 + HOUR + 1, 2],
        ],
      },
      {
        timestamp: T0 + 2 * HOUR,
        data: [
          [T0 + 2 * HOUR, 2],
          [T0 + 2 * HOUR, 3],
        ],
      },
      {
        timestamp: T0 + 3 * HOUR,
        data: [
          [T0 + 3 * HOUR, 3],
          [T0 + 3 * HOUR + 1, 4],
        ],
      },
    ]);
  });

  it('counts a change right on the bucket start with start_with_last (#340)', () => {
    const e = makeEntry({ func: 'diff', start_with_last: true });
    const buckets = bucketize(e, [
      [T0 + 0.5 * HOUR, 0],
      [T0 + HOUR, 1], // the counter steps exactly on the hour
      [T0 + 1.5 * HOUR, 6],
      [T0 + 2 * HOUR, 7],
      [T0 + 2.5 * HOUR, 10],
    ]);
    expect(buckets.slice(0, 2).map((b) => e._diff(b.data))).toEqual([6, 4]);
  });

  it.each(['zero', 'null', 'last'])(
    'starts after an empty bucket from the last real state, not the fill value (fill: %s)',
    (fill) => {
      const data: EntityCachePoints = [
        [T0 + 0.5 * HOUR, 2],
        [T0 + HOUR + 1, 5],
        // nothing in the second bucket
        [T0 + 3 * HOUR + 1, 8],
      ];
      const diff = makeEntry({ func: 'diff', fill, start_with_last: true });
      const filled = { zero: 0, null: null, last: 0 }[fill];
      expect(bucketize(diff, data).map((b) => diff._diff(b.data))).toEqual([3, filled, 3]);
      const increase = makeEntry({ func: 'increase', fill, start_with_last: true });
      expect(bucketize(increase, data).map((b) => increase._increase(b.data))[2]).toBe(3);
    },
  );

  it('assigns points exactly like the previous implementation', () => {
    const rand = mulberry32(42);
    for (let run = 0; run < 500; run += 1) {
      const hours = 1 + Math.floor(rand() * 30);
      const data: EntityCachePoints = Array.from({ length: Math.floor(rand() * 200) }, () => {
        // Some points exactly on bucket boundaries, the rest anywhere around the range
        const ts =
          rand() < 0.2
            ? T0 + Math.floor(rand() * (hours + 1)) * HOUR
            : T0 - HOUR + Math.floor(rand() * (hours + 2) * HOUR);
        return [ts, Math.round(rand() * 100)];
      });
      if (rand() < 0.5) data.sort((a, b) => a[0] - b[0]);

      const entry = makeEntry({ fill: 'null' });
      const expected: HistoryBuckets = Array.from({ length: hours + 1 }, (_, h) => ({
        timestamp: T0 + h * HOUR,
        data: [],
      }));
      referenceAssign(expected, data);

      const actual = bucketize(entry, data, hours);
      // Compare the points actually assigned (fill: null only adds [ts, null] to empty buckets)
      const strip = (b: HistoryBuckets) =>
        b.map((bucket) => ({ timestamp: bucket.timestamp, data: bucket.data.filter((p) => p[1] !== null) }));
      const expectedStripped = strip(expected.slice(1, -1));
      expect(strip(actual)).toEqual(expectedStripped.slice(0, actual.length));
      // Buckets removed at the end must have been empty
      expectedStripped.slice(actual.length).forEach((b) => expect(b.data).toEqual([]));
    }
  });

  it('handles a large history with many buckets quickly', () => {
    const points = 200_000;
    const hours = 24 * 30;
    const data: EntityCachePoints = Array.from({ length: points }, (_, i) => [
      T0 + Math.floor((i * hours * HOUR) / points),
      i,
    ]);
    const entry = makeEntry({ duration: '1min' });
    const start = performance.now();
    const buckets = bucketize(entry, data, hours);
    const elapsed = performance.now() - start;
    expect(buckets.length).toBe(hours * 60 - 1);
    // The previous implementation took several seconds here
    expect(elapsed).toBeLessThan(1500);
  });
});

describe('GraphEntry._dataBucketer with calendar durations', () => {
  const TZ = 'Europe/Paris';
  const paris = (iso: string): number => moment.tz(iso, TZ).valueOf();

  function serverTzEntry(groupBy: Record<string, unknown>): any {
    const entry = makeEntry(groupBy);
    entry.hass = { states: {}, locale: { time_zone: 'server' }, config: { time_zone: TZ } };
    return entry;
  }

  it('groups by calendar month in the server time zone', () => {
    const entry = serverTzEntry({ func: 'sum', duration: '1month', fill: 'zero' });
    const data: EntityCachePoints = [
      [paris('2026-01-31 23:59'), 1],
      [paris('2026-02-01 00:00'), 10],
      [paris('2026-02-28 23:59'), 20],
      [paris('2026-03-01 00:00'), 100],
      [paris('2026-03-31 23:59'), 200],
    ];
    const range: [Date, Date] = [new Date(paris('2025-12-01 00:00')), new Date(paris('2026-04-01 00:00'))];
    const buckets: HistoryBuckets = entry._dataBucketer(history(data), ...range);
    expect(buckets.map((b) => moment.tz(b.timestamp, TZ).format('YYYY-MM-DD HH:mm'))).toEqual([
      '2026-01-01 00:00',
      '2026-02-01 00:00',
      '2026-03-01 00:00',
    ]);
    expect(buckets.map((b) => entry._sum(b.data))).toEqual([1, 30, 300]);
  });

  it('groups by calendar day across a DST change', () => {
    const entry = serverTzEntry({ func: 'sum', duration: '1d', fill: 'zero' });
    const data: EntityCachePoints = [
      [paris('2026-03-29 23:30'), 1],
      [paris('2026-03-30 00:30'), 2],
    ];
    const range: [Date, Date] = [new Date(paris('2026-03-28 00:00')), new Date(paris('2026-03-31 00:00'))];
    const buckets: HistoryBuckets = entry._dataBucketer(history(data), ...range);
    expect(buckets.map((b) => moment.tz(b.timestamp, TZ).format('YYYY-MM-DD HH:mm'))).toEqual([
      '2026-03-29 00:00',
      '2026-03-30 00:00',
    ]);
    expect(buckets.map((b) => entry._sum(b.data))).toEqual([1, 2]);
  });
});

describe('GraphEntry aggregations with null values', () => {
  const p = (values: (number | null)[]): EntityCachePoints => values.map((v, i) => [T0 + i * 1000, v]);

  it('sum: leaves the nulls out: an unavailable sensor adds nothing', () => {
    const entry = makeEntry();
    expect(entry._sum(p([null, null, 2, null, 3]))).toBe(5);
    expect(entry._sum(p([]))).toBe(0);
  });

  it('avg and median ignore nulls', () => {
    const entry = makeEntry();
    expect(entry._average(p([null, 2, 4, null]))).toBe(3);
    expect(entry._average(p([null]))).toBeNull();
    expect(entry._median(p([5, null, 1, 3]))).toBe(3);
    expect(entry._median(p([4, null, 1, 3, 2]))).toBe(2.5);
    expect(entry._median(p([null]))).toBeNull();
  });
});

describe('GraphEntry group_by functions', () => {
  const p = (values: (number | null)[]): EntityCachePoints => values.map((v, i) => [T0 + i * 1000, v]);

  // func, then its result for [3, 8, 1, 6], for an empty bucket and for [null, 4, null, 2]
  it.each([
    ['avg', 4.5, null, 3],
    ['max', 8, null, 4],
    ['min', 1, null, 2],
    // first and last don't skip nulls
    ['first', 3, null, null],
    ['last', 6, null, 2],
    ['sum', 18, 0, 6],
    ['median', 4.5, null, 3],
    ['delta', 7, null, 2],
    ['diff', 3, null, -2],
    // 8 -> 1 and 4 -> 2 are resets
    ['increase', 11, null, 2],
    // one second each, the last one until the end of the bucket (4s), nulls left out
    ['time_avg', 4.5, null, 3],
  ])('%s', (func, values, empty, withNulls) => {
    const entry = makeEntry({ func });
    expect(entry._func(p([3, 8, 1, 6]), T0 + 4000)).toBe(values);
    expect(entry._func(p([]), T0 + 4000)).toBe(empty);
    expect(entry._func(p([null, 4, null, 2]), T0 + 4000)).toBe(withNulls);
  });
});

describe('GraphEntry time_avg', () => {
  const iso = (t: number) => new Date(t).toISOString();

  it('starts every past bucket with the state it holds, even an empty one, whatever start_with_last', () => {
    const e = makeEntry({ func: 'time_avg', fill: 'zero' });
    const buckets = bucketize(e, [
      [T0 + 0.5 * HOUR, 20],
      [T0 + 1.25 * HOUR, 30],
      // nothing in the second bucket
    ]);
    expect(buckets).toEqual([
      {
        timestamp: T0 + HOUR,
        data: [
          [T0 + HOUR, 20],
          [T0 + 1.25 * HOUR, 30],
        ],
      },
      { timestamp: T0 + 2 * HOUR, data: [[T0 + 2 * HOUR, 30]] },
      { timestamp: T0 + 3 * HOUR, data: [[T0 + 3 * HOUR, 30]] },
    ]);
  });

  it('only fills the buckets before the first state', () => {
    const e = makeEntry({ func: 'time_avg', fill: 'zero' });
    const buckets = bucketize(e, [[T0 + 2.5 * HOUR, 7]]);
    expect(buckets.map((b) => b.data)).toEqual([[[T0 + HOUR, 0]], [[T0 + 2.5 * HOUR, 7]], [[T0 + 3 * HOUR, 7]]]);
  });

  it('weights the states by time, and stops the current bucket at now', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(T0 + 3.5 * HOUR);
    try {
      const entry = makeEntry({ func: 'time_avg' });
      const states = [
        [T0 + 0.5 * HOUR, '20'],
        [T0 + 1.25 * HOUR, '30'], // 20 for 15 min, then 30 for 45 min
        [T0 + 3.25 * HOUR, '50'], // 30 for 15 min, then 50 until now (15 min)
      ];
      entry.hass = {
        states: { 'sensor.test': { state: '50', attributes: {}, last_updated: iso(T0), last_changed: iso(T0) } },
        config: { time_zone: 'UTC' },
        locale: {},
        callApi: async () => [
          states.map(([t, state]) => ({ state, attributes: {}, last_changed: iso(t as number), last_updated: iso(t as number) })),
        ],
      };
      await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
      expect(entry.history).toEqual([
        [T0, 20],
        [T0 + HOUR, 27.5],
        [T0 + 2 * HOUR, 30],
        [T0 + 3 * HOUR, 40],
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not carry the state into future buckets', () => {
    vi.useFakeTimers();
    vi.setSystemTime(T0 + 1.5 * HOUR);
    try {
      const e = makeEntry({ func: 'time_avg', fill: 'null' });
      const buckets = bucketize(e, [[T0 + 0.5 * HOUR, 20]]);
      expect(buckets).toEqual([{ timestamp: T0 + HOUR, data: [[T0 + HOUR, 20]] }]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('GraphEntry increase (counters that reset)', () => {
  const p = (values: (number | null)[]): EntityCachePoints => values.map((v, i) => [T0 + i * 1000, v]);
  const entry = makeEntry();

  it('is last - first when the counter does not reset', () => {
    expect(entry._increase(p([10, 12, 15]))).toBe(5);
  });

  it('adds the new value after each reset', () => {
    expect(entry._increase(p([10, 20, 0, 5]))).toBe(15);
    expect(entry._increase(p([10, 20, 0, 5, 0, 3]))).toBe(18);
    // the counter restarted and already counted 2 before its first state
    expect(entry._increase(p([90, 100, 2, 4]))).toBe(14);
  });

  it('is not fooled by a small dip, like Home Assistant (a drop of less than 10%)', () => {
    expect(entry._increase(p([100, 99.5, 101]))).toBe(1);
  });

  it('skips nulls, and is null without values', () => {
    expect(entry._increase(p([null, 10, null, 0, 4]))).toBe(4);
    expect(entry._increase(p([null]))).toBeNull();
    expect(entry._increase(p([]))).toBeNull();
    expect(entry._increase(p([7]))).toBe(0);
  });

  it('counts a reset at the start of a bucket with start_with_last', () => {
    const e = makeEntry({ func: 'increase', start_with_last: true });
    const buckets = bucketize(e, [
      [T0 + HOUR, 50],
      [T0 + 1.5 * HOUR, 60],
      // the counter resets between the buckets
      [T0 + 2.25 * HOUR, 3],
      [T0 + 2.5 * HOUR, 8],
    ]);
    expect(buckets.slice(0, 2).map((b) => e._increase(b.data))).toEqual([10, 8]);
    // without start_with_last, the 3 counted before the second bucket's first state is lost
    const plain = makeEntry({ func: 'increase' });
    const plainBuckets = bucketize(plain, [
      [T0 + HOUR, 50],
      [T0 + 1.5 * HOUR, 60],
      [T0 + 2.25 * HOUR, 3],
      [T0 + 2.5 * HOUR, 8],
    ]);
    expect(plainBuckets.slice(0, 2).map((b) => plain._increase(b.data))).toEqual([10, 5]);
  });
});

describe('the extremas of a single point', () => {
  const extremas = async (func: string, type: string, hour: number) => {
    const entry = makeEntry({ func }, { type, data_generator: `return [[${T0 + hour * HOUR}, 7]];` });
    entry.hass = { states: { 'sensor.test': { state: '1', attributes: {}, last_updated: '2026' } } };
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    const { min, max } = entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0);
    return [min, max].map(([ts, value]) => [(ts - T0) / HOUR, value]);
  };

  it('are on that point', async () => {
    expect(await extremas('raw', 'line', 2)).toEqual([[2, 7], [2, 7]]);
    expect(await extremas('raw', 'column', 0)).toEqual([[0, 7], [0, 7]]);
  });

  it('are at both ends of the flat line of a state that held all along', async () => {
    expect(await extremas('raw', 'line', 0)).toEqual([[0, 7], [4, 7]]);
    expect(await extremas('raw', 'line', -1)).toEqual([[0, 7], [4, 7]]);
  });
});

describe('GraphEntry data_generator errors', () => {
  it('names the generator in the error', async () => {
    const entry = makeEntry({}, { data_generator: 'throw new TypeError("boom");' });
    await expect(entry._generateData(new Date(T0), new Date(T0 + HOUR))).rejects.toThrow(
      `TypeError: boom in 'throw new TypeError("boom");'`,
    );
  });

  // Home Assistant rejects with an object
  it.each([
    ["{ code: 'not_found', message: 'Not found' }", 'Not found in '],
    ["'text'", 'text in '],
  ])('says what a generator threw: %s', async (thrown, message) => {
    const entry = makeEntry({}, { data_generator: `throw ${thrown};` });
    await expect(entry._generateData(new Date(T0), new Date(T0 + HOUR))).rejects.toThrow(message);
  });

  it.each(['return null;', 'return entity?.attributes.prices;'])('has no points when it returns nothing (%s)', async (data_generator) => {
    const entry = makeEntry({}, { data_generator });
    entry.hass = { states: { 'sensor.test': { state: '1', attributes: {}, last_updated: '2026' } } };
    await entry._updateHistory(new Date(T0), new Date(T0 + HOUR));
    expect(entry.history).toEqual([]);
    expect(entry.lastState).toBeNull();
  });

  // #1225: time_delta and offsets add to the timestamp, which would join a Date to the number as a string
  it('turns Date and date string timestamps into numbers', async () => {
    const entry = makeEntry(
      {},
      { data_generator: `return [[new Date(${T0}), 1], [new Date(${T0 + HOUR}).toISOString(), 2], [${T0 + 2 * HOUR}, 3]];` },
    );
    const { data } = await entry._generateData(new Date(T0), new Date(T0 + 2 * HOUR));
    expect(data).toEqual([
      [T0, 1],
      [T0 + HOUR, 2],
      [T0 + 2 * HOUR, 3],
    ]);
  });

  it('gets the variables, whose code runs when read', async () => {
    const entry = new GraphEntry(
      0,
      24 * HOUR,
      false,
      { entity: 'sensor.test', group_by: { func: 'raw', duration: '1h', fill: 'last' }, data_generator: `return [[${T0}, variables.value]];` } as any,
      undefined,
      { variables: { value: '[[[ return variables.base * 2; ]]]', base: 21 } },
    );
    const { data } = await (entry as any)._generateData(new Date(T0), new Date(T0 + HOUR));
    expect(data).toEqual([[T0, 42]]);
  });
});

describe('GraphEntry data_action', () => {
  const data_action = { action: 'weather.get_forecasts' };
  const load = async (extra: Record<string, unknown>, callWS: () => Promise<unknown>) => {
    const entry = makeEntry({ func: 'raw' }, extra);
    entry.hass = {
      states: { 'sensor.test': { state: '1', attributes: {}, last_updated: '2026' } },
      services: { weather: { get_forecasts: {} } },
      callWS,
    };
    const update = () => entry._updateHistory(new Date(T0), new Date(T0 + HOUR));
    return { entry, update };
  };

  it('gives the answer to the data_generator, as `response`', async () => {
    const { entry, update } = await load(
      { data_action, data_generator: 'return response.list.map((v, i) => [start.getTime() + i, v]);' },
      async () => ({ response: { list: [4, 5] } }),
    );
    await update();
    expect(entry.history).toEqual([
      [T0, 4],
      [T0 + 1, 5],
    ]);
  });

  it('leaves the name `response` to the generators without a data_action', async () => {
    const { entry, update } = await load({ data_generator: 'const response = [[start.getTime(), 1]]; return response;' }, vi.fn());
    await update();
    expect(entry.history).toEqual([[T0, 1]]);
  });

  it('keeps the message of a failed action until one works', async () => {
    let answer = async (): Promise<unknown> => Promise.reject({ code: 'not_found', message: 'Not found' });
    const { entry, update } = await load({ data_action, data_generator: 'return [];' }, () => answer());
    await expect(update()).rejects.toThrow('Not found');
    expect(entry.actionError).toBe('data_action weather.get_forecasts: Not found');
    answer = async () => ({ response: {} });
    await update();
    expect(entry.actionError).toBeUndefined();
  });
});

// On a category chart (the card sets namesSlots), a data_generator's points named by text are slots
describe('GraphEntry slots named by a data_generator', () => {
  const named = async (data_generator: string, func = 'raw', state = '1') => {
    const entry = makeEntry({ func }, { data_generator });
    entry.namesSlots = true;
    entry.hass = { states: { 'sensor.test': { state, attributes: {}, last_updated: '2026' } } };
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    return entry;
  };

  it('reads them as slots, text values as states, {x, y} too, and no history of its own', async () => {
    const entry = await named("return [['Kitchen', 4], ['Door', 'on'], { x: 'Office', y: '2.5' }, ['2026-12-23', 1]];");
    expect(entry.slots).toEqual([
      ['Kitchen', 4],
      ['Door', 1],
      ['Office', 2.5],
      ['2026-12-23', 1],
    ]);
    expect(entry.history).toEqual([]);
    expect(entry.lastState).toBeNull();
    expect(entry.slotsError).toBeUndefined();
  });

  it('keeps times, numbers or Dates, as one value', async () => {
    const entry = await named(`return [[${T0}, 1], [new Date(${T0 + HOUR}), 2]];`);
    expect(entry.slots).toBeUndefined();
    expect(entry.lastState).toBe(2);
  });

  it('reads text as a time on the other charts', async () => {
    const entry = makeEntry({ func: 'raw' }, { data_generator: `return [[new Date(${T0}).toISOString(), 3]];` });
    entry.hass = { states: { 'sensor.test': { state: '1', attributes: {}, last_updated: '2026' } } };
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.slots).toBeUndefined();
    expect(entry.history).toEqual([[T0, 3]]);
  });

  it('says why it draws nothing: names among times, or names with a group_by func', async () => {
    const mixed = await named(`return [['A', 1], [${T0}, 2]];`);
    expect(mixed.slots).toEqual([]);
    expect(mixed.slotsError).toBe(
      'series[0].data_generator: gives both slot names and times. On a category chart, a time is a number or a Date, not text',
    );
    const grouped = await named("return [['A', 1]];", 'avg');
    expect(grouped.slots).toEqual([]);
    expect(grouped.slotsError).toBe('series[0].group_by.func: needs times, and the data_generator gives slot names');
  });

  it('follows what the generator gives each time', async () => {
    const entry = await named("return entity.state === 'names' ? [['A', 1]] : [[start.getTime(), 2], ['B', 3]];", 'raw', 'names');
    expect(entry.slots).toEqual([['A', 1]]);
    entry.hass = { states: { 'sensor.test': { state: 'times', attributes: {}, last_updated: '2026' } } };
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.slots).toEqual([]);
    expect(entry.slotsError).toMatch(/both slot names and times/);
    entry.hass = { states: { 'sensor.test': { state: 'names', attributes: {}, last_updated: '2026' } } };
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.slots).toEqual([['A', 1]]);
    expect(entry.slotsError).toBeUndefined();
  });

  it('has no slots, rather than one of its own, once its code returns nothing after names', async () => {
    const entry = await named("return entity.state === 'names' ? [['A', 1]] : [];", 'raw', 'names');
    entry.hass = { states: { 'sensor.test': { state: 'none', attributes: {}, last_updated: '2026' } } };
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.slots).toEqual([]);
    // Never any name: not known to name slots
    expect((await named('return [];')).slots).toBeUndefined();
  });

  it('keeps its slots when a later run fails, as other series keep their points, not when it gives times', async () => {
    const code = `if (entity.state === 'fails') throw new Error('down');
      return entity.state === 'names' ? [['A', 1]] : [[start.getTime(), 2]];`;
    const entry = await named(code, 'raw', 'names');
    const update = (state: string) => {
      entry.hass = { states: { 'sensor.test': { state, attributes: {}, last_updated: '2026' } } };
      return entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    };
    await expect(update('fails')).rejects.toThrow('down');
    expect(entry.slots).toEqual([['A', 1]]);
    await update('times');
    expect(entry.slots).toBeUndefined();
    expect(entry.lastState).toBe(2);
  });
});

describe('GraphEntry cycle', () => {
  const DAY = 24 * HOUR;
  // A series of the card's, its defaults filled in; T0 is a Monday
  const folded = async (extra: Record<string, unknown>, days: number, hass: Record<string, unknown> = {}, from = T0) => {
    const serie = { entity: 'sensor.test', ...extra } as any;
    fillSeries(serie, 0, 'bar', `${days}d`);
    const entry = new GraphEntry(0, days * DAY, false, serie, undefined);
    entry.namesSlots = true;
    entry.cycleFormat = () => ({ lang: 'en', hour12: false });
    entry.hass = {
      states: { 'sensor.test': { entity_id: 'sensor.test', state: '1', attributes: {}, last_updated: '2024', last_changed: '2024' } },
      config: { time_zone: 'UTC' },
      locale: { time_zone: 'server', first_weekday: 'monday' },
      ...hass,
    } as any;
    const hasData = await entry._updateHistory(new Date(from), new Date(from + days * DAY));
    return { entry, hasData };
  };
  const state = (at: number, value: string) => ({ entity_id: 'sensor.test', state: value, last_updated: new Date(at).toISOString(), last_changed: new Date(at).toISOString() });
  const values = (entry: GraphEntry) => entry.slots?.map(([, value]) => value);

  it('averages the hours of the days of its history, each held as long as it lasted', async () => {
    // 10 the first day, 20 the second, but 0 from 6:00 to 6:30 on both
    const history = [0, 1].flatMap((day) => [state(T0 + day * DAY, String(10 + day * 10)), state(T0 + day * DAY + 6 * HOUR, '0'), state(T0 + day * DAY + 6.5 * HOUR, String(10 + day * 10))]);
    const { entry, hasData } = await folded({ cycle: 'day' }, 2, { callApi: async () => [history] });
    expect(hasData).toBe(true);
    expect(entry.slots).toHaveLength(24);
    expect(entry.slots?.[0]).toEqual(['00:00', 15]);
    expect(entry.slots?.[6]).toEqual(['06:00', 7.5]);
    expect(entry.slots?.[23]).toEqual(['23:00', 15]);
    // Its slots are its data: no points nor state of its own
    expect(entry.history).toEqual([]);
    expect(entry.lastState).toBeNull();
  });

  // Statistics of `length` ms from T0, asked with the period of the slots
  const statistics = (length: number, changes: (number | null)[]) => {
    const asked: string[] = [];
    const callWS = async ({ period }: { period: string }) => {
      asked.push(period);
      return {
        'sensor.test': changes.flatMap((change, i) =>
          change === null ? [] : [{ start: T0 + i * length, end: T0 + (i + 1) * length, change, mean: null, min: null, max: null, sum: null, state: null, last_reset: null }],
        ),
      };
    };
    return { asked, callWS };
  };

  it('averages the days of the week of its statistics, without those Home Assistant has none for', async () => {
    const { asked, callWS } = statistics(DAY, [1, 2, 3, 4, 5, 6, 7, 3, null, 5]);
    const { entry } = await folded({ cycle: 'week', statistics: { type: 'change' } }, 14, { callWS });
    expect(asked).toEqual(['day']);
    expect(entry.slots).toEqual([['Mon', 2], ['Tue', 2], ['Wed', 4], ['Thu', 4], ['Fri', 5], ['Sat', 6], ['Sun', 7]]);
  });

  it('adds up shorter statistics in its slots first', async () => {
    const { callWS } = statistics(HOUR, Array.from({ length: 48 }, (_, i) => (i < 24 ? 1 : 2)));
    const { entry } = await folded({ cycle: 'week', statistics: { type: 'change', period: 'hour' } }, 7, { callWS });
    expect(values(entry)).toEqual([24, 48, null, null, null, null, null]);
  });

  it("reads the days of the statistics in Home Assistant's time zone, wherever the browser is", async () => {
    const callWS = async () => ({
      'sensor.test': [{ start: Date.UTC(2024, 0, 1, 12), end: Date.UTC(2024, 0, 2, 12), change: 5 }],
    });
    // A day of Fiji starts at 12:00 UTC the day before: this one is a Tuesday there, shown with the browser's time zone (UTC)
    const hass = { callWS, config: { time_zone: 'Pacific/Fiji' }, locale: { time_zone: 'local', first_weekday: 'monday' } };
    const { entry } = await folded({ cycle: 'week', statistics: { type: 'change' } }, 7, hass);
    expect(entry.slots?.[1]).toEqual(['Tue', 5]);
  });

  it('folds the times a data_generator gives, and says why with the names of slots', async () => {
    const data_generator = `return [[${T0 + HOUR}, 4], [${T0 + DAY + HOUR}, 6]];`;
    const { entry } = await folded({ cycle: 'day', data_generator, group_by: { func: 'avg', fill: 'null' } }, 2);
    expect(entry.slots?.[1]).toEqual(['01:00', 5]);
    const { entry: named } = await folded({ cycle: 'day', data_generator: "return [['Kitchen', 4]];" }, 2);
    expect(named.slotsError).toBe('series[0].cycle: needs times, and the data_generator gives slot names');
  });

  it('has all its slots, empty, without data or in a window shorter than one', async () => {
    const { entry, hasData } = await folded({ cycle: 'week' }, 7, { callApi: async () => [] });
    expect(hasData).toBe(false);
    expect(values(entry)).toEqual(Array(7).fill(null));
    const { entry: short } = await folded({ cycle: 'year' }, 7, { callApi: async () => [[state(T0, '1')]] }, T0 + DAY);
    expect(values(short)).toEqual(Array(12).fill(null));
  });

  it('starts at the first whole hour of the window', async () => {
    const callApi = async () => [[state(T0, '1'), state(T0 + 1 * HOUR, '5')]];
    const { entry } = await folded({ cycle: 'day' }, 1, { callApi }, T0 + 0.5 * HOUR);
    // 0:30 to 1:00 isn't one; 0:00 is the next day's, held at 5
    expect(entry.slots?.[0]).toEqual(['00:00', 5]);
  });

  it('counts the state a slot starts with in its highest and its lowest, as in its average', async () => {
    // A setpoint: 17 at night, 21 from 6:30 to 22:30
    const history = [0, 1].flatMap((day) => [state(T0 + (day * 24 + 6.5) * HOUR, '21'), state(T0 + (day * 24 + 22.5) * HOUR, '17')]);
    const callApi = async () => [[state(T0 - HOUR, '17'), ...history]];
    const of = async (func: string) => values((await folded({ cycle: { length: 'day', func } }, 2, { callApi })).entry) as number[];
    const [highest, lowest] = [await of('max'), await of('min')];
    expect([highest[22], highest[12], highest[23]]).toEqual([21, 21, 17]);
    expect([lowest[6], lowest[12], lowest[5]]).toEqual([17, 21, 17]);
  });

  it('gives the highest of the values that start with a slot: the one before is not in it', async () => {
    const data_generator = `return Array.from({ length: 24 }, (_, i) => [${T0} + i * ${HOUR}, 24 - i]);`;
    const { entry } = await folded({ cycle: { length: 'day', func: 'max' }, data_generator }, 1);
    expect(values(entry)).toEqual(Array.from({ length: 24 }, (_, i) => 24 - i));
  });

  it('counts the same days in all its slots of less than an hour, on a line too: no hours before the 5 minutes kept', async () => {
    const asked: string[] = [];
    // Home Assistant only has the last day of the 5 minute ones
    const callWS = async ({ period }: { period: string }) => {
      asked.push(period);
      const [length, first, mean] = period === 'hour' ? [HOUR, T0, 10] : [HOUR / 12, T0 + DAY, 40];
      const rows = Array.from({ length: (T0 + 2 * DAY - first) / length }, (_, i) => ({ start: first + i * length, end: first + (i + 1) * length, mean }));
      return { 'sensor.test': rows };
    };
    const { entry } = await folded({ type: 'line', cycle: 'day', group_by: { duration: '15min' }, statistics: { type: 'mean' } }, 2, { callWS });
    expect(asked).toEqual(['5minute']);
    expect(values(entry)?.slice(0, 5)).toEqual([40, 40, 40, 40, 40]);
  });

  it('keeps its statistics in the slot they start in, whatever their align', async () => {
    const { callWS } = statistics(DAY, [1, 2, 3, 4, 5, 6, 7]);
    const { entry } = await folded({ cycle: 'week', statistics: { type: 'change', align: 'end' } }, 7, { callWS });
    expect(values(entry)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  describe('in a window that ends later', () => {
    // The second day at 12:30, in a window up to its end
    beforeEach(() => vi.useFakeTimers({ now: T0 + DAY + 12.5 * HOUR, toFake: ['Date'] }));
    afterEach(() => vi.useRealTimers());

    it('leaves the hour not over yet out of the average, and those to come empty', async () => {
      const callApi = async () => [[state(T0, '10'), state(T0 + DAY + 12 * HOUR, '100')]];
      const { entry } = await folded({ cycle: 'day' }, 2, { callApi });
      expect(values(entry)?.slice(11, 14)).toEqual([10, 10, 10]);
      const { entry: all } = await folded({ cycle: { length: 'day', include_current: true } }, 2, { callApi });
      expect(values(all)?.slice(11, 14)).toEqual([10, 55, 10]);
    });

    it('counts all the values its code gives, also those to come', async () => {
      const data_generator = `return [0, 1].flatMap((day) => Array.from({ length: 24 }, (_, i) => [${T0} + (day * 24 + i) * ${HOUR}, day * 10]));`;
      const { entry } = await folded({ cycle: 'day', data_generator }, 2);
      expect(values(entry)).toEqual(Array(24).fill(5));
    });
  });
});

describe('GraphEntry rows of a heatmap', () => {
  const DAY = 24 * HOUR;
  const heatmap = async (extra: Record<string, unknown>, days: number, hass: Record<string, unknown> = {}) => {
    const serie = { entity: 'sensor.test', ...extra } as any;
    fillSeries(serie, 0, 'heatmap', `${days}d`);
    const entry = new GraphEntry(0, days * DAY, false, serie, undefined);
    entry.namesSlots = true;
    entry.givesRows = true;
    entry.cycleFormat = () => ({ lang: 'en', hour12: false });
    entry.hass = {
      states: { 'sensor.test': { entity_id: 'sensor.test', state: '1', attributes: {}, last_updated: '2024', last_changed: '2024' } },
      config: { time_zone: 'UTC' },
      locale: { time_zone: 'server', first_weekday: 'monday' },
      ...hass,
    } as any;
    const update = () => entry._updateHistory(new Date(T0), new Date(T0 + days * DAY));
    return { entry, hasData: await update(), update };
  };
  const days = (count: number) => async () => ({
    'sensor.test': Array.from({ length: count }, (_, i) => ({ start: T0 + i * DAY, end: T0 + (i + 1) * DAY, change: i + 1 })),
  });

  it('splits its cycle into rows, its slots their cells', async () => {
    const { entry, hasData } = await heatmap({ cycle: 'week', rows: 'week', statistics: { type: 'change' } }, 14, { callWS: days(9) });
    expect(hasData).toBe(true);
    expect(entry.grid?.map(({ name }) => name)).toEqual(['Jan 1', 'Jan 8']);
    expect(entry.grid?.[1].slots.slice(0, 3)).toEqual([['Mon', 8], ['Tue', 9], ['Wed', null]]);
    // All its values, for its thresholds, and no value of its own
    expect(entry.slots).toHaveLength(14);
    expect(entry.lastState).toBeNull();
  });

  it('has the days of the window in the statistics of a Home Assistant further east', async () => {
    // Midnight in the browser (UTC) is 1:00 in Paris, where these days start
    const callWS = async () => ({
      'sensor.test': Array.from({ length: 14 }, (_, i) => ({ start: T0 - HOUR + i * DAY, end: T0 - HOUR + (i + 1) * DAY, change: i + 1 })),
    });
    const east = { callWS, config: { time_zone: 'Europe/Paris' }, locale: { time_zone: 'local', first_weekday: 'monday' } };
    const { entry } = await heatmap({ cycle: 'week', rows: 'week', statistics: { type: 'change' } }, 14, east);
    expect(entry.grid?.map(({ name, slots }) => [name, slots.map(([, value]) => value)])).toEqual([
      ['Jan 1', [1, 2, 3, 4, 5, 6, 7]],
      ['Jan 8', [8, 9, 10, 11, 12, 13, 14]],
    ]);
  });

  it('has its rows without data too, and none without a cycle', async () => {
    const { entry, hasData } = await heatmap({ cycle: 'week', rows: 'week', statistics: { type: 'change' } }, 14, { callWS: days(0) });
    expect(hasData).toBe(false);
    expect(entry.grid?.map(({ slots }) => slots.length)).toEqual([7, 7]);
    const { entry: week } = await heatmap({ cycle: 'week', statistics: { type: 'change' } }, 14, { callWS: days(9) });
    expect(week.grid).toBeUndefined();
    expect(week.slots).toHaveLength(7);
  });

  it('takes the rows and columns its data_generator gives, kept when a later run fails', async () => {
    const code = `if (entity.state === 'fails') throw new Error('down');
      return entity.state === 'none' ? [] : [['Kitchen', 'Door', '80'], ['Hall', 'Door', 'on']];`;
    const { entry, hasData, update } = await heatmap({ data_generator: code }, 1);
    expect(hasData).toBe(true);
    const rows = [{ name: 'Kitchen', slots: [['Door', 80]] }, { name: 'Hall', slots: [['Door', 1]] }];
    expect(entry.grid).toEqual(rows);
    const state = (value: string) => (entry.hass = { states: { 'sensor.test': { state: value, attributes: {}, last_updated: '2025' } } } as any);
    state('fails');
    await expect(update()).rejects.toThrow('down');
    expect(entry.grid).toEqual(rows);
    state('none');
    await update();
    expect([entry.grid, entry.slots]).toEqual([[], []]);
  });

  it('says when its code gives neither rows, columns nor times of a cycle', async () => {
    const { entry } = await heatmap({ data_generator: 'return [[start, 5]];' }, 1);
    expect(entry.slotsError).toBe('series[0].data_generator: on a heatmap, gives [column, value] or [row, column, value] with names as text, or the times of a cycle');
    const { entry: named } = await heatmap({ data_generator: "return [['Door', 5]];" }, 1);
    expect([named.slotsError, named.slots, named.grid]).toEqual([undefined, [['Door', 5]], undefined]);
    const { entry: both } = await heatmap({ data_generator: "return [['Hall', 'Door', 5], ['Door', 5]];" }, 1);
    expect(both.slotsError).toBe('series[0].data_generator: gives both [row, column, value] and other points');
  });
});

describe('GraphEntry points of an xy chart', () => {
  const DAY = 24 * HOUR;
  const point = async (extra: Record<string, unknown>, days: number, hass: Record<string, unknown> = {}, from = T0) => {
    const serie = { entity: 'sensor.test', x: 'sensor.other', ...extra } as any;
    fillXY(serie);
    fillSeries(serie, 0, 'xy', `${days}d`);
    const entry = new GraphEntry(0, days * DAY, false, serie, undefined);
    entry.givesPairs = !!extra.data_generator && extra.x === null;
    entry.hass = {
      states: { 'sensor.test': { entity_id: 'sensor.test', state: '1', attributes: {}, last_updated: '2024', last_changed: '2024' } },
      config: { time_zone: 'UTC' },
      locale: { time_zone: 'server', first_weekday: 'monday' },
      ...hass,
    } as any;
    const hasData = await entry._updateHistory(new Date(from), new Date(from + days * DAY));
    return { entry, hasData };
  };

  it('has a value for each whole day of its statistics, on the calendar', async () => {
    const asked: string[] = [];
    const callWS = async ({ period }: { period: string }) => {
      asked.push(period);
      return { 'sensor.test': [1, 2, 3, 4].map((change, i) => ({ start: T0 + i * DAY, end: T0 + (i + 1) * DAY, change })) };
    };
    // From the first day at 9:00: the second is the first whole one
    const { entry, hasData } = await point({ statistics: { type: 'change' }, group_by: { duration: '1d' } }, 3, { callWS }, T0 + 9 * HOUR);
    expect([asked, hasData]).toEqual([['day'], true]);
    expect(entry.history).toEqual([[T0 + DAY, 2], [T0 + 2 * DAY, 3]]);
    expect(entry.lastState).toBe(3);
  });

  it('leaves out the hour not over yet', async () => {
    vi.useFakeTimers({ now: T0 + 2.5 * HOUR, toFake: ['Date'] });
    try {
      const at = new Date(T0 - HOUR).toISOString();
      const callApi = async () => [[{ entity_id: 'sensor.test', state: '7', last_updated: at, last_changed: at }]];
      const { entry } = await point({}, 1, { callApi });
      expect(entry.history).toEqual([[T0, 7], [T0 + HOUR, 7]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the pairs its data_generator gives as they are, no times', async () => {
    const { entry, hasData } = await point({ x: null, data_generator: "return [[16.13, 1.2], ['18.75', '0.2'], { x: -3, y: 4 }, [5, null]];" }, 1);
    expect(hasData).toBe(true);
    expect(entry.history).toEqual([[16.13, 1.2], [18.75, 0.2], [-3, 4]]);
    expect((await point({ x: null, data_generator: 'return [];' }, 1)).hasData).toBe(false);
  });

  it('reads the times of a data_generator of a series with an x', async () => {
    const { entry } = await point({ data_generator: `return [[${T0}, 1], [${T0 + HOUR}, 5]];`, group_by: { func: 'avg', fill: 'null' } }, 1);
    expect(entry.history).toEqual([[T0, 1], [T0 + HOUR, 5]]);
  });
});

describe('GraphEntry data_generator object points', () => {
  // #1241: {x, y, fillColor} is ApexCharts' format for per-point options
  it('turns {x, y, ...} points into [timestamp, value, options]', async () => {
    const entry = makeEntry(
      {},
      { data_generator: `return [{ x: new Date(${T0}), y: 1, fillColor: '#f00' }, { x: ${T0 + HOUR} }, [${T0 + 2 * HOUR}, 3]];` },
    );
    const { data } = await entry._generateData(new Date(T0), new Date(T0 + 2 * HOUR));
    expect(data).toEqual([
      [T0, 1, { fillColor: '#f00' }],
      [T0 + HOUR, null, {}],
      [T0 + 2 * HOUR, 3],
    ]);
  });
});

describe('GraphEntry timeline states', () => {
  function timelineEntry(extra: Record<string, unknown> = {}, history: unknown[] = []) {
    const entry = makeEntry({ func: 'raw' }, { timeline: true, ...extra });
    const calls: string[] = [];
    entry.hass = {
      states: { 'sensor.test': { state: 'on', attributes: {}, last_updated: '', last_changed: '' } },
      config: { time_zone: 'UTC' },
      locale: {},
      callApi: async (_method: string, url: string) => {
        calls.push(url);
        return [history];
      },
    };
    return { entry, calls };
  }

  const iso = (t: number) => new Date(t).toISOString();

  it('keeps the states as strings, at their last change', async () => {
    const { entry } = timelineEntry({}, [
      { state: 'off', last_changed: iso(T0), last_updated: iso(T0 + 1) },
      { state: 'on', last_changed: iso(T0 + HOUR), last_updated: iso(T0 + HOUR + 1) },
      { state: 'unavailable', last_changed: iso(T0 + 2 * HOUR), last_updated: iso(T0 + 2 * HOUR) },
    ]);
    expect(await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).toBe(true);
    expect(entry.states).toEqual([
      [T0, 'off'],
      [T0 + HOUR, 'on'],
      [T0 + 2 * HOUR, 'unavailable'],
    ]);
    // The numeric history is not used by timeline series
    expect(entry.history).toEqual([]);
  });

  it('fetches the raw history of the displayed range, with the initial state', async () => {
    const { entry, calls } = timelineEntry({}, [{ state: 'off', last_changed: iso(T0), last_updated: iso(T0) }]);
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain(`history/period/${iso(T0)}?`);
    expect(calls[0]).toContain(`&end_time=${iso(T0 + 4 * HOUR)}`);
    expect(calls[0]).not.toContain('skip_initial_state');
  });

  it('reads the attribute at its last update, null when it is missing', async () => {
    const { entry } = timelineEntry({ attribute: 'hvac_action' }, [
      { state: 'heat', attributes: { hvac_action: 'idle' }, last_changed: iso(T0), last_updated: iso(T0) },
      { state: 'heat', attributes: { hvac_action: 'heating' }, last_changed: iso(T0), last_updated: iso(T0 + HOUR) },
      { state: 'heat', attributes: {}, last_changed: iso(T0), last_updated: iso(T0 + 2 * HOUR) },
    ]);
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.states).toEqual([
      [T0, 'idle'],
      [T0 + HOUR, 'heating'],
      [T0 + 2 * HOUR, null],
    ]);
  });

  it('applies the transform, which may return any value or null', async () => {
    const { entry } = timelineEntry({ transform: "return x === 'on' ? 'off' : x === 'off' ? 'on' : null;" }, [
      { state: 'on', last_changed: iso(T0), last_updated: iso(T0) },
      { state: 'off', last_changed: iso(T0 + HOUR), last_updated: iso(T0 + HOUR) },
      { state: 'unavailable', last_changed: iso(T0 + 2 * HOUR), last_updated: iso(T0 + 2 * HOUR) },
    ]);
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.states).toEqual([
      [T0, 'off'],
      [T0 + HOUR, 'on'],
      [T0 + 2 * HOUR, null],
    ]);
  });

  it('is false and empty without history', async () => {
    const { entry } = timelineEntry({}, []);
    expect(await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).toBe(false);
    expect(entry.states).toEqual([]);
  });

  describe('with a data_generator', () => {
    const generated = async (code: string) => {
      const { entry, calls } = timelineEntry({ data_generator: code });
      const hasData = await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
      expect(calls).toEqual([]);
      return { hasData, states: entry.states };
    };

    it('takes its states as text, in order, without reading the history', async () => {
      const code = `const t = start.getTime();
        return [[t + 7200000, null], [new Date(t), entity.state], { x: t + 3600000, y: 2, fillColor: 'red' }];`;
      expect(await generated(code)).toEqual({
        hasData: true,
        states: [
          [T0, 'on'],
          [T0 + HOUR, '2'],
          [T0 + 2 * HOUR, null],
        ],
      });
    });

    it('is empty when it returns nothing', async () => {
      expect(await generated('return undefined;')).toEqual({ hasData: false, states: [] });
      expect(await generated('return [];')).toEqual({ hasData: false, states: [] });
    });

    it.each(["return 'on';", "return ['on'];", "return [[undefined, 'on']];"])('refuses %s', async (code) => {
      await expect(generated(code)).rejects.toThrow('data_generator of a timeline series must return [timestamp, state] points');
    });
  });
});

describe('GraphEntry statistics with missing periods', () => {
  // Hourly statistics [hour, mean, min, max] from T0: HA writes no row for an hour without a valid state
  function gapEntry(
    rows: [number, number, number, number][],
    extra: Record<string, unknown> = {},
    groupBy: Record<string, unknown> = { func: 'raw' },
  ) {
    const entry = makeEntry(
      groupBy,
      { statistics: { type: 'mean', period: 'hour', align: 'start' }, ...extra },
    );
    entry.hass = {
      states: { 'sensor.test': { state: '1', attributes: {}, last_updated: '', last_changed: '' } },
      config: { time_zone: 'UTC' },
      locale: {},
      callWS: async () => ({
        'sensor.test': rows.map(([hour, mean, min, max]) => ({
          statistic_id: 'sensor.test',
          start: T0 + hour * HOUR,
          end: T0 + (hour + 1) * HOUR,
          last_reset: null,
          mean,
          min,
          max,
          sum: null,
          state: null,
          change: null,
        })),
      }),
    };
    return entry;
  }
  const rows: [number, number, number, number][] = [
    [0, 15, 10, 20],
    [1, 18, 12, 25],
    [4, 20, 16, 24],
  ];

  it('is a gap where a period has no statistics, like unavailable states in the history', async () => {
    const entry = gapEntry(rows);
    await entry._updateHistory(new Date(T0), new Date(T0 + 6 * HOUR));
    expect(entry.history).toEqual([
      [T0, 15],
      [T0 + HOUR, 18],
      [T0 + 2 * HOUR, null],
      [T0 + 3 * HOUR, null],
      [T0 + 4 * HOUR, 20],
    ]);
  });

  it('follows fill_raw', async () => {
    const entry = gapEntry(rows, { fill_raw: 'last' });
    await entry._updateHistory(new Date(T0), new Date(T0 + 6 * HOUR));
    expect(entry.history).toEqual([
      [T0, 15],
      [T0 + HOUR, 18],
      [T0 + 2 * HOUR, 18],
      [T0 + 3 * HOUR, 18],
      [T0 + 4 * HOUR, 20],
    ]);
  });

  // Every missing period is missing alike: fill gives the same value to all of them
  it.each([
    ['last', null],
    ['zero', 0],
    ['null', null],
  ])('fills every missing period with group_by fill: %s', async (fill, value) => {
    const entry = gapEntry(rows, {}, { func: 'avg', fill });
    await entry._updateHistory(new Date(T0), new Date(T0 + 5 * HOUR));
    expect(entry.history.slice(0, 5)).toEqual([
      [T0, 15],
      [T0 + HOUR, 18],
      [T0 + 2 * HOUR, value],
      [T0 + 3 * HOUR, value],
      [T0 + 4 * HOUR, 20],
    ]);
  });

  it('counts missing months by the calendar', async () => {
    const month = (m: number, mean: number) => ({
      statistic_id: 'sensor.test',
      start: Date.UTC(2024, m, 1),
      end: Date.UTC(2024, m + 1, 1),
      last_reset: null,
      mean,
      min: mean,
      max: mean,
      sum: null,
      state: null,
      change: null,
    });
    const entry = makeEntry({ func: 'raw' }, { statistics: { type: 'mean', period: 'month', align: 'start' } });
    entry.hass = {
      states: { 'sensor.test': { state: '1', attributes: {}, last_updated: '', last_changed: '' } },
      config: { time_zone: 'UTC' },
      locale: {},
      callWS: async () => ({ 'sensor.test': [month(0, 1), month(3, 4)] }),
    };
    await entry._updateHistory(new Date(Date.UTC(2024, 0, 1)), new Date(Date.UTC(2024, 4, 1)));
    expect(entry.history).toEqual([
      [Date.UTC(2024, 0, 1), 1],
      [Date.UTC(2024, 1, 1), null],
      [Date.UTC(2024, 2, 1), null],
      [Date.UTC(2024, 3, 1), 4],
    ]);
  });

  // HA rounds start_time down to its period: a millisecond earlier would fetch the whole previous month. A line asks
  // for it on purpose, to enter the chart from it.
  it('asks columns for statistics from the start of the chart, not before', async () => {
    const calls: Record<string, unknown>[] = [];
    const entry = makeEntry({ func: 'raw' }, { type: 'column', statistics: { type: 'change', period: 'month' } });
    entry.hass = {
      states: { 'sensor.test': { state: '1', attributes: {}, last_updated: '', last_changed: '' } },
      config: { time_zone: 'UTC' },
      locale: {},
      callWS: async (msg: Record<string, unknown>) => {
        calls.push(msg);
        return {};
      },
    };
    await entry._updateHistory(new Date(Date.UTC(2026, 0, 1)), new Date(Date.UTC(2027, 0, 1)));
    expect(calls[0].start_time).toBe(new Date(Date.UTC(2026, 0, 1)).toISOString());
  });

  it('breaks the rangeArea band too', async () => {
    const entry = gapEntry(rows, { type: 'rangeArea' });
    await entry._updateHistory(new Date(T0), new Date(T0 + 6 * HOUR));
    expect(entry.range).toEqual([
      [T0, [10, 20]],
      [T0 + HOUR, [12, 25]],
      [T0 + 2 * HOUR, [null, null]],
      [T0 + 3 * HOUR, [null, null]],
      [T0 + 4 * HOUR, [16, 24]],
    ]);
  });
});

describe('GraphEntry rangeArea from statistics', () => {
  // One hourly statistic per [mean, min, max], starting at T0
  function rangeEntry(rows: [number | null, number | null, number | null][], extra: Record<string, unknown> = {}) {
    const { group_by: groupBy, ...rest } = extra;
    const entry = makeEntry(
      { func: 'raw', ...(groupBy as Record<string, unknown>) },
      { type: 'rangeArea', statistics: { type: 'mean', period: 'hour', align: 'start' }, ...rest },
    );
    entry.hass = {
      states: { 'sensor.test': { state: '1', attributes: {}, last_updated: '', last_changed: '' } },
      config: { time_zone: 'UTC' },
      locale: {},
      callWS: async () => ({
        'sensor.test': rows.map(([mean, min, max], i) => ({
          statistic_id: 'sensor.test',
          start: T0 + i * HOUR,
          end: T0 + (i + 1) * HOUR,
          last_reset: null,
          mean,
          min,
          max,
          sum: null,
          state: null,
          change: null,
        })),
      }),
    };
    return entry;
  }

  it('gives each period a band from its min to its max', async () => {
    const entry = rangeEntry([
      [15, 10, 20],
      [18, 12, 25],
    ]);
    expect(await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).toBe(true);
    expect(entry.range).toEqual([
      [T0, [10, 20]],
      [T0 + HOUR, [12, 25]],
    ]);
  });

  it('keeps statistics.type as the value of the series, for the header, legend and extremas', async () => {
    const entry = rangeEntry([
      [15, 10, 20],
      [18, 12, 25],
    ]);
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.history).toEqual([
      [T0, 15],
      [T0 + HOUR, 18],
    ]);
    expect(entry.lastState).toBe(18);
  });

  it('has no band for other series', async () => {
    const entry = rangeEntry([[15, 10, 20]], { type: 'line' });
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.range).toEqual([]);
  });

  it('applies the transform to both edges', async () => {
    const entry = rangeEntry([[15, 10, 20]], { transform: 'return x * 2;' });
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.range).toEqual([[T0, [20, 40]]]);
    expect(entry.history).toEqual([[T0, 30]]);
  });

  it('fills each edge with its own last value', async () => {
    const entry = rangeEntry(
      [
        [15, 10, 20],
        [null, null, null],
      ],
      { fill_raw: 'last' },
    );
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.range).toEqual([
      [T0, [10, 20]],
      [T0 + HOUR, [10, 20]],
    ]);
  });

  it('is a gap where the statistics have no min or max', async () => {
    const entry = rangeEntry([
      [15, 10, 20],
      [null, null, null],
      [18, 12, 25],
    ]);
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.range).toEqual([
      [T0, [10, 20]],
      [T0 + HOUR, [null, null]],
      [T0 + 2 * HOUR, [12, 25]],
    ]);
  });

  it('with group_by, a bucket spans from its lowest min to its highest max', async () => {
    const entry = rangeEntry(
      [
        [15, 10, 20],
        [18, 12, 25],
        [14, 8, 19],
        [16, 11, 22],
      ],
      { group_by: { func: 'avg', duration: '2h', fill: 'null' } },
    );
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    const range = entry.range as [number, [number | null, number | null]][];
    expect(range.find(([x]) => x === T0)).toEqual([T0, [10, 25]]);
    expect(range.find(([x]) => x === T0 + 2 * HOUR)).toEqual([T0 + 2 * HOUR, [8, 22]]);
    // The value of the series is still group_by.func over statistics.type
    expect(entry.history.find(([x]: [number]) => x === T0)).toEqual([T0, 16.5]);
    // Both are bucketed alike
    expect(range.map(([x]) => x)).toEqual(entry.history.map(([x]: [number]) => x));
  });

  it('has its extremas on the band: the lowest low and the highest high', async () => {
    const entry = rangeEntry([
      [15, 10, 20],
      [18, 12, 25],
      [14, 3, 19],
    ]);
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0)).toEqual({
      min: [T0 + 2 * HOUR, 3],
      max: [T0 + HOUR, 25],
    });
    expect(entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 60)).toEqual({
      min: [T0 + 2 * HOUR - 60, 3],
      max: [T0 + HOUR - 60, 25],
    });
  });

  it('scales the y axis to the band, not to the value of the series', async () => {
    const entry = rangeEntry([
      [15, 10, 20],
      [18, 12, 25],
      [14, 3, 19],
    ]);
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.minMaxWithTimestampForYAxis(T0, T0 + 4 * HOUR)).toEqual({
      min: [T0 + 2 * HOUR, 3],
      max: [T0 + HOUR, 25],
    });
    // Only the part shown counts, with the points before and after it
    expect(entry.minMaxWithTimestampForYAxis(T0 + HOUR + 1, T0 + HOUR + 2)).toEqual({
      min: [T0 + 2 * HOUR, 3],
      max: [T0 + HOUR, 25],
    });
  });
});

describe('GraphEntry rangeArea from a data_generator', () => {
  function generatedEntry(points: unknown[], groupBy: Record<string, unknown> = {}) {
    const entry = makeEntry(
      { func: 'raw', ...groupBy },
      { type: 'rangeArea', data_generator: `return ${JSON.stringify(points)};` },
    );
    entry.hass = {
      states: { 'sensor.test': { state: '1', attributes: {}, last_updated: '', last_changed: '' } },
      config: { time_zone: 'UTC' },
      locale: {},
    };
    return entry;
  }

  it('draws the band the generator returns, its third element being the value of the series', async () => {
    const entry = generatedEntry([
      [T0, [10, 20], 15],
      [T0 + HOUR, [12, 25], 18],
    ]);
    expect(await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).toBe(true);
    expect(entry.range).toEqual([
      [T0, [10, 20]],
      [T0 + HOUR, [12, 25]],
    ]);
    expect(entry.lastState).toBe(18);
    expect(entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0)).toEqual({ min: [T0, 10], max: [T0 + HOUR, 25] });
  });

  it('with group_by, a bucket spans from its lowest low to its highest high', async () => {
    const entry = generatedEntry(
      [
        [T0, [10, 20], 15],
        [T0 + HOUR, [12, 25], 18],
      ],
      { func: 'avg', duration: '2h', fill: 'null' },
    );
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    const range = entry.range as [number, [number | null, number | null]][];
    expect(range.find(([x]) => x === T0)).toEqual([T0, [10, 25]]);
    expect(entry.history.find(([x]: [number]) => x === T0)).toEqual([T0, 16.5]);
  });

  it('throws when the generator does not return a band', async () => {
    const entry = generatedEntry([[T0, 15]]);
    await expect(entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).rejects.toThrow(
      'data_generator of a rangeArea series must return',
    );
  });
});

describe('GraphEntry.nowValue', () => {
  const withHistory = (data: EntityCachePoints) => {
    const entry = makeEntry({ func: 'raw' });
    entry._computedHistory = data;
    return entry;
  };
  const points: EntityCachePoints = [
    [T0, 1],
    [T0 + HOUR, 2],
    [T0 + 2 * HOUR, 3],
  ];

  it('before now: the value of the last point before now, with points after it', () => {
    expect(withHistory(points).nowValue(T0 + 1.5 * HOUR, true)).toBe(2);
  });

  it('before now: the last value when every point is before now (statistics, a past window)', () => {
    expect(withHistory(points).nowValue(T0 + 5 * HOUR, true)).toBe(3);
  });

  it('before now: the value of a point exactly at now', () => {
    expect(withHistory(points).nowValue(T0 + HOUR, true)).toBe(2);
  });

  it('before now: null when every point is after now', () => {
    expect(withHistory(points).nowValue(T0 - HOUR, true)).toBeNull();
  });

  it('after now: the first point after now, null when there is none', () => {
    expect(withHistory(points).nowValue(T0 + 1.5 * HOUR, false)).toBe(3);
    expect(withHistory(points).nowValue(T0 + 5 * HOUR, false)).toBeNull();
  });
});

// From the cache, a raw series keeps its last changes before the start of the chart: the line enters the chart
// with the state in effect then, and so do its extremas (#1234)
describe('GraphEntry extremas with the state in effect at the start', () => {
  const cached: EntityCachePoints = [
    [T0 - 3 * HOUR, 29],
    [T0 + 2 * HOUR, 28.5],
    [T0 + 3 * HOUR, 26],
  ];

  it('count it, at the start, for a raw series', () => {
    const entry = makeEntry({ func: 'raw' });
    entry._computedHistory = cached;
    expect(entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0)).toEqual({ min: [T0 + 3 * HOUR, 26], max: [T0, 29] });
  });

  it('not for group_by, whose first bucket is on the start', () => {
    const entry = makeEntry({ func: 'avg' });
    entry._computedHistory = cached;
    expect(entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0)).toEqual({
      min: [T0 + 3 * HOUR, 26],
      max: [T0 + 2 * HOUR, 28.5],
    });
  });
  it('not for statistics, whose point before the start only leads the line in', () => {
    const entry = makeEntry({ func: 'raw' }, { statistics: { type: 'mean', period: 'hour' } });
    entry._computedHistory = cached;
    expect(entry.carriesIn).toBe(false);
    expect(entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0)).toEqual({
      min: [T0 + 3 * HOUR, 26],
      max: [T0 + 2 * HOUR, 28.5],
    });
  });

  it('the y axis reaches the first point after the end too, where the line leaves the chart', () => {
    const entry = makeEntry({ func: 'raw' });
    entry._computedHistory = [...cached, [T0 + 5 * HOUR, -50], [T0 + 6 * HOUR, 200]];
    const range = entry.minMaxWithTimestampForYAxis(T0, T0 + 4 * HOUR);
    expect([range.min[1], range.max[1]]).toEqual([-50, 29]);
  });

  it('a band: the y axis reaches the first points of its edges after the end, not those of its value', () => {
    const entry = makeEntry({ func: 'raw' }, { type: 'rangeArea' });
    entry._computedHistory = cached;
    entry._computedLow = [...cached, [T0 + 5 * HOUR, 0]];
    entry._computedHigh = [...cached, [T0 + 5 * HOUR, 90]];
    const range = entry.minMaxWithTimestampForYAxis(T0, T0 + 4 * HOUR);
    expect([range.min[1], range.max[1]]).toEqual([0, 90]);
  });

  it('a raw line that jumps right before the start: the y axis reaches where it enters the chart', () => {
    // A stepline enters at the state before the start, a straight line between it and the first point inside
    const entry = makeEntry({ func: 'raw' });
    entry._computedHistory = [[T0 - 1000, 100], ...cached.slice(1)];
    const range = entry.minMaxWithTimestampForYAxis(T0, T0 + 4 * HOUR);
    expect([range.min[1], range.max[1]]).toEqual([26, 100]);
  });
});

describe('GraphEntry transform', () => {
  const iso = (t: number) => new Date(t).toISOString();
  const states = [1, 2, 3].map((value, i) => ({
    state: `${value}`,
    attributes: { scale: 10 },
    last_changed: iso(T0 + i * HOUR),
    last_updated: iso(T0 + i * HOUR),
  }));

  function transformEntry(transform: string, variables?: Record<string, unknown>) {
    const entry: any = new GraphEntry(
      0,
      24 * HOUR,
      false,
      { entity: 'sensor.test', group_by: { func: 'raw', duration: '1h', fill: 'last' }, transform } as any,
      undefined,
      { variables },
    );
    entry.hass = {
      states: { 'sensor.test': { state: '3', attributes: {}, last_updated: iso(T0), last_changed: iso(T0) } },
      config: { time_zone: 'UTC' },
      locale: {},
      offset: 1,
      callApi: async () => [states],
    };
    return entry;
  }

  it('gets the state, hass and the history entry', async () => {
    const entry = transformEntry('return x * entity.attributes.scale + hass.offset;');
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.history.map((point: [number, number]) => point[1])).toEqual([11, 21, 31]);
  });

  it('gets the variables', async () => {
    const entry = transformEntry('return x * variables.factor;', { factor: '[[[ return 5; ]]]' });
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.history.map((point: [number, number]) => point[1])).toEqual([5, 10, 15]);
  });

  it('is compiled once, not for every point', async () => {
    const spy = vi.spyOn(globalThis, 'Function');
    try {
      const entry = transformEntry('return x * 2;');
      await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
      await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
      expect(entry.history.map((point: [number, number]) => point[1])).toEqual([2, 4, 6]);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('GraphEntry history request', () => {
  const iso = (t: number) => new Date(t).toISOString();

  async function requestOf(extra: Record<string, unknown>): Promise<string> {
    const entry = makeEntry({ func: 'raw' }, extra);
    const calls: string[] = [];
    entry.hass = {
      states: { 'sensor.test': { state: '1', attributes: { a: 1 }, last_updated: iso(T0), last_changed: iso(T0) } },
      config: { time_zone: 'UTC' },
      locale: {},
      callApi: async (_method: string, url: string) => {
        calls.push(url);
        return [[{ state: '1', attributes: { a: 1 }, last_changed: iso(T0), last_updated: iso(T0) }]];
      },
    };
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    return calls[0];
  }
  const lean = /[?&]no_attributes(&|$)/;
  const minimal = /[?&]minimal_response(&|$)/;

  it('starts at the start of the chart: HA stamps the state in effect then with that time', async () => {
    expect(await requestOf({})).toContain(`history/period/${iso(T0)}?`);
  });

  it('leaves the attributes out when it only reads the state', async () => {
    expect(await requestOf({})).toMatch(lean);
  });

  it('the same for a timeline', async () => {
    expect(await requestOf({ timeline: true })).toMatch(lean);
  });

  it('asks for the attributes for an attribute', async () => {
    expect(await requestOf({ attribute: 'a' })).not.toMatch(lean);
  });

  it('asks for the attributes for a transform, which gets the whole entry', async () => {
    expect(await requestOf({ transform: 'return x;' })).not.toMatch(lean);
  });

  it('never asks for a minimal response, which drops the entries repeating the same state', async () => {
    for (const extra of [{}, { timeline: true }, { attribute: 'a' }, { transform: 'return x;' }]) {
      expect(await requestOf(extra)).not.toMatch(minimal);
    }
  });
});

describe('GraphEntry updates that overlap', () => {
  const iso = (t: number) => new Date(t).toISOString();

  // A series whose history requests only answer when the test says so
  function slowEntry() {
    const entry = makeEntry({ func: 'raw' });
    const pending: { url: string; answer: (value: unknown) => void; fail: (error: Error) => void }[] = [];
    entry.hass = {
      states: { 'sensor.test': { state: '1', attributes: {}, last_updated: iso(T0), last_changed: iso(T0) } },
      config: { time_zone: 'UTC' },
      locale: {},
      callApi: (_method: string, url: string) =>
        new Promise((answer, fail) => pending.push({ url, answer, fail })),
    };
    const answer = async (index: number, value: number) => {
      // Let the request be made first
      for (let i = 0; i < 10 && !pending[index]; i++) await Promise.resolve();
      pending[index].answer([[{ state: `${value}`, attributes: {}, last_changed: iso(T0), last_updated: iso(T0) }]]);
    };
    return { entry, pending, answer };
  }
  const flush = () => new Promise((resolve) => setTimeout(resolve));

  it('an update asked for while another runs loads its data after it, instead of being skipped', async () => {
    const { entry, pending, answer } = slowEntry();
    const first = entry._updateHistory(new Date(T0), new Date(T0 + HOUR));
    const second = entry._updateHistory(new Date(T0), new Date(T0 + 2 * HOUR));
    await flush();
    // One request at a time
    expect(pending).toHaveLength(1);
    await answer(0, 1);
    expect(await first).toBe(true);
    await flush();
    expect(pending).toHaveLength(2);
    // The second one with its own dates
    expect(pending[1].url).toContain(`end_time=${iso(T0 + 2 * HOUR)}`);
    await answer(1, 2);
    expect(await second).toBe(true);
    expect(entry.history).toEqual([[T0, 2]]);
  });

  it('a failed update doesn\'t stop the next ones', async () => {
    const { entry, pending, answer } = slowEntry();
    const first = entry._updateHistory(new Date(T0), new Date(T0 + HOUR));
    const second = entry._updateHistory(new Date(T0), new Date(T0 + HOUR));
    await flush();
    pending[0].fail(new Error('connection lost'));
    await expect(first).rejects.toThrow('connection lost');
    await flush();
    await answer(1, 3);
    expect(await second).toBe(true);
    expect(entry.history).toEqual([[T0, 3]]);
  });
});

describe('GraphEntry rangeArea from range', () => {
  const iso = (t: number) => new Date(t).toISOString();
  const entityState = { state: '1', attributes: {}, last_updated: '', last_changed: '' };

  // Each entity's raw history, as [timestamp, state, attributes?]
  function rangeEntry(histories: Record<string, [number, string, Record<string, unknown>?][]>, extra = {}) {
    const entry = makeEntry(
      { func: 'raw' },
      {
        type: 'rangeArea',
        range: { low: { entity: 'sensor.min' }, high: { entity: 'sensor.max' } },
        ...extra,
      },
    );
    const calls: string[] = [];
    entry.hass = {
      states: { 'sensor.test': entityState, 'sensor.min': entityState, 'sensor.max': entityState },
      config: { time_zone: 'UTC' },
      locale: {},
      callApi: async (_method: string, url: string) => {
        calls.push(url);
        const entity = new URL(url, 'http://x').searchParams.get('filter_entity_id') || '';
        return [
          (histories[entity] || []).map(([t, state, attributes]) => ({
            state,
            attributes: attributes || {},
            last_changed: iso(t),
            last_updated: iso(t),
          })),
        ];
      },
    };
    return { entry, calls };
  }

  it('draws the band from the history of each edge, interpolated where only the other one changes', async () => {
    const { entry } = rangeEntry({
      'sensor.test': [[T0, '15']],
      'sensor.min': [
        [T0, '10'],
        [T0 + 2 * HOUR, '14'],
      ],
      'sensor.max': [
        [T0, '20'],
        [T0 + HOUR, '22'],
      ],
    });
    expect(await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).toBe(true);
    expect(entry.range).toEqual([
      [T0, [10, 20]],
      [T0 + HOUR, [12, 22]],
      [T0 + 2 * HOUR, [14, 22]],
    ]);
    expect(entry.history).toEqual([[T0, 15]]);
  });

  it('reads the attributes of the edges', async () => {
    const { entry, calls } = rangeEntry(
      { 'weather.home': [[T0, 'sunny', { templow: 8, temperature: 17 }]] },
      { entity: 'weather.home', range: { low: { attribute: 'templow' }, high: { attribute: 'temperature' } } },
    );
    entry.hass = { ...entry._hass, states: { 'weather.home': entityState } };
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.range).toEqual([[T0, [8, 17]]]);
    expect(calls.filter((url) => url.includes('weather.home') && !url.includes('no_attributes'))).toHaveLength(2);
  });

  it('has no value of its own without an entity: the band still sizes the chart', async () => {
    const { entry, calls } = rangeEntry(
      {
        'sensor.min': [[T0, '10']],
        'sensor.max': [[T0, '20']],
      },
      { entity: 'sensor.min', band_only: true },
    );
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.range).toEqual([[T0, [10, 20]]]);
    expect(entry.history).toEqual([[T0, null]]);
    expect(entry.lastState).toBeNull();
    const minMax = entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0);
    expect([minMax.min[1], minMax.max[1]]).toEqual([10, 20]);
    // Only the edges are fetched
    expect(calls).toHaveLength(2);
  });

  it('is false without any data', async () => {
    const { entry } = rangeEntry({});
    expect(await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).toBe(false);
    expect(entry.range).toEqual([]);
  });

  it('only fetches the edges that are entities, not those that follow another series', async () => {
    const histories = {
      'sensor.test': [[T0, 'on']] as [number, string][],
      'sensor.min': [[T0, '10']] as [number, string][],
    };
    const { entry, calls } = rangeEntry(histories, { range: { low: { entity: 'sensor.min' }, high: 'temperature' } });
    expect(await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).toBe(true);
    expect(calls.map((url) => new URL(url, 'http://x').searchParams.get('filter_entity_id')).sort()).toEqual(['sensor.min', 'sensor.test']);
    // The card makes the band: an edge from the entity's history, the other from the series it follows
    expect(entry.range).toEqual([]);
    expect(entry.edges).toEqual({ low: [[T0, 10]] });
    const both = rangeEntry(histories, { range: { low: 'floor', high: 'temperature' } });
    await both.entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(both.calls).toHaveLength(1);
    expect(both.entry.edges).toEqual({});
  });

  it('spans the series it follows and its entity edges, not its own states', async () => {
    const { entry } = rangeEntry(
      { 'sensor.test': [[T0, 'on']], 'sensor.min': [[T0, '10']] },
      { range: { low: { entity: 'sensor.min' }, high: 'temperature' } },
    );
    const followed = makeEntry({ func: 'raw' });
    followed._computedHistory = [
      [T0, 21],
      [T0 + HOUR, 23],
    ];
    entry.followed = [undefined, followed];
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    const range = (r: any) => [r.min[1], r.max[1]];
    expect(range(entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0))).toEqual([10, 23]);
    expect(range(entry.minMaxWithTimestampForYAxis(T0, T0 + 4 * HOUR))).toEqual([10, 23]);
    entry.followed = [undefined, undefined];
    expect(range(entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0))).toEqual([10, 10]);
    // An inverted series is drawn upside down: so is its range
    followed._config.invert = true;
    entry.followed = [undefined, followed];
    expect(range(entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0))).toEqual([-23, 10]);
    expect(range(entry.minMaxWithTimestampForYAxis(T0, T0 + 4 * HOUR))).toEqual([-23, 10]);
  });
});

describe('GraphEntry candlestick', () => {
  const iso = (t: number) => new Date(t).toISOString();
  const MIN = 60 * 1000;
  const entityState = { state: '1', attributes: {}, last_updated: '', last_changed: '' };

  // A candlestick series over a raw history of [timestamp, state]
  function historyEntry(states: [number, string][], groupBy: Record<string, unknown> = {}, extra = {}) {
    const entry = makeEntry({ func: 'last', duration: '1h', fill: 'null', ...groupBy }, { type: 'candlestick', ...extra });
    entry.hass = {
      states: { 'sensor.test': entityState },
      config: { time_zone: 'UTC' },
      locale: {},
      callApi: async () => [
        states.map(([t, state]) => ({ state, attributes: {}, last_changed: iso(t), last_updated: iso(t) })),
      ],
    };
    return entry;
  }

  const candleAt = (entry: any, x: number) => (entry.candles as [number, unknown][]).find(([t]) => t === x);

  it('makes a candle of each bucket: its first, highest, lowest and last state', async () => {
    const entry = historyEntry([
      [T0 + 5 * MIN, '10'],
      [T0 + 20 * MIN, '20'],
      [T0 + 40 * MIN, '8'],
      [T0 + 50 * MIN, '14'],
      [T0 + HOUR + 10 * MIN, '15'],
      [T0 + HOUR + 30 * MIN, '12'],
    ]);
    expect(await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).toBe(true);
    expect(candleAt(entry, T0)).toEqual([T0, [10, 20, 8, 14]]);
    expect(candleAt(entry, T0 + HOUR)).toEqual([T0 + HOUR, [15, 15, 12, 12]]);
    // The value of the series is the close: header and legend show the last one
    expect(entry.history.find(([x]: [number]) => x === T0)).toEqual([T0, 14]);
    expect(entry.lastState).toBe(12);
    expect(entry.candles.map(([x]: [number]) => x)).toEqual(entry.history.map(([x]: [number]) => x));
  });

  it('opens a bucket on the state it holds with start_with_last', async () => {
    const entry = historyEntry(
      [
        [T0 + 50 * MIN, '14'],
        [T0 + HOUR + 10 * MIN, '15'],
      ],
      { start_with_last: true },
    );
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(candleAt(entry, T0 + HOUR)).toEqual([T0 + HOUR, [14, 15, 14, 15]]);
  });

  it('fills an empty bucket like any series: a flat candle at the last close with fill: last', async () => {
    const entry = historyEntry(
      [
        [T0 + 10 * MIN, '10'],
        [T0 + 50 * MIN, '14'],
        [T0 + 2 * HOUR + 10 * MIN, '15'],
      ],
      { fill: 'last' },
    );
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(candleAt(entry, T0 + HOUR)).toEqual([T0 + HOUR, [14, 14, 14, 14]]);
  });

  it('has its extremas on the candles: the lowest low and the highest high', async () => {
    const entry = historyEntry([
      [T0 + 5 * MIN, '10'],
      [T0 + 20 * MIN, '20'],
      [T0 + 40 * MIN, '8'],
      [T0 + 50 * MIN, '14'],
      [T0 + HOUR + 10 * MIN, '12'],
    ]);
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.minMaxWithTimestamp(T0, T0 + 4 * HOUR, 0)).toEqual({ min: [T0, 8], max: [T0, 20] });
  });

  it('has no candles for other series', async () => {
    const entry = historyEntry([[T0 + 5 * MIN, '10']], {}, { type: 'line' });
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(entry.candles).toEqual([]);
  });

  // Hourly statistics as [mean, min, max], grouped in 2h candles
  function statisticsEntry(rows: [number | null, number | null, number | null][]) {
    const entry = makeEntry(
      { func: 'last', duration: '2h', fill: 'null' },
      { type: 'candlestick', statistics: { type: 'mean', period: 'hour', align: 'start' } },
    );
    entry.hass = {
      states: { 'sensor.test': entityState },
      config: { time_zone: 'UTC' },
      locale: {},
      callWS: async () => ({
        'sensor.test': rows.map(([mean, min, max], i) => ({
          statistic_id: 'sensor.test',
          start: T0 + i * HOUR,
          end: T0 + (i + 1) * HOUR,
          last_reset: null,
          mean,
          min,
          max,
          sum: null,
          state: null,
          change: null,
        })),
      }),
    };
    return entry;
  }

  it('from statistics, opens and closes on the first and last mean, from the lowest min to the highest max', async () => {
    const entry = statisticsEntry([
      [15, 10, 20],
      [18, 12, 25],
      [14, 8, 19],
      [16, 11, 22],
    ]);
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(candleAt(entry, T0)).toEqual([T0, [15, 25, 10, 18]]);
    expect(candleAt(entry, T0 + 2 * HOUR)).toEqual([T0 + 2 * HOUR, [14, 22, 8, 16]]);
    expect(entry.lastState).toBe(16);
  });

  function generatedEntry(points: unknown[], groupBy: Record<string, unknown> = {}) {
    const entry = makeEntry(
      { func: 'raw', ...groupBy },
      { type: 'candlestick', data_generator: `return ${JSON.stringify(points)};` },
    );
    entry.hass = { states: { 'sensor.test': entityState }, config: { time_zone: 'UTC' }, locale: {} };
    return entry;
  }

  it('draws the candles a data_generator returns, the close being the value of the series', async () => {
    const entry = generatedEntry([
      [T0, [10, 20, 8, 14]],
      [T0 + HOUR, [14, 18, 9, 11]],
    ]);
    expect(await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).toBe(true);
    expect(entry.candles).toEqual([
      [T0, [10, 20, 8, 14]],
      [T0 + HOUR, [14, 18, 9, 11]],
    ]);
    expect(entry.lastState).toBe(11);
  });

  it('groups generated candles with group_by', async () => {
    const entry = generatedEntry(
      [
        [T0, [10, 20, 8, 14]],
        [T0 + HOUR, [14, 18, 6, 11]],
      ],
      { func: 'last', duration: '2h', fill: 'null' },
    );
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(candleAt(entry, T0)).toEqual([T0, [10, 20, 6, 11]]);
  });

  it('throws when the generator does not return candles', async () => {
    const entry = generatedEntry([[T0, [10, 20]]]);
    await expect(entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR))).rejects.toThrow(
      'data_generator of a candlestick series must return',
    );
  });
});

describe('GraphEntry group_by fill on a sensor that goes unavailable', () => {
  // 15 during hour 0, unavailable during hours 1 to 3, 20 from hour 4: hours 2, 3 and 5 have no state change
  const iso = (t: number) => new Date(t).toISOString();
  const states: [number, string][] = [
    [T0 + 0.5 * HOUR, '15'],
    [T0 + HOUR, 'unavailable'],
    [T0 + 4 * HOUR, '20'],
  ];
  async function grouped(fill: string, data = states, func = 'avg') {
    const entry = makeEntry({ func, fill });
    entry.hass = {
      states: { 'sensor.test': { state: '20', attributes: {}, last_updated: iso(T0), last_changed: iso(T0) } },
      config: { time_zone: 'UTC' },
      locale: {},
      callApi: async () => [
        data.map(([t, state]) => ({ state, attributes: {}, last_changed: iso(t), last_updated: iso(t) })),
      ],
    };
    await entry._updateHistory(new Date(T0), new Date(T0 + 6 * HOUR));
    return entry.history;
  }

  it('last: carries the last state, so the sensor stays a gap while unavailable', async () => {
    expect(await grouped('last')).toEqual([
      [T0, 15],
      [T0 + HOUR, null],
      [T0 + 2 * HOUR, null],
      [T0 + 3 * HOUR, null],
      [T0 + 4 * HOUR, 20],
      [T0 + 5 * HOUR, 20],
    ]);
  });

  it('zero: 0 wherever there is no value, the hour it goes unavailable included', async () => {
    expect(await grouped('zero')).toEqual([
      [T0, 15],
      [T0 + HOUR, 0],
      [T0 + 2 * HOUR, 0],
      [T0 + 3 * HOUR, 0],
      [T0 + 4 * HOUR, 20],
      [T0 + 5 * HOUR, 0],
    ]);
  });

  it('null: a gap wherever there is no value', async () => {
    expect(await grouped('null')).toEqual([
      [T0, 15],
      [T0 + HOUR, null],
      [T0 + 2 * HOUR, null],
      [T0 + 3 * HOUR, null],
      [T0 + 4 * HOUR, 20],
    ]);
  });

  it('time_avg: unavailable time is left out, an hour that is all unavailable is a gap', async () => {
    expect(await grouped('last', states, 'time_avg')).toEqual([
      [T0, 15],
      [T0 + HOUR, null],
      [T0 + 2 * HOUR, null],
      [T0 + 3 * HOUR, null],
      [T0 + 4 * HOUR, 20],
      [T0 + 5 * HOUR, 20],
    ]);
  });

  // #1395: unavailable up to the end of the chart. Its last point is what extend_to carries to the end.
  describe('up to the end of the chart', () => {
    // 15, then 20 from hour 1, unavailable from hour 3 (on the hour) or from 3.5 after 21 at 3.25 (inside it)
    const onTheHour: [number, string][] = [
      [T0 + 0.5 * HOUR, '15'],
      [T0 + HOUR, '20'],
      [T0 + 3 * HOUR, 'unknown'],
    ];
    const inside: [number, string][] = [
      ...onTheHour.slice(0, 2),
      [T0 + 3.25 * HOUR, '21'],
      [T0 + 3.5 * HOUR, 'unavailable'],
    ];
    const quiet = onTheHour.slice(0, 2);

    it('last: a gap from the hour it goes unavailable', async () => {
      expect(await grouped('last', onTheHour)).toEqual([
        [T0, 15],
        [T0 + HOUR, 20],
        [T0 + 2 * HOUR, 20],
        [T0 + 3 * HOUR, null],
        [T0 + 4 * HOUR, null],
        [T0 + 5 * HOUR, null],
      ]);
    });

    it('last: a gap after the hour it goes unavailable in', async () => {
      expect(await grouped('last', inside)).toEqual([
        [T0, 15],
        [T0 + HOUR, 20],
        [T0 + 2 * HOUR, 20],
        [T0 + 3 * HOUR, 21],
        [T0 + 4 * HOUR, null],
        [T0 + 5 * HOUR, null],
      ]);
    });

    it('last: a sensor that does not change keeps its value', async () => {
      expect((await grouped('last', quiet)).at(-1)).toEqual([T0 + 5 * HOUR, 20]);
    });

    it('null: ends on the hour it goes unavailable', async () => {
      expect(await grouped('null', onTheHour)).toEqual([
        [T0, 15],
        [T0 + HOUR, 20],
        [T0 + 2 * HOUR, null],
        [T0 + 3 * HOUR, null],
      ]);
    });

    it('null: a sensor that does not change ends on its last value, for extend_to to carry', async () => {
      expect(await grouped('null', quiet)).toEqual([
        [T0, 15],
        [T0 + HOUR, 20],
      ]);
    });

    it('zero: 0 from the hour it goes unavailable', async () => {
      expect((await grouped('zero', onTheHour)).slice(3)).toEqual([
        [T0 + 3 * HOUR, 0],
        [T0 + 4 * HOUR, 0],
        [T0 + 5 * HOUR, 0],
      ]);
    });

    it.each([
      ['on the hour', onTheHour, 3],
      ['inside an hour', inside, 4],
    ])('time_avg: a gap once it is unavailable %s', async (_name, data, from) => {
      const history = await grouped('last', data, 'time_avg');
      expect(history.slice(from)).toEqual(
        Array.from({ length: 6 - from }, (_, i) => [T0 + (from + i) * HOUR, null]),
      );
      expect(history[from - 1][1]).not.toBeNull();
    });
  });
});

describe('GraphEntry.dataKey: whether two configs of a series load the same data', () => {
  const key = (extra: Record<string, unknown> = {}, groupBy: Record<string, unknown> = {}) => makeEntry(groupBy, extra).dataKey;

  it('is the same when only the look of the series differs', () => {
    const look = {
      index: 3,
      name: 'A',
      color: 'red',
      opacity: 0.5,
      curve: 'stepline',
      stroke_width: 1,
      unit: 'W',
      show: { legend_value: false },
      color_threshold: [{ value: 1, color: 'red' }],
      compare_styles: [{ color: 'red' }],
      compare_style: { color: 'red' },
    };
    expect(key(look)).toBe(key());
  });

  it.each([
    ['entity', { entity: 'sensor.other' }],
    ['attribute', { attribute: 'a' }],
    ['type', { type: 'column' }],
    ['transform', { transform: 'return x * 2;' }],
    ['data_generator', { data_generator: 'return [];' }],
    ['data_action', { data_action: { action: 'a.b' } }],
    ['statistics', { statistics: { type: 'mean' } }],
    ['offset', { offset: '-1d' }],
    ['fill_raw', { fill_raw: 'zero' }],
    ['extend_to', { extend_to: false }],
    ['range', { range: { low: { entity: 'sensor.low' } } }],
    ['an option it does not know', { some_new_option: 1 }],
  ])('differs with another %s', (_name, extra) => {
    expect(key(extra)).not.toBe(key());
  });

  it('differs with another group_by, graph_span or span', () => {
    expect(key({}, { duration: '2h' })).not.toBe(key());
    const entry = (graphSpan: number, span?: any) =>
      new GraphEntry(0, graphSpan, false, { entity: 'sensor.test', group_by: { func: 'raw', duration: '1h' } } as any, span);
    expect(entry(HOUR).dataKey).not.toBe(entry(2 * HOUR).dataKey);
    expect(entry(HOUR, { end: 'day' }).dataKey).not.toBe(entry(HOUR).dataKey);
  });

  it("changes with the card's variables when the code of the series uses them", () => {
    const entry = (config: Record<string, unknown>, factor: number) =>
      new GraphEntry(
        0,
        HOUR,
        false,
        { entity: 'sensor.test', group_by: { func: 'raw', duration: '1h' }, ...config } as any,
        undefined,
        { variables: { factor } },
      ).dataKey;
    const transform = 'return x * variables.factor;';
    const data_generator = 'return [[start.getTime(), variables.factor]];';
    expect(entry({ transform }, 1)).not.toBe(entry({ transform }, 10));
    expect(entry({ data_generator }, 1)).not.toBe(entry({ data_generator }, 10));
    const data_action = { action: 'a.b', data: { x: '[[[ return variables.factor ]]]' } };
    expect(entry({ data_action }, 1)).not.toBe(entry({ data_action }, 10));
    expect(entry({ transform }, 1)).toBe(entry({ transform }, 1));
    // Nothing to load again when only another option uses them
    expect(entry({ transform: 'return x * 2;' }, 1)).toBe(entry({ transform: 'return x * 2;' }, 10));
    expect(entry({}, 1)).toBe(entry({}, 10));
  });
});

describe('GraphEntry.loaded', () => {
  const load = async (callApi: () => Promise<unknown>) => {
    const entry = makeEntry({ func: 'raw' });
    entry.hass = { states: { 'sensor.test': { state: '1' } }, callApi };
    const before = entry.loaded;
    await entry._updateHistory(new Date(T0), new Date(T0 + HOUR)).catch(() => undefined);
    return [before, entry.loaded];
  };

  it('is set once the data came, even without any point', async () => {
    expect(await load(async () => [])).toEqual([false, true]);
  });

  it('is not set by a failed load', async () => {
    expect(await load(async () => Promise.reject(new Error('offline')))).toEqual([false, false]);
  });
});

describe('GraphEntry loads', () => {
  // A history that answers when told to, and the ends of the windows asked for
  const slow = () => {
    const answers: (() => void)[] = [];
    const asked: string[] = [];
    const entry = makeEntry({ func: 'raw' });
    entry.hass = {
      states: { 'sensor.test': { state: '1' } },
      callApi: (_method: string, url: string) => {
        asked.push(decodeURIComponent(url).replace(/.*end_time=([^&]*).*/, '$1'));
        return new Promise((resolve) => answers.push(() => resolve([])));
      },
    };
    return { entry, answers, asked };
  };
  const at = (hours: number) => new Date(T0 + hours * HOUR);
  const tick = () => new Promise((resolve) => setTimeout(resolve));

  it('updates asked for while one runs are one update, over the last window asked for', async () => {
    const { entry, answers, asked } = slow();
    const updates = [entry._updateHistory(at(0), at(1))];
    await tick();
    for (let i = 2; i <= 5; i++) updates.push(entry._updateHistory(at(0), at(i)));
    answers[0]();
    await tick();
    answers[1]();
    await Promise.all(updates);
    expect(asked).toEqual([at(1).toISOString(), at(5).toISOString()]);
  });

  it('loadOnce waits for the load that runs, and does nothing once loaded', async () => {
    const { entry, answers, asked } = slow();
    const loads = [entry.loadOnce(at(0), at(1)), entry.loadOnce(at(0), at(2))];
    await tick();
    answers[0]();
    await Promise.all(loads);
    await entry.loadOnce(at(0), at(3));
    expect(asked).toHaveLength(1);
    expect(entry.loaded).toBe(true);
  });

  it('loadOnce groups again for a window with another end: its buckets are counted from there', async () => {
    const entry = makeEntry({ func: 'avg', duration: '1h', fill: 'last' });
    const callApi = vi.fn().mockResolvedValue([[{ state: '1', last_changed: at(0).toISOString(), last_updated: at(0).toISOString() }]]);
    entry.hass = { states: { 'sensor.test': { state: '1' } }, callApi };
    await entry.loadOnce(at(0), at(4));
    const first = entry.history[0][0];
    await entry.loadOnce(at(0), at(4));
    expect(callApi).toHaveBeenCalledTimes(1);
    callApi.mockRejectedValueOnce(new Error('offline'));
    const later = (hours: number) => new Date(at(hours).getTime() + 9000);
    await expect(entry.loadOnce(later(0), later(4))).rejects.toThrow('offline');
    // That load failed: the buckets are still the old ones
    await entry.loadOnce(later(0), later(4));
    expect(entry.history[0][0]).toBe(first + 9000);
  });

  it('settled waits for the load that runs, without another one, even if it fails', async () => {
    const { entry, answers, asked } = slow();
    await entry.settled();
    const update = entry._updateHistory(at(0), at(1));
    await tick();
    let settled = false;
    const wait = entry.settled().then(() => (settled = true));
    await tick();
    expect(settled).toBe(false);
    answers[0]();
    await Promise.all([update, wait]);
    expect(asked).toHaveLength(1);
    entry.hass = { states: { 'sensor.test': { state: '1' } }, callApi: async () => Promise.reject(new Error('offline')) };
    entry._updateHistory(at(0), at(1)).catch(() => undefined);
    await entry.settled();
  });

  it('loadOnce loads again after a failure', async () => {
    const entry = makeEntry({ func: 'raw' });
    const callApi = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]);
    entry.hass = { states: { 'sensor.test': { state: '1' } }, callApi };
    await expect(entry.loadOnce(at(0), at(1))).rejects.toThrow('offline');
    await entry.loadOnce(at(0), at(1));
    expect(entry.loaded).toBe(true);
  });
});

describe('valueToDate, the bucket in progress counted up to a moment', () => {
  const MIN = 60 * 1000;

  it('adds up the points of a group_by up to it only', async () => {
    const entry = makeEntry({ func: 'sum', duration: '1h', fill: 'zero' });
    const state = (minutes: number, value: string) => {
      const at = new Date(T0 + minutes * MIN).toISOString();
      return { state: value, last_changed: at, last_updated: at };
    };
    entry.hass = {
      states: { 'sensor.test': { state: '1' } },
      callApi: async () => [[state(70, '1'), state(80, '2'), state(100, '4'), state(130, '8')]],
    };
    expect(await entry.valueToDate(T0 + 90 * MIN, 'group_by')).toBeUndefined();
    await entry._updateHistory(new Date(T0), new Date(T0 + 4 * HOUR));
    expect(await entry.valueToDate(T0 + 90 * MIN, 'group_by')).toBe(3);
    // Right on the end of the bucket: the whole of it
    expect(await entry.valueToDate(T0 + 2 * HOUR, 'group_by')).toBe(7);
  });

  // Hourly changes of 1, over the window asked for
  const statistics = (extra: object = {}) => {
    const entry = makeEntry({ func: 'raw' }, { statistics: { type: 'change', period: 'day' }, ...extra });
    const callWS = vi.fn(async ({ start_time, end_time }: { start_time: string; end_time: string }) => {
      const rows: object[] = [];
      for (let start = Date.parse(start_time); start < Date.parse(end_time); start += HOUR) {
        rows.push({ start, end: start + HOUR, change: 1 });
      }
      return { 'sensor.test': rows };
    });
    entry.hass = { config: { time_zone: 'Asia/Tokyo' }, states: { 'sensor.test': { state: '1' } }, callWS };
    return { entry, callWS };
  };
  // 14:37 in Tokyo
  const at = Date.parse('2024-01-10T05:37:00Z');

  it("adds up the hourly statistics since midnight in Home Assistant's time zone", async () => {
    const { entry, callWS } = statistics();
    expect(await entry.valueToDate(at, 'statistics')).toBe(14);
    expect(callWS).toHaveBeenCalledWith(
      expect.objectContaining({ period: 'hour', start_time: '2024-01-09T15:00:00.000Z', end_time: '2024-01-10T05:37:00.000Z' }),
    );
  });

  it('asks for them again every 5 minutes only, or after a failure', async () => {
    const { entry, callWS } = statistics();
    callWS.mockRejectedValueOnce(new Error('offline'));
    await expect(entry.valueToDate(at, 'statistics')).rejects.toThrow('offline');
    expect(await entry.valueToDate(at, 'statistics')).toBe(14);
    await entry.valueToDate(at + MIN, 'statistics');
    expect(callWS).toHaveBeenCalledTimes(2);
    expect(await entry.valueToDate(at + 30 * MIN, 'statistics')).toBe(15);
    expect(callWS).toHaveBeenCalledTimes(3);
  });

  it("can't count a series with a transform", async () => {
    const { entry, callWS } = statistics({ transform: 'return x;' });
    expect(await entry.valueToDate(at, 'statistics')).toBeUndefined();
    expect(callWS).not.toHaveBeenCalled();
  });
});

// #1386: states that aren't numbers, drawn at the number the series gives them
describe('GraphEntry text states', () => {
  const hass = (state = '1') => ({ states: { 'sensor.test': { state, attributes: {}, last_updated: '2026' } } });

  it('draws the text values of a data_generator like states', async () => {
    const entry = makeEntry(
      { func: 'raw' },
      {
        data_generator: `return [[${T0}, 'on'], [${T0 + HOUR}, 'off'], [${T0 + 2 * HOUR}, 'heat'], [${T0 + 3 * HOUR}, '4'], [${T0 + 4 * HOUR}, 'idle']];`,
        state_map: { heat: { value: 2 }, idle: { label: 'Idle' } },
      },
    );
    entry.hass = hass();
    await entry._updateHistory(new Date(T0), new Date(T0 + 5 * HOUR));
    expect(entry.history).toEqual([
      [T0, 1],
      [T0 + HOUR, 0],
      [T0 + 2 * HOUR, 2],
      [T0 + 3 * HOUR, 4],
      [T0 + 4 * HOUR, null],
    ]);
    expect(entry.hasStates).toBe(true);
  });

  it('keeps what a text point has after its value', async () => {
    const entry = makeEntry({ func: 'raw' }, { data_generator: `return [[${T0}, 'on', { label: 'x' }]];` });
    entry.hass = hass();
    await entry._updateHistory(new Date(T0), new Date(T0 + HOUR));
    expect(entry.history).toEqual([[T0, 1, { label: 'x' }]]);
  });

  it.each(['1', 'on'])('has no states with numbers only, its entity being %s', async (state) => {
    const entry = makeEntry({ func: 'raw' }, { data_generator: `return [[${T0}, 1], [${T0 + HOUR}, '2']];` });
    entry.hass = hass(state);
    await entry._updateHistory(new Date(T0), new Date(T0 + 2 * HOUR));
    expect(entry.history).toEqual([
      [T0, 1],
      [T0 + HOUR, 2],
    ]);
    expect(entry.hasStates).toBe(false);
  });

  it('has states when its entity is on or off now', () => {
    const entry = makeEntry();
    entry.hass = hass('off');
    expect(entry.hasStates).toBe(true);
  });

  it('has no states with a transform, except those of a data_generator, which it does not run on', async () => {
    const transform = "return x === 'on' ? 1 : 0;";
    const entry = makeEntry({ func: 'raw' }, { transform });
    entry.hass = hass('on');
    expect([entry.hasStates, entry.ofStates]).toEqual([false, true]);
    const generated = makeEntry({ func: 'raw' }, { transform, data_generator: `return [[${T0}, 'on']];` });
    generated.hass = hass('on');
    await generated._updateHistory(new Date(T0), new Date(T0 + HOUR));
    expect(generated.hasStates).toBe(true);
  });

  it('knows whether all its values have a name, at each update', async () => {
    const state_map = { 0: { label: 'Idle' }, 1: { label: 'Heating' } };
    const onlyNamed = async (points: string, map: object = state_map) => {
      const entry = makeEntry({ func: 'raw' }, { data_generator: `return hass.points ?? ${points};`, state_map: map });
      entry.hass = hass('on');
      await entry._updateHistory(new Date(T0), new Date(T0 + 2 * HOUR));
      return entry;
    };
    const entry = await onlyNamed(`[[${T0}, 1], [${T0 + HOUR}, null]]`);
    expect(entry.onlyNamed).toBe(true);
    entry.hass = { ...hass('on'), points: [[T0, 1], [T0 + HOUR, 0.5]] };
    await entry._updateHistory(new Date(T0), new Date(T0 + 2 * HOUR));
    expect(entry.onlyNamed).toBe(false);
    expect((await onlyNamed('[]')).onlyNamed).toBe(false);
    expect((await onlyNamed(`[[${T0}, 1]]`, {})).onlyNamed).toBe(false);
    // One name is not a range for an axis
    expect((await onlyNamed(`[[${T0}, 1]]`, { 1: { label: 'Heating' } })).onlyNamed).toBe(false);
  });

  it('draws the state of a series that ignores the history', async () => {
    const entry = makeEntry({ func: 'raw' }, { ignore_history: true });
    entry.hass = hass('on');
    await entry._updateHistory(new Date(T0), new Date(T0 + HOUR));
    expect(entry.history.map((point: [number, number]) => point[1])).toEqual([1]);
  });

  it('loads again when a state_map value changes, not when a label does', () => {
    const key = (state_map: unknown) => makeEntry({}, { state_map }).dataKey;
    expect(key({ heat: { value: 1 } })).not.toBe(key({ heat: { value: 2 } }));
    expect(key({ heat: { value: 1, label: 'A' } })).toBe(key({ heat: { value: 1, label: 'B', color: 'red' } }));
  });
});
