import { describe, expect, it } from 'vitest';
import { FrontendLocaleData, HomeAssistant } from 'custom-card-helpers';
import { getLayoutConfig } from '../layouts/apex-layouts';
import { ChartCardConfig, ChartCardSeriesConfig, ChartCardYAxis, minmax_type } from '../types/types';
import { liveHass } from '../data/eval-hass';
import {
  axisSeries,
  seriesYAxisIndex,
  generateYAxes,
  hiddenSeries,
  legendClusterGroupedSeries,
  applyYAxisBound,
  niceMinMax,
  parseYAxes,
  parseYAxisBound,
  stackedMinMax,
  stackedPoints,
  updateYAxisRanges,
  withSeriesNames,
} from './yaxis';

type SerieOptions = Partial<Omit<ChartCardSeriesConfig, 'show'>> & { show?: Partial<ChartCardSeriesConfig['show']> };

// A config as setConfig leaves it: every series has its `index` in `series`, and `series_in_graph` only keeps
// those shown in the chart.
function makeConfig(series: SerieOptions[], options: Partial<ChartCardConfig> = {}): ChartCardConfig {
  const all = series.map(
    (serie, index) =>
      ({
        entity: `sensor.s${index}`,
        ...serie,
        index,
        show: { in_chart: true, ...serie.show },
      }) as unknown as ChartCardSeriesConfig,
  );
  return {
    type: 'custom:apexcharts-card',
    chart_type: 'line',
    graph_span: '1h',
    series: all,
    series_in_graph: all.filter((serie) => serie.show.in_chart),
    series_in_brush: [],
    ...options,
  } as unknown as ChartCardConfig;
}

const TWO_AXES = { yaxis: [{ id: 'left' }, { id: 'right', opposite: true }] };

describe('generateYAxes', () => {
  it('styles every axis like the modern layout, letting the apex_config of the axis win', () => {
    const config = makeConfig([{ yaxis_id: 'left' }, { yaxis_id: 'right' }], {
      layout: 'modern',
      yaxis: [
        { id: 'left', apex_config: { labels: { style: { colors: 'red' } } } },
        { id: 'right', opposite: true },
      ],
    } as Partial<ChartCardConfig>);
    const axes = generateYAxes(config)?.apexYAxes;
    expect(axes?.map((axis) => axis.labels?.style?.colors)).toEqual(['red', 'var(--secondary-text-color)']);
    expect(axes?.[1].labels?.style?.fontSize).toBe('11px');
    expect(axes?.[1].opposite).toBe(true);
  });

  it("hides the scale of a modern radar or polar area, written over its points, unless the axis shows it", () => {
    for (const chart_type of ['radar', 'polarArea']) {
      const shown = (yaxis: Record<string, unknown>, layout = 'modern') =>
        generateYAxes(makeConfig([{}], { chart_type, layout, yaxis: [yaxis] } as Partial<ChartCardConfig>))?.apexYAxes[0].show;
      expect(shown({ min: 0 })).toBe(false);
      expect(shown({ show: true })).toBe(true);
      expect(shown({ min: 0 }, 'classic')).toBe(true);
    }
    expect(generateYAxes(makeConfig([{}], { chart_type: 'bar', layout: 'modern', yaxis: [{}] } as Partial<ChartCardConfig>))?.apexYAxes[0].show).toBe(true);
  });

  it("doesn't style the axes with the other layouts", () => {
    const axes = generateYAxes(makeConfig([{}], { yaxis: [{}] }))?.apexYAxes;
    expect(axes?.[0].labels?.style).toBeUndefined();
  });

  it('is undefined without a card `yaxis`', () => {
    expect(generateYAxes(makeConfig([{}]))).toBeUndefined();
  });

  it('makes one ApexCharts axis per card `yaxis`, not one per series', () => {
    const config = makeConfig(
      [{ yaxis_id: 'left' }, { yaxis_id: 'right' }, { yaxis_id: 'left' }, { yaxis_id: 'left' }],
      TWO_AXES,
    );
    const yaxes = generateYAxes(config);
    expect(yaxes?.apexYAxes).toHaveLength(2);
    expect(yaxes?.axes.map((axis) => axis.series_id)).toEqual([[0, 2, 3], [1]]);
    // Every axis is shown, with the options of its own `yaxis`
    expect(yaxes?.apexYAxes.map((axis) => axis.show)).toEqual([true, true]);
    expect(yaxes?.apexYAxes[1].opposite).toBe(true);
  });

  it('puts every series on the only axis, without `yaxis_id`', () => {
    const yaxes = generateYAxes(makeConfig([{}, {}, {}], { yaxis: [{}] }));
    expect(yaxes?.axes[0].series_id).toEqual([0, 1, 2]);
  });

  it('counts the series in the chart, skipping those with `in_chart: false`', () => {
    const config = makeConfig(
      [{ yaxis_id: 'left' }, { yaxis_id: 'left', show: { in_chart: false } }, { yaxis_id: 'right' }],
      TWO_AXES,
    );
    const yaxes = generateYAxes(config);
    // Positions in series_in_graph, which is what ApexCharts numbers the series by
    expect(yaxes?.axes.map((axis) => axis.series_id)).toEqual([[0], [1]]);
  });

  it('rejects an unknown `yaxis_id`', () => {
    expect(() => generateYAxes(makeConfig([{ yaxis_id: 'left' }, { yaxis_id: 'nope' }], TWO_AXES))).toThrow(
      "yaxis_id: nope doesn't exist.",
    );
  });

  it('hides an axis that no series in the chart uses, and keeps `show: false`', () => {
    const unused = generateYAxes(
      makeConfig([{ yaxis_id: 'left' }, { yaxis_id: 'right', show: { in_chart: false } }], TWO_AXES),
    );
    expect(unused?.apexYAxes.map((axis) => axis.show)).toEqual([true, false]);
    const hidden = generateYAxes(
      makeConfig([{ yaxis_id: 'left' }, { yaxis_id: 'right' }], {
        yaxis: [{ id: 'left' }, { id: 'right', show: false }],
      }),
    );
    expect(hidden?.apexYAxes.map((axis) => axis.show)).toEqual([true, false]);
  });

  it('turns the card options into ApexCharts options', () => {
    const yaxes = generateYAxes(
      makeConfig([{}], { yaxis: [{ min: 0, max: '~100', decimals: 2, apex_config: { tickAmount: 5 } }] }),
    );
    const axis = yaxes?.apexYAxes[0];
    expect(axis?.decimalsInFloat).toBe(2);
    expect(axis?.tickAmount).toBe(5);
    // A fixed value goes to ApexCharts, the others are computed by the card from the data
    expect(axis?.min).toBe(0);
    expect(axis).not.toHaveProperty('max');
    expect(axis).not.toHaveProperty('apex_config');
    expect(axis).not.toHaveProperty('decimals');
  });

  it('picks the decimals from the ticks without `decimals`', () => {
    const axis = generateYAxes(makeConfig([{}], { yaxis: [{}] }))?.apexYAxes[0];
    expect(axis?.decimalsInFloat).toBe(1);
    // ApexCharts passes the chart as a third argument, missing from its types
    const format = axis?.labels?.formatter as unknown as (value: number, index: number, w: unknown) => string;
    expect(format(0.25, 0, { globals: { yAxisScale: [{ result: [0, 0.25] }], yValueDecimal: 2 } })).toBe('0.25');
  });

  it('keeps the decimals set with `decimals` or in `apex_config`', () => {
    const fixed = generateYAxes(makeConfig([{}], { yaxis: [{ decimals: 2 }] }))?.apexYAxes[0];
    expect((fixed?.labels?.formatter as (value: number) => string)(0.5)).toBe('0.50');
    const fromApex = generateYAxes(makeConfig([{}], { yaxis: [{ apex_config: { decimalsInFloat: 3 } }] }))?.apexYAxes[0];
    expect(fromApex?.labels?.formatter).toBeUndefined();
    expect(fromApex?.decimalsInFloat).toBe(3);
  });
});

