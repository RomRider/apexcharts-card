// End-to-end checks of the data a series shows: a fake Home Assistant serves the history of a sensor whose true
// timeline is known, the card's browser cache is an in-memory store, and time moves forward update after update.
// Two invariants are checked at every update:
// - with the cache on, the series is the same as when it is loaded fresh (the cache never changes what is drawn);
// - the series is right: compared with values computed from the true timeline.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GraphEntry from './graphEntry';
import { EntityCachePoints } from './types';
import { StatePoint } from './timeline';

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
    locale: {},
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
  };
  return hass;
}

function last<T>(items: T[]): T | undefined {
  return items[items.length - 1];
}

// When the card sees a row: JavaScript dates drop the microseconds
const ms = (t: number) => Math.floor(t);

// The row in effect at `t`
function rowAt(rows: Row[], t: number): Row | undefined {
  return last(rows.filter((row) => ms(row.updated) <= t));
}

function num(value: unknown): number | null {
  const parsed = parseFloat(value as string);
  return Number.isNaN(parsed) ? null : parsed;
}

// The value a raw series draws at `t`: the one of its last point at or before t
function drawnAt(points: EntityCachePoints | StatePoint[], t: number) {
  return last<EntityCachePoints[number] | StatePoint>(points.filter((point) => point[0] <= t))?.[1];
}

function makeEntry(cache: boolean, extra: Record<string, unknown>, span = DAY) {
  return new GraphEntry(
    0,
    span,
    cache,
    {
      entity: ENTITY,
      group_by: { func: 'raw', duration: '1h', fill: 'last', start_with_last: false },
      ...extra,
    } as any,
    undefined,
  );
}

// Moves time on from T0 by `step` until `until`, updating a cached series (rebuilt now and then, like when the
// page is reloaded) and a fresh one at each step, and hands both to `check`.
async function run(
  seed: number,
  extra: Record<string, unknown>,
  check: (cached: GraphEntry, fresh: GraphEntry, start: number, end: number, rows: Row[]) => void,
  { step = 17 * MIN + 3001, until = T0 + 2 * DAY, reloadEvery = 7 } = {},
) {
  const rows = timeline(seed);
  const clock = { now: T0 };
  const hass = fakeHass(rows, clock);
  let cached = makeEntry(true, extra);
  let i = 0;
  for (clock.now = T0; clock.now < until; clock.now += step, i++) {
    vi.setSystemTime(clock.now);
    if (i % reloadEvery === reloadEvery - 1) cached = makeEntry(true, extra);
    cached.hass = hass as any;
    const fresh = makeEntry(false, extra);
    fresh.hass = hass as any;
    const start = clock.now - DAY;
    const end = clock.now;
    await cached._updateHistory(new Date(start), new Date(end));
    await fresh._updateHistory(new Date(start), new Date(end));
    check(cached, fresh, start, end, rows);
  }
  return hass;
}

beforeEach(() => {
  store.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('data pipeline: raw series', () => {
  // Every minute of the chart, and the edges
  const samples = (start: number, end: number) => {
    const times: number[] = [];
    for (let t = start; t < end; t += MIN + 7) times.push(t);
    return [...times, end - 1];
  };

  for (const seed of [1, 2, 3]) {
    it(`draws the state in effect at every moment of the chart, cached or not (seed ${seed})`, async () => {
      await run(seed, {}, (cached, fresh, start, end, rows) => {
        for (const t of samples(start, end)) {
          const truth = num(rowAt(rows, t)?.state);
          expect(drawnAt(fresh.history, t), `fresh at ${new Date(t).toISOString()}`).toBe(truth);
          expect(drawnAt(cached.history, t), `cached at ${new Date(t).toISOString()}`).toBe(truth);
        }
      });
    });
  }

  it('reads an attribute at every moment of the chart, cached or not', async () => {
    await run(4, { attribute: 'power' }, (cached, fresh, start, end, rows) => {
      for (const t of samples(start, end)) {
        const truth = num(rowAt(rows, t)?.attributes.power);
        expect(drawnAt(fresh.history, t), `fresh at ${new Date(t).toISOString()}`).toBe(truth);
        expect(drawnAt(cached.history, t), `cached at ${new Date(t).toISOString()}`).toBe(truth);
      }
    });
  });

  // A fresh load that starts on an unavailable state has no last value yet, the cache does: they agree from the
  // first value of the fresh load on.
  it('fills the unavailable periods with the last value (fill_raw: last), cached or not', async () => {
    await run(5, { fill_raw: 'last' }, (cached, fresh, start, end) => {
      const known = fresh.history.find((point) => point[1] !== null)?.[0] ?? end;
      for (const t of samples(Math.max(start, known), end)) {
        expect(drawnAt(cached.history, t), `at ${new Date(t).toISOString()}`).toBe(drawnAt(fresh.history, t));
      }
    });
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

describe('data pipeline: timeline series', () => {
  it('shows the state in effect at every moment of the chart, cached or not', async () => {
    await run(7, { timeline: true }, (cached, fresh, start, end, rows) => {
      for (let t = start; t < end; t += MIN + 7) {
        const truth = rowAt(rows, t)?.state;
        expect(drawnAt(fresh.states, t), `fresh at ${new Date(t).toISOString()}`).toBe(truth);
        expect(drawnAt(cached.states, t), `cached at ${new Date(t).toISOString()}`).toBe(truth);
      }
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
            (cached, fresh, _start, end, rows) => {
              // A fresh load that starts on an unavailable state can't open its first bucket on the last real state
              // with start_with_last, the cache can: they only agree on it when the load starts on a real state.
              const realStart = num(rowAt(rows, end - DAY - HOUR)?.state) !== null;
              const from = startWithLast && !realStart ? 1 : 0;
              expect(cached.history.slice(from), `at ${new Date(end).toISOString()}`).toEqual(fresh.history.slice(from));
            },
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
