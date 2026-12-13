import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GraphEntry from './graphEntry';
import { canReadOlder, olderPoints } from './older-statistics';
import { parseDuration } from './duration';
import { StatisticValue } from '../types/types';

const store = vi.hoisted(() => new Map<string, any>());
vi.mock('localforage', () => ({
  default: {
    getItem: async (key: string) => (store.has(key) ? structuredClone(store.get(key)) : null),
    setItem: async (key: string, value: unknown) => store.set(key, structuredClone(value)),
    removeItem: async (key: string) => store.delete(key),
    iterate: async () => undefined,
    config: () => undefined,
    clear: async () => store.clear(),
  },
}));

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2024, 0, 10);
const ENTITY = 'sensor.test';

function row(hour: number, values: Partial<StatisticValue>): StatisticValue {
  return {
    statistic_id: ENTITY,
    start: T0 + hour * HOUR,
    end: T0 + (hour + 1) * HOUR,
    last_reset: null,
    mean: null,
    min: null,
    max: null,
    sum: null,
    state: null,
    change: null,
    ...values,
  };
}
const temperature = (hour: number) => row(hour, { mean: 20 + hour, min: 19 + hour, max: 22 + hour });
// Points in hours from T0
const hours = (points: [number, number | null][]) => points.map(([ts, y]) => [(ts - T0) / HOUR, y]);
const END = 1 - 1 / HOUR;

describe('olderPoints', () => {
  const read = (func: any, rows = [temperature(0), temperature(1)], before = Infinity) =>
    hours(olderPoints(rows, func, before, false));

  it('is the mean in the middle of each hour for a raw series', () => {
    expect(read('raw')).toEqual([
      [0.5, 20],
      [1.5, 21],
    ]);
  });

  it.each([
    ['avg', [[0, 20], [1, 21]]],
    ['time_avg', [[0, 20], [1, 21]]],
    ['last', [[0, 20], [1, 21]]],
    ['min', [[0, 19], [1, 20]]],
    ['max', [[0, 22], [1, 23]]],
    ['delta', [[0, 19], [0, 22], [1, 20], [1, 23]]],
  ])('gives group_by func: %s what it needs, from the start of each hour', (func, points) => {
    expect(read(func)).toEqual(points);
  });

  it('is a gap where Home Assistant has no statistics', () => {
    expect(read('raw', [temperature(0), temperature(3)])).toEqual([
      [0.5, 20],
      [1, null],
      [3.5, 23],
    ]);
  });

  it('stops at the history', () => {
    expect(read('raw', [temperature(0), temperature(1)], T0 + 1.25 * HOUR)).toEqual([[0.5, 20]]);
  });

  it('is a gap between the last statistics and the history when hours are missing there', () => {
    expect(read('raw', [temperature(0)], T0 + 3.25 * HOUR)).toEqual([
      [0.5, 20],
      [1, null],
    ]);
    // Not when only the hour the history starts in has no statistics
    expect(read('raw', [temperature(0)], T0 + 1.25 * HOUR)).toEqual([[0.5, 20]]);
  });

  it('is the reading of a meter at both ends of each hour', () => {
    const rows = [row(0, { state: 5 }), row(1, { state: 8 })];
    expect(hours(olderPoints(rows, 'diff', Infinity, true))).toEqual([
      [END, 5],
      [1, 5],
      [1 + END, 8],
    ]);
  });

  it('starts from 0 after a reset of the meter', () => {
    const start = (increasing: boolean, ...rows: StatisticValue[]) => olderPoints(rows, 'diff', Infinity, increasing)[1][1];
    expect(start(true, row(0, { state: 9 }), row(1, { state: 2 }))).toBe(0);
    // A `total` goes down without a reset (net metering), and says when it resets
    expect(start(false, row(0, { state: 9 }), row(1, { state: 2 }))).toBe(9);
    expect(start(false, row(0, { state: 9 }), row(1, { state: 10, last_reset: '2024-01-10' }))).toBe(0);
  });
});