describe('generateYAxes number format (#1398)', () => {
  const comma = () => ({ language: 'de', number_format: 'decimal_comma' }) as unknown as FrontendLocaleData;
  it.each([[{}], [{ decimals: 2 }]])('labels %j with the number format of the profile', (yaxis) => {
    const axis = generateYAxes(makeConfig([{}], { yaxis: [yaxis] }), comma)?.apexYAxes[0];
    const format = axis?.labels?.formatter as unknown as (value: number, index: number, w: unknown) => string;
    expect(format(0.5, 0, { globals: { yAxisScale: [{ result: [0, 0.25, 0.5] }], yValueDecimal: 2 } })).toBe('0,50');
  });
  it("leaves apex_config's own decimals alone", () => {
    const axis = generateYAxes(makeConfig([{}], { yaxis: [{ apex_config: { decimalsInFloat: 3 } }] }), comma)?.apexYAxes[0];
    expect(axis?.labels?.formatter).toBeUndefined();
  });
});

describe('seriesYAxisIndex', () => {
  const axes = [{ series_id: [0, 1] }, { series_id: [2] }] as ChartCardYAxis[];

  it('gives the y axis a series is drawn on with the yaxis option', () => {
    expect(seriesYAxisIndex(axes, undefined, 0)).toBe(0);
    expect(seriesYAxisIndex(axes, undefined, 1)).toBe(0);
    expect(seriesYAxisIndex(axes, undefined, 2)).toBe(1);
  });

  it('gives the first y axis to a series on none', () => {
    expect(seriesYAxisIndex(axes, undefined, 3)).toBe(0);
  });

  it('gives each series the y axis of the same index with several in apex_config', () => {
    expect(seriesYAxisIndex(undefined, [{}, {}], 1)).toBe(1);
  });

  it('gives the only y axis otherwise', () => {
    expect(seriesYAxisIndex(undefined, undefined, 2)).toBe(0);
    expect(seriesYAxisIndex(undefined, {}, 2)).toBe(0);
    expect(seriesYAxisIndex(undefined, [{}], 2)).toBe(0);
  });
});

