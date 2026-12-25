import { ChartCardExternalConfig, ChartCardStateMap, ChartCardStateMapEntry } from '../types/types-config';
import { TinyColor } from '@ctrl/tinycolor';
import { computeTextColor, prettyPrintTime } from '../utils/utils';

/** A raw state of a timeline series: [timestamp, state], null for a gap. */
export type StatePoint = [number, string | null];

export interface TimelineSegment {
  start: number;
  end: number;
  state: string;
}

/*
 * Default colors of the unavailable and unknown states: the same as Home Assistant's
 * history-graph (a gap, and dark grey), following the theme. The fallbacks are HA's defaults.
 */
export const UNAVAILABLE_COLOR = 'var(--history-unavailable-color, transparent)';
export const UNKNOWN_COLOR = 'var(--history-unknown-color, #9e9e9e)';

const SPECIAL_STATE_COLORS: Record<string, string> = {
  unavailable: UNAVAILABLE_COLOR,
  unknown: UNKNOWN_COLOR,
};

/*
 * Home Assistant's YAML-mode dashboards read unquoted on/off/yes/no/true/false keys
 * as booleans, which reach the card as the keys "true" and "false".
 */
const BOOLEAN_ALIASES: Record<string, string> = {
  on: 'true',
  yes: 'true',
  off: 'false',
  no: 'false',
};

/**
 * Turns state changes into bars: each state lasts until the next change (equal states
 * merge), the last one until `end`. Null states leave a gap. Bars are clipped to [start, end].
 */
export function toSegments(points: StatePoint[], start: number, end: number): TimelineSegment[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  const segments: TimelineSegment[] = [];
  let current: TimelineSegment | undefined;
  const close = (at: number) => {
    if (!current) return;
    current.end = Math.min(at, end);
    if (current.end > current.start) segments.push(current);
    current = undefined;
  };
  for (const [time, state] of sorted) {
    if (current && current.state === state) continue;
    close(time);
    if (state !== null) current = { start: Math.max(time, start), end, state };
  }
  close(end);
  return segments;
}

/** The state_map entry of a state; unquoted YAML keys (true/false) also match on/off and yes/no. */
export function findStateEntry(
  state: string,
  map: ChartCardStateMap | undefined,
): ChartCardStateMapEntry | undefined {
  if (!map) return undefined;
  if (Object.prototype.hasOwnProperty.call(map, state)) return map[state];
  const alias = BOOLEAN_ALIASES[state];
  return alias !== undefined && Object.prototype.hasOwnProperty.call(map, alias) ? map[alias] : undefined;
}

/**
 * Colors of the states of one chart: the state_map color if there is one, Home Assistant's
 * history colors for unavailable and unknown, otherwise the next palette color. A state keeps the same
 * palette color on every row.
 */
export class StateColors {
  private _assigned = new Map<string, string>();

  private _palette: string[];

  // Palette colors already given to a state by one of the chart's state_maps are skipped,
  // so that two different states don't look the same, unless the state_maps use all of them.
  constructor(palette: string[], stateMaps: (ChartCardStateMap | undefined)[] = []) {
    const key = (color: string) => color.trim().toLowerCase();
    const reserved = new Set(
      stateMaps.flatMap((map) => Object.values(map || {}).flatMap((entry) => (entry?.color ? [key(entry.color)] : []))),
    );
    const free = palette.filter((color) => !reserved.has(key(color)));
    this._palette = free.length > 0 ? free : palette;
  }

  public color(state: string, map?: ChartCardStateMap): string {
    const fromMap = findStateEntry(state, map)?.color;
    if (fromMap) return fromMap;
    if (Object.prototype.hasOwnProperty.call(SPECIAL_STATE_COLORS, state)) return SPECIAL_STATE_COLORS[state];
    let color = this._assigned.get(state);
    if (color === undefined) {
      color = this._palette[this._assigned.size % this._palette.length];
      this._assigned.set(state, color);
    }
    return color;
  }
}

/** The text shown for a state: the state_map label, else Home Assistant's formatting, else the raw state. */
export function stateLabel(
  state: string,
  map: ChartCardStateMap | undefined,
  format: ((state: string) => string) | undefined,
): string {
  return findStateEntry(state, map)?.label || format?.(state) || state;
}

/** The text state of a timeline series from any value: null and undefined are a gap. */
export function timelineState(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return typeof value === 'string' ? value : String(value);
}

/** The states a timeline series' data_generator returns, as `[timestamp, state]` points, in order */
export function generatedStates(data: unknown): StatePoint[] {
  if (!Array.isArray(data) || !data.every((point) => Array.isArray(point) && Number.isFinite(point[0]))) {
    throw new Error('data_generator of a timeline series must return [timestamp, state] points');
  }
  return data.map(([time, state]): StatePoint => [time, timelineState(state)]).sort((a, b) => a[0] - b[0]);
}

/**
 * What to keep from the cached states, and where to fetch the rest from: the state in
 * effect at the start and everything after it are kept, and only newer states are
 * fetched: after `lastUpdated`, the last_updated of the last entry fetched, when known.
 * When nothing cached is after the start, everything is fetched again.
 */
