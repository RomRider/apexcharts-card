import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as pjson from '../../package.json';

const store = vi.hoisted(() => new Map<string, unknown>());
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
      for (const [key, value] of store) callback(structuredClone(value), key);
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
  it('never reads an entry of another version: it waits for the purge', async () => {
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
    await load();
    // The entry another version of the card wrote, with a value this one would never show
    const [key] = [...store.keys()];
    const old = store.get(key) as ReturnType<typeof entry>;
    store.set(key, { ...old, card_version: '1.0.0', data: [[now - 2 * HOUR, 99]] });
    requests.length = 0;
    const series = await load();
    expect(series.history.some(([, value]) => value === 99)).toBe(false);
    expect(requests[0]).not.toContain('skip_initial_state');
  });
});
