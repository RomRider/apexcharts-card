/**
 * A series' y axis as drawn by the chart, with the plot area's height in px and the free space (px)
 * between the top of the chart and the plot area.
 */
export interface ExtremaPlot {
  min: number;
  max: number;
  reversed?: boolean;
  height: number;
  spaceAbove?: number;
}

const ABOVE = { value: 0, time: -22 };
const BELOW = { value: 30, time: 38 };

/**
 * Room (px) the labels need under the point, down to the bottom of the plot area (the x axis is
 * right under it), to fit below the line. They reach 23px (value) and 37px (time) under the point.
 */
export const EXTREMA_ROOM_BELOW = { value: 26, time: 40 };
/** Room (px) the labels need over the point, up to the top of the chart, to fit above the line. */
export const EXTREMA_ROOM_ABOVE = { value: 24, time: 37 };

/**
 * Whether the labels of an extrema go on the side of the lower values (below the line, unless the axis
 * is reversed): under the lowest point of a line and over its highest one, so they don't cover the line
 * around it. A column's labels go past the end of its bar, away from zero, so they don't cover the bar.
 * `y` is the value as drawn (already negated for `invert: true` series), whose max is drawn lowest.
 */
export function extremaOnLowSide(
  which: 'min' | 'max',
  serie: { type?: string; invert?: boolean },
  y: number | null | undefined,
): boolean {
  if (serie.type === 'column') return y != null && y < 0;
  return (which === 'min') !== !!serie.invert;
}

/**
 * Vertical offsets (px) of the value and time labels of an extrema point annotation.
 *
 * `onLowSide` (see extremaOnLowSide) puts the labels below the point, or above it on a reversed axis,
 * where the lower values are drawn at the top. `y` is the value as drawn. With the drawn axis, labels
 * that would not fit on their side, running into the x axis or past the top of the chart, go on the
 * other side. When they fit on neither side, they take the side with the most room.
 */
export function extremaLabelOffsets(
  y: number | null | undefined,
  onLowSide: boolean,
  withTime = false,
  plot?: ExtremaPlot,
): { value: number; time: number } {
  if (y == null) return ABOVE;
  const range = plot ? plot.max - plot.min : 0;
  if (!plot || !(range > 0) || !(plot.height > 0)) return onLowSide ? BELOW : ABOVE;
  const preferBelow = onLowSide !== !!plot.reversed;
  const roomBelow = ((plot.reversed ? plot.max - y : y - plot.min) / range) * plot.height;
  const roomAbove = plot.height - roomBelow + (plot.spaceAbove ?? 0);
  const fitsBelow = roomBelow >= (withTime ? EXTREMA_ROOM_BELOW.time : EXTREMA_ROOM_BELOW.value);
  const fitsAbove = roomAbove >= (withTime ? EXTREMA_ROOM_ABOVE.time : EXTREMA_ROOM_ABOVE.value);
  if (preferBelow ? fitsBelow : fitsAbove) return preferBelow ? BELOW : ABOVE;
  if (fitsBelow || fitsAbove) return fitsBelow ? BELOW : ABOVE;
  return roomBelow > roomAbove ? BELOW : ABOVE;
}

/**
 * The drawn y axis of the series at `index`, with the plot's height. ApexCharts keeps one range per series
 * on a chart with several y axes, and a single one shared by all series otherwise.
 * Undefined before the chart is drawn.
 */
export function extremaPlot(
  axes: { min: number; max: number; reversed?: boolean }[] | undefined,
  index: number,
  height: number | undefined,
  spaceAbove?: number,
): ExtremaPlot | undefined {
  const axis = axes?.length === 1 ? axes[0] : axes?.[index];
  return axis && height ? { ...axis, height, ...(spaceAbove ? { spaceAbove } : {}) } : undefined;
}