describe('withSeriesNames', () => {
  it('lists the names of the series of each axis', () => {
    const config = makeConfig([{ yaxis_id: 'left' }, { yaxis_id: 'right' }, { yaxis_id: 'left' }], TWO_AXES);
    const yaxes = generateYAxes(config);
    if (!yaxes) throw new Error('no yaxes');
    const named = withSeriesNames(yaxes.apexYAxes, yaxes.axes, ['L1', 'R1', 'L2']);
    expect(named.map((axis) => axis.seriesName)).toEqual([['L1', 'L2'], ['R1']]);
    // The other options are kept, and the config isn't changed
    expect(named[1].opposite).toBe(true);
    expect(yaxes.apexYAxes[0]).not.toHaveProperty('seriesName');
  });

  it('gives an axis without series an empty list', () => {
    const axes: ChartCardYAxis[] = [{ series_id: [] }];
    expect(withSeriesNames([{}], axes, ['A'])[0].seriesName).toEqual([]);
  });
});

describe('axisSeries', () => {
  it('returns the series of the axis, with their position in `series`', () => {
    // The 2nd series isn't in the chart: the axis of the 3rd one must not read the data of the 2nd one (#898)
    const config = makeConfig(
      [{ yaxis_id: 'left' }, { yaxis_id: 'left', show: { in_chart: false } }, { yaxis_id: 'right' }],
      TWO_AXES,
    );
    const yaxes = generateYAxes(config);
    if (!yaxes) throw new Error('no yaxes');
    expect(axisSeries(config, yaxes.axes[0]).map((serie) => serie.index)).toEqual([0]);
    expect(axisSeries(config, yaxes.axes[1]).map((serie) => serie.index)).toEqual([2]);
  });

  it('leaves out the series hidden in the chart', () => {
    const config = makeConfig([{ yaxis_id: 'left' }, { yaxis_id: 'right' }, { yaxis_id: 'left' }], TWO_AXES);
    const yaxes = generateYAxes(config);
    if (!yaxes) throw new Error('no yaxes');
    // `hidden` counts the series in the chart, like ApexCharts
    expect(axisSeries(config, yaxes.axes[0], [0]).map((serie) => serie.index)).toEqual([2]);
    expect(axisSeries(config, yaxes.axes[0], [0, 2])).toEqual([]);
    expect(axisSeries(config, yaxes.axes[1], [0]).map((serie) => serie.index)).toEqual([1]);
  });

  it('counts `hidden` among the series in the chart, skipping those with `in_chart: false`', () => {
    const config = makeConfig(
      [{ yaxis_id: 'left', show: { in_chart: false } }, { yaxis_id: 'left' }, { yaxis_id: 'left' }],
      TWO_AXES,
    );
    const yaxes = generateYAxes(config);
    if (!yaxes) throw new Error('no yaxes');
    // Position 0 in the chart is `series[1]`
    expect(axisSeries(config, yaxes.axes[0], [0]).map((serie) => serie.index)).toEqual([2]);
  });
});

describe('hiddenSeries', () => {
  it('lists the positions of the hidden series', () => {
    expect(hiddenSeries(4, (index) => index === 1 || index === 3)).toEqual([1, 3]);
  });

  it('is empty when nothing is hidden', () => {
    expect(hiddenSeries(2, () => false)).toEqual([]);
    expect(hiddenSeries(0, () => true)).toEqual([]);
  });
});

describe('stackedPoints', () => {
  const serie = { index: 0, entity: 'sensor.a', show: {} } as unknown as ChartCardSeriesConfig;
  const history: [number, number | null][] = [
    [0, 1],
    [10, 2],
    [20, null],
    [30, 4],
  ];

  it('keeps the points between start and end', () => {
    expect(stackedPoints(serie, history, 10, 20).data).toEqual([
      [10, 2],
      [20, null],
    ]);
  });

  it('moves the points to the time they are drawn at', () => {
    // `offset: -10`: the series shows the data of 10 earlier, so the history to read is 10 earlier too
    expect(stackedPoints(serie, history, 10, 20, -10).data).toEqual([
      [10, 1],
      [20, 2],
    ]);
    // The card gives where each point is drawn (time_delta, calendar offsets)
    expect(stackedPoints(serie, history, 10, 20, 0, (ts) => ts + 5).data).toEqual([
      [15, 2],
      [25, null],
    ]);
  });

  it('leaves out the points the chart has no date for', () => {
    expect(stackedPoints(serie, history, 0, 30, 0, (ts) => (ts === 10 ? undefined : ts)).data).toEqual([
      [0, 1],
      [20, null],
      [30, 4],
    ]);
  });

  it('inverts the values of an inverted series', () => {
    expect(stackedPoints({ ...serie, invert: true }, history, 0, 10).data).toEqual([
      [0, -1],
      [10, -2],
    ]);
  });

  it('only gives a column its stack group', () => {
    expect(stackedPoints({ ...serie, type: 'column', stack_group: 'a' }, history, 0, 0).group).toBe('a');
    expect(stackedPoints({ ...serie, type: 'line', stack_group: 'a' }, history, 0, 0).group).toBeUndefined();
  });

  it('stacks areas and lines as running totals of their own kind, not columns', () => {
    expect(stackedPoints({ ...serie, type: 'area' }, history, 0, 0).running).toBe('area');
    expect(stackedPoints({ ...serie, type: 'line' }, history, 0, 0).running).toBe('line');
    expect(stackedPoints(serie, history, 0, 0).running).toBe('line');
    expect(stackedPoints({ ...serie, type: 'column' }, history, 0, 0).running).toBeUndefined();
  });
});

