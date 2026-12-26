import { describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import {
  evalApexConfig,
  runApexConfig,
  EXTREMA_TIME_PADDING,
  getBrushLayoutConfig,
  getLayoutConfig,
  timeTooltipOn,
  tooltipTimeFormatter,
  besidePlot,
} from './apex-layouts';
import { liveHass } from '../data/eval-hass';
import GraphEntry from '../data/graphEntry';
import { xySeries } from '../series/xy';
import { TIMELINE_ROW_HEIGHT } from '../series/timeline';
import { DEFAULT_AREA_OPACITY, DEFAULT_LEGEND_MARKER_WIDTH } from '../card/const';
import { ChartCardConfig, ChartCardSeriesConfig } from '../types/types';
import { ChartCardExternalConfig } from '../types/types-config';
import { entrySeries } from '../series/category';
import { compareSeries } from '../data/compare';
import { fillSeries, withCardDefaults } from '../card/card-defaults';
type ApexYAxis = ApexCharts.ApexYAxis;

function makeConfig(show: Partial<ChartCardSeriesConfig['show']> = {}): ChartCardConfig {
  const series = [
    { entity: 'sensor.s0', index: 0, unit: 'kWh', show: { in_chart: true, ...show } } as unknown as ChartCardSeriesConfig,
  ];
  return {
    type: 'custom:apexcharts-card',
    chart_type: 'line',
    graph_span: '1h',
    series,
    series_in_graph: series,
    series_in_brush: [],
  } as unknown as ChartCardConfig;
}

const hass = {
  states: { 'sensor.s0': { entity_id: 'sensor.s0', attributes: { friendly_name: 'Energy' } } },
} as unknown as HomeAssistant;

function tooltipValue(config: ChartCardConfig, value: number | null): string {
  const formatter = getLayoutConfig(config, () => hass, undefined).tooltip?.y as unknown as {
    formatter: (value: number | null, opts: { seriesIndex: number }) => string[];
  };
  return formatter.formatter(value, { seriesIndex: 0 }).join('');
}

describe('tooltip value', () => {
  it('shows the value and its unit', () => {
    expect(tooltipValue(makeConfig({ unit: true }), 12)).toBe('<strong>12 kWh</strong>');
  });

  it('shows nothing for an empty bucket (#1130)', () => {
    expect(tooltipValue(makeConfig({ unit: true }), null)).toBe('');
    expect(tooltipValue(makeConfig({ unit: 'before_value' }), null)).toBe('');
    expect(tooltipValue(makeConfig({ unit: false }), null)).toBe('');
    expect(tooltipValue(makeConfig({ unit: true, as_duration: 'second' }), null)).toBe('');
  });
});

// #1386: the values of a series that has states show as these states
describe('values of a series with states', () => {
  const boiler = makeConfig({ unit: true, in_legend: true, legend_value: true, datalabels: true });
  boiler.series_in_graph[0].state_map = { 'on': { label: 'Burning' } };
  const graphs = [{ hasStates: true, lastState: 1 }] as any;
  const layout = (graph = graphs) => getLayoutConfig(boiler, () => hass, graph);
  const tooltip = (value: number, graph = graphs) =>
    (layout(graph).tooltip?.y as any).formatter(value, { seriesIndex: 0 }).join('');

  it('show their state in the tooltip, without the unit', () => {
    expect(tooltip(1)).toBe('<strong>Burning</strong>');
    // No Home Assistant formatter in this hass: the state as it is
    expect(tooltip(0)).toBe('<strong>off</strong>');
    expect(tooltip(0.5)).toBe('<strong>0.5 kWh</strong>');
    expect(tooltip(1, [{ hasStates: false }])).toBe('<strong>1 kWh</strong>');
  });

  it('show their state in the legend', () => {
    const w = { globals: { series: [[0, 1]] } };
    expect((layout().legend?.formatter as any)('', { seriesIndex: 0, w })).toEqual(['Energy:', '<strong>Burning</strong>']);
  });

  it("show the entity's state with legend_value: raw, the numbers of a data_generator otherwise", () => {
    const legend = (legend_value: 'raw' | 'before_now', graph: object, state: string) => {
      const config = makeConfig({ unit: true, in_legend: true, legend_value });
      const withState = { states: { 'sensor.s0': { ...hass.states['sensor.s0'], state } } } as unknown as HomeAssistant;
      const formatter = getLayoutConfig(config, () => withState, [graph] as any, () => 1).legend?.formatter as any;
      return formatter('', { seriesIndex: 0, w: {} })[1];
    };
    const numbers = { hasStates: false };
    expect(legend('raw', numbers, 'on')).toBe('<strong>on</strong>');
    expect(legend('before_now', numbers, 'on')).toBe('<strong>1 kWh</strong>');
    // Words from the data_generator, on an entity of numbers
    const words = { hasStates: true };
    expect(legend('raw', words, '1')).toBe('<strong>1 kWh</strong>');
    expect(legend('before_now', words, '1')).toBe('<strong>on</strong>');
  });

  it('show the name the state_map gives to a number, not to a percentage', () => {
    const config = makeConfig({ unit: true, in_legend: true, legend_value: true, datalabels: true });
    config.series_in_graph[0].state_map = { 1: { label: 'Heating' } };
    const shown = (value: number, chart_type: 'line' | 'radialBar' = 'line') => {
      const { tooltip, legend, dataLabels } = getLayoutConfig({ ...config, chart_type }, () => hass, [{ hasStates: false }] as any);
      const opts = { seriesIndex: 0, dataPointIndex: 0, w: { globals: { series: [[value]] } } };
      return [
        (tooltip?.y as any).formatter(value, opts)[0],
        (legend?.formatter as any)('', opts)[1],
        (dataLabels?.formatter as any)?.(value, opts),
      ];
    };
    expect(shown(1)).toEqual(['<strong>Heating</strong>', '<strong>Heating</strong>', 'Heating']);
    expect(shown(2)).toEqual(['<strong>2 kWh</strong>', '<strong>2 kWh</strong>', '2']);
    expect(shown(1, 'radialBar').slice(0, 2)).toEqual(['<strong>1 kWh</strong>', '<strong>1 %</strong>']);
  });

  it('show their state in the data labels', () => {
    expect((layout().dataLabels?.formatter as any)(1, { seriesIndex: 0, dataPointIndex: 0, w: {} })).toBe('Burning');
  });
});

describe('time formats', () => {
  const layout = (extra: object) => getLayoutConfig({ ...makeConfig(), ...extra } as ChartCardConfig, () => hass, undefined);

  it("labels the time axis in the browser's time, with 12 or 24 hours", () => {
    const labels = (hours_12: boolean) => layout({ hours_12 }).xaxis?.labels;
    expect(labels(true)).toMatchObject({
      datetimeUTC: false,
      datetimeFormatter: { hour: 'hh:mm tt', minute: 'hh:mm:ss tt' },
    });
    expect(labels(false)).toMatchObject({ datetimeUTC: false, datetimeFormatter: { hour: 'HH:mm', minute: 'HH:mm:ss' } });
  });

  it('has no time axis in a pie', () => {
    expect(layout({ chart_type: 'pie' }).xaxis?.type).toBeUndefined();
  });

  it('shows the date in the tooltip from 24h on, or with an offset', () => {
    const time = new Date(2024, 0, 5, 15, 4, 5).getTime();
    const title = (extra: object) =>
      layout(extra)
        .tooltip?.x?.formatter?.(time)
        .replace(/\s/g, ' ');
    expect(title({ graph_span: '24h', hours_12: false })).toBe('Jan 5, 2024, 15:04:05');
    expect(title({ graph_span: '23h', hours_12: false })).toBe('15:04:05');
    expect(title({ graph_span: '1h', hours_12: true })).toBe('3:04:05 PM');
    expect(title({ graph_span: '1h', hours_12: false, span: { offset: '-1d' } })).toBe('Jan 5, 2024, 15:04:05');
  });
});

describe('data labels', () => {
  // One series per item of `series`; `graphs` hold the last state of each
  function dataLabels(chart_type: string, series: object[], lastStates: number[] = []) {
    const config = makeConfig();
    config.chart_type = chart_type as ChartCardConfig['chart_type'];
    config.series_in_graph = series.map(
      ({ datalabels, ...extra }: { datalabels?: unknown }, index) =>
        ({ entity: 'sensor.s0', index, show: { in_chart: true, datalabels }, ...extra }) as unknown as ChartCardSeriesConfig,
    );
    const graphs = lastStates.map((lastState) => ({ lastState })) as any;
    const options = getLayoutConfig(config, () => hass, graphs).dataLabels;
    const w = { globals: { series: [], stackedSeriesTotals: [100, 200.456] } };
    const label = (value: number | null, seriesIndex = 0, dataPointIndex = 0) =>
      options?.formatter?.(value as number, { seriesIndex, dataPointIndex, w } as any);
    return { options, label };
  }

  it('are on only for the series asking for them on a time chart', () => {
    const { options } = dataLabels('line', [{}, { datalabels: true }, { datalabels: false }, { datalabels: 'total' }]);
    expect(options?.enabled).toBe(true);
    expect(options?.enabledOnSeries).toEqual([1, 3]);
    expect(dataLabels('line', [{}]).options?.enabled).toBe(false);
  });

  it('show the value with its precision, with its own sign for an inverted series', () => {
    const { label } = dataLabels('line', [
      { datalabels: true, float_precision: 1 },
      { datalabels: true, float_precision: 1, invert: true },
    ]);
    expect(label(12.34)).toBe('12.3');
    expect(label(-12.34, 1)).toBe('12.3');
    expect(label(0, 1)).toBe('0.0');
    expect(label(null)).toBeUndefined();
  });

  it('show the total of the stack with total', () => {
    const { label } = dataLabels('line', [{ datalabels: 'total', float_precision: 2 }]);
    expect(label(12, 0, 1)).toBe('200.46');
  });

  // #1412: the points of statistics that only draw the line in and out of the chart
  it('are not written on the points outside the chart, also with the formatter of apex_config', () => {
    const labels = (apex_config?: ChartCardConfig['apex_config']) => {
      const config = { ...makeConfig({ datalabels: true }), apex_config };
      // The series' place in the config, not in the chart
      config.series_in_graph[0].index = 3;
      const outside = (index: number, time: number) => index === 3 && time === 30;
      const format = getLayoutConfig(config, () => hass, undefined, undefined, undefined, undefined, outside).dataLabels?.formatter as any;
      const w = { globals: { seriesX: [[10, 20, 30]] } };
      return [1, 2, 3].map((value, dataPointIndex) => format(value, { seriesIndex: 0, dataPointIndex, w }));
    };
    expect(labels()).toEqual(['1', '2', '']);
    expect(labels({ dataLabels: { formatter: (value: number) => `${value} €` } })).toEqual(['1 €', '2 €', '']);
  });

  it("show the series' value in a pie, its share with percent, nothing with false", () => {
    for (const type of ['pie', 'donut']) {
      const { options, label } = dataLabels(type, [{}, { datalabels: 'percent' }, { datalabels: false }], [7, 8, 9]);
      expect(options?.enabled).toBe(true);
      expect(label(40)).toBe('7');
      expect(label(40, 1)).toBe('40');
      expect(label(20, 2)).toBe('');
    }
  });

  it("read the state of a pie's series by its place in the config, not in the chart", () => {
    const { label } = dataLabels('pie', [{ index: 1 }], [7, 8]);
    expect(label(100)).toBe('8');
  });
});

describe('zoom', () => {
  const zoomEnabled = (extra: Partial<ChartCardConfig>) =>
    getLayoutConfig({ ...makeConfig(), ...extra } as ChartCardConfig, () => hass, undefined).chart?.zoom?.enabled;

  it('follows the zoom option and its modern default', () => {
    expect(zoomEnabled({ layout: 'modern' })).toBe(true);
    expect(zoomEnabled({ layout: 'modern', zoom: false })).toBe(false);
    expect(zoomEnabled({ layout: 'classic' })).toBe(false);
  });
  it('lets apex_config override it', () => {
    expect(zoomEnabled({ layout: 'modern', apex_config: { chart: { zoom: { enabled: false } } } })).toBe(false);
  });
});

describe('downsample', () => {
  const reducer = (extra: Partial<ChartCardConfig>) =>
    getLayoutConfig({ ...makeConfig(), ...extra } as ChartCardConfig, () => hass, undefined).chart?.dataReducer;

  it('is off by default', () => {
    expect(reducer({})).toBeUndefined();
    expect(reducer({ downsample: false })).toBeUndefined();
  });
  it('uses 500 points above 1000 with true', () => {
    expect(reducer({ downsample: true })).toEqual({ enabled: true, threshold: 1000, targetPoints: 500 });
  });
  it('takes the threshold and points given', () => {
    expect(reducer({ downsample: { points: 300 } })).toEqual({ enabled: true, threshold: 1000, targetPoints: 300 });
    expect(reducer({ downsample: { threshold: 2000, points: 800 } })).toEqual({
      enabled: true,
      threshold: 2000,
      targetPoints: 800,
    });
  });
  it('lets apex_config override it', () => {
    expect(reducer({ downsample: true, apex_config: { chart: { dataReducer: { enabled: false } } } })?.enabled).toBe(false);
  });
  it('is never on for a timeline, which it would break', () => {
    expect(reducer({ chart_type: 'timeline', downsample: true })).toBeUndefined();
  });
});

describe('candlestick tooltip', () => {
  // What ApexCharts gives the formatter: the drawn open, high, low and close of each candle
  function candleTooltip(invert = false): string {
    const config = makeConfig({ unit: true });
    config.series[0].type = 'candlestick';
    config.series[0].invert = invert;
    const formatter = getLayoutConfig(config, () => hass, undefined).tooltip?.y as unknown as {
      formatter: (value: number | null, opts: unknown) => string[];
    };
    const sign = invert ? -1 : 1;
    // An inverted candle is drawn [-o, -l, -h, -c]
    const [o, h, l, c] = invert ? [10, 8, 20, 14] : [10, 20, 8, 14];
    const w = {
      candleData: {
        seriesCandleO: [[0, sign * o]],
        seriesCandleH: [[0, sign * h]],
        seriesCandleL: [[0, sign * l]],
        seriesCandleC: [[0, sign * c]],
      },
    };
    return formatter.formatter(sign * c, { seriesIndex: 0, dataPointIndex: 1, w }).join('');
  }

  it('names the open, high, low and close of the candle', () => {
    expect(candleTooltip()).toBe(
      '<span class="candle-tooltip"><span>Open</span><strong>10 kWh</strong><span>High</span><strong>20 kWh</strong>' +
        '<span>Low</span><strong>8 kWh</strong><span>Close</span><strong>14 kWh</strong>' +
        '<span>Change</span><strong>+40%</strong></span>',
    );
  });

  it('shows the real values of an inverted candle, its high above its low', () => {
    expect(candleTooltip(true)).toBe(
      '<span class="candle-tooltip"><span>Open</span><strong>10 kWh</strong><span>High</span><strong>20 kWh</strong>' +
        '<span>Low</span><strong>8 kWh</strong><span>Close</span><strong>14 kWh</strong>' +
        '<span>Change</span><strong>+40%</strong></span>',
    );
  });
});

describe('runApexConfig', () => {
  const states = (state: string) =>
    ({ states: { 'sensor.a': { state }, 'sensor.b': { state } } }) as unknown as HomeAssistant;

  it('tells the entities the code read when it ran from those its functions read later', () => {
    const run = runApexConfig(
      { max: "[[[ return Number(states['sensor.a'].state) * 2; ]]]", f: "[[[ return () => states['sensor.b'].state; ]]]" },
      () => states('3'),
    );
    expect((run.value as any).max).toBe(6);
    expect([...run.read]).toEqual(['sensor.a']);
    expect((run.value as any).f()).toBe('3');
    expect([...run.read]).toEqual(['sensor.a']);
    expect([...run.tracked.entities].sort()).toEqual(['sensor.a', 'sensor.b']);
  });

  it('gives the code the variables and the card as `this`', () => {
    const run = runApexConfig({ text: '[[[ return this.name + variables.unit; ]]]' }, () => states('3'), {
      card: { name: 'card' },
      variables: { unit: 'W' },
    });
    expect((run.value as any).text).toBe('cardW');
  });

  it('gives the functions the states of the moment they are called', () => {
    let hass = states('3');
    const run = runApexConfig({ f: "[[[ return () => states['sensor.b'].state; ]]]" }, () => hass);
    hass = states('4');
    expect((run.value as any).f()).toBe('4');
  });

  it('leaves a config without code as it is', () => {
    const run = runApexConfig({ chart: { height: 300 } }, () => undefined);
    expect(run.value).toEqual({ chart: { height: 300 } });
    expect(run.read.size).toBe(0);
  });
});

describe('evalApexConfig and hass', () => {
  const hassWith = (state: string) =>
    ({ states: { 'sensor.daylight': { state } }, language: 'en' }) as unknown as HomeAssistant;

  it('gives EVAL: functions the hass of the moment they are called, not of the moment they were evaluated', () => {
    let hass: HomeAssistant | undefined = hassWith('10');
    const result: any = evalApexConfig(
      { formatter: "EVAL:function (v) { return v / parseFloat(hass.states['sensor.daylight'].state); }" },
      liveHass(() => hass).hass,
    );
    expect(result.formatter(50)).toBe(5);
    hass = hassWith('25');
    expect(result.formatter(50)).toBe(2);
  });

  it('works when the config is evaluated before the card has hass', () => {
    const card: { hass?: HomeAssistant } = {};
    const result: any = evalApexConfig(
      { formatter: "EVAL:function () { return hass.states ? hass.states['sensor.daylight'].state : 'none'; }" },
      liveHass(() => card.hass).hass,
    );
    expect(result.formatter()).toBe('none');
    card.hass = hassWith('12');
    expect(result.formatter()).toBe('12');
  });

  it('lets plain EVAL: values read hass when it is there', () => {
    const result: any = evalApexConfig(
      { max: "EVAL:parseFloat(hass.states['sensor.daylight'].state) * 2" },
      liveHass(() => hassWith('7')).hass,
    );
    expect(result.max).toBe(14);
  });

  it('takes what a [[[ ]]] body returns, like button-card', () => {
    const result: any = evalApexConfig(
      {
        max: "[[[ return parseFloat(hass.states['sensor.daylight'].state) * 2; ]]]",
        formatter: '[[[ return (v) => v + " h"; ]]]',
      },
      liveHass(() => hassWith('7')).hass,
    );
    expect(result.max).toBe(14);
    expect(result.formatter(3)).toBe('3 h');
  });

  it('still runs the snippets in sloppy mode and without hass', () => {
    const result: any = evalApexConfig({ f: 'EVAL:function () { undeclared615 = 4; return undeclared615; }' });
    expect(result.f()).toBe(4);
    delete (globalThis as any).undeclared615;
  });
});

describe('timeline layout', () => {
  function timelineConfig(extra: Record<string, unknown> = {}): ChartCardConfig {
    return { ...makeConfig(), chart_type: 'timeline', ...extra } as unknown as ChartCardConfig;
  }

  it('draws horizontal bars on a time axis, one row per series', () => {
    const layout = getLayoutConfig(timelineConfig(), () => hass, undefined);
    expect(layout.chart?.type).toBe('rangeBar');
    expect(layout.plotOptions?.bar?.horizontal).toBe(true);
    expect(layout.plotOptions?.bar?.rangeBarGroupRows).toBe(true);
    expect(layout.xaxis?.type).toBe('datetime');
    expect(layout.legend?.show).toBe(false);
    expect(layout.series).toEqual([{ name: 'Energy', data: [] }]);
  });

  it("labels its time axis in the browser's time, with 12 or 24 hours", () => {
    const labels = (hours_12: boolean) => getLayoutConfig(timelineConfig({ hours_12 }), () => hass, undefined).xaxis?.labels;
    expect(labels(true)).toMatchObject({ datetimeUTC: false, datetimeFormatter: { hour: 'hh:mm tt' } });
    expect(labels(false)).toMatchObject({ datetimeUTC: false, datetimeFormatter: { hour: 'HH:mm' } });
  });

  it('is as tall as its rows', () => {
    const two = [
      { entity: 'sensor.s0', index: 0, show: { in_chart: true } },
      { entity: 'sensor.s1', index: 1, show: { in_chart: true } },
    ];
    const one = getLayoutConfig(timelineConfig(), () => hass, undefined).chart?.height as number;
    const twoRows = getLayoutConfig(timelineConfig({ series: two, series_in_graph: two }), () => hass, undefined).chart
      ?.height as number;
    expect(typeof one).toBe('number');
    expect(twoRows - one).toBe(TIMELINE_ROW_HEIGHT);
  });

  it('fills its cell in sections mode', () => {
    expect(getLayoutConfig(timelineConfig({ section_mode: true }), () => hass, undefined).chart?.height).toBe('100%');
  });

  it('shows the state in a custom tooltip', () => {
    const layout = getLayoutConfig(timelineConfig(), () => hass, undefined);
    const custom = layout.tooltip?.custom as (opts: unknown) => string;
    const html = custom({
      seriesIndex: 0,
      dataPointIndex: 0,
      w: {
        config: {
          series: [{ data: [{ x: 'Energy', y: [0, 3600e3], fillColor: '#ff0000', state: 'on', label: 'Open' }] }],
        },
      },
    });
    expect(html).toContain('<strong>Open</strong>');
    expect(html).toContain('1h');
  });

  it('writes no state on the bars by default', () => {
    expect(getLayoutConfig(timelineConfig(), () => hass, undefined).dataLabels?.enabled).toBe(false);
  });

  it('writes the state on the bars of the series with show.datalabels, in a readable color', () => {
    const series = [
      { entity: 'sensor.s0', index: 0, show: { in_chart: true } },
      { entity: 'sensor.s1', index: 1, show: { in_chart: true, datalabels: true } },
    ];
    const layout = getLayoutConfig(timelineConfig({ series, series_in_graph: series }), () => hass, undefined);
    const dataLabels = layout.dataLabels as unknown as {
      enabled: boolean;
      enabledOnSeries: number[];
      formatter: (value: unknown, opts: unknown) => string;
      style: { colors: ((opts: unknown) => string)[] };
    };
    expect(dataLabels.enabled).toBe(true);
    expect(dataLabels.enabledOnSeries).toEqual([1]);
    const point = { x: 'S1', y: [0, 3600e3], fillColor: '#123456', state: 'on', label: 'Open', textColor: '#fff' };
    const opts = { seriesIndex: 1, dataPointIndex: 0, w: { config: { series: [{ data: [] }, { data: [point] }] } } };
    expect(dataLabels.formatter(undefined, opts)).toBe('Open');
    expect(dataLabels.style.colors[0](opts)).toBe('#fff');
    // Labels too wide for their bar are hidden
    expect(layout.plotOptions?.bar?.dataLabels?.hideOverflowingLabels).toBe(true);
  });

  it('lets apex_config override the layout', () => {
    const layout = getLayoutConfig(
      timelineConfig({ apex_config: { plotOptions: { bar: { barHeight: '30%' } }, legend: { show: true } } }),
      () => hass,
      undefined,
    );
    expect(layout.plotOptions?.bar?.barHeight).toBe('30%');
    expect(layout.plotOptions?.bar?.horizontal).toBe(true);
    expect(layout.legend?.show).toBe(true);
  });
});

describe('curve', () => {
  it.each(['modern', 'classic', 'minimal'])('is monotoneCubic by default in the %s layout, also in the brush', (layout) => {
    const config = { ...makeConfig(), layout } as ChartCardConfig;
    const smooth = { ...config.series[0], index: 1, curve: 'smooth' } as ChartCardSeriesConfig;
    config.series = config.series_in_graph = config.series_in_brush = [config.series[0], smooth];
    const curves = ['monotoneCubic', 'smooth'];
    expect(getLayoutConfig(config, () => hass, undefined).stroke?.curve).toEqual(curves);
    expect(getBrushLayoutConfig(config, () => hass, 'brush').stroke?.curve).toEqual(curves);
  });
});

describe('brush stroke dashes', () => {
  // The chart shows a dashed series, the brush only a solid one
  function brushConfig(): ChartCardConfig {
    const dashed = {
      entity: 'sensor.s0',
      index: 0,
      stroke_dash: 4,
      show: { in_chart: true, in_brush: false },
    } as unknown as ChartCardSeriesConfig;
    const solid = {
      entity: 'sensor.s1',
      index: 1,
      stroke_dash: 0,
      show: { in_chart: false, in_brush: true },
    } as unknown as ChartCardSeriesConfig;
    return {
      type: 'custom:apexcharts-card',
      graph_span: '1h',
      series: [dashed, solid],
      series_in_graph: [dashed],
      series_in_brush: [solid],
      experimental: { brush: true },
    } as unknown as ChartCardConfig;
  }

  it("uses the brush's own series", () => {
    expect(getBrushLayoutConfig(brushConfig(), () => hass, 'chart').stroke?.dashArray).toEqual([0]);
  });

  it('leaves the main chart as it is', () => {
    expect(getLayoutConfig(brushConfig(), () => hass, undefined).stroke?.dashArray).toEqual([4]);
  });
});

describe('legend value', () => {
  const legendHass = {
    states: {
      'sensor.s0': {
        entity_id: 'sensor.s0',
        state: '7.25',
        attributes: { friendly_name: 'Energy', unit_of_measurement: 'kWh' },
      },
    },
  } as unknown as HomeAssistant;

  // The chart's own series: its last point is 30, as ApexCharts holds it (inverted if `invert`)
  function legend(
    show: Partial<ChartCardSeriesConfig['show']>,
    legendState?: (index: number) => number | null | undefined,
    extra: Partial<ChartCardSeriesConfig> = {},
  ): string {
    const config = makeConfig({ in_legend: true, unit: true, ...show });
    Object.assign(config.series[0], { unit: undefined, float_precision: 2, ...extra });
    const formatter = getLayoutConfig(config, () => legendHass, undefined, legendState).legend?.formatter as unknown as (
      name: string,
      opts: unknown,
    ) => string[];
    const last = extra.invert ? -30 : 30;
    return formatter('', { seriesIndex: 0, w: { globals: { series: [[10, 20, last]] } } }).join(' ');
  }

  it('shows the last value of the series with true', () => {
    expect(legend({ legend_value: true })).toBe('Energy: <strong>30.00 kWh</strong>');
  });

  it('shows only the name with false', () => {
    expect(legend({ legend_value: false })).toBe('Energy');
  });

  it('shows the value the card gives with true, when it gives one (a rangeArea series)', () => {
    expect(legend({ legend_value: true }, () => 12.5)).toBe('Energy: <strong>12.50 kWh</strong>');
    // It was never inverted
    expect(legend({ legend_value: true }, () => 12.5, { invert: true })).toBe('Energy: <strong>12.50 kWh</strong>');
    // undefined: the chart's own last value
    expect(legend({ legend_value: true }, () => undefined)).toBe('Energy: <strong>30.00 kWh</strong>');
  });

  it("shows the value the card computed for now with before_now and after_now (#828)", () => {
    expect(legend({ legend_value: 'after_now' }, () => 20)).toBe('Energy: <strong>20.00 kWh</strong>');
    expect(legend({ legend_value: 'before_now' }, (index) => (index === 0 ? 10 : 99))).toBe(
      'Energy: <strong>10.00 kWh</strong>',
    );
  });

  it('has no value for a series whose data_generator names slots, as one with entities', () => {
    const config = makeConfig({ in_legend: true, unit: true, legend_value: true });
    const label = (graph: object) =>
      (getLayoutConfig(config, () => legendHass, [graph] as any).legend?.formatter as any)('', {
        seriesIndex: 0,
        w: { globals: { series: [[4, 2]] } },
      });
    expect(label({})).toHaveLength(2);
    expect(label({ slots: [['Kitchen', 4]] })).toEqual(['Energy']);
  });

  it('has nothing for a series left out of the legend, not even a marker', () => {
    expect(legend({ in_legend: false, legend_value: true })).toBe('');
    const markers = (in_legend: boolean) =>
      getLayoutConfig(makeConfig({ in_legend }), () => legendHass, undefined).legend?.markers?.size;
    expect(markers(false)).toEqual([0]);
    expect(markers(true)).not.toEqual([0]);
  });

  it('puts the unit where the series shows it', () => {
    expect(legend({ legend_value: true, unit: 'before_value' })).toBe('Energy: <strong>kWh 30.00</strong>');
    expect(legend({ legend_value: true, unit: false })).toBe('Energy: <strong>30.00</strong>');
    expect(legend({ legend_value: true }, undefined, { unit: 'Wh' })).toBe('Energy: <strong>30.00 Wh</strong>');
  });

  it('shows a duration without a unit', () => {
    expect(legend({ legend_value: true, as_duration: 'minute' })).toBe('Energy: <strong>30m</strong>');
  });

  it("follows the entity's name, unit and number format of the moment (#1151)", () => {
    let current = legendHass;
    const config = makeConfig({ in_legend: true, unit: true, legend_value: true, datalabels: true });
    Object.assign(config.series[0], { unit: undefined, float_precision: 1 });
    const layout = getLayoutConfig(config, () => current, undefined) as any;
    const opts = { seriesIndex: 0, w: { globals: { series: [[30.5]] } } };
    const shown = () => [
      layout.legend.formatter('', opts).join(' '),
      layout.tooltip.y.formatter(30.5, opts).join(''),
      layout.dataLabels.formatter(30.5, opts),
    ];
    expect(shown()).toEqual(['Energy: <strong>30.5 kWh</strong>', '<strong>30.5 kWh</strong>', '30.5']);
    const attributes = { friendly_name: 'Energie', unit_of_measurement: 'Wh' };
    current = {
      locale: { language: 'de', number_format: 'decimal_comma' },
      states: { 'sensor.s0': { entity_id: 'sensor.s0', state: '1', attributes } },
    } as unknown as HomeAssistant;
    expect(shown()).toEqual(['Energie: <strong>30,5 Wh</strong>', '<strong>30,5 Wh</strong>', '30,5']);
  });

  it('shows a percentage in a radial bar, in the legend and in the bar', () => {
    const config = makeConfig({ in_legend: true, unit: true, legend_value: true });
    config.chart_type = 'radialBar';
    Object.assign(config.series[0], { float_precision: 1 });
    const layout = getLayoutConfig(config, () => legendHass, undefined) as any;
    const opts = { seriesIndex: 0, w: { globals: { series: [42.25] } } };
    expect(layout.legend.formatter('', opts).join(' ')).toBe('Energy: <strong>42.3 %</strong>');
    const inBar = layout.plotOptions.radialBar.dataLabels.value.formatter;
    expect(inBar('42.25', { config: { series: [42.25] } })).toBe('42.3%');
  });

  it('shows no value when there is none now', () => {
    expect(legend({ legend_value: 'after_now' }, () => null)).toBe('Energy: <strong>N/A kWh</strong>');
  });

  it("falls back to the series' last value when the card has none for now", () => {
    expect(legend({ legend_value: 'after_now' }, () => undefined)).toBe('Energy: <strong>30.00 kWh</strong>');
  });

  it("doesn't invert the value computed for now, it comes from the history", () => {
    expect(legend({ legend_value: 'after_now' }, () => 20, { invert: true })).toBe('Energy: <strong>20.00 kWh</strong>');
    expect(legend({ legend_value: true }, undefined, { invert: true })).toBe('Energy: <strong>30.00 kWh</strong>');
  });

  it("shows the entity's own state, computed by the card, with raw", () => {
    expect(legend({ legend_value: 'raw' }, () => 7.25)).toBe('Energy: <strong>7.25 kWh</strong>');
  });
});

describe('rangeArea series', () => {
  function rangeConfig(serie: Record<string, unknown> = {}): ChartCardConfig {
    const config = makeConfig();
    const band = { ...config.series[0], type: 'rangeArea', ...serie } as unknown as ChartCardSeriesConfig;
    const line = { ...config.series[0], index: 1 } as unknown as ChartCardSeriesConfig;
    return { ...config, series: [band, line], series_in_graph: [band, line] };
  }

  it('is see-through and has no edges by default, like a band behind a line', () => {
    const layout = getLayoutConfig(rangeConfig(), () => hass, undefined);
    expect(layout.fill?.opacity).toEqual([DEFAULT_AREA_OPACITY, 1]);
    expect(layout.stroke?.width).toEqual([0, 5]);
  });

  it('keeps the opacity and stroke_width set on the series', () => {
    const layout = getLayoutConfig(rangeConfig({ opacity: 0.2, stroke_width: 1 }), () => hass, undefined);
    expect(layout.fill?.opacity).toEqual([0.2, 1]);
    expect(layout.stroke?.width).toEqual([1, 5]);
  });

  it('tells ApexCharts the type of each series, and keeps a line chart', () => {
    const layout = getLayoutConfig(rangeConfig(), () => hass, undefined);
    expect(layout.series?.map((s) => (s as { type?: string }).type)).toEqual(['rangeArea', undefined]);
    expect(layout.chart?.type).toBe('line');
  });
});

describe('room for the extremas time', () => {
  const layout = (config: ChartCardConfig) => getLayoutConfig(config, () => hass, undefined);

  it('adds room above the plot when a series shows the time of its extremas', () => {
    expect(EXTREMA_TIME_PADDING).toBeGreaterThan(0);
    for (const extremas of ['time', 'max+time', 'min+time'] as const) {
      expect(layout(makeConfig({ extremas })).grid?.padding?.top).toBe(EXTREMA_TIME_PADDING);
    }
  });

  it("doesn't change the plot without the time", () => {
    for (const extremas of [true, false, 'min', 'max'] as const) {
      expect(layout(makeConfig({ extremas })).grid?.padding?.top).toBeUndefined();
    }
  });

  it('lets apex_config set the padding', () => {
    const config = { ...makeConfig({ extremas: 'time' }), apex_config: { grid: { padding: { top: 2 } } } };
    expect(layout(config).grid?.padding?.top).toBe(2);
  });
});

describe('modern layout', () => {
  function modernConfig(series: Record<string, unknown>[], options: Record<string, unknown> = {}): ChartCardConfig {
    const config = makeConfig();
    const all = series.map(
      (serie, index) => ({ ...config.series[0], index, ...serie }) as unknown as ChartCardSeriesConfig,
    );
    return { ...config, layout: 'modern', series: all, series_in_graph: all, ...options } as ChartCardConfig;
  }
  const layout = (config: ChartCardConfig) => getLayoutConfig(config, () => hass, undefined);

  it('draws thin lines, keeping the stroke_width of a series', () => {
    const config = modernConfig([{}, { type: 'area' }, { stroke_width: 4 }, { type: 'column' }]);
    expect(layout(config).stroke?.width).toEqual([2, 2, 4, 0]);
  });

  it('fades areas out towards the bottom, from their opacity', () => {
    const fill = layout(modernConfig([{}, { type: 'area' }, { type: 'area', opacity: 0.8 }, { type: 'column' }])).fill;
    expect(fill?.type).toEqual(['solid', 'gradient', 'gradient', 'solid']);
    expect(fill?.gradient?.opacityFrom).toEqual([1, 0.5, 0.8, 1]);
    expect(fill?.gradient?.opacityTo).toBe(0);
    expect(fill?.gradient?.shadeIntensity).toBe(0);
  });

  it('draws an area flat at its opacity with fade: false', () => {
    const fill = layout(modernConfig([{ type: 'area', fade: false }, { type: 'area' }])).fill;
    expect(fill?.type).toEqual(['solid', 'gradient']);
    expect(fill?.opacity).toEqual([0.7, 0.7]);
  });

  it('keeps the gradients of color_threshold', () => {
    const config = modernConfig([{ color_threshold: [{ value: 0, color: 'red' }] }, { type: 'area' }, {}]);
    expect(layout(config).fill?.type).toEqual(['gradient', 'gradient', 'solid']);
  });

  it('draws color_threshold gradients in the classic layout too, and keeps apex_config.fill.type without them', () => {
    const threshold = { ...modernConfig([{ color_threshold: [{ value: 0, color: 'red' }] }, {}]), layout: 'classic' };
    expect(layout(threshold).fill?.type).toEqual(['gradient', 'solid']);
    const plain = { ...modernConfig([{}, {}]), layout: 'classic', apex_config: { fill: { type: 'pattern' } } };
    expect(layout(plain).fill?.type).toBe('pattern');
  });

  it('leaves the candles filled: color_threshold is not for them', () => {
    const color_threshold = [{ value: 0, color: 'red' }];
    const config = modernConfig([{ type: 'candlestick', color_threshold }, { type: 'line', color_threshold }]);
    expect(layout(config).fill?.type).toEqual(['solid', 'gradient']);
    expect(layout({ ...config, layout: 'classic' }).fill?.type).toEqual(['solid', 'gradient']);
  });

  it('shows faint horizontal grid lines only, and axes without borders or ticks', () => {
    const options = layout(modernConfig([{}]));
    expect(options.grid?.borderColor).toBe('var(--divider-color)');
    expect(options.grid?.strokeDashArray).toBe(0);
    expect(options.grid?.xaxis?.lines?.show).toBe(false);
    expect(options.grid?.yaxis?.lines?.show).toBe(true);
    expect(options.xaxis?.axisBorder?.show).toBe(false);
    expect(options.xaxis?.axisTicks?.show).toBe(false);
    expect(options.xaxis?.labels?.style?.colors).toBe('var(--secondary-text-color)');
    expect((options.yaxis as ApexYAxis).labels?.style?.colors).toBe('var(--secondary-text-color)');
    // The card's own options are still there
    expect(options.xaxis?.type).toBe('datetime');
    expect((options.yaxis as ApexYAxis).decimalsInFloat).toBe(1);
  });

  it('picks the y-axis decimals from its ticks, unless apex_config sets them', () => {
    expect((layout(modernConfig([{}])).yaxis as ApexYAxis).labels?.formatter).toBeTypeOf('function');
    const own = layout(modernConfig([{}], { apex_config: { yaxis: { decimalsInFloat: 3 } } })).yaxis as ApexYAxis;
    expect(own.labels?.formatter).toBeUndefined();
    expect(own.decimalsInFloat).toBe(3);
  });

  it('rounds the top of columns', () => {
    expect(layout(modernConfig([{ type: 'column' }])).plotOptions?.bar?.borderRadius).toBe(4);
  });

  it('keeps the bars of a timeline square: its states follow each other', () => {
    const options = layout(modernConfig([{}], { chart_type: 'timeline' }));
    expect(options.plotOptions?.bar?.borderRadius).toBeUndefined();
    expect(options.grid?.borderColor).toBe('var(--divider-color)');
  });

  it('lets apex_config override it', () => {
    const config = modernConfig([{}], { apex_config: { grid: { strokeDashArray: 5 }, stroke: { width: 3 } } });
    expect(layout(config).grid?.strokeDashArray).toBe(5);
    expect(layout(config).stroke?.width).toBe(3);
  });

  it('hides the legend unless apex_config shows it', () => {
    expect(layout(modernConfig([{}])).legend?.show).toBe(false);
    expect(layout(modernConfig([{}], { header: { show: false } })).legend?.show).toBe(false);
    expect(layout(modernConfig([{}], { apex_config: { legend: { show: true } } })).legend?.show).toBe(true);
    expect(layout({ ...modernConfig([{}]), layout: 'classic' }).legend?.show).toBe(true);
  });

  it("doesn't change the other layouts", () => {
    const config = { ...modernConfig([{}, { type: 'area' }]), layout: undefined } as ChartCardConfig;
    expect(layout(config).stroke?.width).toEqual([5, 5]);
    expect(layout(config).fill?.type).toBe('solid');
    expect(layout(config).grid?.strokeDashArray).toBe(3);
  });
});

describe('time tooltip', () => {
  const pointerX = () => 100;
  const custom = (config: ChartCardConfig, getPointerX: (() => number | undefined) | 'none' = pointerX) =>
    getLayoutConfig(config, () => hass, undefined, undefined, getPointerX === 'none' ? undefined : getPointerX).tooltip
      ?.custom;

  it('shows every series at the hovered time on a time chart', () => {
    expect(custom(makeConfig())).toBeTypeOf('function');
  });

  it('keeps the tooltip of ApexCharts when apex_config sets its own, or the format of its time', () => {
    const own = () => 'mine';
    expect(custom({ ...makeConfig(), apex_config: { tooltip: { custom: own } } })).toBe(own);
    expect(custom({ ...makeConfig(), apex_config: { tooltip: { x: { format: 'HH:mm' } } } })).toBeUndefined();
  });

  it("hides ApexCharts' hover marker, which the highlight replaces, unless apex_config sets it", () => {
    const hover = (config: ChartCardConfig) =>
      getLayoutConfig(config, () => hass, undefined, undefined, pointerX).markers;
    expect(hover(makeConfig())?.hover?.size).toBe(0);
    expect(hover({ ...makeConfig(), apex_config: { markers: { hover: { size: 6 } } } })?.hover?.size).toBe(6);
    expect(hover({ ...makeConfig(), chart_type: 'pie' } as ChartCardConfig)?.hover).toBeUndefined();
  });

  it("turns off ApexCharts' hover effect on the column it finds nearest, which the highlight replaces", () => {
    const states = (config: ChartCardConfig) =>
      getLayoutConfig(config, () => hass, undefined, undefined, pointerX).states;
    expect(states(makeConfig())?.hover?.filter?.type).toBe('none');
    const own = { states: { hover: { filter: { type: 'darken' as const } } } };
    expect(states({ ...makeConfig(), apex_config: own })?.hover?.filter?.type).toBe('darken');
    expect(states({ ...makeConfig(), modern_tooltip: { enabled: false } })).toBeUndefined();
  });

  it('show.in_tooltip: false leaves a series out of both tooltips, through enabledOnSeries', () => {
    const twoSeries = (inTooltip: boolean[]): ChartCardConfig => {
      const series = inTooltip.map(
        (in_tooltip, index) =>
          ({ entity: 'sensor.s0', index, show: { in_chart: true, in_tooltip } }) as unknown as ChartCardSeriesConfig,
      );
      return { ...makeConfig(), series, series_in_graph: series };
    };
    const enabledOn = (config: ChartCardConfig) =>
      getLayoutConfig(config, () => hass, undefined, undefined, pointerX).tooltip?.enabledOnSeries;
    expect(enabledOn(twoSeries([true, false]))).toEqual([0]);
    expect(enabledOn({ ...twoSeries([false, true]), modern_tooltip: { enabled: false } })).toEqual([1]);
    // every series shown: left to ApexCharts
    expect(enabledOn(twoSeries([true, true]))).toBeUndefined();
    // only on time charts
    expect(enabledOn({ ...twoSeries([true, false]), chart_type: 'pie' } as ChartCardConfig)).toBeUndefined();
  });

  it("fades a compared period's sample as it is drawn: the line around an area or a band keeps its strength", () => {
    const sample = (copy: Partial<ChartCardSeriesConfig>) => {
      const own = makeConfig().series[0];
      const series = [own, { ...own, index: 1, compare_of: 0, offset: '-1d', color: 'red', opacity: 0.8, ...copy }];
      const draw = custom({ ...makeConfig(), series, series_in_graph: series }) as (opts: unknown) => string;
      const w = {
        config: { series: [], tooltip: {} },
        globals: { seriesNames: ['a', 'b'], colors: ['red', 'red'], collapsedSeriesIndices: [] },
        seriesData: { seriesX: [[27], [27]], series: [[1], [2]] },
      };
      // Its shape and its opacity
      const html = draw({ w, seriesIndex: 0, dataPointIndex: 0 });
      return /<(line|rect) [^>]*(?:stroke|fill)-opacity="([^"]+)"/.exec(html)?.slice(1).join(' ');
    };
    const dashed = { stroke_width: 2, stroke_dash: [6, 4] };
    expect(sample({ type: 'line', ...dashed })).toBe('line 0.8');
    expect(sample({ type: 'column' })).toBe('rect 0.8');
    expect(sample({ type: 'rangeArea' })).toBe('rect 0.8');
    expect(sample({ type: 'area', ...dashed })).toBe('line 1');
    expect(sample({ type: 'rangeArea', ...dashed })).toBe('line 1');
    // A radar's series have no type
    expect(sample({ type: undefined, ...dashed })).toBe('line 1');
    // Without a line in the chart, a dash changes nothing
    (['column', 'scatter', 'candlestick'] as const).forEach((type) => expect(sample({ type, ...dashed }), type).toBe('rect 0.8'));
    expect(sample({ type: 'rangeArea', stroke_dash: 0 })).toBe('rect 0.8');
    expect(sample({ type: 'area', stroke_width: 0, stroke_dash: 4 })).toBe('rect 0.8');
  });

  it('follows the mouse, so it does not cover the highlight', () => {
    const tooltip = (config: ChartCardConfig) =>
      getLayoutConfig(config, () => hass, undefined, undefined, pointerX).tooltip;
    expect(tooltip(makeConfig())?.followCursor).toBe(true);
    expect(tooltip({ ...makeConfig(), apex_config: { tooltip: { followCursor: false } } })?.followCursor).toBe(false);
  });

  it('modern_tooltip.enabled: false keeps the tooltip of ApexCharts, true shows it even with a time format in apex_config', () => {
    const off = { ...makeConfig(), modern_tooltip: { enabled: false } };
    expect(custom(off)).toBeUndefined();
    const layout = getLayoutConfig(off, () => hass, undefined, undefined, pointerX);
    expect(layout.tooltip?.followCursor).toBeUndefined();
    expect(layout.markers?.hover).toBeUndefined();
    const format = { tooltip: { x: { format: 'HH:mm' } } };
    const on = { ...makeConfig(), modern_tooltip: { enabled: true }, apex_config: format };
    expect(custom(on)).toBeTypeOf('function');
    expect(timeTooltipOn(off)).toBe(false);
    expect(timeTooltipOn(on)).toBe(true);
    // unset, or only other options: as without modern_tooltip
    expect(timeTooltipOn({ ...makeConfig(), modern_tooltip: { time_format: 'HH:mm' } })).toBe(true);
  });

  it('modern_tooltip.custom can have an x or a category of its own on a chart over time', () => {
    const custom = '[[[ const x = rows[0].text; const category = 1; return x + category; ]]]';
    expect(() => getLayoutConfig({ ...makeConfig(), modern_tooltip: { custom } }, () => undefined, undefined, undefined, () => 0)).not.toThrow();
  });

  it("modern_tooltip.enabled: true leaves apex_config's own tooltip.custom, and non-time charts, alone", () => {
    const own = () => 'mine';
    const on = { modern_tooltip: { enabled: true } };
    expect(timeTooltipOn({ ...makeConfig(), ...on, apex_config: { tooltip: { custom: own } } })).toBe(false);
    expect(timeTooltipOn({ ...makeConfig(), ...on, chart_type: 'pie' } as ChartCardConfig)).toBe(false);
  });

  it('modern_tooltip.time_format: a moment format of the time, or EVAL: a function of it and hass', () => {
    const time = new Date(2026, 2, 5, 14, 7, 9).getTime();
    const format = (time_format?: string) =>
      tooltipTimeFormatter({ ...makeConfig(), modern_tooltip: { time_format } }, () => hass);
    expect(format()).toBeUndefined();
    expect(format('ddd D MMM, HH:mm')?.(time)).toBe('Thu 5 Mar, 14:07');
    expect(format('EVAL:(time, hass) => `${time.getHours()}h ${hass ? "with" : "without"} hass`')?.(time)).toBe(
      '14h with hass',
    );
    expect(format('[[[ return `${time.getHours()}h ${hass ? "with" : "without"} hass` ]]]')?.(time)).toBe('14h with hass');
  });

  it('modern_tooltip.time_format: the code gets the variables and the card as `this`', () => {
    const config = { ...makeConfig(), variables: { unit: 'h' }, modern_tooltip: { time_format: '[[[ return this.name + variables.unit; ]]]' } };
    expect(tooltipTimeFormatter(config, () => hass, { name: 'card' })?.(0)).toBe('cardh');
  });

  it('modern_tooltip.custom: EVAL: a function of the rows, the points, the title, the time and hass gives the html', () => {
    const w = {
      globals: { seriesNames: ['Power'], colors: ['blue'], collapsedSeriesIndices: [], minX: 0, maxX: 1 },
      seriesData: { seriesX: [[0]], series: [[5]] },
      config: { series: [{ data: [[0, 5]] }], tooltip: { y: { formatter: (v: number) => `${v} W` } } },
    };
    const config = {
      ...makeConfig(),
      modern_tooltip: {
        custom: 'EVAL:({ rows, points, hass }) => rows[0].html + `<div>${points[0].value * 2} ${hass ? "hass" : ""}</div>`',
      },
    };
    const html = (custom(config, () => undefined) as (o: unknown) => string)({ w, seriesIndex: 0, dataPointIndex: 0 });
    expect(html).toContain('5 W');
    expect(html).toContain('<div>10 hass</div>');
    const template = {
      ...config,
      modern_tooltip: { custom: '[[[ return rows[0].html + `<div>${points[0].value * 2} ${hass ? "hass" : ""} ${title}</div>` ]]]' },
    };
    const html2 = (custom(template, () => undefined) as (o: unknown) => string)({ w, seriesIndex: 0, dataPointIndex: 0 });
    expect(html2).toContain('5 W');
    expect(html2).toContain('<div>10 hass ');
  });

  it('is only for time charts', () => {
    expect(custom({ ...makeConfig(), chart_type: 'pie' } as ChartCardConfig)).toBeUndefined();
    expect(custom(makeConfig(), 'none')).toBeUndefined();
  });
});

