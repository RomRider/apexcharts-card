import { describe, expect, it } from 'vitest';
import { apexForCompared, comparedYAxes, drawColumnsInOrder, ownPositions } from './compare-apex';
import { ChartCardSeriesConfig } from '../types/types';

const chart = (...series: Partial<ChartCardSeriesConfig>[]) =>
  series.map((serie, index) => ({ index, ...serie })) as ChartCardSeriesConfig[];

// a, b, then the copies: a -1, b -1, b -2
const copied = chart({}, {}, { compare_of: 0 }, { compare_of: 1 }, { compare_of: 1 });

describe("ownPositions, each series' position among those of the card's config", () => {
  it("gives a copy its series' position", () => {
    expect(ownPositions(copied)).toEqual([0, 1, 0, 1, 1]);
  });

  it('counts the series of the chart only', () => {
    // `index` 0 is out of the chart
    expect(ownPositions(chart({ index: 1 }, { index: 2 }, { index: 3, compare_of: 1 }))).toEqual([0, 1, 0]);
  });
});

describe('apexForCompared, the lists of apex_config with compared periods', () => {
  it("gives the copies their series' value", () => {
    const apex = {
      fill: { type: ['gradient', 'solid'], gradient: { gradientToColors: ['red', 'blue'], stops: [0, 50] } },
      markers: { size: [4, 0], discrete: [{ seriesIndex: 1 }] },
    };
    expect(apexForCompared(apex, copied)).toEqual({
      fill: {
        type: ['gradient', 'solid', 'gradient', 'solid', 'solid'],
        gradient: { gradientToColors: ['red', 'blue', 'red', 'blue', 'blue'], stops: [0, 50] },
      },
      markers: { size: [4, 0, 4, 0, 0], discrete: [{ seriesIndex: 1 }] },
    });
  });

  it("doesn't change the config it is given", () => {
    const apex = { fill: { type: ['gradient', 'solid'] } };
    apexForCompared(apex, copied);
    expect(apex).toEqual({ fill: { type: ['gradient', 'solid'] } });
  });

  it('is the config as it is without a copy, or without apex_config', () => {
    const apex = { fill: { type: ['gradient'] } };
    expect(apexForCompared(apex, chart({}, {}))).toBe(apex);
    expect(apexForCompared(undefined, copied)).toBeUndefined();
  });

  it('keeps a single value, and adds nothing that is not set', () => {
    const apex = { fill: { type: 'gradient' }, stroke: { width: 3 }, colors: [] };
    expect(apexForCompared(apex, copied)).toEqual(apex);
  });

  it('fills a list shorter than the series as ApexCharts does', () => {
    const series = chart({}, {}, {}, { compare_of: 0 }, { compare_of: 2 });
    const apex = { fill: { type: ['gradient'] }, stroke: { colors: ['red', 'blue'], width: [3] } };
    expect(apexForCompared(apex, series)).toEqual({
      fill: { type: ['gradient', undefined, undefined, 'gradient', undefined] },
      stroke: { colors: ['red', 'blue', 'red', 'red', 'red'], width: [3, 3, 3, 3, 3] },
    });
  });

  it('keeps the thinner, dashed lines of the copies', () => {
    const series = chart({}, {}, { compare_of: 0, stroke_width: 1.5, stroke_dash: [6, 4] });
    expect(apexForCompared({ stroke: { width: [4, 2], dashArray: [0, 5] } }, series)).toEqual({
      stroke: { width: [4, 2, 1.5], dashArray: [0, 5, [6, 4]] },
    });
  });

  it('fades the opacities and gradients of the copies as much as the copies', () => {
    const series = chart({ opacity: 0.5 }, {}, { compare_of: 0, opacity: 0.25 }, { compare_of: 1, opacity: 0.5 });
    const stop = { offset: 0, color: 'red' };
    const apex = {
      fill: { opacity: [0.8, 1], gradient: { opacityFrom: [1, 0.6], colorStops: [[{ ...stop, opacity: 0.4 }], [stop]] } },
    };
    expect(apexForCompared(apex, series)).toEqual({
      fill: {
        opacity: [0.8, 1, 0.4, 0.5],
        gradient: {
          opacityFrom: [1, 0.6, 0.5, 0.3],
          colorStops: [[{ ...stop, opacity: 0.4 }], [stop], [{ ...stop, opacity: 0.2 }], [{ ...stop, opacity: 0.5 }]],
        },
      },
    });
  });

  it('fades the copies from an opacity given once for every series too', () => {
    const series = chart({ opacity: 0.5 }, {}, { compare_of: 0, opacity: 0.4 }, { compare_of: 1, opacity: 0.6 });
    const apex = { fill: { opacity: 0.5, gradient: { opacityFrom: 1, opacityTo: 0 } } };
    expect(apexForCompared(apex, series)).toEqual({
      fill: { opacity: [0.5, 0.5, 0.4, 0.3], gradient: { opacityFrom: [1, 1, 0.8, 0.6], opacityTo: [0, 0, 0, 0] } },
    });
  });

  it('keeps color stops given once for every series', () => {
    const apex = { fill: { gradient: { colorStops: [{ offset: 0, color: 'red', opacity: 1 }] } } };
    expect(apexForCompared(apex, copied)).toEqual(apex);
  });

  it('picks the copies of the series picked by position', () => {
    const apex = { dataLabels: { enabledOnSeries: [1] }, tooltip: { enabledOnSeries: [] } };
    expect(apexForCompared(apex, copied)).toEqual({
      dataLabels: { enabledOnSeries: [1, 3, 4] },
      tooltip: { enabledOnSeries: [] },
    });
  });
});

