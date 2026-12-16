import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { UPDATE_SPACING, UPDATE_WAIT } from './const';

// When a card updates, and what it follows Home Assistant's live feed for. Just enough browser for the card to load
// in Node (see card-hass.test.ts)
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

const NOW = Date.UTC(2026, 5, 15, 12);
const HOUR = 3600 * 1000;
beforeEach(() => void vi.useFakeTimers({ now: NOW }));
afterEach(() => void vi.useRealTimers());

const hassWith = (state: string) => ({
  states: { 'sensor.a': { entity_id: 'sensor.a', state, attributes: {}, last_updated: '', last_changed: '' } },
  language: 'en',
  locale: {},
  config: { time_zone: 'UTC' },
});

const card = (config: Record<string, unknown> = {}) => {
  const c = new Card();
  c._initialLoad = vi.fn();
  c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a' }], ...config });
  c.hass = hassWith('1');
  return c;
};

describe('the series follow the live feed', () => {
  // Whether each series is asked for a window up to now
  const live = async (config: Record<string, unknown>, change: (c: any) => void = () => undefined) => {
    const c = card(config);
    change(c);
    c._graphs = c._graphs.map(() => ({ _updateHistory: vi.fn(async () => true), loadOnce: vi.fn(async () => true) }));
    const { start, end } = c._getSpanDates();
    // The card reads the time again after its window
    const now = Date.now() + 5;
    await c._loadSeries(start, end, now);
    await c._loadSeries(start, end, now, true);
    return c._graphs.map((graph: any) => {
      const [[, , update]] = graph._updateHistory.mock.calls;
      const [[, , once]] = graph.loadOnce.mock.calls;
      expect(once).toBe(update);
      return update;
    });
  };

  it('in a window that holds now', async () => {
    expect(await live({})).toEqual([true]);
    expect(await live({ graph_span: '1d', span: { start: 'day' } })).toEqual([true]);
    expect(await live({ graph_span: '1d', span: { end: 'day' } })).toEqual([true]);
  });

  it('not in one that ended, or that starts later', async () => {
    expect(await live({ graph_span: '1d', span: { end: 'day', offset: '-1d' } })).toEqual([false]);
    expect(await live({ graph_span: '1d', span: { start: 'day', offset: '+1d' } })).toEqual([false]);
    const series = [{ entity: 'sensor.a' }, { entity: 'sensor.a', offset: '-1d' }, { entity: 'sensor.a', compare: '-1d' }];
    expect(await live({ series })).toEqual([true, false, true, false]);
  });

  it('not once the arrows moved it', async () => {
    const config = { range_selector: { presets: ['today'], navigation: true } };
    expect(await live(config)).toEqual([true]);
    expect(await live(config, (c) => (c._rangeShift = -1))).toEqual([false]);
  });
});

describe('new states', () => {
  // A card whose chart is drawn. `updates`: when each update ran, in ms after NOW
  const drawn = (config: Record<string, unknown> = {}) => {
    const c = card(config);
    c._dataLoaded = true;
    c._updating = false;
    c._lastUpdated = new Date(NOW - 10 * HOUR);
    const updates: number[] = [];
    c._updateData = async () => {
      c._waitsForDelay = false;
      c._lastUpdated = new Date();
      updates.push(Date.now() - NOW);
      c._updating = false;
    };
    return { c, updates };
  };

  it('are drawn a moment later, once for the state and the history that follows it', () => {
    const { c, updates } = drawn();
    c.hass = hassWith('2');
    vi.advanceTimersByTime(350);
    c._graphs[0]._onNewStates();
    vi.advanceTimersByTime(10 * UPDATE_SPACING);
    expect(updates).toEqual([UPDATE_WAIT]);
    // Nothing left for another update
    expect(c._stateChanged).toBe(false);
  });

  it('are drawn when the history comes later than the state', () => {
    const { c, updates } = drawn();
    c.hass = hassWith('2');
    vi.advanceTimersByTime(UPDATE_WAIT + 100);
    c._graphs[0]._onNewStates();
    vi.advanceTimersByTime(10 * UPDATE_SPACING);
    expect(updates).toEqual([UPDATE_WAIT, UPDATE_WAIT + UPDATE_SPACING]);
  });

  it('that keep coming update the chart at a steady pace', () => {
    const { c, updates } = drawn();
    for (let i = 0; i < 60; i++) {
      c.hass = hassWith(String(i));
      vi.advanceTimersByTime(100);
    }
    expect(updates).toEqual([0, 1, 2, 3].map((i) => UPDATE_WAIT + i * UPDATE_SPACING));
  });

  it('are drawn after the update that runs', () => {
    const { c } = drawn();
    c._updating = true;
    c._graphs[0]._onNewStates();
    expect(c._stateChanged).toBe(true);
  });

  it("wait their turn even when this device's clock was set back", () => {
    const { c, updates } = drawn();
    c._lastUpdated = new Date(NOW + 5 * HOUR);
    c.hass = hassWith('2');
    vi.advanceTimersByTime(UPDATE_SPACING);
    expect(updates).toEqual([UPDATE_SPACING]);
  });

  it('of the edges of a range are drawn too', () => {
    const series = [{ entity: 'sensor.a', type: 'rangeArea', range: { low: { attribute: 'low' }, high: { attribute: 'high' } } }];
    const { c, updates } = drawn({ series });
    c._graphs[0]._edges[1]._onNewStates();
    vi.advanceTimersByTime(UPDATE_WAIT);
    expect(updates.length).toBe(1);
  });

  it("don't update a chart with update_interval, nor one in the past", () => {
    const interval = drawn({ update_interval: '1h' });
    const past = drawn({ range_selector: { presets: ['today'], navigation: true } });
    past.c._rangeShift = -1;
    for (const { c, updates } of [interval, past]) {
      c._graphs[0]._onNewStates();
      vi.advanceTimersByTime(10 * UPDATE_SPACING);
      expect(updates).toEqual([]);
    }
  });

  it('wait no longer with update_delay, which is still accepted', () => {
    const { c, updates } = drawn({ update_delay: '10s' });
    c.hass = hassWith('2');
    vi.advanceTimersByTime(UPDATE_WAIT);
    expect(updates).toEqual([UPDATE_WAIT]);
    expect(() => card({ update_delay: 'soon' })).not.toThrow();
  });
});

describe('a series that is no longer shown', () => {
  const closed = (c: any) => c._graphs.map((graph: any) => vi.spyOn(graph, 'close'));

  it('stops following its history when the card leaves the page', () => {
    const c = card();
    const [close] = closed(c);
    c._leave();
    expect(close).toHaveBeenCalled();
  });

  it('or when another config replaces it, not when it is still there', () => {
    const c = card({ series: [{ entity: 'sensor.a' }, { entity: 'sensor.a', attribute: 'power' }] });
    c._graphs.forEach((graph: any) => (graph.loaded = true));
    const [kept, replaced] = closed(c);
    c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a', color: 'red' }] });
    expect(kept).not.toHaveBeenCalled();
    expect(replaced).toHaveBeenCalled();
  });

  it('or when a config with a mistake replaces it', () => {
    const c = card();
    const [close] = closed(c);
    expect(() => c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a' }], graph_span: 'x' })).toThrow();
    expect(c._graphs.length).toBe(1);
    const mistake = { series: [{ entity: 'sensor.a', attribute: 'power', color_threshold: [{ value: 'x%', color: 'red' }] }] };
    expect(() => c.setConfig({ type: 'custom:apexcharts-card', ...mistake })).toThrow();
    expect(close).toHaveBeenCalled();
  });
});