describe('y-axis number format (#1398)', () => {
  const comma = { ...hass, locale: { language: 'de', number_format: 'decimal_comma' } } as unknown as HomeAssistant;
  const label = (yaxis: unknown, value: number) =>
    (yaxis as { labels: { formatter: (value: number) => string } }).labels.formatter(value);
  it('labels the default y-axis with the number format of the profile', () => {
    expect(label(getLayoutConfig(makeConfig(), () => comma, undefined).yaxis, 0.5)).toBe('0,5');
  });
  it("labels the brush's y-axis with it, with the decimals of its ticks", () => {
    const config = { ...makeConfig(), experimental: { brush: true } } as ChartCardConfig;
    const yaxis = getBrushLayoutConfig(config, () => comma, 'chart').yaxis as unknown as { labels: { formatter: (value: number, index: number, w: unknown) => string } };
    const w = { globals: { yAxisScale: [{ result: [0, 0.05, 0.1] }], yValueDecimal: 2 } };
    expect(yaxis.labels.formatter(0.05, 0, w)).toBe('0,05');
    expect(yaxis.labels.formatter(0.1, 0, w)).toBe('0,10');
  });
  it("leaves the brush's apex_config decimals alone", () => {
    const config = { ...makeConfig(), brush: { apex_config: { yaxis: { decimalsInFloat: 2 } } } } as unknown as ChartCardConfig;
    const yaxis = getBrushLayoutConfig(config, () => comma, 'chart').yaxis as ApexYAxis;
    expect(yaxis.labels?.formatter).toBeUndefined();
    expect(yaxis.decimalsInFloat).toBe(2);
  });
});