describe('stackedMinMax', () => {
  it('adds up the values drawn at the same time', () => {
    const range = stackedMinMax([
      {
        data: [
          [1, 60],
          [2, 10],
        ],
      },
      {
        data: [
          [1, 99],
          [2, 95],
        ],
      },
    ]);
    expect(range).toEqual({ min: 0, max: 159 });
  });

  it('does not add up values drawn at different times', () => {
    expect(stackedMinMax([{ data: [[1, 60]] }, { data: [[2, 99]] }])).toEqual({ min: 0, max: 99 });
  });

  it('stacks negative values below zero, apart from the positive ones', () => {
    const range = stackedMinMax([
      {
        data: [
          [1, 5],
          [2, -3],
        ],
      },
      {
        data: [
          [1, -2],
          [2, -4],
        ],
      },
    ]);
    expect(range).toEqual({ min: -7, max: 5 });
  });

  it('only adds up series of the same stack group', () => {
    const range = stackedMinMax([
      { group: 'a', data: [[1, 10]] },
      { group: 'a', data: [[1, 20]] },
      { group: 'b', data: [[1, 25]] },
    ]);
    expect(range).toEqual({ min: 0, max: 30 });
  });

  it('stacks lines and areas as running totals in their order, whatever the sign (#1377)', () => {
    // A negative area with its opposite on top: drawn back up to zero
    expect(
      stackedMinMax([
        { running: 'area', data: [[1, -3]] },
        { running: 'area', data: [[1, 3]] },
      ]),
    ).toEqual({ min: -3, max: 0 });
    // Each top of the stack counts, not only the last one
    expect(
      stackedMinMax([
        { running: 'area', data: [[1, 5]] },
        { running: 'area', data: [[1, -8]] },
      ]),
    ).toEqual({ min: -3, max: 5 });
  });

  it('stacks lines apart from the areas (#1377)', () => {
    const range = stackedMinMax([
      { running: 'area', data: [[1, 5]] },
      { running: 'line', data: [[1, 3]] },
      { running: 'area', data: [[1, 2]] },
      { running: 'line', data: [[1, -4]] },
    ]);
    expect(range).toEqual({ min: -1, max: 7 });
  });

  it('stacks lines and areas apart from the columns', () => {
    const range = stackedMinMax([
      { data: [[1, 3]] },
      { running: 'area', data: [[1, -3]] },
      { data: [[1, 2]] },
      { running: 'area', data: [[1, 3]] },
    ]);
    expect(range).toEqual({ min: -3, max: 5 });
  });

  it('ignores null values and has no range without data', () => {
    expect(stackedMinMax([])).toBeUndefined();
    expect(stackedMinMax([{ data: [[1, null]] }])).toBeUndefined();
    expect(
      stackedMinMax([
        {
          data: [
            [1, null],
            [2, 4],
          ],
        },
        { data: [[2, 3]] },
      ]),
    ).toEqual({ min: 0, max: 7 });
  });
});

describe('legendClusterGroupedSeries', () => {
  it('keeps the legend in the order of the config with `yaxis`', () => {
    expect(legendClusterGroupedSeries(makeConfig([{ yaxis_id: 'left' }, { yaxis_id: 'right' }], TWO_AXES))).toBe(
      false,
    );
  });

  it('keeps the ApexCharts default without `yaxis`', () => {
    expect(legendClusterGroupedSeries(makeConfig([{}, {}]))).toBe(true);
  });

  it('keeps the ApexCharts default when stacked columns use `stack_group`', () => {
    const series: SerieOptions[] = [{ type: 'column', stack_group: 'a' }, { type: 'column' }];
    expect(legendClusterGroupedSeries(makeConfig(series, { yaxis: [{}], stacked: true }))).toBe(true);
    // `stack_group` only counts for stacked columns
    expect(legendClusterGroupedSeries(makeConfig(series, { yaxis: [{}] }))).toBe(false);
  });

  it('does not count the stack groups of compared periods, set by the card', () => {
    const series: SerieOptions[] = [{ type: 'column' }, { type: 'column', stack_group: 'axis  -24h', compare_of: 0 }];
    expect(legendClusterGroupedSeries(makeConfig(series, { yaxis: [{}], stacked: true }))).toBe(false);
  });
});

describe('getLayoutConfig', () => {
  const hass = {
    states: {
      'sensor.s0': { entity_id: 'sensor.s0', attributes: { friendly_name: 'Power' } },
      'sensor.s1': { entity_id: 'sensor.s1', attributes: { friendly_name: 'Power' } },
    },
  } as unknown as HomeAssistant;

  it('gives the series unique names that look like their own', () => {
    const layout = getLayoutConfig(makeConfig([{}, {}], { yaxis: [{}] }), () => hass, undefined);
    const names = (layout.series as { name: string }[]).map((serie) => serie.name);
    expect(names[0]).toBe('Power');
    expect(names[1]).not.toBe('Power');
    expect(names[1].replace(/\u200B/g, '')).toBe('Power');
  });

  it('sets the legend grouping', () => {
    const withYaxis = getLayoutConfig(makeConfig([{}], { yaxis: [{}] }), () => hass, undefined);
    expect(withYaxis.legend?.clusterGroupedSeries).toBe(false);
    const withoutYaxis = getLayoutConfig(makeConfig([{}]), () => hass, undefined);
    expect(withoutYaxis.legend?.clusterGroupedSeries).toBe(true);
  });

  it('lets `apex_config` change the legend grouping', () => {
    const layout = getLayoutConfig(
      makeConfig([{}], { yaxis: [{}], apex_config: { legend: { clusterGroupedSeries: true } } }),
      () => hass,
      undefined,
    );
    expect(layout.legend?.clusterGroupedSeries).toBe(true);
  });
});

