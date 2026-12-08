import { DEFAULT_AREA_OPACITY, PLAIN_COLOR_TYPES } from './const';
import { ChartCardSeriesConfig } from './types';
import { ChartCardColorThreshold } from './types-config';
import { computeColor } from './color';
import { interpolateColor } from './utils';

/**
 * Index of the threshold that applies to `value`: the last one whose `value` is
 * lower than or equal to it (a threshold applies from its value upward).
 * -1 if `value` is below every threshold. `sorted` must be sorted by ascending value.
 */
export function findThresholdIndex(sorted: ChartCardColorThreshold[], value: number): number {
  let index = -1;
  sorted.forEach((thres, i) => {
    if (value >= thres.value) index = i;
  });
  return index;
}

/**
 * Plain (non-blended) color for `value`, as used for columns, pie, donut, radialBar and scatter.
 * Below the first threshold, the first threshold's color is used.
 */
export function thresholdStepColor(
  sorted: ChartCardColorThreshold[],
  value: number,
  defColor: string,
  host?: HTMLElement,
): string {
  const index = Math.max(findThresholdIndex(sorted, value), 0);
  return computeColor(sorted[index].color || defColor, host);
}

/**
 * Color for `value` with the color blended between the two surrounding thresholds,
 * as the line/area gradients do. Below the first or above the last threshold,
 * that threshold's color is used.
 */
export function thresholdBlendedColor(
  sorted: ChartCardColorThreshold[],
  value: number,
  defColor: string,
  host?: HTMLElement,
): string {
  const index = findThresholdIndex(sorted, value);
  if (index < 0) return computeColor(sorted[0].color || defColor, host);
  if (index === sorted.length - 1) return computeColor(sorted[index].color || defColor, host);
  const prev = sorted[index];
  const next = sorted[index + 1];
  return interpolateColor(
    computeColor(prev.color || defColor, host),
    computeColor(next.color || defColor, host),
    (value - prev.value) / (next.value - prev.value),
  );
}

export interface GradientStop {
  offset: number;
  color: string;
  opacity: number;
}

export interface GradientBox {
  /** Plotted value at the top of the gradient (offset 0), after `invert` */
  top: number;
  /** Plotted value at the bottom of the gradient (offset 100), after `invert` */
  bottom: number;
  /** The series is plotted as the opposite of its values; thresholds stay on the original values */
  invert?: boolean;
}

/**
 * Stops of the vertical gradient that colors a line or area series by its thresholds.
 * Offsets go from 0 (top of the box) to 100 (bottom) and are in ascending order, as SVG expects.
 * Thresholds outside the box are replaced by the color and opacity the gradient has at the box's edge.
 */
export function thresholdGradientStops(
  sorted: ChartCardColorThreshold[],
  box: GradientBox,
  defColor: string,
  defOpacity: number,
  host?: HTMLElement,
): GradientStop[] {
  const toValue = (plotted: number) => (box.invert ? -plotted : plotted);
  const lo = Math.min(toValue(box.top), toValue(box.bottom));
  const hi = Math.max(toValue(box.top), toValue(box.bottom));
  const span = box.top - box.bottom;
  const offsetOf = (value: number) =>
    span === 0 ? 0 : Math.min(100, Math.max(0, ((box.top - (box.invert ? -value : value)) / span) * 100));
  const colorOf = (thres: ChartCardColorThreshold) => computeColor(thres.color || defColor, host);
  const opacityOf = (thres: ChartCardColorThreshold) => (thres.opacity === undefined ? defOpacity : thres.opacity);
  // Color and opacity at `value`, between thresholds `a` and `b`
  const blend = (a: ChartCardColorThreshold, b: ChartCardColorThreshold, value: number): GradientStop => {
    const factor = (value - a.value) / (b.value - a.value);
    return {
      offset: offsetOf(value),
      color: interpolateColor(colorOf(a), colorOf(b), factor),
      opacity: opacityOf(a) + (opacityOf(b) - opacityOf(a)) * factor,
    };
  };

  const stops = sorted.flatMap((thres, index, arr): GradientStop[] => {
    const prev = arr[index - 1];
    const next = arr[index + 1];
    if (thres.value > hi && prev) {
      // Only the first threshold above the box matters: it sets the color at the top
      return prev.value > hi ? [] : [blend(prev, thres, hi)];
    }
    if (thres.value < lo && next) {
      // Only the last threshold below the box matters: it sets the color at the bottom
      return next.value < lo ? [] : [blend(thres, next, lo)];
    }
    return [{ offset: offsetOf(thres.value), color: colorOf(thres), opacity: opacityOf(thres) }];
  });
  // Thresholds are sorted by value, so the stops are in ascending offset when values grow downward
  // (inverted series or reversed axis), and in descending offset otherwise
  return toValue(box.bottom) > toValue(box.top) ? stops : stops.reverse();
}

/**
 * Lowest and highest plotted values of the part of a line or area series that ApexCharts draws,
 * which is what it sizes the series' gradient to. A point between two gaps (`null`) is not drawn
 * (no line goes through it), so it does not count. undefined when nothing is drawn.
 */
