import { Duration, subtractDuration } from './duration';
import { GroupByAlign } from '../types/types-config';

/**
 * Moves each `group_by` bucket, timestamped at its start, to the middle or the end of its period, so that a column
 * covers its own period instead of being centred on its start (#811). Each bucket is measured on its own, so a month
 * bucket goes to the middle of its own month. Calendar durations are counted in `timezone`, the browser's when
 * undefined. Returns `data` itself with align `start` (or none), a new array otherwise.
 */
export function alignBuckets<T = number | null>(
  data: [number, T][],
  bucket: Duration,
  align: GroupByAlign | undefined,
  timezone?: string,
): [number, T][] {
  if (!align || align === 'start' || !(bucket.ms > 0)) return data;
  return data.map(([x, ...rest]) => {
    const next = subtractDuration(x, bucket, -1, timezone);
    return [align === 'end' ? next : x + (next - x) / 2, ...rest];
  });
}

/** The buckets of a series, as the x-axis needs them */
export interface ChartBuckets {
  duration: Duration;
  align?: GroupByAlign;
  /** Statistics only: where the first and the last are drawn (see statisticsEnds), undefined without a date in the chart */
  ends?: [number | undefined, number | undefined];
  /** Statistics only: drawn as columns. A line goes on to both edges of the chart */
  column?: boolean;
}

/**
 * Where the x-axis starts and ends, in a chart from `start` to `end`. `series` lists every series shown when they are
 * all grouped, undefined otherwise.
 *
 * Aligned to its start, the last column is centred there, so the axis ends at that start (the latest of the series) and
 * ApexCharts pads it for the edge column: one duration before `end` for a group_by, at the last period for statistics.
 * Once a series is aligned to the middle or the end of its buckets, its columns run up to `end`, so the axis ends there,
 * or at the last column when its period ends after the chart. Statistics columns also start the axis at the first one,
 * unless they are in the middle of their period: the start of the first one shows then.
 */
export function groupedAxis(
  start: number,
  end: number,
  series: ChartBuckets[] | undefined,
  timezone?: string,
): { min: number; max: number } {
  if (!series || series.length === 0) return { min: start, max: end };
  let max: number;
  if (series.every(({ align }) => !align || align === 'start')) {
    max = Math.max(...series.map(({ duration, ends }) => ends?.[1] ?? subtractDuration(end, duration, 1, timezone)));
    // A single bucket, started before the chart: ApexCharts draws some days around it
    if (max < start) return { min: max, max };
  } else {
    max = Math.max(end, ...series.map(({ column, ends }) => (column && ends?.[1]) || end));
  }
  const columns = series.every(({ column, align }) => column && align !== 'middle');
  const first = columns ? Math.min(...series.map(({ ends }) => ends?.[0] ?? start)) : start;
  // With a single column, the start stays: ApexCharts makes up an axis of several days when both ends are the same
  return { min: first > start && first < max ? first : start, max };
}
