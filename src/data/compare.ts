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

/** The series `offset` of each of the `count` previous periods of a chart of that graph_span, nearest first */
export function compareOffsets(graphSpan: string, count: number): string[] {
  const match = /^\s*(\d+)\s*([a-zA-Z]+)\s*$/.exec(graphSpan);
  // In ms (the calendar's and the energy picker's periods): in hours or minutes instead
  const unit = match && match[2].toLowerCase() !== 'ms' ? match : undefined;
  const ms = validateInterval(graphSpan, 'graph_span');
  return Array.from({ length: count }, (_, i) =>
    unit ? `-${Number(unit[1]) * (i + 1)}${unit[2]}` : `-${msSpan(ms * (i + 1))}`,
  );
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
 * The series with those that `compare` drawn again over each of their previous periods, right after them, nearest
 * period first: the tooltip lists them together. A period goes back by `span`, the graph_span unless given another.
 * A copy has its series' colour, faded (a lighter fill, or a dashed
 * line) more for each period back, and stays out of the header; `compare_of` is its series' index. Each series keeps
 * the colour of its place in the card's config, which the copies move. The series given back have no `compare` any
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
  const series: ChartCardSeriesExternalConfig[] = [];
  config.series.forEach((serie, index) => {
    const color = serie.color || colors[index % colors.length];
    const at = series.length;
    const original = { ...serie, color };
    delete original.compare;
    series.push(original);
    offsets.slice(0, compared(serie)).forEach((offset, period) => {
      const copy: ChartCardSeriesExternalConfig & { compare_of: number } = {
        ...JSON.parse(JSON.stringify(serie)),
        offset,
        compare_of: at,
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
      series.push(copy);
    });
  });
  return series;
}

/** The change of the header's value against the previous period's at the same moment, in percent */
export function compareChange(value: number | null | undefined, compared: number | null | undefined): number | null {
  if (value === null || value === undefined || !compared) return null;
  return ((value - compared) / Math.abs(compared)) * 100;
}
