import { moment } from '../card/const';
import { addDuration, Duration, subtractDuration } from './duration';
import { ChartCardSpanExtConfig, ChartCardStartEnd } from '../types/types-config';

function startOf(now: moment.Moment, unit: ChartCardStartEnd, weekStart: number): moment.Moment {
  if (unit !== 'week') return now.clone().startOf(unit);
  return now.clone().subtract((now.day() - weekStart + 7) % 7, 'days').startOf('day');
}

// The first moment after the unit
function endOf(now: moment.Moment, unit: ChartCardStartEnd, weekStart: number): number {
  if (unit !== 'week') return now.clone().endOf(unit).valueOf() + 1;
  return startOf(now, unit, weekStart).add(7, 'days').startOf('day').valueOf();
}

/**
 * The time range the chart shows at `now`. Without `span`, it ends at `now`; with `span.start`, it starts at the
 * beginning of that unit; with `span.end`, it ends at the end of that unit. `graphSpan` and `offset` follow the
 * calendar when they are whole days, weeks, months or years (see Duration), counted in `timezone` (the browser's
 * when undefined): `graph_span: 1month` with `span: { end: month }` covers exactly the current month.
 * `weekStart`: the day a `week` starts on, 0 for Sunday (see firstWeekday). `isoWeek` always starts on Monday.
 */
export function spanDates(
  now: number,
  graphSpan: Duration,
  span: ChartCardSpanExtConfig | undefined,
  offset: Duration | undefined,
  timezone?: string,
  weekStart = 1,
): { start: Date; end: Date } {
  const nowMoment = timezone ? moment.tz(now, timezone) : moment(now);
  let start: number;
  let end: number;
  if (span?.start) {
    start = startOf(nowMoment, span.start, weekStart).valueOf();
    end = addDuration(start, graphSpan, timezone);
  } else {
    end = span?.end ? endOf(nowMoment, span.end, weekStart) : now;
    start = subtractDuration(end, graphSpan, 1, timezone);
  }
  if (offset) {
    start = addDuration(start, offset, timezone);
    end = addDuration(end, offset, timezone);
  }
  return { start: new Date(start), end: new Date(end) };
}
