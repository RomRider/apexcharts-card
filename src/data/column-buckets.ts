import { ChartCardSeriesConfig, EntityCachePoints, StatisticValue } from '../types/types';
import { StatisticsPeriod } from '../types/types-config';
import { DEFAULT_STATISTICS_PERIOD } from '../card/const';
import { ChartBuckets } from './bucket-align';
import { addDuration, Duration, parseDuration, subtractDuration } from './duration';
import { periodStart } from './to-date';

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

// Where a statistic is drawn with `align: middle` (the default), in ms from the start of its period
const STATISTICS_MIDDLE: Record<StatisticsPeriod, number> = {
  '5minute': 150000, // 2min30s
  hour: 1800000, // 30min
  day: 43200000, // 12h
  week: 259200000, // 3.5d
  month: 1296000000, // 15d
};

/** Where a row of statistics is drawn, after its `align` */
export function drawnAt(row: Pick<StatisticValue, 'start' | 'end'>, period: StatisticsPeriod | undefined, align?: string): number {
  if (align === 'start') return row.start;
  if (align === 'end') return row.end;
  return row.start + STATISTICS_MIDDLE[period || DEFAULT_STATISTICS_PERIOD];
}

/**
 * Where the first and the last statistics of the window `from`..`to` are drawn, whether they have a value or not.
 * Their periods follow the calendar of Home Assistant, in its `timezone`, wherever the window starts and ends (#1355).
 */
export function statisticsEnds(
  from: number,
  to: number,
  period: StatisticsPeriod = DEFAULT_STATISTICS_PERIOD,
  align?: string,
  timezone?: string,
): [number, number] {
  const length = statisticsPeriodDuration(period);
  // Home Assistant gives the day, week or month already started at `from`, but not the hour nor the 5 minutes
  const first = length.calendar ? periodStart(from + 1, period, timezone) : addDuration(periodStart(from, period), length);
  const drawn = (start: number) => drawnAt({ start, end: addDuration(start, length, timezone) }, period, align);
  return [drawn(first), drawn(periodStart(to, period, timezone))];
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
 * Each series' buckets and where they are drawn, for where the chart starts and ends ([[groupedAxis]]); undefined
 * unless every series is grouped or from statistics. Group_by buckets are aligned after the padding, so `aligned` false
 * leaves their align out; statistics are already drawn where their `align` says, the first and the last at `ends`.
 */
export function chartBuckets(
  series: ChartCardSeriesConfig[],
  aligned: boolean,
  loaded = (serie: ChartCardSeriesConfig) => serie.statistics?.period,
  ends?: (serie: ChartCardSeriesConfig) => ChartBuckets['ends'],
): ChartBuckets[] | undefined {
  if (series.length === 0) return undefined;
  if (!series.every((serie) => serie.group_by.func !== 'raw' || serie.statistics)) return undefined;
  return series.map((serie) =>
    serie.group_by.func !== 'raw'
      ? { duration: parseDuration(serie.group_by.duration, 'group_by.duration'), align: aligned ? serie.group_by.align : undefined }
      : {
          duration: statisticsPeriodDuration(loaded(serie)),
          align: serie.statistics?.align || 'middle',
          ends: ends?.(serie),
          column: serie.type === 'column',
        },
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