describe('gradients of the compared periods', () => {
  const gradient = (layout: string | undefined, ...series: Partial<ChartCardSeriesConfig>[]) => {
    const config = { ...makeConfig(), layout, series, series_in_graph: series } as unknown as ChartCardConfig;
    series.forEach((serie, index) => Object.assign(serie, { ...makeConfig().series[0], index, ...serie }));
    return getLayoutConfig(config, () => hass, undefined).fill?.gradient;
  };

  it('fade outside the modern layout too, for a fill.type: gradient in apex_config', () => {
    expect(gradient('classic', {}, { compare_of: 0, opacity: 0.8 })).toEqual({ opacityFrom: [1, 0.8], opacityTo: [1, 0.8] });
    expect(gradient('classic', { type: 'area' }, { type: 'area', compare_of: 0 })).toEqual({ opacityFrom: [1, 1], opacityTo: [1, 1] });
    expect(gradient('classic', {}, {})).toBeUndefined();
  });
});

describe('bar charts', () => {
  const bar = (card: Record<string, unknown>, series: Record<string, unknown>[]): ChartCardConfig => {
    const external = { type: 'custom:apexcharts-card', chart_type: 'bar', series, ...card } as ChartCardExternalConfig;
    const config = withCardDefaults({ ...external, series: entrySeries(external) });
    config.series.forEach((serie, index) => fillSeries(serie, index, config.chart_type, config.graph_span));
    config.series_in_graph = config.series.filter((serie) => serie.show.in_chart);
    config.series_in_brush = [];
    return config;
  };
  const rooms = { name: 'Temperature', entities: [{ entity: 'sensor.a', name: 'Kitchen' }, { entity: 'sensor.b', name: 'Bedroom' }] };
  const layout = (card: Record<string, unknown>, series: Record<string, unknown>[]) =>
    getLayoutConfig(bar(card, series), () => hass, undefined);

  it('has slots on its x axis, not time', () => {
    const xaxis = layout({}, [rooms]).xaxis;
    expect(xaxis?.type).toBe('category');
    expect(xaxis?.labels?.datetimeFormatter).toBeUndefined();
  });

  it('is a chart of columns, or of several types with lines, areas or points', () => {
    expect(layout({}, [rooms, { entity: 'sensor.s0' }]).chart?.type).toBe('bar');
    expect(layout({}, [rooms, { entity: 'sensor.s0', type: 'line' }]).chart?.type).toBe('line');
  });

  it('lays its bars across with horizontal', () => {
    const options = layout({ horizontal: true }, [rooms]);
    expect(options.chart?.type).toBe('bar');
    expect(options.plotOptions?.bar?.horizontal).toBe(true);
    expect(layout({}, [rooms]).plotOptions?.bar?.horizontal).toBeUndefined();
  });

  it("writes the values along the bottom of horizontal bars as the y axis does: the card's number format and states", () => {
    const formatter = layout({ horizontal: true }, [rooms]).xaxis?.labels?.formatter as unknown as (...args: unknown[]) => unknown;
    // ApexCharts gives the y axis' formatter the names of the slots there
    const w = { config: { yaxis: [{ labels: { formatter: (value: number) => `${value} °C` } }] } };
    expect(formatter(0.5, 0, w)).toBe('0.5 °C');
    expect(formatter(0.5, 0, { config: { yaxis: [{}] } })).toBe(0.5);
    expect(layout({}, [rooms]).xaxis?.labels?.formatter).toBeUndefined();
  });

  it('has no zoom, its slots are no window of time', () => {
    expect(layout({ layout: 'modern' }, [rooms, { entity: 'sensor.s0', type: 'line' }]).chart?.zoom?.enabled).toBe(false);
  });

  it('stacks the columns by group, never the lines', () => {
    const options = layout({}, [rooms, { entity: 'sensor.s0', type: 'line' }, { entity: 'sensor.s0' }, { entity: 'sensor.s0' }]);
    expect(options.chart?.stacked).toBe(true);
    expect(options.chart?.stackOnlyBar).toBe(true);
    expect((options.series as { group?: string; type?: string }[]).map(({ group, type }) => [type, group])).toEqual([
      ['column', 'series 0'],
      ['line', undefined],
      ['column', 'slots'],
      ['column', 'slots'],
    ]);
  });

  it('closes up the columns of each slot, the previous periods beside their series', () => {
    const external = {
      type: 'custom:apexcharts-card',
      chart_type: 'bar',
      series: [
        { ...rooms, compare: ['-1d'] },
        { entity: 'sensor.s0', name: 'Random' },
      ],
    } as ChartCardExternalConfig;
    const config = bar({}, entrySeries({ ...external, series: compareSeries(external) }) as Record<string, unknown>[]);
    const lane = (getLayoutConfig(config, () => hass, undefined).plotOptions?.bar as { slotLane: (...args: unknown[]) => number }).slotLane;
    // Temperature in Kitchen and Bedroom, Random in its slot, then the previous day of Temperature
    const w = {
      seriesData: { series: [[21, 19, null], [null, null, 5], [20, 18, null]] },
      labelData: { seriesGroupIndex: [0, 1, 2] },
      globals: { barGroups: [0, 1, 2], collapsedSeriesIndices: [] },
    };
    expect([0, 2, 1].map((r) => lane(w, r, 0, -1))).toEqual([0.5, 1.5, -1]);
    expect(lane(w, 1, 2, -1)).toBe(1);
    expect((layout({ layout: 'classic' }, [rooms]).plotOptions?.bar as { slotLane?: unknown })?.slotLane).toBeInstanceOf(Function);
    expect((getLayoutConfig(makeConfig(), () => hass, undefined).plotOptions?.bar as { slotLane?: unknown })?.slotLane).toBeUndefined();
  });

  it('draws the points of a scatter series, and no other markers', () => {
    expect(layout({}, [rooms, { entity: 'sensor.s0', type: 'scatter' }]).markers?.size).toEqual([0, 6]);
    expect(layout({}, [rooms]).markers?.size).toBeUndefined();
    expect(layout({}, [{ ...rooms, type: 'line' }]).markers?.size).toBeUndefined();
  });

  it('draws the point of a line or an area of one value, a series without entities: a line needs two', () => {
    const series = [{ ...rooms, type: 'line' }, { entity: 'sensor.s0', type: 'line' }, { entity: 'sensor.s1', type: 'area' }, { entity: 'sensor.s2' }];
    expect(layout({}, series).markers?.size).toEqual([0, 6, 6, 0]);
  });

  it('draws no point on a series with show.points false', () => {
    const hidden = { entity: 'sensor.s0', type: 'scatter', show: { points: false } };
    expect(layout({}, [rooms, hidden, { entity: 'sensor.s1', type: 'scatter' }]).markers?.size).toEqual([0, 0, 6]);
  });

  it('gives lines their width and columns none', () => {
    expect(layout({}, [rooms, { entity: 'sensor.s0', type: 'line' }]).stroke?.width).toEqual([0, 2]);
  });

  it('has no legend in the modern layout, whatever the header shows, unless apex_config asks for it', () => {
    const own = [{ entity: 'sensor.s0' }, { entity: 'sensor.s1' }];
    const charts: [string, Record<string, unknown>[]][] = [
      ['bar', [rooms, rooms]], ['bar', own], ['radar', [rooms, rooms]], ['polarArea', [rooms]], ['polarArea', own], ['funnel', [rooms]], ['funnel', own],
      ['polarArea', [{ entity: 'sensor.s0', cycle: 'week' }]], ['funnel', [{ entity: 'sensor.s0', data_generator: "return [['A', 1]];" }]],
    ];
    for (const [chart_type, series] of charts) {
      for (const header of [undefined, { show: false }, { show: true, show_states: false }, { show: true, show_states: true, show_dots: false }]) {
        const card = { chart_type, ...(header ? { header } : {}) };
        expect(layout(card, series).legend?.show).toBe(false);
        expect(layout({ ...card, apex_config: { legend: { show: true } } }, series).legend?.show).toBe(true);
      }
      expect(layout({ chart_type, layout: 'classic' }, series).legend?.show).toBe(true);
    }
  });

  it('names the slots of a cycle that fit under the axis, never slanted', () => {
    const slots = ['00:00', '01:00', '02:00', '03:00'].map((name): [string, number] => [name, 1]);
    const ticks = [['00:00', '01:00', '02:00', '03:00'], ['00:00', '', '02:00', '']];
    const labels = (width: number, extra: Record<string, unknown> = {}) => {
      const config = bar(extra, [{ entity: 'sensor.s0', cycle: 'day' }]);
      return getLayoutConfig(config, () => hass, [{ slots, ticks }] as any, undefined, undefined, undefined, undefined, undefined, () => width).xaxis?.labels;
    };
    const names = (width: number) => [...slots.map(([name]) => name), 'Garage'].map((name) => (labels(width)?.formatter as any)(name));
    expect(labels(400)).toMatchObject({ rotate: 0, trim: false });
    expect(names(400)).toEqual(['00:00', '01:00', '02:00', '03:00', 'Garage']);
    // A heatmap's series of several rows: its slots come once in each
    const rows = getLayoutConfig(bar({ chart_type: 'heatmap' }, [{ entity: 'sensor.s0', cycle: 'day', rows: 'day' }]), () => hass, [{ slots: [...slots, ...slots], ticks }] as any, undefined, undefined, undefined, undefined, undefined, () => 140).xaxis;
    expect(slots.map(([name]) => (rows?.labels?.formatter as any)(name))).toEqual(['00:00', '', '02:00', '']);
    // Another slot, not of the cycle, keeps its name
    expect(names(140)).toEqual(['00:00', '', '02:00', '', 'Garage']);
    // apex_config's own
    const formatter = () => 'mine';
    expect(labels(140, { apex_config: { xaxis: { labels: { formatter } } } })).toMatchObject({ formatter });
    // The number of names it asks for: ApexCharts leaves out the others
    const counted = labels(140, { apex_config: { xaxis: { tickAmount: 2 } } });
    expect(slots.map(([name]) => (counted?.formatter as any)(name))).toEqual(['00:00', '01:00', '02:00', '03:00']);
    // Along the side of horizontal bars, around a radar: all of them
    expect(labels(140, { chart_type: 'radar' })?.rotate).toBeUndefined();
    expect(labels(140, { horizontal: true })?.rotate).toBeUndefined();
  });

  it("names every slot of a cycle in ApexCharts' own tooltip, also those without a name under the axis", () => {
    const formatter = layout({ modern_tooltip: { enabled: false } }, [{ entity: 'sensor.s0', cycle: 'day' }]).tooltip?.x?.formatter as any;
    const title = (xaxis: object, categoryLabels: string[]) => formatter('', { w: { config: { xaxis }, globals: { categoryLabels } }, dataPointIndex: 1 });
    expect(title({ categories: ['12:00', '13:00'] }, [])).toBe('13:00');
    // With a line, ApexCharts keeps the names with the formatter
    const names = Object.assign(() => '', { categoryNames: ['12:00', '13:00'] });
    expect(title({ labels: { formatter: names } }, ['12:00', ''])).toBe('13:00');
  });

  it('joins the points of its lines straight by default: its slots have nothing between them', () => {
    expect(layout({}, [rooms, { ...rooms, type: 'line' }, { ...rooms, type: 'line', curve: 'smooth' }]).stroke?.curve).toEqual([
      'straight',
      'straight',
      'smooth',
    ]);
  });

  it('keeps the legend in the order of the series: the groups of its columns are its own', () => {
    expect(layout({ yaxis: [{}] }, [rooms, { entity: 'sensor.s0' }]).legend?.clusterGroupedSeries).toBe(false);
    expect(layout({ stacked: true }, [{ ...rooms, stack_group: 'a' }]).legend?.clusterGroupedSeries).toBe(false);
  });

  describe('modern tooltip', () => {
    // The slots' series, as the card knows them once the data is drawn
    const unitHass = {
      states: {
        'sensor.a': { entity_id: 'sensor.a', state: '21', attributes: { unit_of_measurement: '°C' } },
        'sensor.b': { entity_id: 'sensor.b', state: '50', attributes: { unit_of_measurement: '%' } },
      },
    } as unknown as HomeAssistant;
    const tooltipOf = (card: Record<string, unknown>, series: Record<string, unknown>[]) => {
      const config = bar(card, series);
      // series[1] and series[2]: the entries Kitchen and Bedroom of series[0]
      const slotSerie = (i: number, j: number) => (i === 0 ? config.series[1 + j] : undefined);
      return getLayoutConfig(config, () => unitHass, undefined, undefined, undefined, undefined, undefined, slotSerie).tooltip;
    };
    const two = { name: 'T', entities: [{ entity: 'sensor.a', name: 'Kitchen' }, { entity: 'sensor.b', name: 'Bedroom' }] };
    const w = {
      globals: { seriesNames: ['T'], colors: ['orange'], collapsedSeriesIndices: [], labels: ['Kitchen', 'Bedroom'] },
      seriesData: { seriesX: [], series: [[21, 50]] },
      config: { series: [{}], tooltip: {}, xaxis: { categories: ['Kitchen', 'Bedroom'] } },
    };

    it('lists the series of the hovered slot, shared over the whole slot', () => {
      const tooltip = tooltipOf({}, [two]);
      expect(tooltip?.shared).toBe(true);
      expect(tooltip?.intersect).toBe(false);
      const custom = tooltip?.custom as (o: unknown) => string;
      w.config.tooltip = { y: tooltip?.y };
      const html = custom({ w, seriesIndex: 0, dataPointIndex: 1 });
      expect(html).toContain('<div class="apexcharts-tooltip-title">Bedroom</div>');
      // The unit of the slot's own entity
      expect(html).toContain('50 %');
    });

    it('takes the label of the slot where ApexCharts keeps it on a chart with lines (globals.categoryLabels)', () => {
      const tooltip = tooltipOf({}, [two, { name: 'L', type: 'line' }]);
      const combo = {
        ...w,
        globals: { ...w.globals, labels: [1, 2], categoryLabels: ['Kitchen', 'Bedroom'] },
        config: { ...w.config, tooltip: { y: tooltip?.y }, xaxis: { categories: [] } },
      };
      const html = (tooltip?.custom as (o: unknown) => string)({ w: combo, seriesIndex: 0, dataPointIndex: 1 });
      expect(html).toContain('<div class="apexcharts-tooltip-title">Bedroom</div>');
    });

    it("compares a slot with its previous period in its entry's unit", () => {
      const external = {
        type: 'custom:apexcharts-card',
        chart_type: 'bar',
        series: [{ ...two, compare: true, show: { tooltip_compare: 'diff' } }],
      } as ChartCardExternalConfig;
      const config = bar({}, entrySeries({ ...external, series: compareSeries(external) }) as Record<string, unknown>[]);
      // The series, its copy, the entries of each
      const slotSerie = (i: number, j: number) => config.series[(i === 0 ? 2 : 4) + j];
      const tooltip = getLayoutConfig(config, () => unitHass, undefined, undefined, undefined, undefined, undefined, slotSerie).tooltip;
      const compared = {
        ...w,
        globals: { ...w.globals, seriesNames: ['T', 'T (-24h)'], colors: ['orange', 'orange'] },
        seriesData: { seriesX: [], series: [[21, 50], [20, 45]] },
        config: { ...w.config, series: [{}, {}], tooltip: { y: tooltip?.y } },
      };
      const html = (tooltip?.custom as (o: unknown) => string)({ w: compared, seriesIndex: 0, dataPointIndex: 1 });
      expect(html).toContain('compare-row');
      expect(html).toContain('+5 %');
    });

    it('leaves the x of the tooltip to ApexCharts: a slot is no time', () => {
      expect(tooltipOf({}, [two])?.x?.formatter).toBeUndefined();
    });

    it("formats a value with its slot's entry: its unit, its invert", () => {
      const formatter = (tooltipOf({}, [{ ...two, entities: [two.entities[0], { ...two.entities[1], invert: true }] }])?.y as unknown as {
        formatter: (value: number, opts: { seriesIndex: number; dataPointIndex: number }) => string[];
      }).formatter;
      expect(formatter(21, { seriesIndex: 0, dataPointIndex: 0 }).join('')).toContain('21 °C');
      expect(formatter(-50, { seriesIndex: 0, dataPointIndex: 1 })).toEqual(['<strong>50 %</strong>']);
    });

    it("writes a column's value with its slot's entry: its invert and precision", () => {
      const config = bar({}, [{ ...two, show: { datalabels: true }, entities: [two.entities[0], { ...two.entities[1], invert: true, float_precision: 1 }] }]);
      const slotSerie = (i: number, j: number) => (i === 0 ? config.series[1 + j] : undefined);
      const labels = getLayoutConfig(config, () => unitHass, undefined, undefined, undefined, undefined, undefined, slotSerie).dataLabels;
      const w = { globals: { series: [[21, -50]], stackedSeriesTotals: [] } };
      expect((labels?.formatter as unknown as (value: number, opts: object) => string)(-50, { seriesIndex: 0, dataPointIndex: 1, w })).toBe('50.0');
    });

    it('gives modern_tooltip.custom code the label of the slot', () => {
      const tooltip = tooltipOf({ modern_tooltip: { custom: '[[[ return `${category}: ${rows.length}`; ]]]' } }, [two]);
      w.config.tooltip = { y: tooltip?.y };
      expect((tooltip?.custom as (o: unknown) => string)({ w, seriesIndex: 0, dataPointIndex: 0 })).toBe('Kitchen: 1');
    });

    it("leaves the tooltip to ApexCharts with apex_config's own, or modern_tooltip.enabled: false", () => {
      const own = () => 'mine';
      expect(tooltipOf({ apex_config: { tooltip: { custom: own } } }, [two])?.custom).toBe(own);
      expect(tooltipOf({ modern_tooltip: { enabled: false } }, [two])?.custom).toBeUndefined();
    });

    it('leaves out the series with show.in_tooltip: false', () => {
      expect(tooltipOf({}, [two, { ...two, show: { in_tooltip: false } }])?.enabledOnSeries).toEqual([0]);
    });
  });

  it('writes the values on the columns with show.datalabels', () => {
    expect(layout({}, [rooms]).dataLabels?.enabled).toBe(false);
    expect(layout({}, [{ ...rooms, show: { datalabels: true } }]).dataLabels?.enabled).toBe(true);
  });

  it('has no axes nor margins in the minimal layout; the charts without an x axis keep their bottom', () => {
    const minimal = (chart_type: string) => getLayoutConfig(bar({ chart_type, layout: 'minimal' }, [rooms]), () => hass, undefined);
    expect(minimal('bar').xaxis?.labels?.show).toBe(false);
    expect(minimal('bar').grid?.padding).toMatchObject({ left: 0, right: 0, bottom: -15 });
    expect(minimal('funnel').grid?.padding).toMatchObject({ left: 0, right: 0 });
    for (const chart_type of ['radar', 'treemap']) expect(minimal(chart_type).grid?.padding?.bottom).toBe(0);
    // ApexCharts' pies reach under their plot
    for (const chart_type of ['pie', 'donut', 'polarArea']) expect(minimal(chart_type).grid?.padding?.bottom).toBe(2);
  });
});

