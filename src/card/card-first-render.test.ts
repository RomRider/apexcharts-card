import { beforeAll, describe, expect, it, vi } from 'vitest';

// The chart's first draw, before any data: a formatter of apex_config that fails on no data must not stop the data
// from loading (#1381). Just enough browser for the card to load in Node (see card-hass.test.ts)
vi.mock('apexcharts', () => ({
  default: class {
    // As ApexCharts does when a formatter throws while it draws
    render = () => Promise.reject(new TypeError("can't access property 'toFixed', value is undefined"));
    addEventListener() {}
  },
}));

let Card: any;
beforeAll(async () => {
  const g = globalThis as any;
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  g.requestAnimationFrame ??= (run: () => void) => setTimeout(run);
  await import('../apexcharts-card');
  Card = g.customElements.get('apexcharts-card');
});

describe('the first draw of a chart', () => {
  it('loads the data even when apex_config code fails on the empty chart', async () => {
    const c = new Card();
    const graph = { addEventListener() {}, querySelector: () => null };
    const root = { querySelector: (selector: string) => (selector === '#graph' ? graph : null) };
    Object.defineProperties(c, {
      isConnected: { value: true },
      updateComplete: { get: () => Promise.resolve(true) },
      shadowRoot: { value: root },
      renderRoot: { value: root },
    });
    c.setConfig({ type: 'custom:apexcharts-card', chart_type: 'donut', series: [{ entity: 'sensor.a' }] });
    c._hass = { states: {}, language: 'en', locale: {}, config: { time_zone: 'UTC' } };
    const firstLoad = vi.spyOn(c, '_firstDataLoad').mockImplementation(() => undefined);
    await c._initialLoad();
    expect(firstLoad).toHaveBeenCalled();
  });
});