describe('getLayoutConfig hidden series', () => {
  const hass = { states: {} } as unknown as HomeAssistant;
  const series: SerieOptions[] = [{ show: { hidden_by_default: true } }, {}];

  it('hides `hidden_by_default` series from the first render', () => {
    const layout = getLayoutConfig(makeConfig(series), () => hass, undefined);
    expect((layout.series as { hidden?: boolean }[]).map((serie) => serie.hidden)).toEqual([true, false]);
  });
});

describe('niceMinMax', () => {
  it('rounds both ends out to a nice step', () => {
    expect(niceMinMax(18.3, 24.7)).toMatchObject({ min: 18, max: 26 });
    expect(niceMinMax(-3.2, 7.9)).toMatchObject({ min: -4, max: 8 });
  });

  it('snaps the bottom to zero when it is close to it', () => {
    expect(niceMinMax(0.4, 23)).toMatchObject({ min: 0, max: 25 });
    expect(niceMinMax(120, 4870)).toMatchObject({ min: 0, max: 5000 });
  });

  it('snaps the top to zero when it is close to it', () => {
    expect(niceMinMax(-23, -0.4)).toMatchObject({ min: -25, max: 0 });
  });

  it('works with small and large values without float noise', () => {
    expect(niceMinMax(0.113, 0.187)).toMatchObject({ min: 0.1, max: 0.2 });
    expect(niceMinMax(1013.2, 1027.9)).toMatchObject({ min: 1010, max: 1030 });
  });

  it('keeps an end that must not move', () => {
    expect(niceMinMax(0, 87.3, { keepMin: true })).toMatchObject({ min: 0, max: 100 });
    expect(niceMinMax(12.3, 100, { keepMax: true })).toMatchObject({ min: 0, max: 100 });
    expect(niceMinMax(52.3, 100, { keepMax: true })).toMatchObject({ min: 50, max: 100 });
    expect(niceMinMax(3.3, 7.7, { keepMin: true, keepMax: true })).toMatchObject({ min: 3.3, max: 7.7 });
  });

  it('leaves a flat range alone', () => {
    expect(niceMinMax(5, 5)).toMatchObject({ min: 5, max: 5 });
  });

  it('tells how many ticks the range has', () => {
    expect(niceMinMax(18.3, 24.7).ticks).toBe(4);
    expect(niceMinMax(0.4, 23).ticks).toBe(5);
  });

  it('fits exactly `ticks` nice steps when the ticks are shared with another axis', () => {
    // 41.2–63.8 on 4 ticks: steps of 10, centred on the data
    expect(niceMinMax(41.2, 63.8, { ticks: 4, exactTicks: true })).toMatchObject({ min: 30, max: 70, ticks: 4 });
    expect(niceMinMax(18.3, 24.7, { ticks: 4, exactTicks: true })).toMatchObject({ min: 18, max: 26, ticks: 4 });
  });

  it('prefers to start from zero when the shared ticks allow it', () => {
    expect(niceMinMax(41.2, 100, { ticks: 5, exactTicks: true })).toMatchObject({ min: 0, max: 100, ticks: 5 });
  });

  it('keeps an end that must not move with shared ticks', () => {
    expect(niceMinMax(0, 87.3, { keepMin: true, ticks: 4, exactTicks: true })).toMatchObject({ min: 0, max: 100, ticks: 4 });
    expect(niceMinMax(52.3, 100, { keepMax: true, ticks: 4, exactTicks: true })).toEqual({
      min: 20,
      max: 100,
      ticks: 4,
    });
  });
});

