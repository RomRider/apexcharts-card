import { TIMELINE_AXIS_HEIGHT, TIMELINE_ROW_HEIGHT } from '../series/timeline';
import { ChartCardConfig } from '../types/types';
import { chartBottomSpace } from './section-mode';

// The room kept for the chart until ApexCharts has drawn it, so that what is under the card doesn't move. As a
// `padding`: its percentages are of the width, as ApexCharts' own heights.

type Config = Pick<ChartCardConfig, 'chart_type' | 'layout' | 'section_mode' | 'series_in_graph' | 'apex_config' | 'brush'>;
type ChartOptions = { height?: unknown; width?: unknown; sparkline?: { enabled?: unknown } };

const chartOptions = (apexConfig: unknown) => (apexConfig as { chart?: ChartOptions } | undefined)?.chart ?? {};

// `chart.height` in pixels. Undefined for ApexCharts' default, NaN when it can't be known from here (%, code)
function pixels(height: unknown): number | undefined {
  if (height === undefined || height === 'auto') return undefined;
  return /^\d+(\.\d+)?(px)?$/.test(String(height)) ? parseFloat(String(height)) : NaN;
}

export function chartHeight(config: Config): string {
  const { height, width, sparkline } = chartOptions(config.apex_config);
  const given = pixels(height);
  // In a section, the chart fills its cell
  if (config.section_mode || width !== undefined || Number.isNaN(given)) return '0px';
  const round = ['pie', 'donut', 'radialBar'].includes(config.chart_type ?? '');
  const space = round || sparkline?.enabled ? 0 : chartBottomSpace(config);
  if (given !== undefined) return `${given + space}px`;
  if (config.chart_type === 'timeline')
    return `${Math.max(config.series_in_graph.length, 1) * TIMELINE_ROW_HEIGHT + TIMELINE_AXIS_HEIGHT + space}px`;
  // ApexCharts' width / 1.61. A round chart is then as high as its content: near width / 1.2
  // shortcut: a half gauge is some 100px lower, a minimal pie 40px higher; measure them if these moves are noticed
  return round ? '83.33%' : `calc(62.11% + ${space}px)`;
}

// The brush's chart: 120px (apex-layouts.ts), in a section too. It doesn't take the minimal layout's options
export function brushHeight(config: Config): string {
  const given = pixels(chartOptions(config.brush?.apex_config).height) ?? 120;
  return Number.isNaN(given) ? '0px' : `${given + chartBottomSpace({ apex_config: config.brush?.apex_config })}px`;
}