describe('radar charts', () => {
  const radar = (card: Record<string, unknown>, series: Record<string, unknown>[]): ChartCardConfig => {
    const external = { type: 'custom:apexcharts-card', chart_type: 'radar', series, ...card } as ChartCardExternalConfig;
    const config = withCardDefaults({ ...external, series: entrySeries({ ...external, series: compareSeries(external) }) });
    config.series.forEach((serie, index) => fillSeries(serie, index, config.chart_type, config.graph_span));
    config.series_in_graph = config.series.filter((serie) => serie.show.in_chart);
    config.series_in_brush = [];
    return config;
  };
  const rooms = { name: 'Temperature', entities: [{ entity: 'sensor.a', name: 'Kitchen' }, { entity: 'sensor.b', name: 'Bedroom' }] };
  const layout = (card: Record<string, unknown>, series: Record<string, unknown>[]) =>
    getLayoutConfig(radar(card, series), () => hass, undefined);

  it('has the slots on its axes, a polygon per series', () => {
    const options = layout({}, [rooms, { ...rooms, name: 'Humidity' }]);
    expect(options.chart?.type).toBe('radar');
    expect(options.chart?.stacked).toBeFalsy();
    expect(options.xaxis?.categories).toEqual([]);
    expect(options.labels).toEqual([]);
    expect((options.series as { name: string; data: unknown[] }[]).map(({ name, data }) => [name, data])).toEqual([
      ['Temperature', []],
      ['Humidity', []],
    ]);
  });

  it('fits the radar in its plot, unless apex_config sets its size or offset', () => {
    const fit = (card: Record<string, unknown>) => (layout(card, [rooms]).plotOptions?.radar as { fit?: unknown })?.fit;
    expect(fit({})).toBeInstanceOf(Function);
    expect(fit({ apex_config: { plotOptions: { radar: { size: 80 } } } })).toBeUndefined();
    // ApexCharts' own size is NaN with several series, one stroke width each: the fit moves it by the offset
    expect(fit({ apex_config: { plotOptions: { radar: { offsetY: 10 } } } })).toBeInstanceOf(Function);
  });

  it('draws thin outlines and a light fill, its opacity', () => {
    const options = layout({ layout: 'classic' }, [rooms, { ...rooms, opacity: 0.5, stroke_width: 4 }]);
    expect(options.stroke?.width).toEqual([2, 4]);
    expect(options.fill?.opacity).toEqual([0.2, 0.5]);
  });

  it('draws the previous period of a series faded and dashed', () => {
    const options = layout({}, [{ ...rooms, compare: true }]);
    expect((options.fill?.opacity as number[])[1]).toBeLessThan(0.2);
    expect((options.stroke?.dashArray as (number | undefined)[])[1]).toBeTruthy();
    // Without points: the series' own show them, and their previous values in the tooltip
    expect(options.markers?.size).toEqual([5, 0]);
    expect(layout({}, [rooms]).markers?.size).toBeUndefined();
  });

  it('draws no points on a series with show.points false, eg. a reference line', () => {
    expect(layout({}, [rooms, { ...rooms, show: { points: false } }]).markers?.size).toEqual([5, 0]);
    expect(layout({}, [{ ...rooms, show: { points: false }, compare: true }]).markers?.size).toEqual([0, 0]);
  });

  it('hides the numbers of its scale in the modern layout, over its top point', () => {
    expect((layout({}, [rooms]).yaxis as { show?: boolean }).show).toBe(false);
    expect((layout({ layout: 'classic' }, [rooms]).yaxis as { show?: boolean }).show).toBeUndefined();
  });

  it("draws its rings and spokes in the modern layout's grid colour", () => {
    expect(layout({}, [rooms]).plotOptions?.radar?.polygons?.strokeColors).toBe('var(--divider-color)');
    expect(layout({ layout: 'classic' }, [rooms]).plotOptions?.radar?.polygons).toBeUndefined();
  });

  it('lists the series of the hovered axis in the modern tooltip, on its points', () => {
    const tooltip = layout({}, [rooms]).tooltip;
    expect(tooltip?.custom).toBeInstanceOf(Function);
    expect(tooltip?.shared).toBeUndefined();
    expect(tooltip?.x?.formatter).toBeUndefined();
  });

  it('writes the values with show.datalabels', () => {
    expect(layout({}, [rooms]).dataLabels?.enabled).toBe(false);
    expect(layout({}, [{ ...rooms, show: { datalabels: true } }]).dataLabels?.enabled).toBe(true);
  });
});

