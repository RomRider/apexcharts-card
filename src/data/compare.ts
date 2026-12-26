import { DEFAULT_COLORS, DEFAULT_GRAPH_SPAN, DEFAULT_SERIE_TYPE, moment } from '../card/const';
import { defaultLineWidth } from '../layouts/modern';
import { ChartCardCompareStyle, ChartCardExternalConfig, ChartCardSeriesExternalConfig } from '../types/types-config';
import { validateInterval } from '../utils/utils';
import { parseOffset } from './duration';
import { COMPARE_TYPES } from '../series/category';
import { RADAR_OPACITY, RADAR_STROKE_WIDTH } from '../series/radar';

// The opacity of a compared copy: its series', this much for the previous period, fading for each period further back
const COMPARE_OPACITY = 0.5;
// A line's, thinner than a fill: stronger
export const LINE_OPACITY = 0.8;
const COMPARE_FADE = 0.75;
// The dash of each period back, then again: dashed, dotted, dash-dot
const LINE_DASHES = [
  [6, 4],
  [2, 3],
  [8, 3, 2, 3],
];

const CALENDAR_UNITS: [moment.unitOfTime.Diff, string][] = [
  ['years', 'y'],
  ['months', 'month'],
  ['weeks', 'w'],
  ['days', 'd'],
];

const msSpan = (ms: number) => {
  const minutes = Math.round(ms / 60000);
  return minutes % 60 === 0 ? `${minutes / 60}h` : `${minutes}min`;
};

/** The graph_span of the period start..end: in the largest calendar unit that fits, else in hours or minutes */
export function periodSpan(start: number, end: number, timezone?: string): string {
  const zoned = (ts: number) => (timezone ? moment.tz(ts, timezone) : moment(ts));
  for (const [unit, name] of CALENDAR_UNITS) {
    const count = zoned(end).diff(zoned(start), unit);
    if (count > 0 && zoned(start).add(count, unit).valueOf() === end) return `${count}${name}`;
  }
  return msSpan(end - start);
}

/** `times` graph_spans as a series `offset`, in the graph_span's unit: `-2w` for -2 times `1w` */
function spanOffset(graphSpan: string, times: number): string {
  const match = /^\s*(\d+)\s*([a-zA-Z]+)\s*$/.exec(graphSpan);
  // In ms (the calendar's and the energy picker's periods): in hours or minutes instead
  const unit = match && match[2].toLowerCase() !== 'ms' ? match : undefined;
  const sign = times < 0 ? '-' : '+';
  const count = Math.abs(times);
  return unit
    ? `${sign}${Number(unit[1]) * count}${unit[2]}`
    : `${sign}${msSpan(validateInterval(graphSpan, 'graph_span') * count)}`;
}

/** The series `offset` of each of the `count` previous periods of a chart of that graph_span, nearest first */
export function compareOffsets(graphSpan: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => spanOffset(graphSpan, -(i + 1)));
}

const spanTimes = (offset?: string) => /^\s*([+-])\s*(\d+)\s*span\s*$/i.exec(offset ?? '');

/** An offset in graph_spans (`-1span`) as a duration in the graph_span's unit; any other offset as it is */
export function resolveSpanOffset(offset: string, graphSpan: string): string {
  const match = spanTimes(offset);
  return match ? spanOffset(graphSpan, Number(match[2]) * (match[1] === '-' ? -1 : 1)) : offset;
}

/** The series, their `offset` in graph_spans (`-1span`) turned into a duration: the same list when none has one */
export function spanOffsets(config: ChartCardExternalConfig): ChartCardSeriesExternalConfig[] {
  // A category chart's entries too
  const spans = (serie: { offset?: string }) => spanTimes(serie.offset);
  if (!config.series.some((serie) => spans(serie) || serie.entities?.some(spans))) return config.series;
  const resolved = <T extends { offset?: string }>(serie: T): T =>
    spans(serie) ? { ...serie, offset: resolveSpanOffset(serie.offset as string, config.graph_span || DEFAULT_GRAPH_SPAN) } : serie;
  return config.series.map((serie) => {
    const own = resolved(serie);
    return serie.entities ? { ...own, entities: serie.entities.map(resolved) } : own;
  });
}

/**
 * Whether `offset` is one a series can compare with: a duration with a sign (`-1y`, `-1h30min`), or a number of
 * graph_spans (`-1span`). Not an offset of nothing (`-0d`), nor one written wrong (`--1d`, `-1span1`)
 */
export function isCompareOffset(offset: unknown): boolean {
  if (typeof offset !== 'string' || !/^\s*[+-]\s*(\d+(\.\d+)?\s*[a-zA-Z]+\s*)+$/.test(offset)) return false;
  try {
    return parseOffset(resolveSpanOffset(offset, DEFAULT_GRAPH_SPAN), 'compare').ms !== 0;
  } catch {
    return false;
  }
}

export function compareConfigError(config: ChartCardExternalConfig): string | undefined {
  for (const [index, serie] of (config.series || []).entries()) {
    const wrong = serie.compare_styles?.findIndex(({ offset }) => offset !== undefined && !isCompareOffset(offset)) ?? -1;
    if (wrong >= 0) {
      return `series[${index}].compare_styles[${wrong}].offset: ${JSON.stringify(serie.compare_styles?.[wrong].offset)} should be an offset (-1y, -1span)`;
    }
    const compare = serie.compare;
    if (compare === undefined || typeof compare === 'boolean' || (Number.isInteger(compare) && (compare as number) >= 1)) continue;
    const offsets = Array.isArray(compare) ? compare : [compare];
    if (!offsets.length || !offsets.every(isCompareOffset)) {
      return `series[${index}].compare: ${JSON.stringify(compare)} should be true, a number of periods (1, 2...), or offsets (-1y, -1span)`;
    }
  }
  return undefined;
}

