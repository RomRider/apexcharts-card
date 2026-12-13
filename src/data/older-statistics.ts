import { ChartCardSeriesConfig, EntityCachePoints, StatisticValue } from '../types/types';
import { GroupByFunc } from '../types/types-config';
import { parseDuration } from './duration';

const HOUR = 60 * 60 * 1000;

/**
 * Whether Home Assistant's hourly statistics can stand in for the history of a series where it is purged (after
 * `purge_keep_days`): the entity has some, for its state only, and the series' group_by can be read from them. Not a
 * `sum`, which adds up every state, nor the change over less than the hour it is known for.
 */
export function canReadOlder(config: ChartCardSeriesConfig, attributes: Record<string, unknown> | undefined): boolean {
  if (config.statistics || config.attribute || !attributes?.state_class) return false;
  const { func, duration } = config.group_by;
  if (func === 'sum') return false;
  return !['delta', 'diff', 'increase'].includes(func) || parseDuration(duration, 'group_by.duration').ms >= HOUR;
}

/**
 * The hourly statistics as the points of a history, up to where it starts (`before`). `increasing`: a meter that only
 * goes down when it resets (`state_class: total_increasing`).
 */
export function olderPoints(
  rows: StatisticValue[],
  func: GroupByFunc,
  before: number,
  increasing: boolean,
): EntityCachePoints {
  const points: EntityCachePoints = [];
  rows.forEach((row, i) => {
    let previous: StatisticValue | undefined = rows[i - 1];
    if (previous && previous.end < row.start) {
      points.push([previous.end, null]);
      previous = undefined;
    }
    // A meter has no mean, but its reading at the end of the hour. The one at the start gives the change of the hour.
    if ((row.mean ?? null) === null) {
      const start = previous?.state ?? null;
      if (start !== null && row.state !== null) {
        const reset =
          (row.last_reset ?? null) !== (previous?.last_reset ?? null) || (increasing && row.state < 0.9 * start);
        points.push([row.start, reset ? 0 : start]);
      }
      points.push([row.end - 1, row.state ?? null]);
    } else if (func === 'raw') {
      points.push([(row.start + row.end) / 2, row.mean]);
    } else {
      // Grouped, an hour counts from its start, as a state does
      const values = func === 'min' ? [row.min] : func === 'max' ? [row.max] : func === 'delta' ? [row.min, row.max] : [row.mean];
      values.forEach((value) => points.push([row.start, value]));
    }
  });
  // Hours missing before the history, other than the one it starts in
  const end = rows[rows.length - 1]?.end;
  if (before !== Infinity && end < Math.floor(before / HOUR) * HOUR) points.push([end, null]);
  return points.filter(([ts]) => ts < before);
}

/** The hours to ask for: from the one before `start`, for the reading of a meter at the start, to the one `end` is in */
export function olderWindow(start: number, end: number): [number, number] {
  return [(Math.floor(start / HOUR) - 1) * HOUR, Math.ceil(end / HOUR) * HOUR];
}
