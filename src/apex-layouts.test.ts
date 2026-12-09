import { describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { evalApexConfig, getBrushLayoutConfig, getLayoutConfig } from './apex-layouts';
import { liveHass } from './eval-hass';
import { TIMELINE_ROW_HEIGHT } from './timeline';
import { ChartCardConfig, ChartCardSeriesConfig } from './types';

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
    expect(getBrushLayoutConfig(brushConfig(), hass, 'chart').stroke?.dashArray).toEqual([0]);
  });

  it('leaves the main chart as it is', () => {
    expect(getLayoutConfig(brushConfig(), () => hass, undefined).stroke?.dashArray).toEqual([4]);
  });
});