export function resumeStateCache(
  cached: StatePoint[] | undefined,
  start: number,
  lastUpdated?: number,
): { points: StatePoint[]; fetchStart: number; skipInitialState: boolean } {
  const firstAfter = cached ? cached.findIndex((point) => point[0] > start) : -1;
  if (!cached || firstAfter === -1) return { points: [], fetchStart: start, skipInitialState: false };
  const points = cached.slice(Math.max(0, firstAfter - 1));
  return { points, fetchStart: (lastUpdated ?? points[points.length - 1][0]) + 1, skipInitialState: true };
}

export interface TimelineRow {
  name: string;
  segments: TimelineSegment[];
  stateMap?: ChartCardStateMap;
  format?: (state: string) => string;
}

/** A bar of the timeline, as given to ApexCharts. */
export interface TimelinePoint {
  x: string;
  y: [number, number];
  fillColor: string;
  state: string;
  label: string;
  // The color of the label written on the bar (show.datalabels)
  textColor: string;
}

/**
 * The series given to ApexCharts: one per row, one bar per segment. `resolve` turns the
 * colors into ones ApexCharts can draw (see computeColor()). Labels written on the bars are
 * black or white, depending on the bar (see computeTextColor); on a (mostly) transparent bar, they
 * use `transparentText`, the card's text color.
 */
export function timelineSeries(
  rows: TimelineRow[],
  colors: StateColors,
  resolve: (color: string) => string = (color) => color,
  transparentText = '#000',
  haContrast?: boolean,
): { name: string; data: TimelinePoint[] }[] {
  return rows.map((row) => ({
    name: row.name,
    data: row.segments.map((segment) => {
      const fillColor = resolve(colors.color(segment.state, row.stateMap));
      const fill = new TinyColor(fillColor);
      return {
        x: row.name,
        y: [segment.start, segment.end],
        fillColor,
        state: segment.state,
        label: stateLabel(segment.state, row.stateMap, row.format),
        textColor: fill.isValid && fill.getAlpha() >= 0.5 ? computeTextColor(fillColor, haContrast) : transparentText,
      };
    }),
  }));
}

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] as string,
  );
}

/** The tooltip of a bar: the row, the state, when it started and ended, and for how long. */
export function timelineTooltip(point: TimelinePoint, formatTime: (time: number) => string): string {
  const [start, end] = point.y;
  const duration = prettyPrintTime(Math.round((end - start) / 1000), 'second');
  return (
    `<div class="apexcharts-tooltip-title">${escapeHtml(point.x)}</div>` +
    `<div class="apexcharts-tooltip-series-group apexcharts-active" style="order: 1; display: flex;">` +
    `<span class="apexcharts-tooltip-marker" style="background-color: ${escapeHtml(point.fillColor)};"></span>` +
    `<div class="apexcharts-tooltip-text"><strong>${escapeHtml(point.label)}</strong><br />` +
    `${escapeHtml(formatTime(start))} – ${escapeHtml(formatTime(end))} (${duration})</div></div>`
  );
}

const UNSUPPORTED_SERIES_OPTIONS = ['statistics', 'color_threshold', 'type', 'invert'];

/** Why a `chart_type: timeline` config can't be drawn, or undefined when it can. */
export function timelineConfigError(config: ChartCardExternalConfig): string | undefined {
  if (config.chart_type !== 'timeline') return undefined;
  const notSupported = (name: string) => `${name} is not supported with chart_type: timeline`;
  if (config.series?.some((serie) => serie.show?.in_brush)) return notSupported('brush');
  if (config.yaxis) return notSupported('yaxis');
  if (config.stacked) return notSupported('stacked');
  for (const [index, serie] of (config.series || []).entries()) {
    const option = UNSUPPORTED_SERIES_OPTIONS.find((name) => serie[name] !== undefined);
    if (option) return notSupported(`series[${index}].${option}`);
    if (serie.group_by?.func && serie.group_by.func !== 'raw') {
      return `series[${index}].group_by: only 'raw' is supported with chart_type: timeline`;
    }
  }
  return undefined;
}

/**
 * Where the last state of a row ends, never past the end of the chart: now (the default), the end
 * of the chart, or its own change with extend_to: false or when it starts after now (it is then not drawn).
 */
export function timelineRowEnd(
  extendTo: 'end' | 'now' | false | undefined,
  lastChange: number,
  now: number,
  end: number,
): number {
  if (extendTo === 'end') return end;
  return Math.min(extendTo === false ? lastChange : Math.max(now, lastChange), end);
}

/**
 * The time axis of a timeline, ending at `end`: ApexCharts rounds the end of a horizontal bar
 * chart's time axis when its range is not a round number, leaving an empty space after now.
 */
export function timelineAxisRange(start: number, end: number): { min: number; max: number } {
  return { min: end - Math.ceil((end - start) / 1000) * 1000, max: end };
}

// Default height of a timeline: a row per series, and room for the time axis
export const TIMELINE_ROW_HEIGHT = 36;
export const TIMELINE_AXIS_HEIGHT = 50;
