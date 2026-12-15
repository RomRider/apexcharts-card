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

describe('color_threshold of a column series', () => {
  // The color of a column, whose `value` is the one drawn
  const color = (value: number, serie: Record<string, unknown>, card: Record<string, unknown> = {}) => {
    const c = new Card();
    const color_threshold = [
      { value: 0, color: '#00ff00' },
      { value: 50, color: '#ff0000' },
    ];
    c.setConfig({ type: 'custom:apexcharts-card', ...card, series: [{ entity: 'sensor.a', type: 'column', color_threshold, ...serie }] });
    c._resolveThresholds(new Date(0), new Date(1));
    return c._computeChartColors(false)[0]({ value });
  };

  it('compares the value of the series, also when invert draws it below zero', () => {
    expect([color(10, {}), color(80, {})]).toEqual(['#00ff00', '#ff0000']);
    expect([color(-10, { invert: true }), color(-80, { invert: true })]).toEqual(['#00ff00', '#ff0000']);
  });

  it('ignores invert in a pie, which draws the value as it is', () => {
    expect(color(80, { invert: true, type: undefined }, { chart_type: 'pie' })).toBe('#ff0000');
  });
});
