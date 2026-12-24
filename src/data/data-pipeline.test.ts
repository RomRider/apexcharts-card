// End-to-end checks of the data a series shows: a fake Home Assistant serves the history of a sensor whose true
// timeline is known, the card's browser cache is an in-memory store, and time moves forward update after update.
// Two invariants are checked at every update:
// - with the cache on, the series is the same as when it is loaded fresh (the cache never changes what is drawn);
// - the series is right: compared with values computed from the true timeline.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GraphEntry from './graphEntry';
import { EntityCachePoints } from '../types/types';
import { StatePoint } from '../series/timeline';
import { ChartCardSpanExtConfig } from '../types/types-config';
import { historyStart, parseDuration, parseOffset } from './duration';
import { spanDates } from './span';

const store = vi.hoisted(() => new Map<string, unknown>());
// localForage keeps copies (IndexedDB), never the objects the card goes on changing
vi.mock('localforage', () => ({
  default: {
    getItem: async (key: string) => (store.has(key) ? structuredClone(store.get(key)) : null),
    setItem: async (key: string, value: unknown) => {
      store.set(key, structuredClone(value));
      return value;
    },
    removeItem: async (key: string) => store.delete(key),
    iterate: async (callback: (value: unknown, key: string) => void) => store.forEach((v, k) => callback(v, k)),
    config: () => undefined,
    clear: async () => store.clear(),
  },
}));

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2024, 0, 1);
const ENTITY = 'sensor.test';

// Small deterministic PRNG, so that a failure is reproducible
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A row of the recorder: written when the state or an attribute changes. Times in ms, with the microseconds HA has.
interface Row {
  updated: number;
  changed: number;
  state: string;
  attributes: Record<string, unknown>;
}

// The true timeline of a sensor over `days`: changes at random times (a few exactly on the hour), unavailable
// periods, and rows where only an attribute changes, which keep the last_changed of their state.
function timeline(seed: number, days = 3): Row[] {
  const random = mulberry32(seed);
  const rows: Row[] = [];
  let t = T0 - 2 * DAY;
  let state = '10';
  let changed = t;
  while (t < T0 + days * DAY) {
    const r = random();
    if (r < 0.15) {
      // An attribute only: same state, same last_changed
    } else if (r < 0.2) {
      state = state === 'unavailable' ? '5' : 'unavailable';
      changed = t;
    } else {
      const next = state === 'unavailable' ? 5 : Math.max(0, Number(state) + Math.round((random() - 0.5) * 20) / 2);
      if (String(next) !== state) changed = t;
      state = String(next);
    }
    rows.push({ updated: t, changed, state, attributes: { power: Math.round(random() * 1000), unit: 'W' } });
    t += random() < 0.05 ? HOUR - (t % HOUR) : Math.floor(random() * 50 * MIN) + 1 + Math.floor(random() * 1000) / 1000;
  }
  return rows;
}

// An ISO date with microseconds, as HA writes them: 2024-01-01T00:00:00.123456+00:00
function isoMicro(t: number): string {
  const micro = String(Math.round((t % 1) * 1000)).padStart(3, '0');
  return new Date(Math.floor(t)).toISOString().replace('Z', `${micro}+00:00`);
}

// Home Assistant's `history/period` over a timeline, as of `now`, as checked against HA 2026.12: the rows updated
// from the start to the end, both included, led by the state in effect before the start, stamped with the start,
// unless skip_initial_state. Rows where only an attribute changed come too, with no_attributes as well.
function fakeHass(rows: Row[], clock: { now: number }) {
  const known = () => rows.filter((row) => row.updated <= clock.now);
  const entry = (row: Row, noAttributes: boolean) => ({
    state: row.state,
    last_changed: isoMicro(row.changed),
    last_updated: isoMicro(row.updated),
    ...(noAttributes ? {} : { attributes: row.attributes }),
  });
  const hass = {
    config: { time_zone: 'UTC' },
    locale: { time_zone: 'server' },
    get states() {
      const current = last(known());
      return current ? { [ENTITY]: entry(current, false) } : {};
    },
    requests: [] as string[],
    callApi: async (_method: string, url: string) => {
      hass.requests.push(url);
      const [path, query] = url.split('?');
      const params = new URLSearchParams(query);
      expect(params.get('filter_entity_id')).toBe(ENTITY);
      const start = new Date(decodeURIComponent(path.split('/')[2])).getTime();
      const endTime = params.get('end_time');
      const end = endTime ? new Date(endTime).getTime() : clock.now;
      const noAttributes = params.has('no_attributes');
      const all = known();
      const result = all.filter((row) => row.updated >= start && row.updated <= end).map((row) => entry(row, noAttributes));
      const initial = last(all.filter((row) => row.updated < start));
      if (initial && !params.has('skip_initial_state')) {
        result.unshift(entry({ ...initial, updated: start, changed: start }, noAttributes));
      }
      return result.length > 0 ? [result] : [];
    },
    // Home Assistant's `history/stream`, as checked against HA 2026.12: the states saved since the start, led by the one
    // in effect there, then those it saves at once (the last 5 seconds'), then each new one as it comes (see `tell`)
    opened: 0,
    feeds: new Set<{ send: (message: unknown) => void; sent: number; noAttributes: boolean }>(),
    connection: {
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      subscribeMessage: async (
        send: (message: unknown) => void,
        msg: { type: string; start_time: string; entity_ids: string[]; no_attributes: boolean },
      ) => {
        expect(msg).toMatchObject({ type: 'history/stream', entity_ids: [ENTITY], include_start_time_state: true });
        const start = Date.parse(msg.start_time);
        const now = clock.now;
        const all = known();
        const initial = last(all.filter((row) => row.updated < start));
        const since = all.filter((row) => row.updated >= start);
        const states = (some: Row[]) => (some.length ? { [ENTITY]: some.map((row) => compressed(row, msg.no_attributes)) } : {});
        const saved = [
          ...(initial ? [{ ...initial, updated: start, changed: start }] : []),
          ...since.filter((row) => row.updated <= now - 5000),
        ];
        // After the last one it sent
        const pending = since.filter((row) => row.updated > now - 5000 && row.updated > (last(saved)?.updated ?? 0));
        const feed = { send, sent: now, noAttributes: msg.no_attributes };
        queueMicrotask(() => {
          send({ states: states(saved), start_time: start / 1000, end_time: now / 1000 });
          if (pending.length || !saved.length) send({ states: states(pending), start_time: start / 1000, end_time: now / 1000 });
        });
        hass.feeds.add(feed);
        hass.opened++;
        return async () => void hass.feeds.delete(feed);
      },
    },
    // The states since the last time, to each feed
    tell: () =>
      hass.feeds.forEach((feed) => {
        const news = known().filter((row) => row.updated > feed.sent);
        feed.sent = clock.now;
        if (news.length) feed.send({ states: { [ENTITY]: news.map((row) => compressed(row, feed.noAttributes)) } });
      }),
  };
  return hass;
}