// The first of a series' `compare_styles` for the period at `offset`, however that is written (-1d, -24h). A style's
// graph_spans are the chart's
function styleOf(serie: ChartCardSeriesExternalConfig, offset: string, graphSpan: string): ChartCardCompareStyle | undefined {
  const ms = (value: string) => parseOffset(resolveSpanOffset(value, graphSpan), 'compare_styles').ms;
  return serie.compare_styles?.find((style) => style.offset === undefined || ms(style.offset) === ms(offset));
}

/**
 * The series, then those that `compare` drawn again over each of their previous periods, nearest period first, or at
 * each of their `compare` offsets in order. After all the series: these keep their index, whether they are compared
 * or not. A period goes back by `span`, the graph_span unless given another; so does an offset in graph_spans, but
 * those of `compare_styles`, which go back by `styleSpan`.
 * A copy has its series' colour, faded (a lighter fill, or a dashed
 * line) more for each period back, unless its series' `compare_styles` give it another look, and stays out of the header;
 * `compare_of` is its series' index. The series given back have no `compare` any
 * more: a second pass adds nothing. Not for series with an `offset` of their own,
 * those out of the chart, or charts without a time axis but bar, radar and xy. In a stacked chart, the columns of each period have their own
 * stack; not the lines and areas, which ApexCharts always stacks together. A series with entities is copied with them
 * (entrySeries makes their copies), out of the header; those with an offset of their own aren't compared.
 */
export function compareSeries(
  config: ChartCardExternalConfig,
  span: string = config.graph_span || DEFAULT_GRAPH_SPAN,
  styleSpan: string = config.graph_span || DEFAULT_GRAPH_SPAN,
): ChartCardSeriesExternalConfig[] {
  // The offsets a series is drawn again at, nearest first
  const offsets = (serie: ChartCardSeriesExternalConfig): string[] => {
    const compare = serie.compare;
    if (serie.offset || serie.show?.in_chart === false || !compare) return [];
    if (config.stacked && typeOf(serie) !== 'column') return [];
    if (serie.entities && serie.entities.every((entry) => entry.offset)) return [];
    if (typeof compare === 'number' || compare === true) return compareOffsets(span, compare === true ? 1 : compare);
    return (Array.isArray(compare) ? compare : [compare]).map((offset) => resolveSpanOffset(offset, span));
  };
  // A bar's columns by default
  const typeOf = (serie: ChartCardSeriesExternalConfig) =>
    serie.type || (config.chart_type === 'bar' ? 'column' : config.chart_type === 'xy' ? 'scatter' : DEFAULT_SERIE_TYPE);
  const compared = !config.chart_type || config.chart_type === 'xy' || COMPARE_TYPES.includes(config.chart_type);
  if (!compared || !config.series.some((serie) => offsets(serie).length)) return config.series;
  const colors = config.color_list || DEFAULT_COLORS;
  const copies: ChartCardSeriesExternalConfig[] = [];
  const series = config.series.map((serie, index) => {
    const color = serie.color || colors[index % colors.length];
    offsets(serie).forEach((offset, period) => {
      const copy: ChartCardSeriesExternalConfig & { compare_of: number; compare_style?: ChartCardCompareStyle } = {
        ...JSON.parse(JSON.stringify(serie)),
        offset,
        compare_of: index,
        color,
        show: { ...serie.show, in_header: false, offset_in_name: true },
      };
      delete copy.compare;
      delete copy.compare_styles;
      // `in_header` is an entry's only show option
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      if (copy.entities) copy.entities = copy.entities.map(({ show, ...entry }) => entry);
      // The series without a group stack by y-axis
      if (config.stacked) copy.stack_group = `${serie.stack_group ?? `axis ${serie.yaxis_id ?? ''}`} ${offset}`;
      const type = typeOf(serie);
      if (type === 'line' || type === 'area') {
        // Each period back fainter, thinner, and dashed, then dotted
        copy.stroke_dash = LINE_DASHES[period % LINE_DASHES.length];
        // The card's config, before its defaults: the modern layout without one
        const width = serie.stroke_width ?? (config.chart_type === 'radar' ? RADAR_STROKE_WIDTH : defaultLineWidth(config.layout ?? 'modern'));
        copy.stroke_width = Math.max(1, width * (0.75 - 0.25 * period));
      }
      const fade = (type === 'line' ? LINE_OPACITY : COMPARE_OPACITY) * COMPARE_FADE ** period;
      // A radar's opacity is its fill's
      const opacity = serie.opacity ?? (config.chart_type === 'radar' ? RADAR_OPACITY : 1);
      if (type !== 'area' || serie.opacity !== undefined) copy.opacity = opacity * fade;
      const style = styleOf(serie, offset, styleSpan);
      if (style) {
        copy.compare_style = style;
        copy.color = style.color || copy.color;
        copy.opacity = style.opacity ?? copy.opacity;
        copy.stroke_width = style.stroke_width ?? copy.stroke_width;
        copy.stroke_dash = style.stroke_dash ?? copy.stroke_dash;
        // Its colors would hide that of the style
        if (style.color) delete copy.color_threshold;
      }
      copies.push(copy);
    });
    const original = { ...serie };
    delete original.compare;
    return original;
  });
  return [...series, ...copies];
}

/** The change of the header's value against the previous period's at the same moment, in percent */
export function compareChange(value: number | null | undefined, compared: number | null | undefined): number | null {
  if (value === null || value === undefined || !compared) return null;
  return ((value - compared) / Math.abs(compared)) * 100;
}