describe('polarArea, funnel and treemap charts', () => {
  const unitHass = {
    states: {
      'sensor.a': { entity_id: 'sensor.a', state: '21', attributes: { unit_of_measurement: '°C' } },
      'sensor.b': { entity_id: 'sensor.b', state: '50', attributes: { unit_of_measurement: '%' } },
    },
  } as unknown as HomeAssistant;
  const rooms = {
    name: 'Rooms',
    float_precision: 0,
    entities: [
      { entity: 'sensor.a', name: 'Kitchen' },
      { entity: 'sensor.b', name: 'Bedroom' },
    ],
  };
  // The slots' series once drawn: the entries Kitchen and Bedroom
  const options = (chart_type: string, card: Record<string, unknown> = {}, series: Record<string, unknown>[] = [rooms], graphs?: unknown[]) => {
    const external = { type: 'custom:apexcharts-card', chart_type, series, ...card } as ChartCardExternalConfig;
    const config = withCardDefaults({ ...external, series: entrySeries(external) });
    config.series.forEach((serie, index) => fillSeries(serie, index, config.chart_type, config.graph_span));
    config.series_in_graph = config.series.filter((serie) => serie.show.in_chart);
    config.series_in_brush = [];
    const slotSerie = (i: number, j: number) => (i === 0 ? config.series[1 + j] : undefined);
    return getLayoutConfig(config, () => unitHass, graphs as GraphEntry[] | undefined, undefined, undefined, undefined, undefined, slotSerie);
  };
  type Fn = (...args: any[]) => any;

  it('labels a slice or a stage without a value N/A, as the header, not the 0 it is drawn as', () => {
    const globals = { labels: ['Kitchen', 'Bedroom'], series: [21, 0] };
    const label = (chart_type: string, slot: number, series: Record<string, unknown>[], graphs: unknown[]) => {
      const formatter = options(chart_type, {}, series, graphs).dataLabels?.formatter as Fn;
      return chart_type === 'polarArea' ? formatter(50, { seriesIndex: slot, w: { globals } }) : formatter(slot ? null : 21, { seriesIndex: 0, dataPointIndex: slot, w: { globals } });
    };
    // Entries, and the slots of a series, which has them all
    const entries = [undefined, { lastState: 21 }, { lastState: null }];
    const slots = { slots: [['Kitchen', 21], ['Bedroom', null]] };
    for (const graphs of [entries, [undefined, slots, slots]]) {
      expect([0, 1].map((slot) => label('polarArea', slot, [rooms], graphs))).toEqual(['21', 'N/A']);
      expect([0, 1].map((slot) => label('funnel', slot, [rooms], graphs))).toEqual(['Kitchen: 21', 'Bedroom: N/A']);
    }
    // A real 0
    expect(label('polarArea', 1, [rooms], [undefined, { lastState: 21 }, { lastState: 0 }])).toBe('0');
  });

  it('draws a polar area of values with their labels, as a pie', () => {
    const polar = options('polarArea');
    expect(polar.chart?.type).toBe('polarArea');
    expect(polar.series).toEqual([]);
    expect(polar.labels).toEqual([]);
    expect(polar.stroke?.colors).toEqual(['var(--card-background-color)']);
  });

  it('draws a funnel of one series, a colour per stage, without rounded ends', () => {
    const funnel = options('funnel');
    expect(funnel.chart?.type).toBe('funnel');
    expect(funnel.series).toEqual([{ name: 'Rooms', data: [] }]);
    expect(funnel.xaxis?.categories).toEqual([]);
    expect(funnel.plotOptions?.bar?.distributed).toBe(true);
    expect(funnel.plotOptions?.bar?.borderRadius).toBeUndefined();
    expect(funnel.stroke?.width).toBe(0);
    // The widest stage keeps the header's margins
    expect(funnel.grid?.padding).toEqual({ left: 16, right: 16 });
  });

  it('labels the stages of a funnel, each slot saying whether it shows its label', () => {
    // ApexCharts would only label the series listed, and a funnel's slots are the points of its one series
    const labels = options('funnel').dataLabels;
    expect(labels?.enabledOnSeries).toBeUndefined();
    // In a box of the stage's colour, readable past the end of a narrow stage
    expect(labels?.background?.enabled).toBe(true);
    const color = labels?.style?.colors?.[0] as Fn;
    expect(color({ seriesIndex: 0, dataPointIndex: 1, w: { globals: { colors: ['red', 'blue'] } } })).toBe('blue');
  });

  it('shows the hovered slice or stage in the modern tooltip, in its colour and its own unit', () => {
    const polar = options('polarArea').tooltip;
    const polarW = {
      globals: { seriesNames: [], colors: ['red', 'blue'], collapsedSeriesIndices: [], labels: ['Kitchen', 'Bedroom'] },
      seriesData: { seriesX: [], series: [21, 50] },
      config: { series: [], tooltip: { y: polar?.y } },
    };
    // A polar area's slice is ApexCharts' series
    const slice = (polar?.custom as Fn)({ w: polarW, seriesIndex: 1, dataPointIndex: 0 });
    expect(slice).toContain('<div class="apexcharts-tooltip-title">Bedroom</div>');
    expect(slice).toContain('50 %');
    expect(slice).toContain('blue');
    const funnel = options('funnel').tooltip;
    const funnelW = {
      globals: { seriesNames: ['Rooms'], colors: ['red', 'blue'], collapsedSeriesIndices: [], labels: ['Kitchen', 'Bedroom'] },
      seriesData: { seriesX: [], series: [[21, 50]] },
      config: { series: [{}], tooltip: { y: funnel?.y }, xaxis: { categories: ['Kitchen', 'Bedroom'] } },
    };
    const stage = (funnel?.custom as Fn)({ w: funnelW, seriesIndex: 0, dataPointIndex: 1 });
    expect(stage).toContain('<div class="apexcharts-tooltip-title">Bedroom</div>');
    expect(stage).toContain('50 %');
    expect(stage).toContain('blue');
  });

  it("names the row of a funnel's tooltip after the series whose data_generator names the stages, once it has loaded", () => {
    const external = {
      type: 'custom:apexcharts-card',
      chart_type: 'funnel',
      series: [{ entity: 'sensor.a', name: 'Energy', data_generator: "return [['Kitchen', 21]];" }],
    } as ChartCardExternalConfig;
    const config = withCardDefaults(external);
    config.series.forEach((serie, index) => fillSeries(serie, index, config.chart_type, config.graph_span));
    config.series_in_graph = config.series;
    config.series_in_brush = [];
    const graphs: any[] = [{}];
    const slotSerie = () => config.series[0];
    const tooltip = getLayoutConfig(config, () => unitHass, graphs, undefined, undefined, undefined, undefined, slotSerie).tooltip;
    const w = {
      globals: { seriesNames: [''], colors: ['red'], collapsedSeriesIndices: [], labels: ['Kitchen'] },
      seriesData: { seriesX: [], series: [[21]] },
      config: { series: [{}], tooltip: { y: tooltip?.y }, xaxis: { categories: ['Kitchen'] } },
    };
    const stage = () => (tooltip?.custom as Fn)({ w, seriesIndex: 0, dataPointIndex: 0 });
    // A series of one slot, named after it: the row has no name of its own
    expect(stage()).not.toContain('Energy');
    graphs[0].slots = [['Kitchen', 21]];
    expect(stage()).toContain('Energy');
  });

  it("keeps the card's tooltip look and no crosshair on a funnel", () => {
    // ApexCharts' dark tooltip of a pie: the card styles the light one in the Home Assistant theme
    expect(options('polarArea').tooltip?.theme).toBe('light');
    // Left at the edge of the plot, it marks no point of a funnel
    expect(options('funnel').xaxis?.crosshairs?.show).toBe(false);
  });

  it("draws a modern polar area's rings in the theme's divider colour, light grey on a dark theme too", () => {
    const lines = 'var(--divider-color)';
    expect(options('polarArea').plotOptions?.polarArea).toEqual({ rings: { strokeColor: lines }, spokes: { connectorColors: lines } });
    expect(options('polarArea', { layout: 'classic' }).plotOptions?.polarArea).toBeUndefined();
  });

  it('draws a treemap of tiles without a legend, between gaps in the background colour', () => {
    const treemap = options('treemap');
    expect(treemap.chart?.type).toBe('treemap');
    expect(treemap.series).toEqual([]);
    expect(treemap.legend?.show).toBe(false);
    expect(treemap.stroke?.colors).toEqual(['var(--card-background-color)']);
    // A tile's shade is made from it: one for every group
    expect(treemap.fill?.opacity).toBe(1);
    expect(treemap.dataLabels?.enabledOnSeries).toBeUndefined();
    // ApexCharts' treemap fills the card's width
    expect(treemap.grid?.padding).toEqual({ left: 16, right: 16 });
  });

  it("writes a tile's name and value, its name only without data labels", () => {
    const opts = { value: 21.4, seriesIndex: 0, dataPointIndex: 0 };
    expect((options('treemap').dataLabels?.formatter as Fn)('Kitchen', opts)).toEqual(['Kitchen', '21']);
    const off = options('treemap', {}, [{ ...rooms, show: { datalabels: false } }]).dataLabels;
    expect((off?.formatter as Fn)('Kitchen', opts)).toBe('Kitchen');
  });

  it('shows the hovered tile in the modern tooltip, in its colour and its own unit, named after its group', () => {
    const tooltip = options('treemap').tooltip;
    const w = {
      globals: { seriesNames: ['Rooms'], colors: ['red'], collapsedSeriesIndices: [] },
      seriesData: { seriesX: [], series: [[21, 50]] },
      config: {
        series: [{ name: 'Rooms', data: [{ x: 'Kitchen', y: 21 }, { x: 'Bedroom', y: 50, fillColor: 'teal' }] }],
        tooltip: { y: tooltip?.y },
      },
    };
    const tile = (tooltip?.custom as Fn)({ w, seriesIndex: 0, dataPointIndex: 1 });
    expect(tile).toContain('<div class="apexcharts-tooltip-title">Bedroom</div>');
    expect(tile).toContain('Rooms');
    expect(tile).toContain('50 %');
    expect(tile).toContain('teal');
    // A tile without a colour of its own: its group's
    expect((tooltip?.custom as Fn)({ w, seriesIndex: 0, dataPointIndex: 0 })).toContain('red');
  });

  it("writes the whole numbers of a polar area's scale whole: ApexCharts gives its formatter no ticks", () => {
    const yaxis = options('polarArea', { layout: 'classic' }).yaxis as ApexYAxis;
    const format = yaxis.labels?.formatter as Fn;
    expect(format(80, 0)).toBe('80');
    expect(format(0.5, 2)).toBe('0.5');
  });

  it("formats a slice in ApexCharts' own tooltip with its entry's unit: ApexCharts gives the slice as both indexes", () => {
    const y = options('polarArea', { modern_tooltip: { enabled: false } }).tooltip?.y as { formatter: Fn };
    expect(y.formatter(50, { seriesIndex: 1, dataPointIndex: 1 })).toEqual(['<strong>50 %</strong>']);
  });

  it("writes the value of each slot, a funnel's with the stage it is: ApexCharts hides its axis", () => {
    const polar = options('polarArea').dataLabels;
    expect(polar?.enabled).toBe(true);
    // ApexCharts gives a slice's share: the card writes its value
    expect((polar?.formatter as Fn)(30, { seriesIndex: 1, dataPointIndex: 0, w: { globals: { series: [21.4, 50.4] } } })).toBe('50');
    const percent = options('polarArea', {}, [{ ...rooms, show: { datalabels: 'percent' } }]).dataLabels;
    expect((percent?.formatter as Fn)(30, { seriesIndex: 1, dataPointIndex: 0, w: { globals: { series: [21.4, 50.4] } } })).toBe('30');
    const funnel = options('funnel').dataLabels;
    expect(funnel?.enabled).toBe(true);
    const w = { globals: { labels: ['Kitchen', 'Bedroom'] } };
    expect((funnel?.formatter as Fn)(21.4, { seriesIndex: 0, dataPointIndex: 0, w })).toBe('Kitchen: 21');
    const off = options('funnel', {}, [{ ...rooms, show: { datalabels: false } }]).dataLabels;
    expect((off?.formatter as Fn)(21.4, { seriesIndex: 0, dataPointIndex: 0, w })).toBe('');
  });

  it('names each slot in the legend, with its value in its own unit', () => {
    const legend = options('polarArea').legend?.formatter as Fn;
    const [name, value] = legend('Bedroom', { seriesIndex: 1, w: { globals: { series: [21, 50] } } });
    expect(name).toBe('Bedroom:');
    expect(value).toContain('50');
    expect(value).toContain('%');
    const funnel = options('funnel').legend?.formatter as Fn;
    expect(funnel('Kitchen', { seriesIndex: 0, w: { globals: { series: [[21, 50]] } } })).toEqual(['Kitchen:', '<strong>21 °C</strong>']);
    // As many markers as slots, whatever their number
    expect(options('polarArea').legend?.markers?.size).toBe(DEFAULT_LEGEND_MARKER_WIDTH);
  });

  it('hides the numbers of a polar area’s scale in the modern layout, over its slices', () => {
    expect((options('polarArea').yaxis as { show?: boolean }).show).toBe(false);
    expect((options('polarArea', { layout: 'classic' }).yaxis as { show?: boolean }).show).toBeUndefined();
  });
});