// A row as the feed sends it, times in seconds
const compressed = (row: Row, noAttributes: boolean) => ({
  s: row.state,
  a: noAttributes ? {} : row.attributes,
  lu: row.updated / 1000,
  ...(row.changed === row.updated ? {} : { lc: row.changed / 1000 }),
});

function last<T>(items: T[]): T | undefined {
  return items[items.length - 1];
}

// When the card sees a row: JavaScript dates drop the microseconds
const ms = (t: number) => Math.floor(t);

// The row in effect at `t`
function rowAt(rows: Row[], t: number): Row | undefined {
  return lastAt(rows, t, (row) => ms(row.updated));
}

// The last of `items`, sorted by `time`, at or before `t`: a binary search, the checks look up every minute
function lastAt<T>(items: T[], t: number, time: (item: T) => number): T | undefined {
  let lo = 0;
  let hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (time(items[mid]) <= t) lo = mid + 1;
    else hi = mid;
  }
  return items[lo - 1];
}

function num(value: unknown): number | null {
  const parsed = parseFloat(value as string);
  return Number.isNaN(parsed) ? null : parsed;
}

// The value a raw series draws at `t`: the one of its last point at or before t
function drawnAt(points: EntityCachePoints | StatePoint[], t: number) {
  return lastAt<EntityCachePoints[number] | StatePoint>(points, t, (point) => point[0])?.[1];
}

function makeEntry(cache: boolean, extra: Record<string, unknown>, graphSpan = DAY, span?: ChartCardSpanExtConfig) {
  return new GraphEntry(
    0,
    graphSpan,
    cache,
    {
      entity: ENTITY,
      group_by: { func: 'raw', duration: '1h', fill: 'last', start_with_last: false },
      ...extra,
    } as any,
    span,
  );
}

// Moves time on from T0 by `step` until `until`, updating a cached series (rebuilt now and then, like when the
// page is reloaded) and a fresh one at each step, and hands both to `check`.
// The chart's start and end come from `graph_span` and `span`, like in the card: they may be in the future.
async function run(
  seed: number,
  extra: Record<string, unknown>,
  check: (cached: GraphEntry, fresh: GraphEntry, start: number, end: number, rows: Row[], now: number) => void,
  {
    step = 17 * MIN + 3001,
    until = T0 + 2 * DAY,
    reloadEvery = 7,
    graphSpan = '24h',
    span = undefined as ChartCardSpanExtConfig | undefined,
    rows = timeline(seed),
    // Update `i` of the cached series without the cache (edit mode, range_selector arrows), its window moved by `shift`
    paused = (() => undefined) as (i: number) => { shift: number } | undefined,
  } = {},
) {
  const clock = { now: T0 };
  const hass = fakeHass(rows, clock);
  const duration = parseDuration(graphSpan, 'graph_span');
  const offset = span?.offset ? parseOffset(span.offset, 'span.offset') : undefined;
  const entry = (cache: boolean, follows = false) => {
    // Another config: its own browser cache entry
    const series = makeEntry(cache, follows ? { ...extra, follows } : extra, duration.ms, span);
    series.hass = hass as any;
    return series;
  };
  let cached = entry(true);
  // The same with Home Assistant's live feed, like a chart that shows now: with the browser cache and without
  const live = [entry(true, true), entry(false, true)];
  let i = 0;
  for (clock.now = T0; clock.now < until; clock.now += step, i++) {
    vi.setSystemTime(clock.now);
    if (i % reloadEvery === reloadEvery - 1) cached = entry(true);
    cached.hass = hass as any;
    const pause = paused(i);
    cached.cache = !pause;
    const fresh = entry(false);
    const dates = spanDates(clock.now, duration, span, offset);
    const shift = pause?.shift ?? 0;
    const [start, end] = [new Date(dates.start.getTime() + shift), new Date(dates.end.getTime() + shift)];
    await cached._updateHistory(start, end);
    await fresh._updateHistory(start, end);
    check(cached, fresh, start.getTime(), end.getTime(), rows, clock.now);
    if (i % reloadEvery === reloadEvery - 1) {
      live.forEach((series) => series.close());
      live.splice(0, 2, entry(true, true), entry(false, true));
    }
    hass.tell();
    const shown = start.getTime() <= clock.now && end.getTime() >= clock.now;
    for (const [index, series] of live.entries()) {
      series.hass = hass as any;
      series.cache = index === 0 && !pause;
      const asked = hass.requests.length;
      await series._updateHistory(start, end, shown);
      if (shown) expect(hass.requests.length).toBe(asked);
      check(series, fresh, start.getTime(), end.getTime(), rows, clock.now);
    }
  }
  live.forEach((series) => series.close());
  await Promise.resolve();
  await Promise.resolve();
  expect(hass.feeds.size).toBe(0);
  return hass;
}

