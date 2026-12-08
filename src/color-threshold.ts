import { DEFAULT_AREA_OPACITY, PLAIN_COLOR_TYPES } from './const';
import { ChartCardSeriesConfig } from './types';
import { ChartCardColorThreshold } from './types-config';
import { computeColor, interpolateColor } from './utils';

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
export function thresholdStepColor(sorted: ChartCardColorThreshold[], value: number, defColor: string): string {
  const index = Math.max(findThresholdIndex(sorted, value), 0);
  return computeColor(sorted[index].color || defColor);
}

/**
 * Color for `value` with the color blended between the two surrounding thresholds,
 * as the line/area gradients do. Below the first or above the last threshold,
 * that threshold's color is used.
 */
export function thresholdBlendedColor(sorted: ChartCardColorThreshold[], value: number, defColor: string): string {
  const index = findThresholdIndex(sorted, value);
  if (index < 0) return computeColor(sorted[0].color || defColor);
  if (index === sorted.length - 1) return computeColor(sorted[index].color || defColor);
  const prev = sorted[index];
  const next = sorted[index + 1];
  return interpolateColor(
    computeColor(prev.color || defColor),
    computeColor(next.color || defColor),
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
): GradientStop[] {
  const toValue = (plotted: number) => (box.invert ? -plotted : plotted);
  const lo = Math.min(toValue(box.top), toValue(box.bottom));
  const hi = Math.max(toValue(box.top), toValue(box.bottom));
  const span = box.top - box.bottom;
  const offsetOf = (value: number) =>
    span === 0 ? 0 : Math.min(100, Math.max(0, ((box.top - (box.invert ? -value : value)) / span) * 100));
  const colorOf = (thres: ChartCardColorThreshold) => computeColor(thres.color || defColor);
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
  // Thresholds are sorted by value: highest value first unless inverted
  return box.invert ? stops : stops.reverse();
}

/**
 * Box of an area series' threshold gradient. ApexCharts sizes the gradient to the filled shape,
 * which goes from the series down (or up) to 0, or to the bottom of the y axis when 0 is below it
 * or when `plotOptions.area.fillTo` is `end`.
 * `axisMin` is the bottom of the series' y axis as drawn; when not known yet, the box is the series' range.
 * All values are plotted values (after `invert`).
 */
export function areaGradientBox(
  plottedMin: number,
  plottedMax: number,
  axisMin: number | undefined,
  fillToEnd = false,
): { top: number; bottom: number } {
  if (axisMin === undefined || !Number.isFinite(axisMin)) return { top: plottedMax, bottom: plottedMin };
  const base = fillToEnd || axisMin > 0 ? axisMin : 0;
  return { top: Math.max(plottedMax, base), bottom: Math.min(plottedMin, base) };
}

type ThresholdSeries = Pick<ChartCardSeriesConfig, 'type' | 'invert' | 'opacity' | 'color_threshold'>;

/** Whether the chart colors a series with plain threshold colors, one per data point, rather than a gradient */
export function usesStepColors(chartType: string | undefined, serieType: string | undefined): boolean {
  return (chartType !== undefined && PLAIN_COLOR_TYPES.includes(chartType)) || serieType === 'column';
}

/**
 * Threshold gradient of a line or area series, or [] for a series without one.
 * `min` and `max` are the series' values (before `invert`), `axisMin` the bottom of its y axis
 * as drawn, if known, and `fillToEnd` whether `plotOptions.area.fillTo` is `end`.
 */
export function seriesGradientStops(
  serie: ThresholdSeries,
  min: number | undefined,
  max: number | undefined,
  defColor: string,
  axisMin?: number,
  fillToEnd = false,
): GradientStop[] {
  if (!serie.color_threshold?.length || ![undefined, 'area', 'line'].includes(serie.type)) return [];
  if (min === undefined || max === undefined) return [];
  const plottedMin = serie.invert ? -max : min;
  const plottedMax = serie.invert ? -min : max;
  const box =
    serie.type === 'area'
      ? areaGradientBox(plottedMin, plottedMax, axisMin, fillToEnd)
      : { top: plottedMax, bottom: plottedMin };
  const defOpacity = serie.opacity !== undefined ? serie.opacity : serie.type === 'area' ? DEFAULT_AREA_OPACITY : 1;
  return thresholdGradientStops(serie.color_threshold, { ...box, invert: serie.invert }, defColor, defOpacity);
}

/** Header color of a series' state: plain for columns, blended between thresholds otherwise */
export function headerThresholdColor(
  serie: Pick<ChartCardSeriesConfig, 'type' | 'color_threshold'>,
  value: number,
  defColor: string,
): string | undefined {
  if (!serie.color_threshold?.length) return undefined;
  return serie.type === 'column'
    ? thresholdStepColor(serie.color_threshold, value, defColor)
    : thresholdBlendedColor(serie.color_threshold, value, defColor);
}
