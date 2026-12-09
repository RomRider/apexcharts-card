import { Duration, shortestDuration, subtractDuration } from './duration';
import { EntityCachePoints } from './types';
import { GroupByAlign } from './types-config';

/**
 * Moves each `group_by` bucket, timestamped at its start, to the middle or the end of its period, so that a column
 * covers its own period instead of being centred on its start (#811). Each bucket is measured on its own, so a month
 * bucket goes to the middle of its own month. Calendar durations are counted in `timezone`, the browser's when
 * undefined. Returns `data` itself with align `start` (or none), a new array otherwise.
 */
export function alignBuckets(
  data: EntityCachePoints,
  bucket: Duration,
  align: GroupByAlign | undefined,
  timezone?: string,
): EntityCachePoints {
  if (!align || align === 'start' || !(bucket.ms > 0)) return data;
  return data.map(([x, y]) => {
    const next = subtractDuration(x, bucket, -1, timezone);
    return [align === 'end' ? next : x + (next - x) / 2, y];
  });
}

/**
 * Where the x-axis ends. `series` lists every series shown when they are all grouped, undefined otherwise.
 *
 * The last bucket starts one duration before `end`. Aligned to its start, its column is centred there, so the axis
 * ends at that start (the shortest duration back when they differ) and ApexCharts pads it for the edge column. Once a
 * series is aligned to the middle or the end of its buckets, its columns run up to `end`, so the axis ends there.
 */
export function groupedChartEnd(
  end: number,
  series: { duration: Duration; align?: GroupByAlign }[] | undefined,
  timezone?: string,
): number {
  if (!series || series.length === 0) return end;
  if (series.some((serie) => serie.align && serie.align !== 'start')) return end;
  const shortest = shortestDuration(series.map((serie) => serie.duration));
  return shortest ? subtractDuration(end, shortest, 1, timezone) : end;
}
