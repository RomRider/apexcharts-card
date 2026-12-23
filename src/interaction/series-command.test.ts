import { describe, expect, it } from 'vitest';
import { readCommand, runCommand, SeriesChart, SeriesRef } from './series-command';

const command = (config: Record<string, unknown>) => readCommand({ action: 'fire-dom-event', apexcharts_card: config });

describe('readCommand, what a button asks in its fire-dom-event', () => {
  it('ignores the events meant for other cards', () => {
    expect(readCommand(undefined)).toBeUndefined();
    expect(readCommand(null)).toBeUndefined();
    expect(readCommand({ action: 'fire-dom-event', browser_mod: { service: 'x' } })).toBeUndefined();
  });

  it('takes one series or a list', () => {
    const one = command({ action: 'toggle-series', chart_id: 'climate', series: { entity: 'sensor.a' } });
    expect(one).toEqual({ action: 'toggle-series', chart_id: 'climate', series: [{ entity: 'sensor.a' }] });
    const series = [{ entity: 'sensor.a', attribute: 'x' }, { index: 0 }, { id: 'low' }];
    expect(command({ action: 'hide-series', series })?.series).toEqual(series);
  });

  it('needs series, except to show them all', () => {
    expect(command({ action: 'show-series' })?.series).toBeUndefined();
    for (const action of ['toggle-series', 'isolate-series', 'hide-series']) {
      expect(() => command({ action })).toThrow(/series/);
      expect(() => command({ action, series: [] })).toThrow(/series/);
    }
  });

  it('refuses mistakes', () => {
    expect(() => readCommand({ apexcharts_card: 'toggle-series' })).toThrow(/action/);
    expect(() => command({ action: 'toggle' })).toThrow(/action/);
    expect(() => command({ action: 'show-series', chart_id: 1 })).toThrow(/chart_id/);
    for (const series of ['sensor.a', [null], {}, { index: '1' }, { entity: 'sensor.a', index: 1 }, { id: 1 }, { id: 'a', index: 1 }]) {
      expect(() => command({ action: 'toggle-series', series })).toThrow(/series/);
    }
  });
});

// A chart whose series can be hidden and shown: `hidden` are the positions hidden now
function fakeChart(entities: (string | Partial<SeriesRef>)[], hidden: number[] = [], chartId?: string) {
  const collapsed = [...hidden];
  const member: SeriesChart = {
    chartId,
    series: entities.map((entity, index) => ({ entity: '', index, ...(typeof entity === 'string' ? { entity } : entity) })),
    chart: {
      w: {
        globals: {
          axisCharts: true,
          collapsedSeriesIndices: collapsed,
          ancillaryCollapsedSeriesIndices: [],
          seriesYAxisReverseMap: {},
        },
        dom: {},
      },
      legend: {
        legendHelpers: {
          toggleDataSeries: (index, isHidden) => {
            if (isHidden) collapsed.splice(collapsed.indexOf(index), 1);
            else collapsed.push(index);
          },
        },
      },
    },
  };
  return { member, hidden: () => [...collapsed].sort() };
}
type Fake = ReturnType<typeof fakeChart>;
const run = (config: Record<string, unknown>, ...charts: Fake[]) => {
  const read = command(config);
  expect(read).toBeDefined();
  if (read) runCommand(read, charts.map((c) => c.member));
  return charts.map((c) => c.hidden());
};

