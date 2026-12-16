// Compare to date: a series whose buckets add up (a change by day, a sum by week...) shows a bucket still filling up
// now. Its compared period's bucket is then counted up to the same moment, not whole: today so far against
// yesterday until this time.
import { moment } from '../card/const';
import { ChartCardSeriesConfig, EntityCachePoints, StatisticValue } from '../types/types';
import { StatisticsPeriod } from '../types/types-config';

const ADDING_UP = ['sum', 'delta', 'diff', 'increase'];
const PERIOD_UNITS: Partial<Record<StatisticsPeriod, moment.unitOfTime.StartOf>> = {
  day: 'day',
  week: 'isoWeek',
  month: 'month',
};

/**
 * How a series counts its bucket up to a moment: from its points with a group_by that adds up, from hourly statistics
 * for a statistics change by day, week or month (`period`, the one loaded). Only when the chart shows now (`live`):
 * the last bucket of a past period is whole. undefined for any other, when the header shows the entity's raw state, and
 * for generated data, whose buckets are whole, future ones too
 */
export function toDateKind(
  serie: ChartCardSeriesConfig,
  period: StatisticsPeriod | undefined,
  live: boolean,
): 'group_by' | 'statistics' | undefined {
  if (!live || serie.show.in_header === 'raw' || serie.data_generator) return undefined;
  if (ADDING_UP.includes(serie.group_by.func)) return 'group_by';
  if (serie.statistics?.type === 'change' && period && PERIOD_UNITS[period]) return 'statistics';
  return undefined;
}

/**
 * Where the statistics period holding `at` starts, in Home Assistant's time zone. Right on its end: the one before.
 * Those of 5 minutes and an hour start on a multiple of them in UTC, the others at midnight
 */
export function periodStart(at: number, period: StatisticsPeriod, timezone?: string): number {
  const unit = PERIOD_UNITS[period];
  if (!unit) {
    const length = (period === '5minute' ? 5 : 60) * 60 * 1000;
    return Math.floor((at - 1) / length) * length;
  }
  const time = timezone ? moment.tz(at - 1, timezone) : moment(at - 1);
  return time.startOf(unit).valueOf();
}

/**
 * The change of hourly statistics up to `at`: the whole hours before it only, as Home Assistant's row of the period in
 * progress holds the hours it has compiled. null without any (the first hour of a period, which has no row yet)
 */
export function sumToDate(rows: StatisticValue[], at: number): number | null {
  let sum: number | null = null;
  rows.forEach(({ end, change }) => {
    if (change !== null && end <= at) sum = (sum ?? 0) + change;
  });
  return sum;
}

/** The points of a bucket from `start` to `at`; with `startWithLast`, led by the last state before the bucket */
export function pointsToDate(points: EntityCachePoints, start: number, at: number, startWithLast: boolean): EntityCachePoints {
  const inside = points.filter(([ts]) => ts >= start && ts <= at);
  if (!startWithLast) return inside;
  // Like the chart's buckets: only a bucket with points of its own starts with the state carried in
  const before = points.filter(([ts, value]) => ts < start && value !== null).pop();
  return before && inside.length && inside[0][0] !== start ? [[start, before[1]], ...inside] : inside;
}
