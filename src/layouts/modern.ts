import { ChartCardConfig, ChartCardSeriesConfig } from '../types/types';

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

// Whether each name in the header has a dot of its series' color: by default with the modern layout, whose header
// replaces the legend
export function headerShowsDots(config: ChartCardConfig): boolean {
  return config.header?.show_dots ?? config.layout === 'modern';
}

// Whether hovering a series in the header fades the others, like a hover on the legend: by default with the modern layout
export function headerHighlights(config: ChartCardConfig | undefined, serie: ChartCardSeriesConfig): boolean {
  return serie.show.highlight_on_hover ?? config?.layout === 'modern';
}
