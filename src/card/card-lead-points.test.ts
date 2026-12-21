import { beforeAll, describe, expect, it } from 'vitest';

// Just enough browser for the card to load in Node (see card-hass.test.ts)
let Card: any;
let GraphEntry: any;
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
  GraphEntry = (await import('../data/graphEntry')).default;
});

const HOUR = 3600 * 1000;
const START = Date.UTC(2024, 0, 1, 10);
const END = START + 4 * HOUR;

// Hourly statistics drawn at their start: 100 the hour before the window and -50 the one after it only draw the line
// in and out of the chart
function cardWithStatistics() {
  const c = new Card();
  c.setConfig({
    type: 'custom:apexcharts-card',
    experimental: { color_threshold: true },
    series: [
      {
        entity: 'sensor.a',
        statistics: { type: 'mean', period: 'hour', align: 'start' },
        color_threshold: [
          { value: '0%', color: 'blue' },
          { value: '100%', color: 'red' },
        ],
      },
    ],
  });
  const graph = new GraphEntry(0, 4 * HOUR, false, c._config.series[0], undefined);
  graph._computedHistory = [
    [START - HOUR, 100],
    [START, 10],
    [START + HOUR, 20],
    [START + 2 * HOUR, 15],
    [START + 3 * HOUR, 12],
    [END, -50],
  ];
  graph._leadIn = 1;
  graph._leadOut = 1;
  c._graphs = [graph];
  return c;
}

describe('the points of statistics outside the chart', () => {
  it('count in no header stat', () => {
    const c = cardWithStatistics();
    expect(c._seriesStats(c._config.series[0], ['min', 'max', 'first', 'last'], new Date(START), new Date(END))).toEqual([10, 20, 10, 12]);
  });

  it('count in no color_threshold percentage', () => {
    const c = cardWithStatistics();
    c._resolveThresholds(new Date(START), new Date(END));
    expect(c._config.series[0].thresholds.map((t: { value: number }) => t.value)).toEqual([10, 20]);
  });

  // #1412
  it('have no data label, where the chart draws them', () => {
    const c = cardWithStatistics();
    const outside = (...times: number[]) => times.map((time) => c._outsideChart(0, time));
    expect(outside(START - HOUR, START, START + 3 * HOUR, END)).toEqual([true, false, false, true]);
    // Moved by its time_delta
    c._seriesTimeDelta = [HOUR];
    expect(outside(START - HOUR, START, END, END + HOUR)).toEqual([false, true, false, true]);
  });

  it('have no data label on a band that follows their line', () => {
    const c = cardWithStatistics();
    c._graphs.push(Object.assign(new GraphEntry(1, 4 * HOUR, false, { ...c._config.series[0], type: 'rangeArea' }, undefined), { followed: [c._graphs[0], undefined] }));
    expect([START - HOUR, START, END].map((time) => c._outsideChart(1, time))).toEqual([true, false, true]);
  });
});