describe('a heatmap', () => {
  const unitHass = {
    states: { 'sensor.a': { entity_id: 'sensor.a', state: '21', attributes: { unit_of_measurement: 'W', friendly_name: 'Power' } } },
  } as unknown as HomeAssistant;
  const ranges = [{ from: 0, to: 5, color: '#ffeeee' }, { from: 5, to: 10, color: '#ff0000' }];
  // Two rows of the one series, once drawn
  const heatmap = (card: Record<string, unknown>, all: Record<string, unknown>[]) => {
    const series = all.map((serie, index) => ({ entity: 'sensor.a', name: 'Power', float_precision: 1, cycle: 'day', index, ...serie, show: { in_chart: true, unit: true, ...(serie.show as object) } }));
    return { type: 'custom:apexcharts-card', chart_type: 'heatmap', layout: 'modern', graph_span: '1d', series, series_in_graph: series, series_in_brush: [], ...card } as unknown as ChartCardConfig;
  };
  const options = (card: Record<string, unknown> = {}, serie: Record<string, unknown> = {}) => {
    const config = heatmap(card, [serie]);
    return getLayoutConfig(config, () => unitHass, undefined, undefined, undefined, undefined, undefined, (_row, j) => (j < 2 ? config.series[0] : undefined));
  };
  const w = {
    globals: { seriesNames: ['Mon', 'Tue'], colors: ['transparent', 'transparent'], collapsedSeriesIndices: [] },
    seriesData: { series: [[1, 9], [4, null]], seriesX: [] },
    config: { xaxis: { categories: ['00:00', '01:00'] }, plotOptions: { heatmap: { colorScale: { ranges } } }, tooltip: {} as Record<string, unknown> },
  };
  type Fn = (...args: unknown[]) => unknown;

  it('draws its rows from the top, their names beside them, without lines between', () => {
    const { chart, yaxis, grid, stroke, xaxis } = options();
    expect(chart?.type).toBe('heatmap');
    expect(yaxis).toMatchObject({ reversed: true });
    // ApexCharts writes the names of the rows, fewer when they don't fit, unless a formatter does
    expect((yaxis as { labels?: { formatter?: unknown } }).labels?.formatter).toBeUndefined();
    expect([grid?.xaxis?.lines?.show, grid?.yaxis?.lines?.show]).toEqual([false, false]);
    expect(stroke).toMatchObject({ width: 2, colors: ['var(--ha-card-background, var(--card-background-color))'] });
    // ApexCharts numbers the axis of a chart without data
    const names = (formatter: unknown, categories: string[]) => (formatter as Fn)('3', undefined, { w: { config: { xaxis: { categories } } } });
    expect(names(xaxis?.labels?.formatter, [])).toBe('');
    const other = options({}, { cycle: undefined, entities: [] }).xaxis?.labels?.formatter;
    expect([names(other, []), names(other, ['3'])]).toEqual(['', '3']);
  });

  it('shows its scale under the chart, with the unit', () => {
    for (const layout of ['modern', 'classic']) {
      const { legend, plotOptions } = options({ layout });
      expect(legend).toMatchObject({ show: true, position: 'bottom' });
      const scale = (plotOptions?.heatmap?.colorScale as any).gradientLegend;
      expect(scale).toMatchObject({ enabled: true, align: 'end', showLabels: true });
      expect(scale.formatter(1234.56)).toBe('1,234.6 W');
    }
    // The unit of a series with entities is that of its first
    const config = heatmap({}, [{ cycle: undefined, entity: undefined, entities: [{ entity: 'sensor.a' }] }]);
    config.series.push({ entity: 'sensor.a', index: 1, entry_of: 0, float_precision: 0, show: { unit: true } } as never);
    expect((getLayoutConfig(config, () => unitHass, undefined).plotOptions?.heatmap?.colorScale as any).gradientLegend.formatter(12.3)).toBe('12 W');
    expect(options({ apex_config: { legend: { show: false } } }).legend?.show).toBe(false);
    // Written as in the tooltip
    const ends = (show: Record<string, unknown>, unit?: string) => (options({}, { show, unit }).plotOptions?.heatmap?.colorScale as any).gradientLegend.formatter(90);
    expect(ends({ as_duration: 'minute' })).toBe('1h 30m');
    expect(ends({ unit: 'before_value' }, '$')).toBe('$ 90.0');
    expect(ends({ unit: false })).toBe('90.0');
    // The minimal layout has no names around the cells either
    expect(options({ layout: 'minimal' }).legend?.show).toBe(false);
  });

  it("lists the ranges of apex_config in ApexCharts' own legend, without its strip, not the card's many", () => {
    const without = (colorScale: Record<string, unknown>) => options({ apex_config: { plotOptions: { heatmap: { colorScale: { gradientLegend: { enabled: false }, ...colorScale } } } } }).legend;
    expect(without({})?.show).toBe(false);
    const own = without({ ranges: [{ from: 0, to: 5, color: 'green', name: 'low' }, { from: 5, to: 10, color: 'red', name: 'high' }] });
    expect(own?.show).toBe(true);
    expect((own?.formatter as Fn)('high', { seriesIndex: 1, w })).toBe('high');
    // One size for all: they are more than the series
    expect(own?.markers?.size).toBeTypeOf('number');
  });

  it("names the column in ApexCharts' own tooltip, also one without a name under the axis", () => {
    const { tooltip } = options({ modern_tooltip: { enabled: false } });
    expect(tooltip?.x?.show).toBe(true);
    expect((tooltip?.x?.formatter as Fn)('', { w, dataPointIndex: 1 })).toBe('01:00');
  });

  it('counts with the room the names of its rows take, cut at 160px by ApexCharts', () => {
    expect(besidePlot(['Mon', 'Tue'])).toBeLessThan(besidePlot(['Living room']));
    expect(besidePlot(['x'.repeat(30)])).toBe(besidePlot(['x'.repeat(60)]));
    expect(besidePlot(undefined)).toBe(besidePlot([]));
  });

  it('writes the values in its cells with show.datalabels, nothing in an empty one', () => {
    expect(options().dataLabels?.enabled).toBe(false);
    const labels = options({}, { show: { datalabels: true } }).dataLabels;
    expect(labels?.enabled).toBe(true);
    expect(labels?.enabledOnSeries).toBeUndefined();
    const text = (value: number | null, seriesIndex: number, dataPointIndex: number) => (labels?.formatter as Fn)(value, { seriesIndex, dataPointIndex, w });
    expect(text(9.04, 0, 1)).toBe('9.0');
    // The second row has no series of the card's of its own
    expect(text(4, 1, 0)).toBe('4.0');
    expect(text(null, 1, 1) ?? '').toBe('');
  });

  it('shows the hovered cell in its colour, under the names of its row and its column', () => {
    const { tooltip } = options({}, { rows: 'weekday' });
    const text = String((tooltip?.custom as Fn)({ w: { ...w, config: { ...w.config, tooltip } }, seriesIndex: 0, dataPointIndex: 1 }));
    expect(text).toContain('Mon · 01:00');
    expect(text).toContain('Power');
    expect(text).toContain('#ff0000');
    expect(text).toMatch(/9(\.0)?\s*W/);
    // An empty cell: no tooltip
    expect((tooltip?.custom as Fn)({ w: { ...w, config: { ...w.config, tooltip } }, seriesIndex: 1, dataPointIndex: 1 })).toBe('');
  });

  it('names the row of the hovered cell beside its value when each series is a row', () => {
    const config = heatmap({}, [{ name: 'Mon' }, { name: 'Tue' }]);
    const { tooltip } = getLayoutConfig(config, () => unitHass, [{}, {}] as never, undefined, undefined, undefined, undefined, (row) => config.series[row]);
    const text = String((tooltip?.custom as Fn)({ w: { ...w, config: { ...w.config, tooltip } }, seriesIndex: 1, dataPointIndex: 0 }));
    expect(text).toContain('00:00');
    expect(text).not.toContain('·');
    expect(text).toContain('Tue');
  });
});

