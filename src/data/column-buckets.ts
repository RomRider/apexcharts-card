import { ChartCardSeriesConfig, EntityCachePoints } from '../types/types';
import { GroupByAlign, StatisticsPeriod } from '../types/types-config';
import { DEFAULT_STATISTICS_PERIOD } from '../card/const';
import { Duration, parseDuration, subtractDuration } from './duration';

// Above this many buckets in the chart, the columns are thin anyway and padding would only cost time.
export const MAX_PADDED_BUCKETS = 10000;

const STATISTICS_PERIOD_DURATION: Record<StatisticsPeriod, string> = {
  '5minute': '5min',
  hour: '1h',
  day: '1d',
  week: '1w',
  month: '1month',
};

/** How long one statistics period lasts. */
export function statisticsPeriodDuration(period: StatisticsPeriod | undefined): Duration {
  return parseDuration(STATISTICS_PERIOD_DURATION[period || DEFAULT_STATISTICS_PERIOD], '');
}

/**
 * How long one bucket of a series lasts: its `group_by` duration, or else its statistics period (`loaded`: the one its
 * data came with). Undefined for raw data.
 */
export function columnBucketDuration(
  serie: ChartCardSeriesConfig,
  loaded: StatisticsPeriod | undefined = serie.statistics?.period,
): Duration | undefined {
  if (serie.group_by && serie.group_by.func !== 'raw') {
    return parseDuration(serie.group_by.duration, `series[${serie.index}].group_by.duration`);
  }
  if (serie.statistics) return statisticsPeriodDuration(loaded);
  return undefined;
}

/**
 * Each series' buckets and where they are drawn, for where the chart ends ([[groupedChartEnd]]); undefined unless
 * every series is grouped or from statistics. Group_by buckets are aligned after the padding, so `aligned` false leaves
 * their align out; statistics are already drawn where their `align` says.
 */
export function chartBuckets(
  series: ChartCardSeriesConfig[],
  aligned: boolean,
  loaded = (serie: ChartCardSeriesConfig) => serie.statistics?.period,
): { duration: Duration; align?: GroupByAlign }[] | undefined {
  if (series.length === 0) return undefined;
  if (!series.every((serie) => serie.group_by.func !== 'raw' || serie.statistics)) return undefined;
  return series.map((serie) =>
    serie.group_by.func !== 'raw'
      ? { duration: parseDuration(serie.group_by.duration, 'group_by.duration'), align: aligned ? serie.group_by.align : undefined }
      : { duration: statisticsPeriodDuration(loaded(serie)), align: serie.statistics?.align || 'middle' },
  );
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
  bucket: Duration,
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
