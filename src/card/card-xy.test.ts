import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The points, trend lines and axes of `chart_type: xy` drawn by the card. Same browser stubs as card-hass.test.ts
let Card: any;
beforeAll(async () => {
  const g = globalThis as any;
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  g.getComputedStyle ??= () => ({ getPropertyValue: () => '' });
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  await import('../apexcharts-card');
  Card = g.customElements.get('apexcharts-card');
});

const DAY = 24 * 3600 * 1000;
const now = Date.UTC(2026, 5, 10, 9, 30);
beforeEach(() => vi.useFakeTimers({ now, toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());

const state = (entity_id: string, value: string, attributes = {}) => ({ entity_id, state: value, attributes, last_changed: new Date(now).toISOString(), last_updated: new Date(now).toISOString() });
// Of each day of the month d: the temperature d, the energy 30 - 2d, and 10 more a month before. No temperature on the 5th
const hass = {
  states: { 'sensor.energy': state('sensor.energy', '500', { friendly_name: 'Heat pump', unit_of_measurement: 'kWh' }), 'sensor.outside': state('sensor.outside', '10', { unit_of_measurement: '°C' }) },
  language: 'en',
  locale: { time_zone: 'server', first_weekday: 'monday' },
  config: { time_zone: 'UTC' },
  callWS: async ({ statistic_ids: [id], start_time, end_time }: { statistic_ids: string[]; start_time: string; end_time: string }) => {
    const [from, to] = [start_time, end_time].map((time) => new Date(time).getTime());
    const rows: Record<string, number>[] = [];
    for (let day = Math.ceil(from / DAY) * DAY; day < Math.min(to, now); day += DAY) {
      const at = new Date(day);
      const d = at.getUTCDate();
      if (id === 'sensor.outside' && d === 5) continue;
      rows.push({ start: day, end: day + DAY, change: 30 - 2 * d + (at.getUTCMonth() === 4 ? 10 : 0), mean: d });
    }
    return { [id]: rows };
  },
};
const energy = { entity: 'sensor.energy', statistics: { type: 'change' }, group_by: { duration: '1d' }, x: { entity: 'sensor.outside', statistics: { type: 'mean' } } };

const drawn = async (config: Record<string, unknown>, apexConfig: Record<string, unknown> = {}) => {
  const card = new Card();
  card._initialLoad = vi.fn();
  card.setConfig({ type: 'custom:apexcharts-card', chart_type: 'xy', cache: false, graph_span: '10d', ...config, ...apexConfig });
  card.hass = hass;
  const { start, end } = card._getSpanDates();
  await card._loadSeries(start, end, Date.now());
  const updateOptions = vi.fn();
  const collapsed: number[] = [];
  card._apexChart = { w: { globals: { collapsedSeriesIndices: collapsed, ancillaryCollapsedSeriesIndices: [], svgWidth: 500 } }, getState: () => ({}), updateOptions, update: vi.fn(), destroy: vi.fn() };
  Object.defineProperty(card, 'updateComplete', { value: Promise.resolve(true) });
  card._redrawGradientFills = vi.fn();
  const update = async () => {
    await card._updateData('loaded');
    return updateOptions.mock.calls[updateOptions.mock.calls.length - 1][0];
  };
  return { card, collapsed, update, options: await update() };
};

describe('an xy chart', () => {
  it('has a point for each whole day with both values, over an axis of round numbers', async () => {
    const { card, options } = await drawn({ series: [energy] });
    expect(options.series).toHaveLength(1);
    // From June 1 to 9: today isn't over, the 5th has no temperature
    expect(options.series[0].data).toEqual([1, 2, 3, 4, 6, 7, 8, 9].map((d) => [d, 30 - 2 * d]));
    expect(options.xaxis.min).toBeLessThanOrEqual(1);
    expect(options.xaxis.max).toBeGreaterThanOrEqual(9);
    expect((options.xaxis.max - options.xaxis.min) / options.xaxis.tickAmount).toBe(1);
    expect(options.annotations).toBeUndefined();
    // The header has the last point's
    expect(card._headerState[0]).toBe(12);
    expect(card._pointTime(0, 0)).toBe(Date.UTC(2026, 5, 1));
  });

  it('draws a trend line through the points of its series, which goes with them when they are hidden', async () => {
    const { options, collapsed, update } = await drawn({ series: [{ ...energy, trend: true }] });
    expect(options.series).toHaveLength(2);
    expect(options.series[1].data.map((point: number[]) => point.map((value) => +value.toFixed(6)))).toEqual([[1, 28], [9, 12]]);
    collapsed.push(0);
    expect((await update()).series[1].data).toEqual([]);
  });

  it('compares the previous period at its own temperatures, each with its trend', async () => {
    const { card, options } = await drawn({ series: [{ ...energy, compare: '-1month', trend: true }] });
    const [own, before, trend, trendBefore] = options.series.map(({ data }: { data: number[][] }) => data);
    expect(own[0]).toEqual([1, 28]);
    expect(before[0]).toEqual([1, 38]);
    expect([trend.length, trendBefore.length]).toEqual([2, 2]);
    expect(trendBefore[0][1] - trend[0][1]).toBeCloseTo(10);
    expect(card._comparedValues[0]).toBe(22);
  });

  it('shows the value of the last point in the header, not of a later day without a temperature', async () => {
    // Until the 5th
    const span = { offset: '-4d' };
    const { card, options } = await drawn({ span, series: [{ ...energy, invert: true, compare: '-1month' }] });
    expect(options.series[0].data[options.series[0].data.length - 1]).toEqual([4, -22]);
    expect(card._headerState[0]).toBe(22);
    expect(card._comparedValues[0]).toBe(32);
    // Nor of a day without an energy, eg. the elevation of the sun once it is down
    const sun = await drawn({ series: [{ ...energy, transform: 'return x > 16 ? x : null;' }] });
    expect(sun.card._headerState[0]).toBe(18);
  });

  it('draws the pairs of a data_generator, out of the header', async () => {
    const { card, options } = await drawn({ series: [energy, { entity: 'sensor.energy', name: 'Curve', type: 'line', data_generator: 'return [[-5.5, 40], [20.25, 3]];' }] });
    expect(options.series[1].data).toEqual([[-5.5, 40], [20.25, 3]]);
    expect(options.xaxis.min).toBeLessThanOrEqual(-5.5);
    expect(options.xaxis.max).toBeGreaterThanOrEqual(20.25);
    expect(card._pointTime(1, 0)).toBeUndefined();
    expect(card._stateShown(card._config.series[1])).toBe(false);
  });

  it('draws the pairs of a data_generator with a name for their x', async () => {
    const { card, options } = await drawn({ series: [{ entity: 'sensor.energy', data_generator: 'return [[1, 2], [3, 5]];', x: { name: 'Charge', unit: '%' }, trend: true }] });
    expect(options.series.map(({ data }: { data: number[][] }) => data)).toEqual([[[1, 2], [3, 5]], [[1, 2], [3, 5]]]);
    expect(card._graphs.map((graph: unknown) => !!graph)).toEqual([true, false, false]);
  });

  it('keeps the bounds of apex_config, and is the same without new data', async () => {
    const { options, update } = await drawn({ series: [energy], apex_config: { xaxis: { min: 0, tickAmount: 4 } } });
    expect([options.xaxis.min, options.xaxis.tickAmount, options.xaxis.max >= 9]).toEqual([undefined, undefined, true]);
    expect(JSON.stringify(await update())).toBe(JSON.stringify(options));
  });

  it('asks for room for the title of its axis in a section', () => {
    const rows = (config: Record<string, unknown>) => {
      const card = new Card();
      card.setConfig({ type: 'custom:apexcharts-card', chart_type: 'xy', header: { show: true, title: 'Energy', size: 'large' }, series: [energy], ...config });
      return card.getGridOptions().min_rows;
    };
    expect(rows({})).toBeGreaterThanOrEqual(rows({ layout: 'minimal' }));
  });

  it('fits a yaxis of the card to its points', async () => {
    const { options } = await drawn({ yaxis: [{ min: 0, max: '|+5|' }], series: [energy] });
    expect(options.yaxis[0]).toMatchObject({ min: 0, max: 33 });
  });
});
