import { ChartCardExternalConfig, HeaderStat } from './types-config';
import { CandlePoint, HistoryPoint } from './types';
import { windowPoints } from './window-points';
import { timeWeightedAverage } from './time-weighted';

// How the header writes each stat, and the name its tooltip gives. A percentile `p<N>` is written `P` and N in subscript
const STAT_SYMBOLS: Record<string, string> = {
  min: '↓',
  max: '↑',
  avg: '⌀',
  time_avg: '⌀ₜ',
  median: 'x̃',
  first: '⇤',
  last: '⇥',
  sum: 'Σ',
  diff: 'Δ',
  diff_pct: 'Δ%',
  range: '↕',
};
const STAT_NAMES: Record<string, string> = {
  min: 'Min',
  max: 'Max',
  avg: 'Average',
  time_avg: 'Time-weighted average',
  median: 'Median',
  first: 'First',
  last: 'Last',
  sum: 'Sum',
  diff: 'Change',
  diff_pct: 'Change (%)',
  range: 'Range',
};
// Not a value of the series: can't be drawn as a line at its level (`show.chart_stats`)
const NOT_A_LEVEL = ['sum', 'diff', 'diff_pct', 'range'];

// The N of a percentile `p<N>`, from 0 to 100; undefined for any other stat
function percentile(stat: HeaderStat): number | undefined {
  const match = /^p(\d+(?:\.\d+)?)$/.exec(stat);
  const value = match ? Number(match[1]) : undefined;
  return value !== undefined && value <= 100 ? value : undefined;
}

// A percentile's N in subscript, `P₉₅`: big digits next to the value would read as one number
export function statSymbol(stat: HeaderStat): string {
  return STAT_SYMBOLS[stat] ?? `P${String(percentile(stat)).replace(/\d/g, (digit) => '₀₁₂₃₄₅₆₇₈₉'[Number(digit)])}`;
}

// A change: written with a `+` when up, colored by `show.header_stats_color`
export const CHANGE_STATS = ['diff', 'diff_pct'];

// `show.header_stats_color`: a change up in green, down in red, in the theme's colors; the other way when `inverted`
export function statColor(stat: HeaderStat, value: number | null, inverted = false): string | undefined {
  if (!CHANGE_STATS.includes(stat) || !value) return undefined;
  return value > 0 !== inverted ? 'var(--success-color)' : 'var(--error-color)';
}

export function statName(stat: HeaderStat): string {
  return STAT_NAMES[stat] ?? `${percentile(stat)}th percentile`;
}

// `show.header_stats` and `show.chart_stats` only take the stats this module knows
export function statsConfigError(config: ChartCardExternalConfig): string | undefined {
  for (const [index, serie] of (config.series || []).entries()) {
    for (const option of ['header_stats', 'chart_stats'] as const) {
      const stats = serie.show?.[option];
      if (!stats) continue;
      const name = `series[${index}].show.${option}`;
      const unknown = stats.find((stat) => !(stat in STAT_NAMES) && percentile(stat) === undefined);
      if (unknown !== undefined) return `${name}: unknown stat '${unknown}'`;
      if (option !== 'chart_stats') continue;
      const notALevel = stats.find((stat) => NOT_A_LEVEL.includes(stat));
      if (notALevel) return `${name}: '${notALevel}' can't be drawn as a line`;
      if (config.stacked) return `${name} is not supported with stacked: true`;
      if (config.chart_type === 'timeline') return `${name} is not supported with chart_type: timeline`;
    }
  }
  return undefined;
}

// How much `last` changed from `first`, in percent of the first value's size: a rise from a negative value is
// positive. null from 0
export function changePct(first: number, last: number): number | null {
  return first ? ((last - first) / Math.abs(first)) * 100 : null;
}

// The value at `p` percent of `sorted`, between the two closest values (like a spreadsheet's PERCENTILE)
function percentileOf(sorted: number[], p: number): number {
  const position = (p / 100) * (sorted.length - 1);
  const below = Math.floor(position);
  const above = Math.min(below + 1, sorted.length - 1);
  return sorted[below] + (sorted[above] - sorted[below]) * (position - below);
}

// `show.header_stats`: each stat over the values of the points drawn between `from` and `to`, in the order asked.
// null when there is no value. `avg` is the mean of the points, as drawn (after group_by), not weighted by time:
// `time_avg` is, each value holding until the next point, the last one until `to`.
// `carryIn`: the state in effect at `from` counts too (see windowPoints).
// `candles` (a candlestick series, whose history is the closes): the change starts from the first open, min and max
// are the lowest low and the highest high.
export function headerStats(
  history: HistoryPoint[],
  from: number,
  to: number,
  stats: HeaderStat[],
  carryIn = false,
  candles: CandlePoint[] = [],
): (number | null)[] {
  const points = windowPoints(history, from, to, carryIn);
  const values = points.flatMap(([, value]) => (value !== null ? [value] : []));
  if (!values.length) return stats.map(() => null);
  const sum = values.reduce((total, value) => total + value, 0);
  const sorted = [...values].sort((a, b) => a - b);
  const shown = candles.filter(([ts]) => ts >= from && ts <= to).map(([, ohlc]) => ohlc);
  const of = (i: number) => shown.flatMap((ohlc) => (ohlc[i] !== null ? [ohlc[i] as number] : []));
  const [opens, highs, lows] = [of(0), of(1), of(2)];
  const min = lows.length ? Math.min(...lows) : sorted[0];
  const max = highs.length ? Math.max(...highs) : sorted[sorted.length - 1];
  const first = opens.length ? opens[0] : values[0];
  const result: Record<string, () => number | null> = {
    min: () => min,
    max: () => max,
    avg: () => sum / values.length,
    time_avg: () => timeWeightedAverage(points, to),
    median: () => percentileOf(sorted, 50),
    first: () => first,
    last: () => values[values.length - 1],
    sum: () => sum,
    diff: () => values[values.length - 1] - first,
    diff_pct: () => changePct(first, values[values.length - 1]),
    range: () => max - min,
  };
  return stats.map((stat) => (stat in result ? result[stat]() : percentileOf(sorted, percentile(stat) ?? 0)));
}

export interface StatLineStyle {
  color: string;
  textColor: string;
  yAxisIndex: number;
  format: (value: number) => string | number | null;
  invert?: boolean;
}

// `show.chart_stats`: a dashed line across the chart at each stat, in the series' color, labelled on the right
export function statLines(
  stats: HeaderStat[],
  values: (number | null)[],
  style: StatLineStyle,
): ApexCharts.YAxisAnnotations[] {
  return stats.flatMap((stat, i) => {
    const value = values[i];
    if (value === null || value === undefined) return [];
    return [
      {
        y: style.invert ? -value : value,
        yAxisIndex: style.yAxisIndex,
        borderColor: style.color,
        strokeDashArray: 4,
        label: {
          text: `${statSymbol(stat)} ${style.format(value)}`,
          position: 'right',
          textAnchor: 'end',
          // Outlined in the card's background, like the extrema labels, to stand out from the bars behind it
          borderColor: 'var(--card-background-color)',
          borderWidth: 2,
          style: { color: style.textColor, background: style.color },
        },
      },
    ];
  });
}