describe('runCommand: the charts and series it reaches', () => {
  const hide = { action: 'hide-series', series: { entity: 'a' } };

  it('reaches the charts with that chart_id, or every chart without one', () => {
    const charts = () => [fakeChart(['a', 'b'], [], 'x'), fakeChart(['a', 'b'], [], 'y'), fakeChart(['a', 'b'])];
    expect(run({ ...hide, chart_id: 'x' }, ...charts())).toEqual([[0], [], []]);
    expect(run(hide, ...charts())).toEqual([[0], [0], [0]]);
  });

  it('reaches every series of an entity, or those of an attribute', () => {
    const series = ['a', { entity: 'a', attribute: 'x' }, 'b'];
    expect(run(hide, fakeChart(series))).toEqual([[0, 1]]);
    expect(run({ ...hide, series: { entity: 'a', attribute: 'x' } }, fakeChart(series))).toEqual([[1]]);
  });

  it('counts `index` in the config: series out of the chart count too', () => {
    const chart = fakeChart([{ entity: 'a', index: 1 }, { entity: 'b', index: 2 }]);
    expect(run({ ...hide, series: { index: 2 } }, chart)).toEqual([[1]]);
  });

  it('reaches the series with that id, and its compared periods', () => {
    const chart = fakeChart(['a', { entity: 'a', id: 'max' }, { entity: 'a', id: 'max', index: 2, compare_of: 1 }]);
    expect(run({ ...hide, series: { id: 'max' } }, chart)).toEqual([[1, 2]]);
  });

  it('takes the compared periods of the series along', () => {
    const chart = fakeChart(['a', 'a', { entity: 'a', index: 2, compare_of: 1 }]);
    expect(run({ ...hide, series: { index: 1 } }, chart)).toEqual([[1, 2]]);
  });

  it('leaves alone a chart without any of the series', () => {
    expect(run({ action: 'isolate-series', series: { entity: 'a' } }, fakeChart(['b', 'c']))).toEqual([[]]);
  });

  it('reaches a place of the chart that draws several series through any of them, none in a place without', () => {
    // A category chart's: a series and its entries, a treemap's group, an empty slot
    const chart = fakeChart(['', '', '']);
    chart.member.series = [[{ id: 'energy', entity: '', index: 0 }, { entity: 'b', index: 3 }], [{ entity: 'c', index: 1 }], []];
    expect(run({ ...hide, series: { entity: 'b' } }, chart)).toEqual([[0]]);
    expect(run({ ...hide, series: { id: 'energy' } }, chart)).toEqual([[0]]);
    expect(run({ action: 'isolate-series', series: { index: 1 } }, chart)).toEqual([[0, 2]]);
  });
});

describe('runCommand: show-series and hide-series', () => {
  it('give the same result however often they run', () => {
    const chart = fakeChart(['a', 'b'], [0]);
    expect(run({ action: 'hide-series', series: { entity: 'a' } }, chart)).toEqual([[0]]);
    expect(run({ action: 'show-series', series: { entity: 'a' } }, chart)).toEqual([[]]);
    expect(run({ action: 'show-series', series: { entity: 'a' } }, chart)).toEqual([[]]);
  });

  it('show every series without `series`', () => {
    expect(run({ action: 'show-series' }, fakeChart(['a', 'b'], [0, 1]), fakeChart(['c'], [0]))).toEqual([[], []]);
  });
});

describe('runCommand: toggle-series', () => {
  const toggle = { action: 'toggle-series', series: [{ entity: 'a' }, { entity: 'b' }] };

  it('hides them all when one is shown in any chart, whatever the order of the charts', () => {
    expect(run(toggle, fakeChart(['a', 'c'], [0]), fakeChart(['b', 'c']))).toEqual([[0], [0]]);
    expect(run(toggle, fakeChart(['b', 'c']), fakeChart(['a', 'c'], [0]))).toEqual([[0], [0]]);
    expect(run(toggle, fakeChart(['a', 'b'], [1]))).toEqual([[0, 1]]);
  });

  it('shows them all when every one is hidden', () => {
    expect(run(toggle, fakeChart(['a', 'c'], [0, 1]), fakeChart(['b'], [0]))).toEqual([[1], []]);
  });
});

describe('runCommand: isolate-series', () => {
  const isolate = { action: 'isolate-series', series: [{ entity: 'a' }, { entity: 'b' }] };

  it('shows only them, then every series again', () => {
    const charts = [fakeChart(['a', 'b', 'c'], [1]), fakeChart(['c', 'a', 'd'])];
    expect(run(isolate, ...charts)).toEqual([[2], [0, 2]]);
    expect(run(isolate, ...charts)).toEqual([[], []]);
  });

  it('isolates them everywhere when only some charts do', () => {
    expect(run(isolate, fakeChart(['a', 'c'], [1]), fakeChart(['b', 'c']))).toEqual([[1], [1]]);
  });
});
