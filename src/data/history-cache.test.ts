import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as pjson from '../../package.json';

const store = vi.hoisted(() => new Map<string, unknown>());
// How many entries were gone through
const reading = vi.hoisted(() => ({ entries: 0 }));
// The browser's IndexedDB, in memory: going through the entries takes a while, like in a browser
vi.mock('localforage', () => ({
  default: {
    config: () => undefined,
    getItem: async (key: string) => (store.has(key) ? structuredClone(store.get(key)) : null),
    setItem: async (key: string, value: unknown) => {
      store.set(key, structuredClone(value));
      return value;
    },
    removeItem: async (key: string) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      store.delete(key);
    },
    iterate: async (callback: (value: unknown, key: string) => void) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      for (const [key, value] of store) {
        reading.entries++;
        callback(structuredClone(value), key);
      }
    },
    clear: async () => store.clear(),
  },
}));

const HOUR = 3600 * 1000;
const entry = (version: string, lastFetched: number, span = 24 * HOUR) => ({
  span,
  card_version: version,
  last_fetched: new Date(lastFetched),
  data: [],
});

beforeEach(() => {
  store.clear();
  vi.resetModules();
});

describe('purgeCache', () => {
  it('removes the entries of other versions, old compressed ones and the ones older than their span', async () => {
    const now = Date.now();
    store.set('a-raw', entry(pjson.version, now - HOUR));
    store.set('b-raw', entry('1.0.0', now - HOUR));
    store.set('c', entry(pjson.version, now - HOUR));
    store.set('d-raw', entry(pjson.version, now - 2 * HOUR, HOUR));
    const { purgeCache } = await import('./history-cache');
    await purgeCache(pjson.version, now);
    expect([...store.keys()]).toEqual(['a-raw']);
  });
});

describe('a series loading as the card loads', () => {
  const now = Date.now();
  const requests: string[] = [];
  const hass = {
    config: { time_zone: 'UTC' },
    locale: {},
    states: { 'sensor.test': { state: '1', last_changed: '', last_updated: '' } },
    callApi: async (_method: string, url: string) => {
      requests.push(url);
      return [[{ state: '1', last_changed: new Date(now - HOUR).toISOString(), last_updated: new Date(now - HOUR).toISOString() }]];
    },
  };
  const load = async () => {
    // A new page: the modules load again
    vi.resetModules();
    requests.length = 0;
    const GraphEntry = (await import('./graphEntry')).default;
    const series = new GraphEntry(
      0,
      24 * HOUR,
      true,
      { entity: 'sensor.test', group_by: { func: 'raw', duration: '1h', fill: 'last' } } as any,
      undefined,
    );
    series.hass = hass as any;
    await series._updateHistory(new Date(now - 24 * HOUR), new Date(now));
    return series;
  };
  // Changes the only entry, with a value the history of Home Assistant doesn't have
  const change = (changes: object) => {
    const [key] = [...store.keys()];
    store.set(key, { ...(store.get(key) as object), data: [[now - 2 * HOUR, 99]], ...changes });
  };
  const values = (series: { history: [number, number | null][] }) => series.history.map(([, value]) => value);

  it('reads its entry', async () => {
    await load();
    change({});
    expect(values(await load())).toContain(99);
    expect(requests[0]).toContain('skip_initial_state');
  });

  it('never reads an entry of another version, nor one older than its span', async () => {
    await load();
    for (const stale of [{ card_version: '1.0.0' }, { last_fetched: new Date(now - 25 * HOUR) }]) {
      change(stale);
      expect(values(await load())).not.toContain(99);
      expect(requests[0]).not.toContain('skip_initial_state');
    }
  });

  it("doesn't wait for the purge, which reads every entry", async () => {
    await load();
    store.set('other-raw', entry('1.0.0', now - HOUR));
    reading.entries = 0;
    await load();
    expect(reading.entries).toBe(0);
    expect(store.has('other-raw')).toBe(true);
  });
});

describe('purgeLater', () => {
  it('purges once the charts had time to load', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      store.set('old-raw', entry('1.0.0', Date.now()));
      const { purgeLater } = await import('./history-cache');
      purgeLater();
      await vi.advanceTimersByTimeAsync(5000);
      expect(store.has('old-raw')).toBe(true);
      await vi.advanceTimersByTimeAsync(10000);
      expect(store.has('old-raw')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
