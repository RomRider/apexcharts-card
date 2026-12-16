import { beforeAll, describe, expect, it, vi } from 'vitest';
import { STATISTICS_SAVED_AFTER } from '../data/follow-statistics';

// When a card with `statistics` updates. Just enough browser for the card to load in Node (see card-hass.test.ts)
let Card: any;
beforeAll(async () => {
  const g = globalThis as any;
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  await import('../apexcharts-card');
  Card = g.customElements.get('apexcharts-card');
});

const events: Record<string, () => void> = {};
const unsubscribed = vi.fn();
const hassWith = (state: string) => ({
  states: Object.fromEntries(['sensor.a', 'sensor.b'].map((id) => [id, { entity_id: id, state, attributes: {}, last_updated: '', last_changed: '' }])),
  language: 'en',
  locale: {},
  config: { time_zone: 'UTC' },
  connection: {
    subscribeEvents: async (callback: () => void, event: string) => {
      events[event] = callback;
      return unsubscribed;
    },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  },
});

const STATISTICS = { entity: 'sensor.a', statistics: { type: 'mean', period: 'hour' } };

// A card in the page, its data loaded once. `updates` counts the updates it asks for afterwards
function cardWith(...series: Record<string, unknown>[]) {
  const c = new Card();
  c._initialLoad = vi.fn();
  Object.defineProperty(c, 'isConnected', { value: true });
  c.setConfig({ type: 'custom:apexcharts-card', series });
  c._dataLoaded = true;
  c._updateAfterDelay = vi.fn();
  c.hass = hassWith('1');
  c._updateAfterDelay.mockClear();
  return { c, updates: c._updateAfterDelay as ReturnType<typeof vi.fn> };
}

describe('a series with statistics', () => {
  it("doesn't update with the states, which give no new statistics", () => {
    const { c, updates } = cardWith(STATISTICS);
    c.hass = hassWith('2');
    expect(updates).not.toHaveBeenCalled();
    // The header of `in_header: raw`, the names... still follow them
    expect(c._entities[0].state).toBe('2');
  });

  it('loads its data the first time', () => {
    const { c } = cardWith(STATISTICS);
    c._dataLoaded = false;
    c._firstDataLoad = vi.fn();
    c.hass = hassWith('2');
    expect(c._firstDataLoad).toHaveBeenCalled();
  });

  it('updates with the states when its legend shows them, or when another series follows them', () => {
    for (const { c, updates } of [
      cardWith({ ...STATISTICS, show: { legend_value: 'raw' } }),
      cardWith(STATISTICS, { entity: 'sensor.b' }),
      cardWith({ entity: 'sensor.a' }),
    ]) {
      c.hass = hassWith('2');
      expect(updates).toHaveBeenCalledTimes(1);
    }
  });

  it('updates when Home Assistant has new ones, asked again', () => {
    vi.useFakeTimers();
    try {
      const { c, updates } = cardWith(STATISTICS);
      const told = vi.spyOn(c._graphs[0], 'newStatistics');
      events.recorder_5min_statistics_generated();
      vi.advanceTimersByTime(STATISTICS_SAVED_AFTER);
      expect(updates).toHaveBeenCalledTimes(1);
      expect(told.mock.calls).toEqual([[false]]);
      events.recorder_hourly_statistics_generated();
      vi.advanceTimersByTime(STATISTICS_SAVED_AFTER);
      expect(updates).toHaveBeenCalledTimes(2);
      expect(told.mock.calls).toEqual([[false], [true]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('follows update_interval instead, which asks for them again each time', () => {
    const { c, updates } = cardWith(STATISTICS);
    c.setConfig({ type: 'custom:apexcharts-card', update_interval: '1min', series: [STATISTICS] });
    c._newStatistics(true);
    expect(updates).not.toHaveBeenCalled();
    const told = vi.spyOn(c._graphs[0], 'newStatistics');
    c._updateData = vi.fn();
    c._updating = false;
    c._updateOnInterval();
    expect(told).toHaveBeenCalledWith(true);
    expect(c._updateData).toHaveBeenCalledTimes(1);
  });

  it("only a card in the page with statistics asks for Home Assistant's events, until it leaves", async () => {
    const { c } = cardWith(STATISTICS);
    expect(c._statisticsUnsub).toBeDefined();
    unsubscribed.mockClear();
    c._leave();
    await Promise.resolve();
    await Promise.resolve();
    expect(unsubscribed).toHaveBeenCalledTimes(2);
    expect(c._statisticsUnsub).toBeUndefined();
    expect(cardWith({ entity: 'sensor.a' }).c._statisticsUnsub).toBeUndefined();
    const edges = { entity: 'sensor.a', type: 'rangeArea', range: { low: { entity: 'sensor.b', statistics: { type: 'min' } }, high: { entity: 'sensor.b' } } };
    expect(cardWith(edges).c._statisticsUnsub).toBeDefined();
  });
});
