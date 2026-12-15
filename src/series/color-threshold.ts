import { DEFAULT_AREA_OPACITY, PLAIN_COLOR_TYPES } from '../card/const';
import { ChartCardSeriesConfig } from '../types/types';
import { ChartCardColorThreshold } from '../types/types-config';
import { computeColor } from './color';
import { interpolateColor } from '../utils/utils';
import { HomeAssistant } from 'custom-card-helpers';
import { evalString, isCode } from '../data/eval-hass';
import { MODERN_AREA_OPACITY } from '../layouts/modern';

/** A threshold with its value as a number, as the chart uses it */
export interface ColorThreshold {
  value: number;
  color?: string;
  opacity?: number;
}

/** The lowest and highest value of a series over the graph span */
export interface SeriesRange {
  min: number;
  max: number;
}

/** A threshold of the config, with its value read into a function that gives the number for the current draw */
export interface ParsedThreshold {
  color?: string;
  opacity?: number;
  /** The value can change with the states of Home Assistant (an entity, or code) */
  dynamic: boolean;
  /** The value for the series' current range, or undefined when there is none (no data, no number in the state...) */
  resolve: (range?: SeriesRange) => number | undefined;
}

const ENTITY = /^[a-z_][a-z0-9_]*\.[a-z0-9_]+$/;
const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
const PERCENT = /^([+-]?(\d+(\.\d*)?|\.\d+))\s*%$/;

// A number, from a number or a string of one. `Number()` alone would make 0 of `null` and `''`.
function toNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

/**
 * Reads the `value` of a series' `color_threshold` entries (`where` is the series, for the error messages):
 * - a number, or a string of one: that number,
 * - `80%`: that far between the series' min (0%) and max (100%) over the graph span,
 * - an entity id: the entity's state, read from `hass` each time,
 * - `[[[ ]]]` code runs on each draw with the series' `min` and `max`; `EVAL:` code: a number is a fixed value, a
 *   function is called on each draw with them
 *   (undefined without data). Its code can use `hass` (see `liveHass`).
 * Throws for any other value.
 */
export function parseThresholds(
  thresholds: ChartCardColorThreshold[],
  hass: HomeAssistant,
  where: string,
): ParsedThreshold[] {
  return thresholds.map((thres, index) => {
    const { value, ...rest } = thres;
    const parsed = parseThresholdValue(value, hass, `${where}.color_threshold[${index}].value`);
    return { ...rest, ...parsed };
  });
}

function parseThresholdValue(
  value: number | string,
  hass: HomeAssistant,
  where: string,
): Pick<ParsedThreshold, 'dynamic' | 'resolve'> {
  const bad = () => new Error(`Bad color_threshold value '${value}' in ${where}`);
  if (typeof value === 'number') return { dynamic: false, resolve: () => value };
  if (typeof value !== 'string') throw bad();
  const text = value.trim();
  if (NUMBER.test(text)) {
    const number = Number(text);
    return { dynamic: false, resolve: () => number };
  }
  const percent = text.match(PERCENT);
  if (percent) {
    const factor = Number(percent[1]) / 100;
    return { dynamic: false, resolve: (range) => range && range.min + (range.max - range.min) * factor };
  }
  if (ENTITY.test(text)) {
    return { dynamic: true, resolve: () => toNumber(hass.states?.[text]?.state) };
  }
  if (isCode(text)) {
    const result = evalString(text, hass, 'min, max');
    if (typeof result === 'number' && Number.isFinite(result)) return { dynamic: false, resolve: () => result };
    if (typeof result === 'function') {
      return {
        dynamic: true,
        resolve: (range) => {
          try {
            return toNumber(result(range?.min, range?.max));
          } catch (e) {
            console.error(`apexcharts-card: ${where}:`, e);
            return undefined;
          }
        },
      };
    }
  }
  throw bad();
}

/**
 * The thresholds with their values for this draw, sorted by ascending value.
 * `range` is the series' min and max over the graph span, undefined without data.
 * A threshold without a value now (see `ParsedThreshold.resolve`) is left out.
 */
