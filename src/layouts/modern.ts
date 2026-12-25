import { ChartCardConfig } from '../types/types';
import { hasSlotAxis, hasSlots, isOneRow } from '../series/category';

// `layout: modern`: the look of Home Assistant's own charts. Faint horizontal grid lines, axes without borders or
// ticks, small grey labels. Its thin lines and faded areas are defaults of each series: see `apex-layouts.ts`.
const labels = { style: { colors: 'var(--secondary-text-color)', fontSize: '11px' } };

// Also given to each axis of the card's `yaxis` (see `generateYAxes`): they replace the chart's `yaxis`
export const modernYAxis = { labels };

export const MODERN_STROKE_WIDTH = 2;
// The opacity an area fades from, at its top
export const MODERN_AREA_OPACITY = 0.5;

// Rounded columns. Not for a timeline: its bars would look like separate pills
export const modernBar = { borderRadius: 4, borderRadiusApplication: 'end', borderRadiusWhenStacked: 'last' };

export const layoutModern = {
  chart: {
    fontFamily: 'inherit',
  },
  grid: {
    borderColor: 'var(--divider-color)',
    strokeDashArray: 0,
    xaxis: { lines: { show: false } },
    yaxis: { lines: { show: true } },
  },
  xaxis: {
    labels,
    axisBorder: { show: false },
    axisTicks: { show: false },
    crosshairs: { stroke: { color: 'var(--secondary-text-color)', width: 1, dashArray: 3 } },
    tooltip: { enabled: false },
  },
  yaxis: modernYAxis,
  legend: {
    position: 'top',
    horizontalAlign: 'left',
    fontSize: '12px',
  },
};

// The width of a line or an area's line without stroke_width, see getStrokeWidth
export function defaultLineWidth(layout: string | undefined): number {
  return layout === 'modern' ? MODERN_STROKE_WIDTH : 5;
}

// The header shows every series of the chart, each with a dot of its color. Always on the charts whose header names what
// they draw: series without a value (see namedInHeader), slices and stages
export function headerShowsDots(config: ChartCardConfig): boolean {
  return (
    config.layout === 'modern' &&
    !!config.header?.show &&
    !!config.header.show_states &&
    config.header.show_dots !== false &&
    (hasSlotAxis(config.chart_type) || isOneRow(config.chart_type) || config.chart_type === 'xy' ||
      // The copies `compare` draws over the previous periods go with their series
      config.series_in_graph.every((serie) => serie.compare_of !== undefined || (serie.show.in_header && !hasSlots(serie))))
  );
}
