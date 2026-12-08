import { describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { getLayoutConfig } from './apex-layouts';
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