export function drawnRange(data: unknown): { min: number; max: number } | undefined {
  if (!Array.isArray(data)) return undefined;
  const value = (index: number): number | null | undefined => {
    const point = data[index];
    return Array.isArray(point) && typeof point[1] === 'number' ? point[1] : null;
  };
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < data.length; i++) {
    const v = value(i);
    if (v === null || v === undefined) continue;
    const joined = (i > 0 && value(i - 1) !== null) || (i < data.length - 1 && value(i + 1) !== null);
    if (!joined) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return min <= max ? { min, max } : undefined;
}

/** A series' y axis as drawn: bottom and top values, and whether it is reversed (low values at the top) */
export interface DrawnAxis {
  min: number;
  max: number;
  reversed?: boolean;
}

/**
 * Box of a line series' threshold gradient, or of an area series' when `area` is set.
 * ApexCharts sizes the gradient to the drawn shape. For a line, that is the drawn range.
 * An area is also filled down to 0, or to the bottom of the y axis when 0 is below it
 * or when `plotOptions.area.fillTo` is `end` (with a reversed axis: to the edge the axis' top is drawn on).
 * Without `axis` (not drawn yet), an area's box is the drawn range.
 * All values are plotted values (after `invert`).
 */
export function gradientBox(
  range: { min: number; max: number },
  axis: DrawnAxis | undefined,
  area = false,
  fillToEnd = false,
): { top: number; bottom: number } {
  let { min, max } = range;
  if (area && axis && Number.isFinite(axis.min) && Number.isFinite(axis.max)) {
    // Value at the bottom edge of the plot area
    const edge = axis.reversed ? axis.max : axis.min;
    const pastEdge = axis.reversed ? edge < 0 : edge > 0;
    const base = fillToEnd || pastEdge ? edge : 0;
    min = Math.min(min, base);
    max = Math.max(max, base);
  }
  return axis?.reversed ? { top: min, bottom: max } : { top: max, bottom: min };
}

type ThresholdSeries = Pick<ChartCardSeriesConfig, 'type' | 'invert' | 'opacity' | 'color_threshold'>;

/** Whether the chart colors a series with plain threshold colors, one per data point, rather than a gradient */
export function usesStepColors(chartType: string | undefined, serieType: string | undefined): boolean {
  return (chartType !== undefined && PLAIN_COLOR_TYPES.includes(chartType)) || serieType === 'column';
}

/**
 * Border colours for a chart where columns use color_threshold (#729), or undefined when there is nothing to set.
 * `colors` are the series colours as sent to the chart: a column with thresholds has a function there.
 * ApexCharts copies `colors` into the stroke colours, but for a function it calls the one in `stroke.colors`
 * instead: without it, the columns get a grey (#a8a8a8) border which hides their colour. The other series keep
 * their colour, which is also what ApexCharts uses for their stroke by default. `userStrokeColors`, the
 * `stroke.colors` of the card's `apex_config`, wins. Pie, donut, radialBar and scatter charts keep their own strokes.
 */
export function thresholdStrokeColors<T>(
  chartType: string | undefined,
  colors: (string | T)[] | undefined,
  userStrokeColors: unknown,
): (string | T)[] | undefined {
  if (userStrokeColors !== undefined || !colors?.some((color) => typeof color === 'function')) return undefined;
  if (chartType !== undefined && PLAIN_COLOR_TYPES.includes(chartType)) return undefined;
  return colors;
}

/**
 * Threshold gradient of a line or area series, or [] for a series without one.
 * `data` is the series as sent to the chart (after `invert`), `axis` its y axis as last drawn,
 * if known, and `fillToEnd` whether `plotOptions.area.fillTo` is `end`.
 */
export function seriesGradientStops(
  serie: ThresholdSeries,
  data: unknown,
  defColor: string,
  axis?: DrawnAxis,
  fillToEnd = false,
  host?: HTMLElement,
): GradientStop[] {
  if (!serie.color_threshold?.length || ![undefined, 'area', 'line'].includes(serie.type)) return [];
  const range = drawnRange(data);
  if (!range) return [];
  const box = gradientBox(range, axis, serie.type === 'area', fillToEnd);
  const defOpacity = serie.opacity !== undefined ? serie.opacity : serie.type === 'area' ? DEFAULT_AREA_OPACITY : 1;
  return thresholdGradientStops(serie.color_threshold, { ...box, invert: serie.invert }, defColor, defOpacity, host);
}

/** Header color of a series' state: plain for columns, blended between thresholds otherwise */
export function headerThresholdColor(
  serie: Pick<ChartCardSeriesConfig, 'type' | 'color_threshold'>,
  value: number,
  defColor: string,
  host?: HTMLElement,
): string | undefined {
  if (!serie.color_threshold?.length) return undefined;
  return serie.type === 'column'
    ? thresholdStepColor(serie.color_threshold, value, defColor, host)
    : thresholdBlendedColor(serie.color_threshold, value, defColor, host);
}