beforeEach(() => {
  store.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

// Every minute of the chart, and the edges
function samples(start: number, end: number) {
  const times: number[] = [];
  for (let t = start; t < end; t += MIN + 7) times.push(t);
  return [...times, end - 1];
}

// `actual` is `expected` at every one of `times`. One expect, on the first wrong time: one per time is slow.
function sameAt(times: number[], actual: (t: number) => unknown, expected: (t: number) => unknown, label: string) {
  const wrong = times.find((t) => actual(t) !== expected(t));
  if (wrong !== undefined) expect(actual(wrong), `${label} at ${new Date(wrong).toISOString()}`).toBe(expected(wrong));
}

// A raw series draws the state (or `value`) in effect at every moment of the chart up to now, cached or not
function drawsTheTruth(
  cached: GraphEntry,
  fresh: GraphEntry,
  start: number,
  end: number,
  rows: Row[],
  now: number,
  value = (row: Row): unknown => row.state,
) {
  const times = samples(start, Math.min(end, now + 1));
  const truth = (t: number) => {
    const row = rowAt(rows, t);
    return row ? num(value(row)) : undefined;
  };
  sameAt(times, (t) => drawnAt(fresh.history, t), truth, 'fresh');
  sameAt(times, (t) => drawnAt(cached.history, t), truth, 'cached');
}

// A group_by series has the same buckets cached or not. A fresh load that starts on an unavailable state can't open
// its first bucket on the last real state with start_with_last, the cache can: they only agree on it when the load
// starts on a real state.
function sameBuckets(groupBy: { duration: string; start_with_last: boolean }) {
  const duration = parseDuration(groupBy.duration, 'group_by.duration');
  return (cached: GraphEntry, fresh: GraphEntry, start: number, end: number, rows: Row[], now: number) => {
    const realStart = num(rowAt(rows, historyStart(start, end, duration))?.state) !== null;
    const from = groupBy.start_with_last && !realStart ? 1 : 0;
    // Not empty once the chart has past buckets: the checks never compare two empty series only
    if (now - start > 2 * duration.ms) expect(fresh.history.length).toBeGreaterThan(0);
    expect(cached.history.slice(from), `at ${new Date(now).toISOString()}`).toEqual(fresh.history.slice(from));
  };
}

describe('data pipeline: raw series', () => {

  for (const seed of [1, 2, 3]) {
    it(`draws the state in effect at every moment of the chart, cached or not (seed ${seed})`, async () => {
      await run(seed, {}, drawsTheTruth);
    });
  }

  it('reads an attribute at every moment of the chart, cached or not', async () => {
    await run(4, { attribute: 'power' }, (cached, fresh, start, end, rows, now) =>
      drawsTheTruth(cached, fresh, start, end, rows, now, (row) => row.attributes.power),
    );
  });

  // A fresh load that starts on an unavailable state has no last value yet, the cache does: they agree from the
  // first value of the fresh load on.
  it('fills the unavailable periods with the last value (fill_raw: last), cached or not', async () => {
    await run(5, { fill_raw: 'last' }, (cached, fresh, start, end) => {
      const known = fresh.history.find((point) => point[1] !== null)?.[0] ?? end;
      const times = samples(Math.max(start, known), end);
      sameAt(times, (t) => drawnAt(cached.history, t), (t) => drawnAt(fresh.history, t), 'cached');
    });
  });

  it('reads an attribute in a transform at every moment of the chart, cached or not', async () => {
    await run(4, { transform: 'return entity.attributes.power;' }, (cached, fresh, start, end, rows, now) =>
      drawsTheTruth(cached, fresh, start, end, rows, now, (row) => row.attributes.power),
    );
  });

  it('caches a row where only an attribute changed once, though it keeps the last_changed of its state', async () => {
    const rows: Row[] = [
      { updated: T0 - 2 * HOUR, changed: T0 - 2 * HOUR, state: '1', attributes: {} },
      { updated: T0 - HOUR, changed: T0 - 2 * HOUR, state: '1', attributes: { a: 1 } },
    ];
    const clock = { now: T0 };
    const hass = fakeHass(rows, clock);
    const extra = { group_by: { func: 'sum', duration: '1h', fill: 'null', start_with_last: false } };
    for (; clock.now < T0 + 3 * MIN; clock.now += MIN) {
      vi.setSystemTime(clock.now);
      const entry = makeEntry(true, extra);

      entry.hass = hass as any;
      await entry._updateHistory(new Date(clock.now - DAY), new Date(clock.now));
    }
    const cached = store.values().next().value as { data: EntityCachePoints };
    expect(cached.data).toEqual([
      [T0 - 2 * HOUR, 1],
      [T0 - 2 * HOUR, 1],
    ]);
  });

  it('only fetches what it does not have yet once cached', async () => {
    const hass = await run(6, {}, () => undefined, { until: T0 + 3 * HOUR, reloadEvery: 1000 });
    // The fresh series fetches a whole day each time, the cached one from its last point on
    const cachedRequests = hass.requests.filter((_, i) => i % 2 === 0);
    expect(cachedRequests[0]).not.toContain('skip_initial_state');
    expect(cachedRequests.slice(1).every((url) => url.includes('skip_initial_state'))).toBe(true);
  });
});

// #1386: a binary_sensor, drawn without a transform
describe('data pipeline: on/off states', () => {
  const rows: Row[] = [
    { updated: T0 - 3 * HOUR, changed: T0 - 3 * HOUR, state: 'off', attributes: {} },
    { updated: T0 - 2 * HOUR, changed: T0 - 2 * HOUR, state: 'on', attributes: {} },
    { updated: T0 - HOUR, changed: T0 - HOUR, state: 'unavailable', attributes: {} },
    { updated: T0 - 30 * MIN, changed: T0 - 30 * MIN, state: 'off', attributes: {} },
  ];
  const load = async (extra: Record<string, unknown>) => {
    vi.setSystemTime(T0);
    const entry = makeEntry(false, extra);
    entry.hass = fakeHass(rows, { now: T0 }) as any;
    await entry._updateHistory(new Date(T0 - DAY), new Date(T0));
    return entry;
  };

  it('draws on at 1 and off at 0', async () => {
    const entry = await load({});
    expect(entry.history.map((point) => point[1])).toEqual([0, 1, null, 0]);
    expect(entry.hasStates).toBe(true);
  });

  it('draws the states at their state_map value', async () => {
    const entry = await load({ state_map: { 'on': { value: 10 } } });
    expect(entry.history.map((point) => point[1])).toEqual([0, 10, null, 0]);
  });

  it('draws what a transform returns: numbers, not states', async () => {
    const entry = await load({ transform: "return x === 'on' ? 1 : 0;" });
    expect(entry.history.map((point) => point[1])).toEqual([0, 1, 0, 0]);
    expect(entry.hasStates).toBe(false);
    // A band is still only drawn while its entity is on
    expect(entry.ofStates).toBe(true);
  });

  it('has no states for a sensor of numbers', async () => {
    vi.setSystemTime(T0);
    const entry = makeEntry(false, {});
    entry.hass = fakeHass(timeline(1), { now: T0 }) as any;
    await entry._updateHistory(new Date(T0 - DAY), new Date(T0));
    expect(entry.hasStates).toBe(false);
  });
});

// A sensor that changes every `every` ms from 2 days before T0, like a power meter
function busyRows(every: number, until: number): Row[] {
  const rows: Row[] = [];
  for (let t = T0 - 2 * DAY, i = 0; t <= until; t += every, i++) {
    rows.push({ updated: t, changed: t, state: String(i % 50), attributes: {} });
  }
  return rows;
}

describe('data pipeline: browser cache', () => {
  const SEC = 1000;

  for (const [name, extra] of [
    ['raw', {}],
    ['group_by', { group_by: { func: 'avg', duration: '5min', fill: 'last', start_with_last: false } }],
    ['timeline', { timeline: true }],
  ] as const) {
    it(`${name}: reads the browser cache on the first load only, and writes it at most once a minute`, async () => {
      const localForage = (await import('localforage')).default;
      const reads = vi.spyOn(localForage, 'getItem');
      const writes = vi.spyOn(localForage, 'setItem');
      // 10 minutes of a state every 10 s, updated at each state
      await run(8, extra, () => undefined, {
        step: 10 * SEC,
        until: T0 + 10 * MIN,
        reloadEvery: 1000,
        rows: busyRows(10 * SEC, T0 + 10 * MIN),
      });
      // The series that asks for its history and the one that follows the live feed
      const keys = [...new Set(writes.mock.calls.map(([key]) => key))];
      expect(keys.length).toBe(2);
      for (const key of keys) {
        expect(reads.mock.calls.filter((call) => call[0] === key).length).toBe(1);
        const written = writes.mock.calls.filter((call) => call[0] === key).length;
        expect(written).toBeGreaterThanOrEqual(10);
        expect(written).toBeLessThanOrEqual(11);
      }
      reads.mockRestore();
      writes.mockRestore();
    });
  }

  // A reload starts from what the browser cache has, up to a minute behind: it fetches the rest
  it('raw: draws the state in effect at every moment after reloads from a cache a minute behind', async () => {
    await run(9, {}, drawsTheTruth, {
      step: 10 * SEC,
      until: T0 + 20 * MIN,
      reloadEvery: 5,
      rows: busyRows(10 * SEC, T0 + 20 * MIN),
    });
  });

  it('group_by: the same buckets cached or not after reloads from a cache a minute behind', async () => {
    const groupBy = { func: 'avg', duration: '5min', fill: 'last', start_with_last: false };
    await run(10, { group_by: groupBy }, sameBuckets(groupBy), {
      step: 10 * SEC,
      until: T0 + 20 * MIN,
      reloadEvery: 5,
      rows: busyRows(10 * SEC, T0 + 20 * MIN),
    });
  });

  // Edit mode and the range_selector arrows turn the cache off for a while: the copy kept in memory is then behind
  for (const [name, shift] of [
    ['edit mode', 0],
    ['range_selector arrows a day back', -DAY],
  ] as const) {
    const paused = (i: number) => (i >= 20 && i < 50 ? { shift } : undefined);
    const options = { step: 10 * SEC, until: T0 + 20 * MIN, reloadEvery: 1000, paused };

    it(`raw: draws the state in effect at every moment, cache off then on again (${name})`, async () => {
      await run(12, {}, drawsTheTruth, { ...options, rows: busyRows(10 * SEC, T0 + 20 * MIN) });
    });

    it(`group_by: the same buckets as a fresh load, cache off then on again (${name})`, async () => {
      const groupBy = { func: 'avg', duration: '5min', fill: 'last', start_with_last: false };
      await run(13, { group_by: groupBy }, sameBuckets(groupBy), { ...options, rows: busyRows(10 * SEC, T0 + 20 * MIN) });
    });

    it(`timeline: shows the state in effect at every moment, cache off then on again (${name})`, async () => {
      await run(14, { timeline: true }, (cached, fresh, start, end, rows) => {
        const truth = (t: number) => rowAt(rows, t)?.state;
        sameAt(samples(start, end), (t) => drawnAt(cached.states, t), truth, 'cached');
        const after = (states: StatePoint[]) => states.filter(([t]) => t > start);
        expect(after(cached.states)).toEqual(after(fresh.states));
      }, { ...options, rows: busyRows(10 * SEC, T0 + 20 * MIN) });
    });
  }

  it('timeline: shows the state in effect at every moment after reloads from a cache a minute behind', async () => {
    await run(11, { timeline: true }, (cached, fresh, start, end, rows) => {
      const truth = (t: number) => rowAt(rows, t)?.state;
      sameAt(samples(start, end), (t) => drawnAt(fresh.states, t), truth, 'fresh');
      sameAt(samples(start, end), (t) => drawnAt(cached.states, t), truth, 'cached');
    }, { step: 10 * SEC, until: T0 + 20 * MIN, reloadEvery: 5, rows: busyRows(10 * SEC, T0 + 20 * MIN) });
  });
});

describe('data pipeline: the live feed', () => {
  const now = T0 + 3 * HOUR;
  const follow = (states: Row[]) => {
    const clock = { now };
    vi.setSystemTime(now);
    const hass = fakeHass(states, clock);
    const series = makeEntry(false, {});
    series.hass = hass as any;
    return { hass, clock, series, load: () => series._updateHistory(new Date(clock.now - DAY), new Date(clock.now), true) };
  };
  const row = (updated: number, state: string): Row => ({ updated, changed: updated, state, attributes: {} });

  it('tells of new states, of the edges of a range too', async () => {
    const rows = [row(now - HOUR, '1'), row(now + MIN, '2')];
    const { hass, clock, series, load } = follow(rows);
    const told = vi.fn();
    series.onNewStates = told;
    await load();
    expect(told).not.toHaveBeenCalled();
    clock.now += 2 * MIN;
    hass.tell();
    expect(told).toHaveBeenCalledTimes(1);
    const band = makeEntry(false, { type: 'rangeArea', range: { low: {}, high: {} } });
    band.onNewStates = told;
    band.hass = hass as any;
    await band._updateHistory(new Date(clock.now - DAY), new Date(clock.now), true);
    // The series and its two edges, beside the one above
    expect(hass.feeds.size).toBe(4);
    band.close();
    await Promise.resolve();
    expect(hass.feeds.size).toBe(1);
  });

  for (const cache of [true, false])
    it(`is opened once while the window moves on, cache: ${cache}`, async () => {
      const { hass, clock, series, load } = follow(busyRows(MIN, now + HOUR));
      series.cache = cache;
      for (let i = 0; i < 10; i++) {
        await load();
        clock.now += 2 * MIN;
        hass.tell();
      }
      expect(hass.opened).toBe(1);
      expect(series.history.length).toBeGreaterThan(DAY / MIN);
    });

  // The arrows of the range selector, by a step smaller than the window
  it('draws the state in effect at every moment of a window moved back that still holds now', async () => {
    const paused = (i: number) => (i % 9 > 5 ? { shift: -3 * HOUR } : undefined);
    await run(16, {}, drawsTheTruth, { span: { end: 'day' }, paused });
  });

  // Home Assistant doesn't send the first state of an entity that was gone
  it('is opened again for an entity that was gone', async () => {
    const { hass, series, load } = follow([row(now - HOUR, '1')]);
    await load();
    const first = [...hass.feeds][0];
    series.hass = { ...hass, states: {} } as any;
    series.hass = hass as any;
    await load();
    expect(hass.feeds.size).toBe(1);
    expect(hass.feeds.has(first)).toBe(false);
    expect(series.lastState).toBe(1);
  });
});

describe('data pipeline: timeline series', () => {
  it('shows the state in effect at every moment of the chart, cached or not', async () => {
    await run(7, { timeline: true }, (cached, fresh, start, end, rows) => {
      const times = samples(start, end);
      const truth = (t: number) => rowAt(rows, t)?.state;
      sameAt(times, (t) => drawnAt(fresh.states, t), truth, 'fresh');
      sameAt(times, (t) => drawnAt(cached.states, t), truth, 'cached');
      // The same changes as a fresh load after the start: a row is never cached twice
      const after = (states: StatePoint[]) => states.filter(([t]) => t > start);
      expect(after(cached.states)).toEqual(after(fresh.states));
    });
  });
});

describe('data pipeline: rangeArea range edges', () => {
  // The low edge reads the power attribute, the high one the state
  const range = { low: { attribute: 'power' }, high: {} };

  // The band is interpolated between the points of its edges (#1204): each edge draws its truth, and the band is the
  // same cached or not once both edges have a point in the chart. Before, a cached edge enters the chart from its
  // last point before the start, a fresh one from the start: the first segment of the band differs.
  it('draws each edge from its own truth, and the same band cached or not', async () => {
    const edges = (series: GraphEntry) => (series as unknown as { _edges: GraphEntry[] })._edges;
    await run(50, { type: 'rangeArea', range }, (cached, fresh, start, end, rows, now) => {
      drawsTheTruth(edges(cached)[0], edges(fresh)[0], start, end, rows, now, (row) => row.attributes.power);
      drawsTheTruth(edges(cached)[1], edges(fresh)[1], start, end, rows, now);
      const settled = Math.max(...edges(fresh).map((edge) => edge.history.find(([x]) => x > start)?.[0] ?? end));
      const after = (series: GraphEntry) => series.range.filter(([x]) => x >= settled);
      expect(after(cached)).toEqual(after(fresh));
    });
  });

  it('with group_by, the same band cached or not', async () => {
    const group_by = { func: 'avg', duration: '1h', fill: 'last', start_with_last: true };
    await run(51, { type: 'rangeArea', range, group_by }, (cached, fresh, start, end, rows, now) => {
      sameBuckets(group_by)(cached, fresh, start, end, rows, now);
      expect(cached.range.length).toBeGreaterThan(0);
      expect(cached.range).toEqual(fresh.range);
    });
  });
});

describe('data pipeline: group_by', () => {
  const funcs = ['avg', 'min', 'max', 'median', 'first', 'last', 'sum', 'delta', 'diff', 'increase', 'time_avg'];
  const fills = ['last', 'zero', 'null'];
  for (const func of funcs) {
    for (const fill of fills) {
      for (const startWithLast of [false, true]) {
        it(`${func}, fill: ${fill}${startWithLast ? ', start_with_last' : ''}: the same buckets cached or not`, async () => {
          const group_by = { func, duration: '1h', fill, start_with_last: startWithLast };
          await run(
            10 + funcs.indexOf(func),
            { group_by },
            sameBuckets(group_by),
            { step: 41 * MIN + 1234, until: T0 + DAY + 12 * HOUR },
          );
        });
      }
    }
  }

  // The first, hidden, bucket of a fresh load holds the state in effect at its start, which fill: last carries
  it('fill: last carries the state the cache holds from before the chart, like a fresh load', async () => {
    const rows: Row[] = [
      { updated: T0 - 3 * DAY, changed: T0 - 3 * DAY, state: '1', attributes: {} },
      { updated: T0 - 30 * HOUR, changed: T0 - 30 * HOUR, state: '2', attributes: {} },
      { updated: T0 - HOUR / 2, changed: T0 - HOUR / 2, state: '3', attributes: {} },
    ];
    const clock = { now: T0 };
    const hass = fakeHass(rows, clock);
    const extra = { group_by: { func: 'max', duration: '1h', fill: 'last', start_with_last: false } };
    for (; clock.now <= T0 + 2 * HOUR; clock.now += HOUR) {
      vi.setSystemTime(clock.now);
      const entry = makeEntry(true, extra);

      entry.hass = hass as any;
      await entry._updateHistory(new Date(clock.now - DAY), new Date(clock.now));
      expect(entry.history.length).toBe(24);
      expect(entry.history[0][1]).toBe(2);
    }
  });

  // The max of a bucket with start_with_last and fill: last is the highest state during the bucket, opened on the last
  // real (not unavailable) state strictly before it: a change right on the bucket start doesn't hide it (#340)
  it('max with start_with_last: the highest state during each bucket, from the last real one before it', async () => {
    const group_by = { func: 'max', duration: '1h', fill: 'last', start_with_last: true };
    await run(30, { group_by }, (cached, fresh, _start, end, rows) => {
      for (const [bucket, value] of fresh.history) {
        const bucketEnd = Math.min(bucket + HOUR, end);
        const opening = last(rows.filter((r) => ms(r.updated) < bucket && num(r.state) !== null));
        const inEffect = [opening, ...rows.filter((r) => ms(r.updated) >= bucket && ms(r.updated) < bucketEnd)];
        const values = inEffect.map((row) => num(row?.state)).filter((v): v is number => v !== null);
        const truth = values.length > 0 ? Math.max(...values) : null;
        expect(value, `bucket ${new Date(bucket).toISOString()} at ${new Date(end).toISOString()}`).toBe(truth);
      }
      expect(cached.history).toEqual(fresh.history);
    });
  });
});

describe('data pipeline: cycle', () => {
  // The states of the true timeline over a bucket, each weighted by how long it held; none while unavailable
  const average = (rows: Row[], from: number, to: number): number | null => {
    const changes = [from, ...rows.map((row) => ms(row.updated)).filter((ts) => ts > from && ts < to), to];
    let [sum, total] = [0, 0];
    changes.slice(0, -1).forEach((ts, i) => {
      const value = num(rowAt(rows, ts)?.state);
      if (value === null || value === undefined) return;
      sum += value * (changes[i + 1] - ts);
      total += changes[i + 1] - ts;
    });
    return total ? sum / total : null;
  };

  // The highest state over a bucket, the one it starts with too
  const highest = (rows: Row[], from: number, to: number): number | null => {
    const states = [from, ...rows.map((row) => ms(row.updated)).filter((ts) => ts > from && ts < to)].map((ts) => num(rowAt(rows, ts)?.state) ?? null);
    const known = states.filter((value): value is number => value !== null);
    return known.length ? Math.max(...known) : null;
  };

  for (const [minutes, periods, func] of [[60, undefined, 'avg'], [15, undefined, 'avg'], [60, 1, 'avg'], [60, undefined, 'max']] as const) {
    const name = `${func}, slots of ${minutes} minutes${periods ? ', the last day' : ''}`;
    it(`folds the state at each time of the day over the days of the chart, cached or not: ${name}`, async () => {
      const [bucketFunc, valueOf] = func === 'max' ? ['max', highest] : ['time_avg', average];
      const extra = { cycle: { length: 'day', periods, func }, group_by: { func: bucketFunc, duration: `${minutes}min`, fill: 'last' } };
      await run(3, extra, (cached, fresh, start, end, rows) => {
        const slot = minutes * MIN;
        const midnight = Math.floor((end - 1) / DAY) * DAY;
        const values = Array.from({ length: DAY / slot }, (_, i) => {
          const buckets: { value: number | null; whole: boolean }[] = [];
          for (let from = Math.ceil(start / DAY - 1) * DAY + i * slot; from < end; from += DAY) {
            if (from >= start && (!periods || from >= midnight)) buckets.push({ value: valueOf(rows, from, Math.min(from + slot, end)), whole: from + slot <= end });
          }
          const known = buckets.filter(({ value }) => value !== null);
          if (func === 'max') return known.length ? Math.max(...known.map(({ value }) => value as number)) : null;
          const whole = known.filter((bucket) => bucket.whole);
          const counted = whole.length ? whole : known;
          return counted.length ? counted.reduce((sum, { value }) => sum + (value as number), 0) / counted.length : null;
        });
        for (const series of [cached, fresh]) {
          const wrong = values.findIndex((value, i) => {
            const drawn = series.slots?.[i][1] ?? null;
            return value === null || drawn === null ? value !== drawn : Math.abs(value - drawn) > 1e-6;
          });
          if (wrong >= 0) expect(series.slots?.[wrong], `the slot ${wrong} at ${new Date(end).toISOString()}`).toEqual([expect.anything(), values[wrong]]);
        }
      }, { graphSpan: '60h', rows: timeline(3, 4), step: 53 * MIN + 3001 });
    });
  }
});

describe('data pipeline: charts that do not end now', () => {
  const spans: [string, ChartCardSpanExtConfig | undefined][] = [
    ['24h', { end: 'day' }],
    ['24h', { start: 'day' }],
    ['24h', { end: 'hour' }],
    ['12h', { end: 'hour', offset: '-2h' }],
    ['24h', { end: 'day', offset: '-1d' }],
    ['2d', { start: 'day', offset: '-1d' }],
  ];
  for (const [graphSpan, span] of spans) {
    const name = `graph_span: ${graphSpan}, span: ${JSON.stringify(span)}`;
    it(`${name}: draws the state in effect at every moment up to now, cached or not`, async () => {
      await run(40, {}, drawsTheTruth, { graphSpan, span });
    });
    for (const group_by of [
      { func: 'avg', duration: '1h', fill: 'last', start_with_last: false },
      { func: 'sum', duration: '30min', fill: 'zero', start_with_last: false },
      { func: 'max', duration: '1h', fill: 'null', start_with_last: true },
      { func: 'time_avg', duration: '2h', fill: 'last', start_with_last: false },
      { func: 'diff', duration: '1d', fill: 'last', start_with_last: true },
    ]) {
      it(`${name}, group_by ${group_by.func} ${group_by.duration}: the same buckets cached or not`, async () => {
        await run(41, { group_by }, sameBuckets(group_by), { graphSpan, span, step: 41 * MIN + 1234 });
      });
    }
  }
});

// Home Assistant's `recorder/statistics_during_period` over hourly statistics, as checked against HA 2026.12: rows
// are left out for the hours without statistics. `hour` returns the hours starting from start_time (not the one it
// is in) to before end_time. `day` and `month` (in UTC here) start from the period start_time is in, and return up to
// the period end_time is in, the one starting right on end_time included, each with all its hours.
interface HourStat {
  start: number;
  mean: number;
  min: number;
  max: number;
  sum: number;
}
function fakeStatistics(hours: HourStat[]) {
  const periodStart = (t: number, period: string) => {
    const d = new Date(t);
    if (period === 'day') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    if (period === 'month') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
    return t;
  };
  const next = (t: number, period: string) => {
    const d = new Date(t);
    return period === 'month' ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) : t + (period === 'day' ? DAY : HOUR);
  };
  return async (msg: { start_time: string; end_time: string; statistic_ids: string[]; period: string }) => {
    const start = new Date(msg.start_time).getTime();
    const end = new Date(msg.end_time).getTime();
    const { period } = msg;
    const periods = new Map<number, HourStat[]>();
    // None yet for the hours to come
    for (const hour of hours.filter((h) => h.start <= Date.now())) {
      const p = periodStart(hour.start, period);
      const inside = period === 'hour' ? hour.start >= start && hour.start < end : p >= periodStart(start, period) && p <= end;
      if (inside) periods.set(p, [...(periods.get(p) ?? []), hour]);
    }
    const rows = [...periods.entries()].map(([p, group]) => {
      const before = last(hours.filter((hour) => hour.start < group[0].start));
      const sum = group[group.length - 1].sum;
      return {
        start: p,
        end: next(p, period),
        last_reset: null,
        mean: group.reduce((total, hour) => total + hour.mean, 0) / group.length,
        min: Math.min(...group.map((hour) => hour.min)),
        max: Math.max(...group.map((hour) => hour.max)),
        sum,
        state: sum,
        change: sum - (before?.sum ?? 0),
      };
    });
    return rows.length > 0 ? { [msg.statistic_ids[0]]: rows } : {};
  };
}

describe('data pipeline: statistics', () => {
  // Hourly statistics over December 2023 and January 2024, the mean being the hour of the month, a gap of 3 hours
  const hours: HourStat[] = [];
  for (let t = Date.UTC(2023, 11, 1), sum = 0; t < T0 + 31 * DAY; t += HOUR) {
    if (t >= T0 + 10 * HOUR && t < T0 + 13 * HOUR) continue;
    sum += 1;
    const mean = (t - Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth(), 1)) / HOUR;
    hours.push({ start: t, mean, min: mean - 0.5, max: mean + 0.5, sum });
  }
  const statsEntry = (statistics: Record<string, unknown>, span: ChartCardSpanExtConfig, graphSpan: string, extra = {}) => {
    const series = makeEntry(false, { statistics, ...extra }, parseDuration(graphSpan, 'graph_span').ms, span);
    series.hass = { config: { time_zone: 'UTC' }, locale: {}, states: { [ENTITY]: {} }, callWS: fakeStatistics(hours) } as any;
    return series;
  };
  const load = async (series: GraphEntry, now: number, graphSpan: string, span: ChartCardSpanExtConfig) => {
    vi.setSystemTime(now);
    const offset = span.offset ? parseOffset(span.offset, 'span.offset') : undefined;
    // In the fake statistics' time zone, whatever this machine's
    const { start, end } = spanDates(now, parseDuration(graphSpan, 'graph_span'), span, offset, 'UTC');
    await series._updateHistory(start, end);
    return { start: start.getTime(), end: end.getTime() };
  };
  const now = T0 + 2 * DAY + 15 * HOUR + 7 * MIN;

  it('yesterday by day: its own value, not the one of today HA adds', async () => {
    const span = { end: 'day', offset: '-1d' } as ChartCardSpanExtConfig;
    const series = statsEntry({ type: 'mean', period: 'day', align: 'start' }, span, '1d');
    const { start, end } = await load(series, now, '1d', span);
    // The days around it only draw the line to the edges
    expect(series.historyInside.every(([x]) => x >= start && x < end)).toBe(true);
    expect(series.lastState).toBe(24 + 11.5);
  });

  it('last month by month: its own change, not the one of this month', async () => {
    const span = { end: 'month', offset: '-1month' } as ChartCardSpanExtConfig;
    const series = statsEntry({ type: 'change', period: 'month', align: 'start' }, span, '1month');
    await load(series, now, '1month', span);
    expect(series.historyInside).toEqual([[Date.UTC(2023, 11, 1), 31 * 24]]);
  });

  it('by hour, from the first whole hour of the chart to the current one, led in by the hour before', async () => {
    const span = {} as ChartCardSpanExtConfig;
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, span, '6h');
    const { start } = await load(series, now, '6h', span);
    const first = start - (start % HOUR) + HOUR;
    // The line enters the chart from the hour the start is in: one point before the start, no more
    expect(series.history[0][0]).toBe(first - HOUR);
    expect(series.history[1][0]).toBe(first);
    expect(series.history[series.history.length - 1][0]).toBe(now - (now % HOUR));
  });

  it('align middle: led in by the last middle before the start, the hour the start is in counting', async () => {
    const span = {} as ChartCardSpanExtConfig;
    const series = statsEntry({ type: 'mean', period: 'hour' }, span, '6h');
    const { start } = await load(series, now, '6h', span);
    const startHour = start - (start % HOUR);
    // now is at :07, so the middle of the hour the start is in comes after the start
    expect(series.history.slice(0, 2).map(([x]) => x)).toEqual([startHour - HOUR / 2, startHour + HOUR / 2]);
  });

  it('a chart starting on an hour needs no point before it', async () => {
    const span = {} as ChartCardSpanExtConfig;
    const onHour = now - (now % HOUR);
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, span, '6h');
    const { start } = await load(series, onHour, '6h', span);
    expect(series.history[0][0]).toBe(start);
  });

  it('the point before the start counts in no extrema and no header stat', async () => {
    const span = {} as ChartCardSpanExtConfig;
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, span, '6h');
    const { start, end } = await load(series, now, '6h', span);
    const leadIn = series.history[0];
    expect(leadIn[0]).toBeLessThan(start);
    // The mean grows hour after hour: the point before would be the lowest
    expect(series.minMaxWithTimestamp(start, end, 0)?.min).toEqual(series.history[1]);
    expect(series.carriesIn).toBe(false);
  });

  it('nothing in the window: no point before it either', async () => {
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, {}, '6h');
    vi.setSystemTime(now);
    // Past the last statistics, which end on 31 January
    const start = Date.UTC(2024, 1, 1, 0, 30);
    await series._updateHistory(new Date(start), new Date(start + 6 * HOUR));
    expect(series.history).toEqual([]);
  });

  // Yesterday, 6 hours to 15:07: the chart ends inside an hour
  const past = { offset: '-1d' } as ChartCardSpanExtConfig;

  it('a past window: led out by the first point after the end, which is not its state', async () => {
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, past, '6h');
    const { end } = await load(series, now, '6h', past);
    const endHour = end - (end % HOUR);
    const tail = series.history.slice(-2);
    // The hour the end is in is the chart's last; the next one only draws the line out
    expect(tail.map(([x]) => x)).toEqual([endHour, endHour + HOUR]);
    expect(series.lastState).toBe(tail[0][1]);
    expect(series.nowValue(now, true)).toBe(tail[0][1]);
  });

  it('a past window: the point after the end counts in no extrema', async () => {
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, past, '6h');
    const { start, end } = await load(series, now, '6h', past);
    const leadOut = series.history[series.history.length - 1];
    expect(leadOut[0]).toBeGreaterThan(end);
    // The mean grows hour after hour: the point after would be the highest
    expect(series.minMaxWithTimestamp(start, end, 0)?.max).toEqual(series.history[series.history.length - 2]);
  });

  // #1412
  it('a past window with extend_to: false: ends at its last point, still led in by the one before the start', async () => {
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, past, '6h', { extend_to: false });
    const { start, end } = await load(series, now, '6h', past);
    const last = series.history[series.history.length - 1];
    expect(last[0]).toBe(end - (end % HOUR));
    expect(series.lastState).toBe(last[1]);
    expect(series.history[0][0]).toBeLessThan(start);
    // The y-axis doesn't fit a point that isn't drawn
    expect(series.minMaxWithTimestampForYAxis(start, end)?.max).toEqual(last);
  });

  it('gives the times of its points outside the chart, on its start too', async () => {
    const outside = async (statistics: Record<string, unknown>, span: ChartCardSpanExtConfig, extra = {}) => {
      const series = statsEntry({ period: 'hour', ...statistics }, span, '6h', extra);
      const window = await load(series, now, '6h', span);
      return { ...window, times: series.outsideTimes };
    };
    const onHour = { end: 'hour', offset: '-1d' } as ChartCardSpanExtConfig;
    const byStart = await outside({ type: 'mean', align: 'start' }, onHour);
    expect(byStart.times).toEqual([byStart.end]);
    const byEnd = await outside({ type: 'mean', align: 'end' }, onHour);
    expect(byEnd.times).toEqual([byEnd.start]);
    const band = await outside({ align: 'start' }, onHour, { type: 'rangeArea' });
    expect(band.times).toEqual([band.end]);
    expect((await outside({ type: 'mean', align: 'start' }, onHour, { type: 'column' })).times).toEqual([]);
  });

  it('align middle: none, the hour the end is in is already drawn after it', async () => {
    const series = statsEntry({ type: 'mean', period: 'hour' }, past, '6h');
    const { end } = await load(series, now, '6h', past);
    expect(series.history[series.history.length - 1][0]).toBe(end - (end % HOUR) + HOUR / 2);
  });

  it('a past window ending on an hour, align end: no point after it', async () => {
    const span = { end: 'hour', offset: '-1d' } as ChartCardSpanExtConfig;
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'end' }, span, '6h');
    const { end } = await load(series, now, '6h', span);
    expect(series.history[series.history.length - 1][0]).toBe(end);
  });

  it('a past window ending on an hour, align start: led out by the period starting on the end, which counts nowhere', async () => {
    const span = { end: 'hour', offset: '-1d' } as ChartCardSpanExtConfig;
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, span, '6h');
    const { start, end } = await load(series, now, '6h', span);
    const tail = series.history.slice(-2);
    expect(tail.map(([x]) => x)).toEqual([end - HOUR, end]);
    expect(series.lastState).toBe(tail[0][1]);
    expect(series.minMaxWithTimestamp(start, end, 0)?.max).toEqual(tail[0]);
  });

  it('a window starting on an hour, align end: led in by the period ending on the start, which counts nowhere', async () => {
    const span = { start: 'hour', offset: '-1d' } as ChartCardSpanExtConfig;
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'end' }, span, '6h');
    const { start, end } = await load(series, now, '6h', span);
    const head = series.history.slice(0, 2);
    // The period before the window is drawn right on its start
    expect(head.map(([x]) => x)).toEqual([start, start + HOUR]);
    expect(series.minMaxWithTimestamp(start, end, 0)?.min).toEqual(head[1]);
  });

  it('a window inside one hour, with periods on both sides only: nothing, like before', async () => {
    const series = statsEntry({ type: 'mean', period: 'hour' }, {}, '20min');
    vi.setSystemTime(now);
    const start = T0 + DAY + 5 * HOUR + 35 * MIN;
    await series._updateHistory(new Date(start), new Date(start + 20 * MIN));
    expect(series.history).toEqual([]);
    expect(series.lastState).toBe(null);
    expect(series.minMaxWithTimestamp(start, start + 20 * MIN, 0)).toBeUndefined();
  });

  it('a window before the first statistics: no point after it either', async () => {
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, {}, '6h');
    vi.setSystemTime(now);
    const start = Date.UTC(2023, 10, 30, 17, 30);
    await series._updateHistory(new Date(start), new Date(start + 6 * HOUR));
    expect(series.history).toEqual([]);
    expect(series.minMaxWithTimestamp(start, start + 6 * HOUR, 0)).toBeUndefined();
  });

  it('a band from statistics edges, on a series of its own without: nothing outside the chart counts', async () => {
    // The series itself has no statistics: it counts the state in effect at its start (carriesIn)
    const edge = (type: string) => ({ statistics: { type, period: 'hour', align: 'start' } });
    const series = makeEntry(false, { type: 'rangeArea', band_only: true, range: { low: edge('min'), high: edge('max') } }, 6 * HOUR, past);
    series.hass = { config: { time_zone: 'UTC' }, locale: {}, states: { [ENTITY]: {} }, callWS: fakeStatistics(hours) } as any;
    const { start, end } = await load(series, now, '6h', past);
    const startHour = start - (start % HOUR);
    const endHour = end - (end % HOUR);
    const meanAt = (t: number) => (t - Date.UTC(2024, 0, 1)) / HOUR;
    // Inside: the hours from the first whole one to the one the end is in
    expect(series.minMaxWithTimestamp(start, end, 0)).toEqual({
      min: [startHour + HOUR, meanAt(startHour + HOUR) - 0.5],
      max: [endHour, meanAt(endHour) + 0.5],
    });
  });

  it('columns on a past window: no point after the end', async () => {
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, past, '6h');
    (series as any)._config.type = 'column';
    const { end } = await load(series, now, '6h', past);
    expect(series.history[series.history.length - 1][0]).toBe(end - (end % HOUR));
  });

  for (const [name, span] of [
    ['ending now', {}],
    ['past', { offset: '-1d' }],
  ] as [string, ChartCardSpanExtConfig][]) {
    it(`group_by, ${name}: asks for the window only and has no point outside it, as before`, async () => {
      const group_by = { func: 'avg', duration: '2h', fill: 'last', start_with_last: false };
      const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, span, '6h', { group_by });
      const asked: { start_time: string; end_time: string }[] = [];
      const fetch = (series as any)._hass.callWS;
      (series as any)._hass.callWS = (msg: { start_time: string; end_time: string }) => {
        asked.push(msg);
        return fetch(msg);
      };
      const { start, end } = await load(series, now, '6h', span);
      // From the start of the first bucket, as group_by always did
      const first = historyStart(start, end, parseDuration('2h', ''));
      expect(asked.map((msg) => [Date.parse(msg.start_time), Date.parse(msg.end_time)])).toEqual([[first, end]]);
      expect(series.history.length).toBeGreaterThan(0);
      expect(series.history.every(([x]) => x >= first && x <= end)).toBe(true);
      expect(series.carriesIn).toBe(false);
    });
  }

  for (const type of ['column', 'candlestick']) {
    it(`${type}: no point before the start, it would be a ${type === 'column' ? 'column' : 'candle'} of its own`, async () => {
      const span = {} as ChartCardSpanExtConfig;
      const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, span, '6h');
      (series as any)._config.type = type;
      const { start } = await load(series, now, '6h', span);
      expect(series.history[0][0]).toBe(start - (start % HOUR) + HOUR);
    });
  }

  it('rangeArea: its band is led in like its line', async () => {
    const span = {} as ChartCardSpanExtConfig;
    const series = statsEntry({ type: 'mean', period: 'hour', align: 'start' }, span, '6h');
    (series as any)._config.type = 'rangeArea';
    const { start } = await load(series, now, '6h', span);
    const startHour = start - (start % HOUR);
    expect(series.history[0][0]).toBe(startHour);
    expect(series.range[0][0]).toBe(startHour);
  });

  describe('asked once until Home Assistant has new ones', () => {
    const slide = {} as ChartCardSpanExtConfig;
    // A series whose requests are counted, by period
    const counted = (statistics: Record<string, unknown>, extra = {}) => {
      const series = statsEntry({ align: 'start', ...statistics }, slide, '6h', extra);
      const hass = (series as any)._hass;
      const answer = hass.callWS;
      const asked: string[] = [];
      hass.callWS = async (msg: any) => {
        asked.push(msg.period);
        return answer(msg);
      };
      return { series, asked, hass };
    };

    for (const period of ['hour', 'day', 'week', 'month']) {
      it(`${period}: not again while the window holds the same ones, with what a new request would give`, async () => {
        const { series, asked } = counted({ type: 'mean', period });
        for (let t = now; t < now + 50 * MIN; t += 10 * MIN) {
          await load(series, t, '6h', slide);
          const fresh = statsEntry({ align: 'start', type: 'mean', period }, slide, '6h');
          await load(fresh, t, '6h', slide);
          expect(series.history).toEqual(fresh.history);
          expect(series.historyInside).toEqual(fresh.historyInside);
        }
        expect(asked).toEqual([period]);
      });
    }

    it('again when the window moves on to other ones', async () => {
      const { series, asked } = counted({ type: 'mean', period: 'hour' });
      await load(series, now, '6h', slide);
      await load(series, now + HOUR, '6h', slide);
      expect(asked).toEqual(['hour', 'hour']);
      expect(last(series.historyInside)?.[0]).toBe(now - (now % HOUR) + HOUR);
    });

    it('again once there are new ones: hourly ones only for a period they make', async () => {
      const hourly = counted({ type: 'mean', period: 'hour' });
      const fine = counted({ type: 'mean', period: '5minute' });
      for (const { series } of [hourly, fine]) await load(series, now, '6h', slide);
      const before = [hourly.asked.length, fine.asked.length];
      for (const { series } of [hourly, fine]) {
        series.newStatistics(false);
        await load(series, now, '6h', slide);
      }
      expect(hourly.asked.length).toBe(before[0]);
      expect(fine.asked.length).toBeGreaterThan(before[1]);
      hourly.series.newStatistics(true);
      await load(hourly.series, now, '6h', slide);
      expect(hourly.asked.length).toBe(before[0] + 1);
    });

    it('again after a request that failed', async () => {
      const { series, hass } = counted({ type: 'mean', period: 'hour' });
      const works = hass.callWS;
      hass.callWS = async () => {
        throw new Error('connection lost');
      };
      await expect(load(series, now, '6h', slide)).rejects.toThrow('connection lost');
      hass.callWS = works;
      await load(series, now, '6h', slide);
      expect(series.history.length).toBeGreaterThan(0);
    });

    it('again when there were new ones while the request ran', async () => {
      const { series, asked, hass } = counted({ type: 'mean', period: 'hour' });
      const answer = hass.callWS;
      hass.callWS = async (msg: any) => {
        const rows = await answer(msg);
        series.newStatistics(true);
        hass.callWS = answer;
        return rows;
      };
      await load(series, now, '6h', slide);
      await load(series, now, '6h', slide);
      expect(asked).toEqual(['hour', 'hour']);
    });

    it('for the edges of a range too', async () => {
      const range = { low: { statistics: { type: 'min' } }, high: { statistics: { type: 'max' } } };
      const { series, asked } = counted({ type: 'mean', period: 'hour' }, { type: 'rangeArea', range });
      await load(series, now, '6h', slide);
      await load(series, now, '6h', slide);
      expect(asked.length).toBe(3);
      series.newStatistics(true);
      await load(series, now, '6h', slide);
      expect(asked.length).toBe(6);
    });
  });
});
