import { DEFAULT_COLORS, DEFAULT_GRAPH_SPAN, DEFAULT_SERIE_TYPE, moment } from '../card/const';
import { defaultLineWidth } from '../layouts/modern';
import { ChartCardExternalConfig, ChartCardSeriesExternalConfig } from '../types/types-config';
import { validateInterval } from '../utils/utils';

// The fill of a compared copy: its series', this much for the previous period, fading for each period further back
const COMPARE_OPACITY = 0.35;
const COMPARE_FADE = 0.65;
// A line's: its colour's alpha for the previous period, fading the same way further back
const LINE_ALPHA = 0.6;
const LINE_FADE = 0.6;
// The dash of each period back, then again: dashed, dotted, dash-dot
const LINE_DASHES = [
  [6, 4],
  [2, 3],
  [8, 3, 2, 3],
];

// A hex colour (#rgb or #rrggbb) with that alpha. undefined for another colour, which can't be faded this way
function withAlpha(color: string, alpha: number): string | undefined {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1];
  if (!hex) return undefined;
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
  return `#${full}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
}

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

/** The series, their `offset` in graph_spans (`-1span`) turned into a duration: the same list when none has one */
export function spanOffsets(config: ChartCardExternalConfig): ChartCardSeriesExternalConfig[] {
  const times = (offset?: string) => /^\s*([+-])\s*(\d+)\s*span\s*$/i.exec(offset ?? '');
  if (!config.series.some((serie) => times(serie.offset))) return config.series;
  return config.series.map((serie) => {
    const match = times(serie.offset);
    if (!match) return serie;
    const count = Number(match[2]) * (match[1] === '-' ? -1 : 1);
    return { ...serie, offset: spanOffset(config.graph_span || DEFAULT_GRAPH_SPAN, count) };
  });
}

export function compareConfigError(config: ChartCardExternalConfig): string | undefined {
  for (const [index, serie] of (config.series || []).entries()) {
    const compare = serie.compare;
    if (compare === undefined || typeof compare === 'boolean') continue;
    if (!Number.isInteger(compare) || compare < 1) {
      return `series[${index}].compare: ${compare} should be true or a number of periods (1, 2...)`;
    }
  }
  return undefined;
}

/**
 * The series, then those that `compare` drawn again over each of their previous periods, nearest period first. After
 * all the series: these keep their index, whether they are compared or not. A period goes back by `span`, the graph_span unless given another.
 * A copy has its series' colour, faded (a lighter fill, or a dashed
 * line) more for each period back, and stays out of the header; `compare_of` is its series' index. The series given back have no `compare` any
 * more: a second pass adds nothing. Not for series with an `offset` of their own,
 * those out of the chart, or charts without a time axis.
 */
export function compareSeries(
  config: ChartCardExternalConfig,
  span: string = config.graph_span || DEFAULT_GRAPH_SPAN,
): ChartCardSeriesExternalConfig[] {
  const compared = (serie: ChartCardSeriesExternalConfig) =>
    serie.offset || serie.show?.in_chart === false ? 0 : serie.compare === true ? 1 : serie.compare || 0;
  const most = Math.max(0, ...config.series.map(compared));
  if (!most || config.chart_type) return config.series;
  const colors = config.color_list || DEFAULT_COLORS;
  const offsets = compareOffsets(span, most);
  const copies: ChartCardSeriesExternalConfig[] = [];
  const series = config.series.map((serie, index) => {
    const color = serie.color || colors[index % colors.length];
    offsets.slice(0, compared(serie)).forEach((offset, period) => {
      const copy: ChartCardSeriesExternalConfig & { compare_of: number } = {
        ...JSON.parse(JSON.stringify(serie)),
        offset,
        compare_of: index,
        color,
        show: { ...serie.show, in_header: false, offset_in_name: true },
      };
      delete copy.compare;
      const type = serie.type || DEFAULT_SERIE_TYPE;
      if (type === 'line' || type === 'area') {
        // Each period back fainter, thinner, and dashed, then dotted
        copy.stroke_dash = LINE_DASHES[period % LINE_DASHES.length];
        // The card's config, before its defaults: the modern layout without one
        const width = serie.stroke_width ?? defaultLineWidth(config.layout ?? 'modern');
        copy.stroke_width = Math.max(1, width * (0.75 - 0.25 * period));
      }
      if (type === 'line') copy.color = withAlpha(color, LINE_ALPHA * LINE_FADE ** period) ?? color;
      const fade = COMPARE_OPACITY * COMPARE_FADE ** period;
      if (type !== 'line' && (type !== 'area' || serie.opacity !== undefined)) copy.opacity = (serie.opacity ?? 1) * fade;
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
