import { moment } from './const';
import { addDuration, Duration, subtractDuration } from './duration';
import { ChartCardSpanExtConfig } from './types-config';

/**
 * The time range the chart shows at `now`. Without `span`, it ends at `now`; with `span.start`, it starts at the
 * beginning of that unit; with `span.end`, it ends at the end of that unit. `graphSpan` and `offset` follow the
 * calendar when they are whole days, weeks, months or years (see Duration), counted in `timezone` (the browser's
 * when undefined): `graph_span: 1month` with `span: { end: month }` covers exactly the current month.
 *
 * The start is 1 ms after `end - graphSpan`, except with `span.start`.
 */
export function spanDates(
  now: number,
  graphSpan: Duration,
  span: ChartCardSpanExtConfig | undefined,
  offset: Duration | undefined,
  timezone?: string,
): { start: Date; end: Date } {
  const nowMoment = timezone ? moment.tz(now, timezone) : moment(now);
  let start: number;
  let end: number;
  if (span?.start) {
    start = nowMoment.startOf(span.start).valueOf();
    end = addDuration(start, graphSpan, timezone);
  } else {
    end = span?.end ? nowMoment.endOf(span.end).valueOf() + 1 : now;
    start = subtractDuration(end, graphSpan, 1, timezone) + 1;
  }
  if (offset) {
    start = addDuration(start, offset, timezone);
    end = addDuration(end, offset, timezone);
  }
  return { start: new Date(start), end: new Date(end) };
}