describe('comparedYAxes, the axes of apex_config.yaxis, one per series', () => {
  const names = ['a', 'b', 'a (-1d)', 'b (-1d)', 'b (-2d)'];

  it("draws the copies on their series' axis", () => {
    expect(comparedYAxes([{}, { opposite: true }], copied, names)).toEqual([
      { seriesName: ['a', 'a (-1d)'] },
      { opposite: true, seriesName: ['b', 'b (-1d)', 'b (-2d)'] },
    ]);
  });

  it('follows the series an axis names', () => {
    expect(comparedYAxes([{ seriesName: 'b' }, { seriesName: ['a'] }], copied, names).map((axis) => axis.seriesName)).toEqual([
      ['b', 'b (-1d)', 'b (-2d)'],
      ['a', 'a (-1d)'],
    ]);
  });

  it("draws the trend lines of an xy chart on their series' axis", () => {
    // a, b, a -1, then the trend lines of each
    const trends = chart({}, {}, { compare_of: 0 }, { trend_of: 0 }, { trend_of: 1 }, { trend_of: 2 });
    expect(comparedYAxes([{}, {}], trends, ['a', 'b', 'a -1', 'ta', 'tb', 'ta -1']).map((axis) => axis.seriesName)).toEqual([
      ['a', 'a -1', 'ta', 'ta -1'],
      ['b', 'tb'],
    ]);
    expect(comparedYAxes([{}, {}], chart({}, {}, { trend_of: 0 }), ['a', 'b', 'ta']).map((axis) => axis.seriesName)).toEqual([['a', 'ta'], ['b']]);
  });

  it('leaves a single axis, and a chart without a copy, as they are', () => {
    const [one, two] = [[{}], [{}, {}]];
    expect(comparedYAxes(one, copied, names)).toBe(one);
    expect(comparedYAxes(two, chart({}, {}), ['a', 'b'])).toBe(two);
  });
});

describe('drawColumnsInOrder', () => {
  type Draw = { draw: (data: unknown[], indexes?: number[]) => unknown };
  const bar = (): Draw => ({ draw: (data, indexes) => [data, indexes] });

  it("draws the columns of the copies beside their series', each with its own index", () => {
    const apexChart = {} as { bar: Draw };
    drawColumnsInOrder(apexChart, ownPositions(copied));
    // ApexCharts makes a new one for each draw. Series 0 is a line here
    [1, 2].forEach(() => {
      apexChart.bar = bar();
      expect(apexChart.bar.draw(['b', 'a1', 'b1', 'b2'], [1, 2, 3, 4])).toEqual([['a1', 'b', 'b1', 'b2'], [2, 1, 3, 4]]);
    });
  });

  it('leaves a draw without indexes, and a chart taken apart, as they are', () => {
    const apexChart = {} as { bar: Draw | null };
    drawColumnsInOrder(apexChart, [0]);
    apexChart.bar = bar();
    expect(apexChart.bar.draw(['a'])).toEqual([['a'], undefined]);
    apexChart.bar = null;
    expect(apexChart.bar).toBeNull();
  });
});
