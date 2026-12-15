import { beforeAll, describe, expect, it } from 'vitest';

// Just enough browser for the card to load in Node (see card-hass.test.ts)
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

const BELOW_ZERO = [
  [0, -20],
  [1, -100],
];

function fill(config: Record<string, unknown>, serie: Record<string, unknown> = {}) {
  const c = new Card();
  c.setConfig({
    type: 'custom:apexcharts-card',
    series: [{ entity: 'sensor.a', type: 'area', color: '#ff0000', ...serie }, { entity: 'sensor.b' }],
    ...config,
  });
  return c._computeGradientFill(false, [{ data: BELOW_ZERO }, { data: BELOW_ZERO }]);
}

describe('the fade of the areas of the modern layout', () => {
  it('goes towards zero without a color_threshold in the chart', () => {
    expect(fill({})?.gradient.colorStops.map((stops: { opacity: number }[]) => stops.map((s) => s.opacity))).toEqual([
      [0, 0.5],
      [],
    ]);
  });

  it('leaves a gradient of apex_config as it is', () => {
    expect(fill({ apex_config: { fill: { gradient: { opacityTo: 0.3 } } } })).toBeUndefined();
  });

  it('is not sent to a chart without one', () => {
    expect(fill({ layout: 'classic' })).toBeUndefined();
    expect(fill({}, { fade: false })).toBeUndefined();
    expect(fill({}, { type: 'line' })).toBeUndefined();
  });
});