describe('an xy chart', () => {
  const unitHass = {
    states: {
      'sensor.energy': { entity_id: 'sensor.energy', state: '21', attributes: { unit_of_measurement: 'kWh', friendly_name: 'Heat pump' } },
      'sensor.outside': { entity_id: 'sensor.outside', state: '3', attributes: { unit_of_measurement: '°C', friendly_name: 'Outside' } },
      'sensor.bedroom': { entity_id: 'sensor.bedroom', state: '3', attributes: { unit_of_measurement: '°C', friendly_name: 'Bedroom' } },
    },
  } as unknown as HomeAssistant;
  const energy = { entity: 'sensor.energy', x: 'sensor.outside', group_by: { duration: '1d' } };
  const TIME = new Date(2026, 11, 12).getTime();
  const options = (series: Record<string, unknown>[], card: Record<string, unknown> = {}, time: number | undefined = TIME) => {
    const external = { type: 'custom:apexcharts-card', chart_type: 'xy', series, ...card } as ChartCardExternalConfig;
    const config = withCardDefaults({ ...external, series: xySeries(external) });
    config.series.forEach((serie, index) => fillSeries(serie, index, config.chart_type, config.graph_span));
    config.series_in_graph = config.series.filter((serie) => serie.show.in_chart);
    config.series_in_brush = [];
    return getLayoutConfig(config, () => unitHass, undefined, undefined, undefined, undefined, undefined, undefined, undefined, () => (series[0].x ? time : undefined));
  };
  type Fn = (...args: any[]) => any;

  it('draws points, lines and areas over a numeric axis, and the trend lines without points', () => {
    const { chart, series, xaxis, stroke, markers, grid } = options([{ ...energy, trend: true }, { ...energy, type: 'line' }, { ...energy, type: 'area', compare_of: 1, opacity: 0.4 }]);
    expect([chart?.type, xaxis?.type, chart?.zoom?.enabled]).toEqual(['line', 'numeric', false]);
    expect((series as any[]).map(({ type }) => type)).toEqual(['scatter', 'line', 'area', 'line']);
    expect((stroke?.width as number[])[0]).toBe(0);
    expect((stroke?.width as number[]).slice(1).every((width) => width > 0)).toBe(true);
    // Lines have points that don't show, for the tooltip; a trend line has none
    const { size, fillOpacity } = markers as unknown as { size: number[]; fillOpacity: number[] };
    expect(size.map((own) => own > 0)).toEqual([true, true, true, false]);
    expect(fillOpacity).toEqual([1, 0, 0, 0]);
    expect(grid?.xaxis?.lines?.show).toBe(true);
  });

  it("fades the points by the series' opacity once", () => {
    // ApexCharts multiplies the two
    const { fill, markers } = options([{ ...energy, opacity: 0.4 }]);
    expect([fill?.opacity, (markers as unknown as { fillOpacity: number[] }).fillOpacity]).toEqual([[0.4], [1]]);
  });

  it('names its axes after its entities, with their units', () => {
    const titles = (series: Record<string, unknown>[], card = {}) => {
      const { xaxis, yaxis } = options(series, card);
      return [xaxis?.title?.text, (yaxis as ApexYAxis)?.title?.text];
    };
    expect(titles([energy])).toEqual(['Outside (°C)', 'Heat pump (kWh)']);
    expect(titles([{ ...energy, name: 'Energy', x: { entity: 'sensor.outside', name: 'Temperature', unit: 'C' } }])).toEqual(['Temperature (C)', 'Energy (kWh)']);
    // Several entities: their unit, when it is the same
    expect(titles([energy, { entity: 'sensor.bedroom', x: 'sensor.bedroom' }])).toEqual(['°C', undefined]);
    expect(titles([{ entity: 'sensor.energy', data_generator: 'return [];' }])).toEqual([undefined, 'Heat pump (kWh)']);
    expect(titles([{ entity: 'sensor.energy', data_generator: 'return [];', x: { name: 'Charge', unit: '%' } }])[0]).toBe('Charge (%)');
    expect(titles([{ entity: 'sensor.energy', data_generator: 'return [];', x: { name: 'Charge' } }])[0]).toBe('Charge');
    expect(titles([energy], { layout: 'minimal' })).toEqual([undefined, undefined]);
    expect(titles([energy], { apex_config: { xaxis: { title: { text: 'Mine' } } } })[0]).toBe('Mine');
  });

  it('writes round numbers under its axis, with the decimals of their step', () => {
    const format = options([energy]).xaxis?.labels?.formatter as unknown as Fn;
    const at = (min: number, max: number, tickAmount: number) => ({ w: { config: { xaxis: { min, max, tickAmount } } } });
    expect(format('5', undefined, at(-7.5, 17.5, 10))).toBe('5.0');
    expect(format(10, undefined, at(0, 100, 10))).toBe('10');
    // Steps that aren't round, from the bounds of apex_config: where they are
    expect(format(16.875, undefined, at(15, 30, 8))).toBe('16.9');
    expect(format(38.3, undefined, at(33.3, 68.3, 7))).toBe('38.3');
    expect(format(15, undefined, at(15, 33, 9))).toBe('15');
    // Without data
    expect(format(3, undefined, at(undefined as never, undefined as never, undefined as never))).toBe('');
  });

  it('shows both values of the point under the mouse, and its day', () => {
    const { tooltip } = options([energy]);
    expect(tooltip).toMatchObject({ shared: false, intersect: true });
    const w = {
      globals: { seriesNames: ['Heat pump'], colors: ['red'], collapsedSeriesIndices: [] },
      seriesData: { series: [[24.13]], seriesX: [[7.32]] },
      config: { series: [{ data: [[7.32, 24.13]] }], tooltip },
    };
    const text = String((tooltip?.custom as Fn)({ w, seriesIndex: 0, dataPointIndex: 0 }));
    expect(text).toContain('Dec 12, 2026');
    expect(text).toMatch(/Heat pump[\s\S]*24\.1 kWh[\s\S]*Outside[\s\S]*7\.3 °C/);
  });

  it('has no legend for one series and its trend line, as any chart of one', () => {
    for (const layout of ['classic', 'minimal']) {
      expect(options([{ ...energy, trend: true }], { layout }).legend?.show).toBe(false);
      expect(options([{ ...energy, trend: true }, energy], { layout }).legend?.show).toBe(true);
    }
  });

  it("has no legend in the modern layout, whatever its header shows, unless apex_config asks for it", () => {
    const pairs = { entity: 'sensor.energy', data_generator: 'return [];', trend: true };
    for (const header of [undefined, { show: false }, { show_states: false }, { show_dots: false }]) {
      for (const series of [[pairs], [pairs, pairs], [energy, pairs]]) {
        expect(options(series, { header }).legend?.show).toBe(false);
        expect(options(series, { header, apex_config: { legend: { show: true } } }).legend?.show).toBe(true);
      }
    }
  });

  it("writes the x in ApexCharts' own tooltip, not a date", () => {
    const { tooltip } = options([energy], { modern_tooltip: { enabled: false } });
    expect(tooltip?.custom).toBeUndefined();
    expect((tooltip?.x?.formatter as Fn)(7.32, { seriesIndex: 0 })).toBe('Outside: 7.3 °C');
  });

  it('names the x of the pairs of a curve as that of the points next to it, with its unit', () => {
    const at = (series: Record<string, unknown>[], index: number) => {
      const { tooltip } = options(series);
      const w = {
        globals: { seriesNames: ['Heat pump', 'Curve'], colors: ['red', 'blue'], collapsedSeriesIndices: [] },
        seriesData: { series: [[24], [4]], seriesX: [[7], [80]] },
        config: { series: [{ data: [[7, 24]] }, { data: [[80, 4]] }], tooltip },
      };
      return String((tooltip?.custom as Fn)({ w, seriesIndex: index, dataPointIndex: 0 }));
    };
    const curve = { entity: 'sensor.energy', name: 'Curve', data_generator: 'return [];' };
    expect(at([energy, curve], 1)).toMatch(/Curve[\s\S]*Outside[\s\S]*80 °C/);
    // Two of them: which one isn't known
    expect(at([energy, curve, { ...energy, x: 'sensor.bedroom' }], 1)).toMatch(/>x<[\s\S]*80/);
  });

  it('gives short labels room, beside which the title of the side axis would be cut off', () => {
    const width = (card = {}) => ((options([energy], card).yaxis as ApexYAxis).labels as { minWidth?: number }).minWidth;
    expect(width()).toBe(24);
    expect(width({ layout: 'minimal' })).toBeUndefined();
  });

  it('shows the pair of a data_generator without a time', () => {
    const external = [{ entity: 'sensor.energy', name: 'Curve', data_generator: 'return [];' }];
    const { tooltip } = options(external, { apex_config: { xaxis: { title: { text: 'Charge' } } } });
    const w = {
      globals: { seriesNames: ['Curve'], colors: ['red'], collapsedSeriesIndices: [] },
      seriesData: { series: [[4]], seriesX: [[80]] },
      config: { series: [{ data: [[80, 4]] }], tooltip, xaxis: { title: { text: 'Charge' } } },
    };
    const text = String((tooltip?.custom as Fn)({ w, seriesIndex: 0, dataPointIndex: 0 }));
    expect(text).toMatch(/Curve[\s\S]*4(\.0)? kWh[\s\S]*Charge[\s\S]*80/);
    expect(text).not.toContain('2026');
  });
});
