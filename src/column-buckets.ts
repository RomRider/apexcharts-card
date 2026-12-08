import { ChartCardSeriesConfig, EntityCachePoints } from './types';
import { StatisticsPeriod } from './types-config';
import { DEFAULT_STATISTICS_PERIOD } from './const';
import { GroupByDuration, parseGroupByDuration, subtractDuration } from './group-by-duration';

// Above this many buckets in the chart, the columns are thin anyway and padding would only cost time.
export const MAX_PADDED_BUCKETS = 10000;

const STATISTICS_PERIOD_DURATION: Record<StatisticsPeriod, string> = {
  '5minute': '5min',
  hour: '1h',
  day: '1d',
  week: '1w',
  month: '1month',
};

/**
 * How long one bucket of a series lasts: its `group_by` duration, or else its statistics period.
 * Undefined for raw data.
 */
export function columnBucketDuration(serie: ChartCardSeriesConfig): GroupByDuration | undefined {
  if (serie.group_by && serie.group_by.func !== 'raw') {
    return parseGroupByDuration(serie.group_by.duration, `series[${serie.index}].group_by.duration`);
  }
  if (serie.statistics) {
    return parseGroupByDuration(STATISTICS_PERIOD_DURATION[serie.statistics.period || DEFAULT_STATISTICS_PERIOD], '');
  }
  return undefined;
}

/**
 * Adds empty (`null`) buckets before the first bucket and after the last one, one `bucket` apart, over
 * every bucket that overlaps the chart: from the one running over `min` to the one starting at `max`, where
 * the card ends the chart when every series is grouped.
 *
 * ApexCharts sizes columns and the margin either side of the plot from the data, not from the chart's
 * x-axis: a single bucket (the first day of a month) was drawn several days wide, and a few buckets left
 * wide empty margins (#1130). With the whole chart covered, columns keep the same width all along the span.
 *
 * Calendar durations are counted in `timezone`, the browser's when undefined: the chart draws in the browser's
 * time zone, and the card has already moved the data there when Home Assistant's time zone is used.
 */
export function padColumnBuckets(
  data: EntityCachePoints,
  bucket: GroupByDuration,
  min: number,
  max: number,
  timezone?: string,
): EntityCachePoints {
  if (data.length === 0 || !(bucket.ms > 0) || !(max > min)) return data;
  if ((max - min) / bucket.ms > MAX_PADDED_BUCKETS) return data;

  const first = data[0][0];
  const before: EntityCachePoints = [];
  // x is the start of a bucket, prev the start of the one after it
  for (let i = 1, prev = first; ; i++) {
    const x = subtractDuration(first, bucket, i, timezone);
    if (!(prev > min)) break;
    before.push([x, null]);
    prev = x;
  }
  before.reverse();
  const last = data[data.length - 1][0];
  const after: EntityCachePoints = [];
  for (let i = 1; ; i++) {
    const x = subtractDuration(last, bucket, -i, timezone);
    if (x > max) break;
    after.push([x, null]);
  }
  if (before.length === 0 && after.length === 0) return data;
  return [...before, ...data, ...after];
}