describe('canReadOlder', () => {
  const serie = (func: string, extra = {}, duration = '1h') =>
    ({ entity: ENTITY, group_by: { func, duration }, ...extra }) as any;

  it('reads what hourly statistics can stand in for', () => {
    ['raw', 'avg', 'min', 'max', 'delta', 'diff', 'increase', 'time_avg'].forEach((func) =>
      expect(canReadOlder(serie(func), { state_class: 'measurement' }), func).toBe(true),
    );
    expect(canReadOlder(serie('avg', {}, '5min'), { state_class: 'measurement' })).toBe(true);
  });

  it('leaves the rest empty', () => {
    const measurement = { state_class: 'measurement' };
    expect(canReadOlder(serie('raw'), {})).toBe(false);
    expect(canReadOlder(serie('raw', { attribute: 'power' }), measurement)).toBe(false);
    expect(canReadOlder(serie('raw', { statistics: {} }), measurement)).toBe(false);
    // The sum of all the states
    expect(canReadOlder(serie('sum'), measurement)).toBe(false);
    // An hour has one change, buckets of 5 minutes can't share it
    ['delta', 'diff', 'increase'].forEach((func) =>
      expect(canReadOlder(serie(func, {}, '5min'), measurement), func).toBe(false),
    );
  });
});

