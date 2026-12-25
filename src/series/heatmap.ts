// `chart_type: heatmap`: the slots of a category chart as columns, and a row for each series, or several for one: those
// its `rows` splits its cycle into, or its data_generator gives. The colour of a cell is its value, on one scale
import { TinyColor } from '@ctrl/tinycolor';
import { ChartCardSeriesConfig } from '../types/types';
import { interpolateColor } from '../utils/utils';
import { CategoryRow, GeneratedSlot } from './category';
import { ColorThreshold, thresholdBlendedColor } from './color-threshold';

/** A row of a series that has several, and the values of its slots */
export interface GridRow {
  name: string;
  slots: GeneratedSlot[];
}

/**
 * The rows a data_generator gives: its points `[row, column, value]`, in the order of the names of the rows and of their
 * columns, the last value of a cell. undefined when it gives none: slots (see generatedSlots) or times. None and an
 * `error` when it gives other points too, or when an option of the series needs times (`timed`). `value` reads a value.
 */
export function generatedGrid(
  points: unknown[],
  name: string,
  timed: string | undefined,
  value: (raw: unknown) => number | null,
): { rows: GridRow[]; error?: string } | undefined {
  // After a slot's value, a third item is the options of its point
  const cells = points.filter(
    (point): point is [string, string | number, unknown] =>
      Array.isArray(point) && point.length > 2 && typeof point[0] === 'string' && (point[2] === null || typeof point[2] !== 'object'),
  );
  if (!cells.length) return undefined;
  if (cells.length < points.filter((point) => point != null).length) {
    return { rows: [], error: `${name}.data_generator: gives both [row, column, value] and other points` };
  }
  if (timed) return { rows: [], error: `${name}.${timed}: needs times, and the data_generator gives rows and columns` };
  const rows = new Map<string, Map<string, number | null>>();
  cells.forEach(([row, column, raw]) => {
    if (!rows.has(row)) rows.set(row, new Map());
    rows.get(row)?.set(String(column), raw === null || raw === undefined ? null : value(raw));
  });
  return { rows: [...rows].map(([row, slots]) => ({ name: row, slots: [...slots] })) };
}

export type HeatmapRow = CategoryRow & { name: string };

/** The rows of a heatmap from those of its series drawn (`rows`, see categoryRows, named in `names`), or their `grids` */
export function heatmapRows(
  drawn: ChartCardSeriesConfig[],
  rows: CategoryRow[],
  names: string[],
  grids: (GridRow[] | undefined)[],
): HeatmapRow[] {
  return drawn.flatMap((serie, r): HeatmapRow[] => {
    const grid = grids[r];
    if (!grid) return [{ name: names[r], ...rows[r] }];
    return grid.map(({ name, slots }) => ({
      name,
      labels: slots.map(([label]) => label),
      values: slots.map(([, value]) => value),
      indexes: slots.map(() => serie.index),
    }));
  });
}

/**
 * The gap between the cells of a heatmap, as its corners: less between thin ones, which it would hide. `plot`: as last
 * drawn. shortcut: as wide after the card is resized, until its next update
 */
export function cellGap(plot: { gridWidth: number; gridHeight: number } | undefined, rows: number, columns: number): number {
  if (!plot || !rows || !columns) return 2;
  const cell = Math.min(plot.gridWidth / columns, plot.gridHeight / rows);
  return cell >= 8 ? 2 : cell >= 4 ? 1 : 0;
}

// How much of its colour the lowest value has, over the card: a cell, not a hole
const FAINTEST = 0.08;

export interface Scale {
  min: number;
  max: number;
  colorOf: (value: number) => string;
  // Where the colour may break
  breaks: number[];
}

/**
 * The scale of a heatmap whose values go from `min` to `max`: blended between the `thresholds`, or from a tint of `color`
 * over the card (`background`) to `color`. Hex colours, see computeColor
 */
export function scaleColors(min: number, max: number, color: string, background: string, thresholds?: ColorThreshold[], host?: HTMLElement): Scale {
  if (thresholds?.length) {
    return { min, max, colorOf: (value) => thresholdBlendedColor(thresholds, value, color, host), breaks: thresholds.map(({ value }) => value) };
  }
  const part = (value: number) => (max > min ? FAINTEST + ((1 - FAINTEST) * (value - min)) / (max - min) : 1);
  return { min, max, colorOf: (value) => interpolateColor(background, color, part(value)), breaks: [] };
}

export interface ColorRange {
  from: number;
  to: number;
  color: string;
}

const STEPS = 64;

/**
 * A scale as ApexCharts takes it: ranges from its lowest value to its highest, in even steps cut where the colour may
 * break. Each has the colour of its middle.
 */
export function colorRanges({ min, max, colorOf, breaks }: Scale): ColorRange[] {
  if (!(max > min)) return [{ from: min, to: max, color: colorOf(min) }];
  const steps = Array.from({ length: STEPS - 1 }, (_, i) => min + ((i + 1) * (max - min)) / STEPS);
  const cuts = [...new Set([min, ...steps, ...breaks.filter((value) => value > min && value < max), max])].sort((a, b) => a - b);
  const ranges = cuts.slice(1).map((to, i) => ({ from: cuts[i], to, color: colorOf((cuts[i] + to) / 2) }));
  // The highest value has its own colour, also right on a threshold
  return [...ranges, { from: max, to: max, color: colorOf(max) }];
}

/** The colour ApexCharts gives a value: that of the last range that holds it. undefined for a cell without a value */
export function cellColor(ranges: ColorRange[], value: number | null | undefined): string | undefined {
  if (value === null || value === undefined) return undefined;
  return [...ranges].reverse().find(({ from, to }) => value >= from && value <= to)?.color;
}

/**
 * The card's background as a colour to blend with. A theme's may be transparent, a gradient or a picture: then dark or
 * light as its `text` says. Home Assistant's `darkMode` is false in the dark themes without modes
 */
export function solidBackground(background: string, text: string): string {
  const color = new TinyColor(background);
  return color.isValid && color.getAlpha() === 1 ? color.toHexString() : new TinyColor(text).isLight() ? '#1c1c1c' : '#ffffff';
}
