import { describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { evalApexConfig, getLayoutConfig } from './apex-layouts';
import { liveHass } from './eval-hass';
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