describe('parseYAxisBound and applyYAxisBound', () => {
  const noHass = liveHass(() => undefined).hass;
  const bound = (value: unknown, data: number, isMin = false, hass = noHass) =>
    applyYAxisBound(isMin, data, parseYAxisBound(value as string, hass));

  it('keeps the formats the card already had', () => {
    expect(parseYAxisBound(undefined, noHass)).toEqual({ type: minmax_type.AUTO });
    expect(parseYAxisBound('auto', noHass)).toEqual({ type: minmax_type.AUTO });
    expect(parseYAxisBound(5, noHass)).toEqual({ value: 5, type: minmax_type.FIXED });
    expect(parseYAxisBound('~90', noHass)).toEqual({ value: 90, type: minmax_type.SOFT });
    expect(parseYAxisBound('|-20|', noHass)).toEqual({ value: -20, type: minmax_type.ABSOLUTE });
    expect(bound('auto', 32)).toBe(32);
    expect(bound('~90', 120, true)).toBe(90);
    expect(bound('~90', 60, true)).toBe(60);
    expect(bound('~40', 30)).toBe(40);
    expect(bound('~40', 60)).toBe(60);
    expect(bound('|+10|', 32)).toBe(42);
    expect(() => parseYAxisBound('nope', noHass)).toThrow('Bad yaxis min/max format: nope');
  });

  it('reads the whole number, and refuses anything else around it', () => {
    const values = (...bounds: string[]) => bounds.map((value) => parseYAxisBound(value, noHass).value);
    expect(values('~.5', '~-.5', '|.5|', '|+.25|', '~0.5')).toEqual([0.5, -0.5, 0.5, 0.25, 0.5]);
    expect(values('~ 5', '~5.', ' ~5 ', '| 10 |', '|- 20|')).toEqual([5, 5, 5, 10, -20]);
    ['~5%', '~5kWh', '~temp5', '|5%|', '|5', '~', '~.', '~1 2', '~1e3'].forEach((value) =>
      expect(() => parseYAxisBound(value, noHass), value).toThrow(`Bad yaxis min/max format: ${value}`),
    );
  });

  it('gives an EVAL: function the automatic bound and uses what it returns', () => {
    const cap = 'EVAL:function (max) { return Math.min(max, 200); }';
    expect(parseYAxisBound(cap, noHass).type).toBe(minmax_type.FUNCTION);
    expect(bound(cap, 150)).toBe(150);
    expect(bound(cap, 2000)).toBe(200);
    expect(bound('EVAL:function (min) { return Math.min(min, 0); }', 12, true)).toBe(0);
    expect(bound('  EVAL:function (min) { return Math.min(min, 0); }', -5, true)).toBe(-5);
  });

  it('lets the function read the states of the moment', () => {
    let state = '30';
    const hass = liveHass(
      () => ({ states: { 'input_number.max': { state } } }) as unknown as HomeAssistant,
    ).hass;
    const parsed = parseYAxisBound("EVAL:function () { return parseFloat(hass.states['input_number.max'].state); }", hass);
    expect(applyYAxisBound(false, 12, parsed)).toBe(30);
    state = '45';
    expect(applyYAxisBound(false, 12, parsed)).toBe(45);
  });

  it('keeps the automatic bound when the function returns no number', () => {
    expect(bound('EVAL:function () { return undefined; }', 12)).toBe(12);
    expect(bound("EVAL:function () { return 'abc'; }", 12)).toBe(12);
    expect(bound('EVAL:function () { return NaN; }', 12)).toBe(12);
    expect(bound('EVAL:function () { return null; }', 12)).toBe(12);
    expect(bound("EVAL:function () { return ''; }", 12)).toBe(12);
    expect(bound('EVAL:function () { return "25"; }', 12)).toBe(25);
  });

  it('keeps the automatic bound when the function throws', () => {
    expect(bound('EVAL:function () { return hass.states.x.y; }', 12)).toBe(12);
  });

  it('runs a [[[ ]]] body with the automatic bound as `value`', () => {
    const cap = '[[[ return Math.min(value, 200); ]]]';
    expect(parseYAxisBound(cap, noHass).type).toBe(minmax_type.FUNCTION);
    expect(bound(cap, 150)).toBe(150);
    expect(bound(cap, 2000)).toBe(200);
    expect(bound('[[[ return 5 ]]]', 12)).toBe(5);
  });

  it('takes an EVAL: that gives a number as a fixed bound, and refuses anything else', () => {
    expect(parseYAxisBound('EVAL:2 * 21', noHass)).toEqual({ value: 42, type: minmax_type.FIXED });
    expect(() => parseYAxisBound("EVAL:'x'", noHass)).toThrow("Bad yaxis min/max format: EVAL:'x'");
  });
});

describe('an entity as y-axis bound', () => {
  let state: string | undefined = '30';
  const tracked = liveHass(
    () =>
      ({
        states: state === undefined ? {} : { 'input_number.chart_max': { state } },
      }) as unknown as HomeAssistant,
  );

  it('uses the state of the entity of the moment, and follows it', () => {
    const parsed = parseYAxisBound('input_number.chart_max', tracked.hass);
    expect(parsed.type).toBe(minmax_type.ENTITY);
    state = '30';
    expect(applyYAxisBound(false, 12, parsed)).toBe(30);
    state = '45.5';
    expect(applyYAxisBound(false, 12, parsed)).toBe(45.5);
    expect([...tracked.entities]).toEqual(['input_number.chart_max']);
  });

  it('keeps the automatic bound while the state is not a number or the entity is missing', () => {
    const parsed = parseYAxisBound(' input_number.chart_max ', tracked.hass);
    state = 'unavailable';
    expect(applyYAxisBound(true, 12, parsed)).toBe(12);
    state = undefined;
    expect(applyYAxisBound(true, 12, parsed)).toBe(12);
  });

  it('does not take numbers or other strings for entities', () => {
    expect(() => parseYAxisBound('12.5', tracked.hass)).toThrow('Bad yaxis min/max format: 12.5');
    expect(() => parseYAxisBound('sensor', tracked.hass)).toThrow('Bad yaxis min/max format: sensor');
    expect(parseYAxisBound('sensor.power_2', tracked.hass).type).toBe(minmax_type.ENTITY);
  });
});

