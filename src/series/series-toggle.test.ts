import { describe, expect, it } from 'vitest';
import {
  gestureAction,
  highlightSeriesAt,
  isolateSeriesAt,
  seriesHiddenAt,
  setSeriesHiddenAt,
  TOGGLE_SERIES,
  toggleSeriesAt,
} from './series-toggle';

describe('gestureAction, the action a tap, hold or double tap runs', () => {
  const actions = {
    tap_action: { action: TOGGLE_SERIES },
    hold_action: { action: 'more-info' },
  };

  it('is the action set for that gesture', () => {
    expect(gestureAction(actions, 'tap')).toEqual({ action: 'toggle-series' });
    expect(gestureAction(actions, 'hold')).toEqual({ action: 'more-info' });
  });

  it('is undefined for a gesture without an action, Home Assistant then runs its default', () => {
    expect(gestureAction(actions, 'double_tap')).toBeUndefined();
    expect(gestureAction(undefined, 'tap')).toBeUndefined();
  });
});

// A chart as far as the helpers below see it: ApexCharts' globals, its legend and the series' elements
function fakeChart(axisCharts = true, collapsed: number[] = [], ancillary: number[] = []) {
  const el = (cls: string, attrs: Record<string, string>) => {
    const classes = new Set([cls]);
    return {
      attrs,
      classes,
      getAttribute: (name: string) => attrs[name] ?? null,
      classList: { toggle: (name: string, force: boolean) => (force ? classes.add(name) : classes.delete(name)) },
    };
  };
  const elements = axisCharts
    ? [
        el('apexcharts-series', { 'data:realIndex': '0' }),
        el('apexcharts-series', { 'data:realIndex': '1' }),
        el('apexcharts-datalabels', { 'data:realIndex': '1' }),
        el('apexcharts-yaxis', { rel: '0' }),
        el('apexcharts-yaxis', { rel: '1' }),
      ]
    : [el('apexcharts-series', { rel: '1' }), el('apexcharts-series', { rel: '2' })];
  const toggled: [number, boolean][] = [];
  const chart = {
    w: {
      globals: {
        axisCharts,
        collapsedSeriesIndices: collapsed,
        ancillaryCollapsedSeriesIndices: ancillary,
        seriesYAxisReverseMap: [0, 1],
      },
      dom: {
        baseEl: {
          querySelectorAll: (selectors: string) =>
            elements.filter((e) => [...e.classes].some((c) => selectors.includes(`.${c}`))),
        },
      },
    },
    legend: { legendHelpers: { toggleDataSeries: (index: number, hidden: boolean) => toggled.push([index, hidden]) } },
  };
  const faded = () => elements.flatMap((e, i) => (e.classes.has('legend-mouseover-inactive') ? [i] : []));
  return { chart, toggled, faded };
}

describe('seriesHiddenAt, by position: two series can have the same name', () => {
  it('is true for a series hidden in the chart, also through a series sharing its axis', () => {
    const { chart } = fakeChart(true, [1], [2]);
    expect([0, 1, 2].map((index) => seriesHiddenAt(chart, index))).toEqual([false, true, true]);
  });
});

describe('toggleSeriesAt', () => {
  it('hides the series at that position, or shows it again', () => {
    const { chart, toggled } = fakeChart(true, [1]);
    toggleSeriesAt(chart, 0);
    toggleSeriesAt(chart, 1);
    expect(toggled).toEqual([
      [0, false],
      [1, true],
    ]);
  });

  it('hides or shows the series with its compared periods: they follow the series', () => {
    const { chart, toggled } = fakeChart(true, [2]);
    // 0 shown, its periods 1 shown and 2 hidden: all three hidden
    toggleSeriesAt(chart, 0, [1, 2]);
    expect(toggled).toEqual([
      [0, false],
      [1, false],
    ]);
  });

  it('shows them again with the series', () => {
    const { chart, toggled } = fakeChart(true, [0, 1]);
    toggleSeriesAt(chart, 0, [1, 2]);
    expect(toggled).toEqual([
      [0, true],
      [1, true],
    ]);
  });

  it('does nothing without a legend module', () => {
    const { chart } = fakeChart();
    expect(() => toggleSeriesAt({ ...chart, legend: null }, 0)).not.toThrow();
  });
});

describe('setSeriesHiddenAt', () => {
  it('changes only the series that are not in that state yet', () => {
    const { chart, toggled } = fakeChart(true, [1]);
    setSeriesHiddenAt(chart, [0, 1], true);
    expect(toggled).toEqual([[0, false]]);
    toggled.length = 0;
    setSeriesHiddenAt(chart, [0, 1], false);
    expect(toggled).toEqual([[1, true]]);
  });
});

describe('isolateSeriesAt', () => {
  it('shows only that series: shows it first, then hides the others still shown', () => {
    const { chart, toggled } = fakeChart(true, [1], [3]);
    isolateSeriesAt(chart, 1, 4);
    expect(toggled).toEqual([
      [1, true],
      [0, false],
      [2, false],
    ]);
  });

  it('shows every series again when that series is already the only one shown', () => {
    const { chart, toggled } = fakeChart(true, [0, 2], [3]);
    isolateSeriesAt(chart, 1, 4);
    expect(toggled).toEqual([
      [0, true],
      [2, true],
      [3, true],
    ]);
  });

  it('moves to another series when one is isolated', () => {
    const { chart, toggled } = fakeChart(true, [1, 2]);
    isolateSeriesAt(chart, 2, 3);
    expect(toggled).toEqual([
      [2, true],
      [0, false],
    ]);
  });

  it('keeps the compared periods of the series with it', () => {
    const { chart, toggled } = fakeChart(true, [2]);
    // 1 and its period 2 kept, 0 and 3 hidden
    isolateSeriesAt(chart, 1, 4, [2]);
    expect(toggled).toEqual([
      [2, true],
      [0, false],
      [3, false],
    ]);
  });

  it('shows every series again when the series and its periods are the only ones shown', () => {
    const { chart, toggled } = fakeChart(true, [0, 3]);
    isolateSeriesAt(chart, 1, 4, [2]);
    expect(toggled).toEqual([
      [0, true],
      [3, true],
    ]);
  });

  it('does nothing for a single series', () => {
    const { chart, toggled } = fakeChart();
    isolateSeriesAt(chart, 0, 1);
    expect(toggled).toEqual([]);
  });
});

describe('highlightSeriesAt', () => {
  it('fades every other series, data label and y axis', () => {
    const { chart, faded } = fakeChart();
    highlightSeriesAt(chart, 1);
    expect(faded()).toEqual([0, 3]);
  });

  it('keeps several series, with their y axes: a series and its compared periods', () => {
    const { chart, faded } = fakeChart();
    highlightSeriesAt(chart, [1]);
    expect(faded()).toEqual([0, 3]);
    highlightSeriesAt(chart, [0, 1]);
    expect(faded()).toEqual([]);
  });

  it('shows them all again for undefined', () => {
    const { chart, faded } = fakeChart();
    highlightSeriesAt(chart, 1);
    highlightSeriesAt(chart, undefined);
    expect(faded()).toEqual([]);
  });

  it('finds the series of a pie or donut by `rel`', () => {
    const { chart, faded } = fakeChart(false);
    highlightSeriesAt(chart, 0);
    expect(faded()).toEqual([1]);
  });

  it('does nothing before the chart is drawn', () => {
    const { chart } = fakeChart();
    expect(() => highlightSeriesAt({ ...chart, w: { ...chart.w, dom: { baseEl: null } } }, 0)).not.toThrow();
  });
});
