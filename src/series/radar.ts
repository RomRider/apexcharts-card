// chart_type: radar: the slots on its axes, a polygon per series

// The fill of a radar's polygons without an `opacity`, ApexCharts' own
export const RADAR_OPACITY = 0.2;
// A radar's outlines, in both layouts, and its points: ApexCharts' own
export const RADAR_STROKE_WIDTH = 2;
export const RADAR_MARKER_SIZE = 5;
// How far ApexCharts draws a label from its point (Radar.getTextPos)
const LABEL_GAP = 10;

/**
 * The size of a radar (from its centre to its points) and how far down to move it, to fill a plot of `width` ×
 * `height` with its labels around it. ApexCharts draws a circle in the middle, but a radar with an odd number of points
 * (3: a triangle) reaches only r·cos(π/n) under its centre, where its labels are at the height of their points.
 */
export function radarFit(
  n: number,
  width: number,
  height: number,
  label: { height: number; width: number },
): { size: number; offsetY: number } {
  const odd = n % 2 === 1;
  const under = odd ? Math.cos(Math.PI / n) : 1;
  const top = LABEL_GAP + label.height;
  const bottom = odd ? label.height : top;
  // How far the points reach on the sides, where their labels go on
  const side = Math.max(...Array.from({ length: n }, (_, i) => Math.abs(Math.sin((2 * Math.PI * i) / n))));
  const size = Math.max(0, Math.min((height - top - bottom) / (1 + under), (width / 2 - LABEL_GAP - label.width) / (side || 1)));
  return { size, offsetY: (size * (1 - under) + top - bottom) / 2 };
}

/** What radarFitOf reads of ApexCharts' chart */
export interface RadarChart {
  layout: { gridWidth: number; gridHeight: number; xAxisLabelsWidth: number };
  config: { xaxis: { labels: { show: boolean; style: { fontSize: string | number } } } };
}

/** The fit of a radar of `n` points in ApexCharts' plot, for the build patch scripts/radar-fit.mjs */
export function radarFitOf(w: RadarChart, n: number): { size: number; offsetY: number } {
  const { show, style } = w.config.xaxis.labels;
  const label = show ? { height: parseFloat(String(style.fontSize)) || 11, width: w.layout.xAxisLabelsWidth } : { height: 0, width: 0 };
  return radarFit(n, w.layout.gridWidth, w.layout.gridHeight, label);
}
