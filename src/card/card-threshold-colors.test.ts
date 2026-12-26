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

  it('compares the value of a radialBar too, which is drawn as a percentage of min..max', () => {
    const radial = (percent: number, serie: Record<string, unknown> = {}) =>
      color(percent, { type: undefined, ...serie }, { chart_type: 'radialBar' });
    expect([radial(40), radial(60)]).toEqual(['#00ff00', '#ff0000']);
    // 40 and 80 of 0..100 W, then of 0..1000 W
    expect([radial(4, { max: 1000 }), radial(8, { max: 1000 })]).toEqual(['#00ff00', '#ff0000']);
    // 30 and 60 of -100..100
    expect([radial(65, { min: -100 }), radial(80, { min: -100 })]).toEqual(['#00ff00', '#ff0000']);
  });
});

describe('colors of the compared periods', () => {
  const colors = (serie: Record<string, unknown>) => {
    const c = new Card();
    c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a', compare: 1, ...serie }] });
    return c._computeChartColors(false);
  };

  it('are fainter when the color is transparent, which ApexCharts draws without the opacity of the series', () => {
    expect(colors({ color: 'rgba(255, 152, 0, 0.5)' })).toEqual(['#ff980080', '#ff980066']);
    expect(colors({ color: 'rgba(255, 152, 0, 0.5)', type: 'column' })).toEqual(['#ff980080', '#ff980040']);
  });

  it('fade with the opacity of the points of an xy chart, those of the series too', () => {
    const c = new Card();
    const serie = { entity: 'sensor.a', color: 'rgba(255, 152, 0, 0.5)', opacity: 0.4, compare: 1, data_generator: 'return [[1, 2]];' };
    c.setConfig({ type: 'custom:apexcharts-card', chart_type: 'xy', series: [serie] });
    expect(c._computeChartColors(false)).toEqual(['#ff980033', '#ff98001a']);
  });

  it('are those of the series otherwise, and for an area, whose line does not fade', () => {
    expect(colors({ color: '#ff9800' })).toEqual(['#ff9800', '#ff9800']);
    expect(colors({ color: 'rgba(255, 152, 0, 0.5)', type: 'area', opacity: 0.5 })).toEqual(['#ff980080', '#ff980080']);
  });

  it('are those of compare_styles, over color_threshold too', () => {
    const grey = { compare_styles: [{ color: '#888888' }] };
    expect(colors({ color: '#ff9800', ...grey })).toEqual(['#ff9800', '#888888']);
    const c = new Card();
    const color_threshold = [{ value: 0, color: '#ff0000' }];
    c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a', type: 'column', compare: 1, color_threshold, ...grey }] });
    c._resolveThresholds(new Date(0), new Date(1));
    const [own, copy] = c._computeChartColors(false);
    expect([own({ value: 1 }), copy]).toEqual(['#ff0000', '#888888']);
  });

  it('are those of compare_styles for a period ticked in the range_selector, on the series that has some', () => {
    const c = new Card();
    c.setConfig({
      type: 'custom:apexcharts-card',
      range_selector: { compare: { choices: [1, '-1y'], default: [1, '-1y'] }, presets: ['this_week'] },
      series: [
        { entity: 'sensor.a', color: '#ff9800', compare_styles: [{ offset: '-1span', color: '#888888' }, { offset: '-1y', color: '#00ff00' }] },
        { entity: 'sensor.b', color: '#0000ff' },
      ],
    });
    expect(c._computeChartColors(false)).toEqual(['#ff9800', '#0000ff', '#888888', '#00ff00', '#0000ff', '#0000ff']);
  });

  it('are those of compare_styles for the bars of a series with entities', () => {
    const c = new Card();
    const entities = [{ entity: 'sensor.a', name: 'A' }, { entity: 'sensor.b', name: 'B' }];
    c.setConfig({
      type: 'custom:apexcharts-card',
      chart_type: 'bar',
      series: [{ name: 'Energy', color: '#ff9800', compare: true, compare_styles: [{ color: '#888888' }], entities }],
    });
    expect(c._computeChartColors(false)).toEqual(['#ff9800', '#888888']);
  });
});