describe('an entity in a soft or relative y-axis bound', () => {
  let state: string | undefined = '30';
  const tracked = liveHass(
    () =>
      ({
        states: state === undefined ? {} : { 'input_number.bound': { state } },
      }) as unknown as HomeAssistant,
  );
  const bound = (value: string, data: number, isMin = false) =>
    applyYAxisBound(isMin, data, parseYAxisBound(value, tracked.hass));

  it('takes `~<entity_id>` as a soft bound at the state of the entity', () => {
    state = '30';
    expect(parseYAxisBound('~input_number.bound', tracked.hass).type).toBe(minmax_type.SOFT);
    expect(bound('~input_number.bound', 12)).toBe(30);
    expect(bound('~input_number.bound', 50)).toBe(50);
    expect(bound('~input_number.bound', 40, true)).toBe(30);
    expect(bound('~input_number.bound', 12, true)).toBe(12);
    expect(bound('~-input_number.bound', -50, true)).toBe(-50);
    expect(bound('~-input_number.bound', 12, true)).toBe(-30);
    expect(bound('~+input_number.bound', 12)).toBe(30);
    state = '45';
    expect(bound('~input_number.bound', 12)).toBe(45);
    expect([...tracked.entities]).toEqual(['input_number.bound']);
  });

  it('takes `|<entity_id>|` with or without a sign as an offset by the state of the entity', () => {
    state = '10';
    expect(parseYAxisBound('|+input_number.bound|', tracked.hass).type).toBe(minmax_type.ABSOLUTE);
    expect(bound('|+input_number.bound|', 32)).toBe(42);
    expect(bound('|input_number.bound|', 32)).toBe(42);
    expect(bound('|-input_number.bound|', 32, true)).toBe(22);
  });

  it('keeps the automatic bound while the state is not a number', () => {
    state = 'unavailable';
    expect(bound('~input_number.bound', 12)).toBe(12);
    expect(bound('|-input_number.bound|', 12)).toBe(12);
    state = undefined;
    expect(bound('~input_number.bound', 12)).toBe(12);
  });

  it('refuses what is neither a number nor an entity', () => {
    expect(() => parseYAxisBound('~sensor', tracked.hass)).toThrow('Bad yaxis min/max format: ~sensor');
    expect(() => parseYAxisBound('|+sensor.a', tracked.hass)).toThrow('Bad yaxis min/max format: |+sensor.a');
    expect(() => parseYAxisBound('~-+sensor.a', tracked.hass)).toThrow('Bad yaxis min/max format: ~-+sensor.a');
  });
});