export function resolveThresholds(parsed: ParsedThreshold[], range?: SeriesRange): ColorThreshold[] {
  return parsed
    .flatMap(({ resolve, color, opacity }): ColorThreshold[] => {
      const value = resolve(range);
      if (value === undefined) return [];
      return [{ value, ...(color !== undefined && { color }), ...(opacity !== undefined && { opacity }) }];
    })
    .sort((a, b) => a.value - b.value);
}

/**
 * Index of the threshold that applies to `value`: the last one whose `value` is
 * lower than or equal to it (a threshold applies from its value upward).
 * -1 if `value` is below every threshold. `sorted` must be sorted by ascending value.
 */
export function findThresholdIndex(sorted: ColorThreshold[], value: number): number {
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
  sorted: ColorThreshold[],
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
  sorted: ColorThreshold[],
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
  sorted: ColorThreshold[],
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
  const colorOf = (thres: ColorThreshold) => computeColor(thres.color || defColor, host);
  const opacityOf = (thres: ColorThreshold) => (thres.opacity === undefined ? defOpacity : thres.opacity);
  // Color and opacity at `value`, between thresholds `a` and `b`
  const blend = (a: ColorThreshold, b: ColorThreshold, value: number): GradientStop => {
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
 * Lowest and highest plotted values of the part of a line, area or rangeArea series that ApexCharts draws,
 * which is what it sizes the series' gradient to. A point between two gaps (`null`) is not drawn
 * (no line goes through it), so it does not count. undefined when nothing is drawn.
 * A rangeArea point (`[x, [low, high]]`) counts with both edges.
 */
export function drawnRange(data: unknown): { min: number; max: number } | undefined {
  if (!Array.isArray(data)) return undefined;
  const value = (index: number): [number, number] | null => {
    const point = data[index];
    if (!Array.isArray(point)) return null;
    const y = point[1];
    if (typeof y === 'number') return [y, y];
    // Either way round: an inverted band has its low edge above its high one
    if (Array.isArray(y) && typeof y[0] === 'number' && typeof y[1] === 'number') {
      return [Math.min(y[0], y[1]), Math.max(y[0], y[1])];
    }
    return null;
  };
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < data.length; i++) {
    const v = value(i);
    if (v === null) continue;
    const joined = (i > 0 && value(i - 1) !== null) || (i < data.length - 1 && value(i + 1) !== null);
    if (!joined) continue;
    if (v[0] < min) min = v[0];
    if (v[1] > max) max = v[1];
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
 * Each series' y axis as last drawn, from ApexCharts' `getState()`. ApexCharts keeps one range per series
 * on a chart with several y axes, and a single one shared by all series otherwise.
 * Undefined before the chart is drawn.
 */
export function drawnAxes(state: {
  minYArr: number[] | undefined;
  maxYArr: number[] | undefined;
  seriesCount: number;
  yaxis?: { reversed?: boolean } | { reversed?: boolean }[];
  seriesYAxisReverseMap?: (number | null)[];
}): DrawnAxis[] | undefined {
  const { minYArr, maxYArr, yaxis } = state;
  if (!minYArr?.length || !maxYArr?.length) return undefined;
  const shared = minYArr.length === 1;
  return Array.from({ length: Math.max(state.seriesCount, minYArr.length) }, (_, index) => {
    const range = shared ? 0 : index;
    const axis = Array.isArray(yaxis) ? yaxis[state.seriesYAxisReverseMap?.[index] ?? 0] : yaxis;
    return { min: minYArr[range], max: maxYArr[range], reversed: !!axis?.reversed };
  });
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

type ThresholdSeries = Pick<ChartCardSeriesConfig, 'type' | 'invert' | 'opacity' | 'fade' | 'thresholds'>;

/** Opacity of a series without `opacity`: see-through for the filled ones */
export function defaultOpacity(type: string | undefined): number {
  return type === 'area' || type === 'rangeArea' ? DEFAULT_AREA_OPACITY : 1;
}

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

/** Whether the modern layout fades a series out: an area, unless it has `fade: false` */
export function fadesOut(serie: Pick<ChartCardSeriesConfig, 'type' | 'fade'>): boolean {
  return serie.type === 'area' && serie.fade !== false;
}

/**
 * Stops of the modern fade of an area: from `opacity` at its value furthest from zero to nothing at zero, as strong at
 * the same distance on both sides. When zero is past the edge of the chart, the fade ends at that edge. With `fillToEnd`,
 * it ends at the bottom of the chart, where the fill does. The parameters are those of `gradientBox`.
 */
function fadeStops(
  range: { min: number; max: number } | undefined,
  axis: DrawnAxis | undefined,
  fillToEnd: boolean,
  color: string,
  opacity: number,
): GradientStop[] {
  const down = [
    { offset: 0, color, opacity },
    { offset: 100, color, opacity: 0 },
  ];
  if (!range) return down;
  // Without the axis, the fill is known to reach the drawn value nearest to zero only
  const shown = axis && Number.isFinite(axis.min) && Number.isFinite(axis.max) ? axis : range;
  const end = fillToEnd && axis ? (axis.reversed ? shown.max : shown.min) : Math.min(shown.max, Math.max(shown.min, 0));
  const furthest = Math.max(range.max - end, end - range.min);
  if (furthest <= 0) return down;
  const { top, bottom } = gradientBox(range, axis, true, fillToEnd);
  // An edge of the box is past the drawn values when the fill ends there
  const opacityAt = (edge: number) =>
    edge < range.min || edge > range.max ? 0 : (opacity * Math.abs(edge - end)) / furthest;
  const offset = ((top - end) / (top - bottom)) * 100;
  return [
    { offset: 0, color, opacity: opacityAt(top) },
    ...(offset > 0 && offset < 100 ? [{ offset, color, opacity: 0 }] : []),
    { offset: 100, color, opacity: opacityAt(bottom) },
  ];
}

/**
 * Threshold gradient of a line or area series, or [] for a series without one. Its own color when no threshold has a value.
 * `data` is the series as sent to the chart (after `invert`), `axis` its y axis as last drawn,
 * if known, and `fillToEnd` whether `plotOptions.area.fillTo` is `end`.
 * `modern`: an area without thresholds gets the modern fade, as ApexCharts draws a series with no stops empty
 * once another series has some.
 */
export function seriesGradientStops(
  serie: ThresholdSeries,
  data: unknown,
  defColor: string,
  axis?: DrawnAxis,
  fillToEnd = false,
  host?: HTMLElement,
  modern = false,
): GradientStop[] {
  if (modern && fadesOut(serie) && !serie.thresholds?.length) {
    return fadeStops(drawnRange(data), axis, fillToEnd, defColor, serie.opacity ?? MODERN_AREA_OPACITY);
  }
  if (!serie.thresholds || ![undefined, 'area', 'line', 'rangeArea'].includes(serie.type)) return [];
  const range = drawnRange(data);
  if (!range) return [];
  // A band is drawn between its edges, like a line: only an area is filled down to the axis
  const box = gradientBox(range, axis, serie.type === 'area', fillToEnd);
  const defOpacity = serie.opacity !== undefined ? serie.opacity : defaultOpacity(serie.type);
  // None has a value (their entity is unavailable): ApexCharts draws a series with no stops empty
  if (!serie.thresholds.length) return [0, 100].map((offset) => ({ offset, color: defColor, opacity: defOpacity }));
  return thresholdGradientStops(serie.thresholds, { ...box, invert: serie.invert }, defColor, defOpacity, host);
}

/** Header color of a series' state: plain for columns, blended between thresholds otherwise */
export function headerThresholdColor(
  serie: Pick<ChartCardSeriesConfig, 'type' | 'thresholds'>,
  value: number,
  defColor: string,
  host?: HTMLElement,
): string | undefined {
  if (!serie.thresholds?.length) return undefined;
  return serie.type === 'column'
    ? thresholdStepColor(serie.thresholds, value, defColor, host)
    : thresholdBlendedColor(serie.thresholds, value, defColor, host);
}
