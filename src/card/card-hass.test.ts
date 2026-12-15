import { beforeAll, describe, expect, it, vi } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';

// Just enough browser for the card to load in Node: the test only uses its setConfig and hass setter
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

const hassWith = (state: string) =>
  ({
    states: { 'sensor.a': { entity_id: 'sensor.a', state, attributes: {}, last_updated: '', last_changed: '' } },
    language: 'en',
    locale: {},
    config: { time_zone: 'UTC' },
  }) as unknown as HomeAssistant;

const card = () => {
  const c = new Card();
  c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a' }] });
  return c;
};

describe('a statistic without an entity whose look-up fails', () => {
  it('is looked up again, at most once a minute', async () => {
    vi.useFakeTimers();
    try {
      const callWS = vi.fn().mockRejectedValue(new Error('Connection lost'));
      const c = new Card();
      // No browser to draw the chart in
      c._initialLoad = vi.fn();
      c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'gazpar:gas', statistics: { type: 'change' } }] });
      const update = async () => {
        c.hass = { ...hassWith('1'), callWS };
        await vi.advanceTimersByTimeAsync(0);
      };
      await update();
      await update();
      expect(callWS).toHaveBeenCalledTimes(1);
      expect(c._warning).toBe(true);
      await vi.advanceTimersByTimeAsync(60000);
      await update();
      await update();
      expect(callWS).toHaveBeenCalledTimes(2);
      callWS.mockResolvedValue([{ statistic_id: 'gazpar:gas', name: 'Gas' }]);
      await vi.advanceTimersByTimeAsync(60000);
      await update();
      expect(c._warning).toBe(false);
      await vi.advanceTimersByTimeAsync(60000);
      await update();
      expect(callWS).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });
});

// Some containers, like Tabbed Card, set hass to undefined while they build their cards
describe('hass set to undefined', () => {
  it('is ignored before the first hass', () => {
    const c = card();
    expect(() => (c.hass = undefined)).not.toThrow();
    c.hass = hassWith('1');
    expect(c._hass.states['sensor.a'].state).toBe('1');
  });

  it('keeps the last hass', () => {
    const c = card();
    c.hass = hassWith('1');
    expect(() => (c.hass = undefined)).not.toThrow();
    expect(c._hass.states['sensor.a'].state).toBe('1');
    c.hass = hassWith('2');
    expect(c._hass.states['sensor.a'].state).toBe('2');
  });
});