describe('updateYAxisRanges', () => {
  type Values = (number | null)[];
  // The axes after an update, for the values of each series. Like setConfig: the bounds are parsed once
  const axesAfter = (
    yaxis: Record<string, unknown>[],
    values: Values[],
    { series = [], stacked = false, hidden = [] }: { series?: SerieOptions[]; stacked?: boolean; hidden?: number[] } = {},
  ) => {
    const config = makeConfig(
      values.map((_, index) => ({ yaxis_id: yaxis.length > 1 ? (yaxis[index] ?? yaxis[0]).id : undefined, ...series[index] }) as SerieOptions),
      { yaxis, stacked } as unknown as Partial<ChartCardConfig>,
    );
    const { axes, apexYAxes } = generateYAxes(config) as NonNullable<ReturnType<typeof generateYAxes>>;
    axes.forEach((axis) => {
      [axis.min_bound, axis.max_bound] = [parseYAxisBound(axis.min, {} as HomeAssistant), parseYAxisBound(axis.max, {} as HomeAssistant)];
      [axis.min_type, axis.max_type] = [axis.min_bound.type, axis.max_bound.type];
    });
    const points = (index: number) => values[index].map((value, ts) => [ts, value] as [number, number | null]);
    const update = () =>
      updateYAxisRanges(config, apexYAxes, axes, hidden, {
        minMax: (index) => {
          const numbers = values[index].filter((v): v is number => v !== null);
          if (!values[index].length) return undefined;
          return numbers.length
            ? { min: [0, Math.min(...numbers)], max: [0, Math.max(...numbers)] }
            : { min: [0, null], max: [0, null] };
        },
        stacked: (serie) => stackedPoints(serie, points(serie.index), 0, 100),
      });
    update();
    return { axes: apexYAxes, update, values };
  };
  const range = (...args: Parameters<typeof axesAfter>) => axesAfter(...args).axes.map(({ min, max }) => [min, max]);

  it('covers the values of the series of each axis', () => {
    expect(range([{}], [[3, 8], [1, 5]])).toEqual([[1, 8]]);
    expect(range([{ id: 'a' }, { id: 'b' }], [[3, 8], [100, 250]])).toEqual([[3, 8], [100, 250]]);
  });

  it('leaves out the hidden series, and series without values', () => {
    expect(range([{}], [[3, 8], [1, 50]], { hidden: [1] })).toEqual([[3, 8]]);
    expect(range([{}], [[3, 8], []])).toEqual([[3, 8]]);
    expect(range([{}], [[null, null]])).toEqual([[undefined, undefined]]);
  });

  it('turns the range of an inverted series upside down', () => {
    expect(range([{}], [[3, 8]], { series: [{ invert: true }] })).toEqual([[-8, -3]]);
    expect(range([{}], [[3, 8], [1, 2]], { series: [{ invert: true }] })).toEqual([[-8, 2]]);
  });

  it('makes room for the whole stack', () => {
    expect(range([{}], [[3, 8], [1, 5]], { stacked: true })).toEqual([[0, 13]]);
    const columns = { stacked: true, series: [{ type: 'column' }, { type: 'column', invert: true }] as SerieOptions[] };
    expect(range([{}], [[3, 8], [1, 5]], columns)).toEqual([[-5, 8]]);
  });

  it('only counts the tops of the stack of lines and areas, not the values of each series (#1377)', () => {
    expect(range([{}], [[3, 8], [1, 5]], { stacked: true, series: [{}, { invert: true }] })).toEqual([[0, 8]]);
    const padded = { stacked: true, series: [{ type: 'area', invert: true }, { type: 'area' }] as SerieOptions[] };
    expect(range([{}], [[1, 3, 2], [1, 3, 2]], padded)).toEqual([[-3, 0]]);
  });

  it('keeps fixed bounds, and applies the others to the bounds of the data', () => {
    expect(range([{ min: 2, max: 20 }], [[3, 8]])).toEqual([[2, 20]]);
    expect(range([{ min: '~0', max: '|+2|' }], [[3, 8]])).toEqual([[0, 10]]);
    expect(range([{ min: 5 }], [[3, 8]])).toEqual([[5, 8]]);
  });

  it('rounds the bounds of the data out to a multiple of align_to', () => {
    expect(range([{ align_to: 5 }], [[3, 8]])).toEqual([[0, 10]]);
    expect(range([{ align_to: 5 }], [[-3, 12]])).toEqual([[-5, 15]]);
    expect(range([{ align_to: 5 }], [[5, 10]])).toEqual([[5, 10]]);
    expect(range([{ align_to: 5, min: 1 }], [[3, 8]])).toEqual([[1, 10]]);
  });

  it('rounds the bounds it found with forceNiceScale, not those of the config', () => {
    const nice = { apex_config: { forceNiceScale: true } };
    expect(range([nice], [[3, 97]])).toEqual([[0, 100]]);
    expect(range([{ ...nice, min: 3 }], [[3, 97]])[0][0]).toBe(3);
  });

  it('gives every axis the ticks of the first one with visible series', () => {
    const axis = (id: string, tickAmount?: number) => ({ id, apex_config: { forceNiceScale: true, tickAmount } });
    const own = axesAfter([axis('a', 4), axis('b')], [[0, 10], [0, 37]]);
    expect(own.axes.map((a) => a.tickAmount)).toEqual([4, 4]);
    const found = axesAfter([axis('a'), axis('b')], [[0, 10], [0, 37]]);
    expect(found.axes[0].tickAmount).toBeGreaterThan(0);
    expect(found.axes[1].tickAmount).toBe(found.axes[0].tickAmount);
    const firstHidden = axesAfter([axis('a', 7), axis('b', 3)], [[0, 10], [0, 37]], { hidden: [0] });
    expect(firstHidden.axes[1].tickAmount).toBe(3);
  });

  it('starts again from the config on each update', () => {
    const axis = (id: string) => ({ id, apex_config: { forceNiceScale: true } });
    const { axes, update, values } = axesAfter([axis('a'), axis('b')], [[0, 10], [0, 37]]);
    const before = JSON.stringify(axes);
    values[0] = [0, 900];
    update();
    expect(axes[0].max).toBeGreaterThanOrEqual(900);
    values[0] = [0, 10];
    update();
    expect(JSON.stringify(axes)).toBe(before);
  });
});

describe('parseYAxes', () => {
  const hass = {} as HomeAssistant;

  it("labels the axes with the number format of the card's current hass (#1398)", () => {
    let current = { locale: { language: 'en', number_format: 'comma_decimal' } } as unknown as HomeAssistant;
    const { apexYAxes } = parseYAxes(makeConfig([{}], { yaxis: [{ decimals: 1 }] }), liveHass(() => current).hass);
    const format = apexYAxes[0].labels?.formatter as (value: number) => string;
    expect(format(0.5)).toBe('0.5');
    current = { locale: { language: 'de', number_format: 'decimal_comma' } } as unknown as HomeAssistant;
    expect(format(0.5)).toBe('0,5');
  });

  it('reads the bounds of each axis', () => {
    const { axes, apexYAxes } = parseYAxes(makeConfig([{}], { yaxis: [{ min: '~0', max: 20 }] } as Partial<ChartCardConfig>), hass);
    expect(axes[0]).toMatchObject({ min: 0, min_type: minmax_type.SOFT, max: 20, max_type: minmax_type.FIXED });
    expect([apexYAxes[0].min, apexYAxes[0].max]).toEqual([undefined, 20]);
  });

  it('gives ApexCharts a fixed bound from EVAL:', () => {
    const { apexYAxes } = parseYAxes(makeConfig([{}], { yaxis: [{ min: 'EVAL:2 + 3' }] } as Partial<ChartCardConfig>), hass);
    expect(apexYAxes[0].min).toBe(5);
  });

  it('needs ids with several axes', () => {
    expect(() => parseYAxes(makeConfig([{}], TWO_AXES as Partial<ChartCardConfig>), hass)).toThrow("missing the 'yaxis_id'");
    const noId = makeConfig([{ yaxis_id: 'left' }], { yaxis: [{ id: 'left' }, {}] } as Partial<ChartCardConfig>);
    expect(() => parseYAxes(noId, hass)).toThrow("missing an 'id'");
  });
});
