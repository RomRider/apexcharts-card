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
 * for a statistics change by day, week or month (`period`, the one loaded). undefined for any other, and when the header
 * shows the entity's raw state
 */
export function toDateKind(
  serie: ChartCardSeriesConfig,
  period: StatisticsPeriod | undefined,
): 'group_by' | 'statistics' | undefined {
  if (serie.show.in_header === 'raw') return undefined;
  if (ADDING_UP.includes(serie.group_by.func)) return 'group_by';
  if (serie.statistics?.type === 'change' && period && PERIOD_UNITS[period]) return 'statistics';
  return undefined;
}

/** Where the statistics period holding `at` starts, in Home Assistant's time zone. Right on its end: the one before */
export function periodStart(at: number, period: StatisticsPeriod, timezone?: string): number {
  const time = timezone ? moment.tz(at - 1, timezone) : moment(at - 1);
  return time.startOf(PERIOD_UNITS[period] ?? 'hour').valueOf();
}

/**
 * The change of hourly statistics up to `at`: the whole hours before it, and the share of the hour it falls in (the
 * change is taken as even over the hour). null without any change
 */
export function sumToDate(rows: StatisticValue[], at: number): number | null {
  let sum: number | null = null;
  rows.forEach(({ start, end, change }) => {
    if (change === null || start >= at) return;
    sum = (sum ?? 0) + (end <= at ? change : (change * (at - start)) / (end - start));
  });
  return sum;
}

/** The points of a bucket from `start` to `at`; with `startWithLast`, led by the last state before the bucket */
export function pointsToDate(points: EntityCachePoints, start: number, at: number, startWithLast: boolean): EntityCachePoints {
  const inside = points.filter(([ts]) => ts >= start && ts <= at);
  if (!startWithLast) return inside;
  const before = points.filter(([ts, value]) => ts < start && value !== null).pop();
  return before && inside[0]?.[0] !== start ? [[start, before[1]], ...inside] : inside;
}
