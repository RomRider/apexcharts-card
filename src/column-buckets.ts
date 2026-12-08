import { ChartCardSeriesConfig, EntityCachePoints } from './types';
import { StatisticsPeriod } from './types-config';
import { DEFAULT_STATISTICS_PERIOD } from './const';
import { validateInterval } from './utils';

// Above this many buckets in the chart, the columns are thin anyway and padding would only cost time.
export const MAX_PADDED_BUCKETS = 10000;

const MINUTE = 60 * 1000;
const STATISTICS_PERIOD_MS: Partial<Record<StatisticsPeriod, number>> = {
  '5minute': 5 * MINUTE,
  hour: 60 * MINUTE,
  day: 24 * 60 * MINUTE,
  week: 7 * 24 * 60 * MINUTE,
};

/**
 * How long one bucket of a series lasts, in ms: its `group_by` duration, or else its statistics period.
 * Undefined for raw data and for monthly statistics, whose buckets have no fixed length.
 */
export function columnBucketMs(serie: ChartCardSeriesConfig): number | undefined {
  if (serie.group_by && serie.group_by.func !== 'raw') {
    return validateInterval(serie.group_by.duration, `series[${serie.index}].group_by.duration`);
  }
  if (serie.statistics) {
    return STATISTICS_PERIOD_MS[serie.statistics.period || DEFAULT_STATISTICS_PERIOD];
  }
  return undefined;
}

/**
 * Adds empty (`null`) buckets before the first bucket and after the last one, one `bucketMs` apart, over
 * every bucket that overlaps the chart: from the one running over `min` to the one starting at `max`, where
 * the card ends the chart when every series is grouped.
 *
 * ApexCharts sizes columns and the margin either side of the plot from the data, not from the chart's
 * x-axis: a single bucket (the first day of a month) was drawn several days wide, and a few buckets left
 * wide empty margins (#1130). With the whole chart covered, columns keep the same width all along the span.
 */
export function padColumnBuckets(
  data: EntityCachePoints,
  bucketMs: number,
  min: number,
  max: number,
): EntityCachePoints {
  if (data.length === 0 || !(bucketMs > 0) || !(max > min)) return data;
  if ((max - min) / bucketMs > MAX_PADDED_BUCKETS) return data;

  const before: EntityCachePoints = [];
  for (let x = data[0][0] - bucketMs; x + bucketMs > min; x -= bucketMs) {
    before.push([x, null]);
  }
  before.reverse();
  const after: EntityCachePoints = [];
  for (let x = data[data.length - 1][0] + bucketMs; x <= max; x += bucketMs) {
    after.push([x, null]);
  }
  if (before.length === 0 && after.length === 0) return data;
  return [...before, ...data, ...after];
}
