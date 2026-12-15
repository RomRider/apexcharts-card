import { describe, expect, it, vi } from 'vitest';
import GraphEntry from './graphEntry';

// A browser whose IndexedDB can't be used: a corrupt profile, a full disk, a private window
vi.mock('localforage', () => {
  const broken = async () => {
    throw new Error('Internal error opening backing store for indexedDB.open.');
  };
  return { default: { config: () => undefined, getItem: broken, setItem: broken, removeItem: broken, iterate: broken, clear: broken } };
});

const HOUR = 3600 * 1000;

describe("a cache that can't be read or written", () => {
  it.each(['line', 'timeline'])('leaves the history loaded from Home Assistant (%s)', async (chart) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const now = Date.now();
    const at = new Date(now - HOUR).toISOString();
    const series = new GraphEntry(
      0,
      24 * HOUR,
      true,
      { entity: 'sensor.test', timeline: chart === 'timeline', group_by: { func: 'raw', duration: '1h', fill: 'last' } } as any,
      undefined,
    );
    series.hass = {
      states: { 'sensor.test': { state: '1', attributes: {}, last_updated: at, last_changed: at } },
      callApi: async () => [[{ state: '1', last_changed: at, last_updated: at }]],
    } as any;
    expect(await series._updateHistory(new Date(now - 24 * HOUR), new Date(now))).toBe(true);
  });
});