describe('a series older than the history', () => {
  beforeEach(() => {
    store.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // A sensor that changes every 10 minutes, its history purged before `purged`: no state at the start then, where HA
  // gives the state in effect otherwise. A meter counts 1 per state, another sensor is at 10.
  function fakeHass(purged: number, meter = false, failing = false) {
    const value = (t: number) => (meter ? Math.floor((t - T0 + 30 * DAY) / (10 * MIN)) : 10);
    const hass = {
      config: { time_zone: 'UTC' },
      locale: {},
      states: { [ENTITY]: { state: '10', attributes: { state_class: meter ? 'total_increasing' : 'measurement' } } },
      statistics: [] as any[],
      callApi: async (_: string, url: string) => {
        const [path, query] = url.split('?');
        const params = new URLSearchParams(query);
        const start = Date.parse(path.split('/')[2]);
        const end = Date.parse(params.get('end_time') as string);
        const entry = (t: number, at = t) => {
          const iso = new Date(at).toISOString();
          return { state: String(value(t)), last_changed: iso, last_updated: iso };
        };
        const states: ReturnType<typeof entry>[] = [];
        if (start > purged && !params.has('skip_initial_state')) states.push(entry(start - 1, start));
        for (let t = Math.ceil(Math.max(start, purged) / (10 * MIN)) * 10 * MIN; t <= Math.min(end, Date.now()); t += 10 * MIN)
          states.push(entry(t));
        return states.length ? [states] : [];
      },
      callWS: async (msg: any) => {
        hass.statistics.push(msg);
        if (failing) throw new Error('no statistics');
        const rows: StatisticValue[] = [];
        const to = Math.min(Date.parse(msg.end_time), Date.now() - HOUR + 1);
        for (let t = Math.ceil(Date.parse(msg.start_time) / HOUR) * HOUR; t < to; t += HOUR) {
          const state = value(t + HOUR - 1);
          rows.push(row((t - T0) / HOUR, meter ? { state } : { mean: 10, min: 9, max: 11 }));
        }
        return rows.length ? { [ENTITY]: rows } : {};
      },
    };
    return hass;
  }
  const PURGED = T0 + 5 * DAY + 10 * HOUR + 35 * MIN;
  const NOW = T0 + 10 * DAY;

  function makeEntry(hass: unknown, extra: Record<string, unknown> = {}, cache = false) {
    const entry = new GraphEntry(
      0,
      parseDuration('7d', 'graph_span').ms,
      cache,
      { entity: ENTITY, fill_raw: 'null', group_by: { func: 'raw', duration: '1h', fill: 'last' }, ...extra } as any,
      undefined,
    );
    entry.hass = hass as any;
    return entry;
  }
  async function load(hass: unknown, start: number, end: number, extra: Record<string, unknown> = {}) {
    vi.setSystemTime(NOW);
    const entry = makeEntry(hass, extra);
    await entry._updateHistory(new Date(start), new Date(end));
    return entry;
  }

  it('shows the hourly statistics up to the history', async () => {
    const { history } = await load(fakeHass(PURGED), T0 + 3 * DAY, NOW);
    const first = T0 + 5 * DAY + 10 * HOUR + 40 * MIN;
    const older = history.filter(([x]) => x < first);
    expect(older.length).toBeGreaterThan(58);
    expect(older[0][0]).toBeLessThanOrEqual(T0 + 3 * DAY);
    expect(older[older.length - 1][0]).toBe(T0 + 5 * DAY + 10.5 * HOUR);
    expect(history.every(([, y]) => y === 10)).toBe(true);
    expect(history.map(([x]) => x)).toEqual(history.map(([x]) => x).sort((a, b) => a - b));
  });

  it('shows a window that has no history any more', async () => {
    const { history, loaded } = await load(fakeHass(PURGED), T0 + DAY, T0 + 2 * DAY);
    expect(loaded).toBe(true);
    expect(history.filter(([x]) => x >= T0 + DAY && x < T0 + 2 * DAY)).toHaveLength(24);
  });

  it('counts a meter by day as from its history, over the join too', async () => {
    const extra = { group_by: { func: 'diff', duration: '1d', fill: 'last', start_with_last: true } };
    const { history } = await load(fakeHass(PURGED, true), T0 + DAY, T0 + 9 * DAY, extra);
    expect(history.slice(0, 8)).toEqual(Array.from({ length: 8 }, (_, i) => [T0 + (i + 1) * DAY, 144]));
  });

  it('does not ask for statistics when the history covers the chart', async () => {
    const hass = fakeHass(T0);
    await load(hass, T0 + 3 * DAY + 3 * MIN, NOW);
    expect(hass.statistics).toEqual([]);
  });

  it('applies the transform, with the state as text like in the history', async () => {
    const extra = { transform: `return typeof x + entity.state === 'string10' ? 42 : 0;` };
    const { history } = await load(fakeHass(PURGED), T0 + DAY, T0 + 2 * DAY, extra);
    expect(history.length).toBeGreaterThan(0);
    expect(history.every(([, y]) => y === 42)).toBe(true);
  });

  it('draws candles from the lowest to the highest value', async () => {
    const extra = { type: 'candlestick', group_by: { func: 'last', duration: '1d', fill: 'last' } };
    const { candles } = await load(fakeHass(PURGED), T0 + DAY, T0 + 4 * DAY, extra);
    expect(candles[0]).toEqual([T0 + DAY, [10, 11, 9, 10]]);
  });

  it('keeps the history when the statistics fail', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { history } = await load(fakeHass(PURGED, false, true), T0 + 3 * DAY, NOW);
    expect(history[0]).toEqual([T0 + 5 * DAY + 10 * HOUR + 40 * MIN, 10]);
  });

  it('draws the same cached or not, asks once, and never caches the statistics', async () => {
    const hass = fakeHass(PURGED);
    const cached = makeEntry(hass, {}, true);
    for (let now = NOW; now < NOW + 50 * MIN; now += 10 * MIN) {
      vi.setSystemTime(now);
      const window: [Date, Date] = [new Date(now - 7 * DAY), new Date(now)];
      await cached._updateHistory(...window);
      const asked = hass.statistics.length;
      const fresh = makeEntry(hass);
      await fresh._updateHistory(...window);
      hass.statistics.length = asked;
      const visible = (entry: GraphEntry) => entry.history.filter(([x]) => x >= now - 7 * DAY);
      expect(visible(cached)).toEqual(visible(fresh));
    }
    expect(hass.statistics).toHaveLength(1);
    const entry = [...store.values()].find((value) => value.data);
    expect(entry.data[0][0]).toBeGreaterThanOrEqual(PURGED);
  });
});

describe('5-minute statistics purged by Home Assistant', () => {
  const PURGED = T0 + 10 * HOUR + 35 * MIN;

  // 5-minute statistics since PURGED, hourly ones since `since` and where `kept`. The change is 1 every 5 minutes, the
  // mean 1 in 5 minutes and 2 in an hour
  async function load(
    start: number,
    end: number,
    extra: Record<string, unknown> = {},
    since = 0,
    kept: (t: number) => boolean = () => true,
  ) {
    const asked: string[] = [];
    const entry = new GraphEntry(
      0,
      6 * HOUR,
      false,
      {
        entity: ENTITY,
        fill_raw: 'null',
        statistics: { type: 'change', period: '5minute' },
        period_picked: true,
        group_by: { func: 'raw', duration: '1h', fill: 'last' },
        ...extra,
      } as any,
      undefined,
    );
    entry.hass = {
      config: { time_zone: 'UTC' },
      locale: {},
      states: { [ENTITY]: {} },
      callWS: async (msg: any) => {
        asked.push(msg.period);
        const [length, first] = msg.period === 'hour' ? [HOUR, since] : [5 * MIN, PURGED];
        const rows: StatisticValue[] = [];
        for (let t = Math.ceil(Date.parse(msg.start_time) / length) * length; t < Date.parse(msg.end_time); t += length)
          if (t >= first && kept(t))
            rows.push({ ...row(0, { change: length / (5 * MIN), mean: length === HOUR ? 2 : 1 }), start: t, end: t + length });
        return rows.length ? { [ENTITY]: rows } : {};
      },
    } as any;
    await entry._updateHistory(new Date(start), new Date(end));
    return { entry, asked, values: [...new Set(entry.history.map(([, y]) => y))] };
  }
  const mean = (extra: Record<string, unknown> = {}) => ({
    statistics: { type: 'mean', period: '5minute', ...extra },
    period_picked: undefined,
  });
  const hours = (entry: GraphEntry) => entry.history.filter(([, y]) => y === 2).map(([x]) => (x - T0) / HOUR);
  const fiveMinutes = (entry: GraphEntry) => entry.history.filter(([, y]) => y === 1).map(([x]) => x);

  it('stay when Home Assistant has them all', async () => {
    const { entry, asked, values } = await load(PURGED + 2 * MIN, PURGED + 6 * HOUR);
    expect(asked).toEqual(['5minute']);
    expect(values).toEqual([1]);
    expect(entry.statisticsPeriod).toBe('5minute');
  });

  it.each([
    ['all', T0],
    ['some', T0 + 8 * HOUR],
  ])('are all hourly where %s of them are purged, drawn in the middle of the hours', async (_, start) => {
    const { entry, values } = await load(start, start + 6 * HOUR);
    expect(values).toEqual([12]);
    // With the hours before the start and after the end, the line enters and leaves the chart from
    expect(entry.history.map(([x]) => x)).toEqual([-1, 0, 1, 2, 3, 4, 5, 6].map((h) => start + (h + 0.5) * HOUR));
    expect(entry.statisticsPeriod).toBe('hour');
  });

  it('stay when only the start of the window has none: the hourly ones before it are not a purge', async () => {
    // Unavailable from 10 minutes before to 20 minutes after the start, every hour kept
    const start = T0 + 20 * HOUR;
    const entry = new GraphEntry(
      0,
      2 * HOUR,
      false,
      { entity: ENTITY, statistics: { type: 'mean', period: '5minute' }, period_picked: true, group_by: { func: 'raw', duration: '1h', fill: 'last' } } as any,
      undefined,
    );
    entry.hass = {
      config: { time_zone: 'UTC' },
      locale: {},
      states: { [ENTITY]: {} },
      callWS: async (msg: any) => {
        const length = msg.period === 'hour' ? HOUR : 5 * MIN;
        const rows: StatisticValue[] = [];
        for (let t = Math.ceil(Date.parse(msg.start_time) / length) * length; t < Date.parse(msg.end_time); t += length)
          if (length === HOUR || t < start - 10 * MIN || t >= start + 20 * MIN)
            rows.push({ ...row(0, { mean: 1 }), start: t, end: t + length });
        return rows.length ? { [ENTITY]: rows } : {};
      },
    } as any;
    await entry._updateHistory(new Date(start), new Date(start + 2 * HOUR));
    expect(entry.statisticsPeriod).toBe('5minute');
  });

  it('hourly, a line still enters the chart from the hour before the start', async () => {
    const start = T0 + 8 * HOUR + 20 * MIN;
    const { entry } = await load(start, start + 6 * HOUR);
    expect(entry.statisticsPeriod).toBe('hour');
    expect(entry.history.slice(0, 2).map(([x]) => x)).toEqual([T0 + 7.5 * HOUR, T0 + 8.5 * HOUR]);
  });

  it('go back to 5 minutes with the window', async () => {
    const { entry } = await load(T0, T0 + 6 * HOUR);
    await entry._updateHistory(new Date(PURGED + DAY), new Date(PURGED + DAY + HOUR));
    expect(entry.statisticsPeriod).toBe('5minute');
    // 12 in the hour, and the ones before and after it the line enters and leaves from
    expect(entry.history).toHaveLength(14);
  });

  it('stay when the hourly ones do not go further back: the entity is new, or was unavailable', async () => {
    const { entry, values } = await load(T0 + 8 * HOUR, T0 + 14 * HOUR, {}, T0 + 10 * HOUR);
    expect(values).toEqual([1]);
    expect(entry.statisticsPeriod).toBe('5minute');
  });

  it('stay as columns when the config asks for them', async () => {
    const { entry, asked } = await load(T0 + 8 * HOUR, T0 + 14 * HOUR, { period_picked: undefined });
    expect(asked).toEqual(['5minute']);
    expect(entry.history[0][0]).toBe(PURGED + 2.5 * MIN);
  });

  it.each([
    ['asked by the config', {}],
    ['picked by the range selector', { period_picked: true }],
  ])('%s, a line is hourly before them and every 5 minutes after', async (_, picked) => {
    const { entry } = await load(T0 + 8 * HOUR, T0 + 14 * HOUR, { ...mean(), ...picked });
    expect(entry.statisticsPeriod).toBe('5minute');
    // The hour they start in too: drawn at 10:30, before the first 5 minutes at 10:37:30
    expect(hours(entry)).toEqual([7.5, 8.5, 9.5, 10.5]);
    const five = fiveMinutes(entry);
    expect(five[0]).toBe(PURGED + 2.5 * MIN);
    expect(five[1] - five[0]).toBe(5 * MIN);
    expect(entry.history).toHaveLength(4 + five.length);
    expect(entry.history.every(([, y]) => y !== null)).toBe(true);
  });

  it('keeps the hours drawn before the first 5 minutes, whatever the align', async () => {
    const { entry } = await load(T0 + 8 * HOUR, T0 + 14 * HOUR, mean({ align: 'end' }));
    // The hour from 10:00 is drawn at 11:00, after the first 5 minutes at 10:40
    expect(hours(entry)).toEqual([8, 9, 10]);
    expect(fiveMinutes(entry)[0]).toBe(PURGED + 5 * MIN);
    expect(entry.history.every(([, y]) => y !== null)).toBe(true);
  });

  it('marks a missing hour before them with a single gap', async () => {
    const { entry } = await load(T0 + 6 * HOUR, T0 + 14 * HOUR, mean(), 0, (t) => t !== T0 + 8 * HOUR);
    expect(entry.history.slice(0, 6).map(([x, y]) => [(x - T0) / HOUR, y])).toEqual([
      [5.5, 2],
      [6.5, 2],
      [7.5, 2],
      [8.5, null],
      [9.5, 2],
      [10.5, 2],
    ]);
  });

  it('a line is all hourly when the window has none of them', async () => {
    const { entry, values } = await load(T0, T0 + 6 * HOUR, mean());
    expect(values).toEqual([2]);
    expect(entry.statisticsPeriod).toBe('hour');
  });

  it.each([
    ['columns', { type: 'column', group_by: { func: 'raw', duration: '1h', fill: 'last' } }],
    ['changes', { statistics: { type: 'change', period: '5minute' } }],
  ])('%s are all hourly when picked: hours and 5 minutes do not mix there', async (_, extra) => {
    const { entry } = await load(T0 + 8 * HOUR, T0 + 14 * HOUR, { ...mean(), period_picked: true, ...extra });
    expect(entry.statisticsPeriod).toBe('hour');
    expect(fiveMinutes(entry)).toEqual([]);
  });
});
