import { DEFAULT_GRAPH_SPAN, moment } from '../card/const';
import { parseDuration, parseOffset } from '../data/duration';
import { spanDates } from '../data/span';
import { RangePreset, SAMPLINGS } from './range-selector';
import { ChartCardExternalConfig, StatisticsPeriod } from '../types/types-config';

// The fields of the calendar's pop-up: dates as YYYY-MM-DD, hours as HH:mm, empty for whole days
export interface CalendarFields {
  from: string;
  fromTime?: string;
  to: string;
  toTime?: string;
}

export interface CalendarPeriod {
  start: number;
  // Not part of the period
  end: number;
}

// The most buckets a sampling may draw over the period picked
const MAX_BUCKETS = 1000;

const at = (date: string, timezone?: string) =>
  timezone ? moment.tz(date, 'YYYY-MM-DD HH:mm', true, timezone) : moment(date, 'YYYY-MM-DD HH:mm', true);

/**
 * The period of the pop-up's fields: from the start of `from` (or its hour), to the end of `to` (or its hour), in the
 * card's time zone. Undefined while a date is missing or the end is not after the start.
 */
export function calendarPeriod(fields: CalendarFields, timezone?: string): CalendarPeriod | undefined {
  if (!fields.from || !fields.to) return undefined;
  const start = at(`${fields.from} ${fields.fromTime || '00:00'}`, timezone);
  const end = fields.toTime ? at(`${fields.to} ${fields.toTime}`, timezone) : at(`${fields.to} 00:00`, timezone).add(1, 'day');
  if (!start.isValid() || !end.isValid() || end.valueOf() <= start.valueOf()) return undefined;
  return { start: start.valueOf(), end: end.valueOf() };
}

/** The pop-up's fields for a period: whole days leave the hours empty */
export function calendarFields(period: CalendarPeriod, timezone?: string): Required<CalendarFields> {
  const zoned = (ts: number) => (timezone ? moment.tz(ts, timezone) : moment(ts));
  const start = zoned(period.start);
  const end = zoned(period.end);
  const midnight = (m: moment.Moment) => m.valueOf() === m.clone().startOf('day').valueOf();
  if (midnight(start) && midnight(end)) {
    return { from: start.format('YYYY-MM-DD'), fromTime: '', to: end.subtract(1, 'day').format('YYYY-MM-DD'), toTime: '' };
  }
  return {
    from: start.format('YYYY-MM-DD'),
    fromTime: start.format('HH:mm'),
    to: end.format('YYYY-MM-DD'),
    toTime: end.format('HH:mm'),
  };
}

/** The calendar preset showing a period: a window of its length, with the calendar's own config; arrows move by it */
export function calendarPreset(calendar: RangePreset, period: CalendarPeriod): RangePreset {
  const graphSpan = `${period.end - period.start}ms`;
  return {
    name: calendar.name,
    label: calendar.label,
    config: calendar.config,
    skip: calendar.skip,
    builtIn: { label: calendar.label, graph_span: graphSpan },
    step: parseDuration(graphSpan, 'calendar'),
  };
}

/** The period picked in the calendar of another card of the sync group, from the end and length it sends */
export function syncedPeriod(window: { graph_span: string; end?: number } | undefined): CalendarPeriod | undefined {
  if (window?.end === undefined) return undefined;
  return { start: window.end - parseDuration(window.graph_span, 'graph_span').ms, end: window.end };
}

/** The window a config shows at `now`, as the card computes it: for a range picked in the pop-up */
export function presetWindow(config: ChartCardExternalConfig, now: number, timezone?: string): CalendarPeriod {
  const { start, end } = spanDates(
    now,
    parseDuration(config.graph_span || DEFAULT_GRAPH_SPAN, 'graph_span'),
    config.span,
    config.span?.offset ? parseOffset(config.span.offset, 'span.offset') : undefined,
    timezone,
  );
  return { start: start.getTime(), end: end.getTime() };
}

/** The sampling choices, those that would draw too many buckets over a period of that length disabled */
export function samplingOptions(periodMs: number): { id: StatisticsPeriod; tooMany: boolean }[] {
  return (Object.keys(SAMPLINGS) as StatisticsPeriod[]).map((id) => ({
    id,
    tooMany: periodMs / parseDuration(SAMPLINGS[id], 'sampling').ms > MAX_BUCKETS,
  }));
}

/** What "Auto" samples by: the bucket of the first series that groups its data in that config */
export function autoSampling(config: ChartCardExternalConfig): string | undefined {
  for (const serie of config.series) {
    if (serie.statistics) return serie.statistics.period ?? 'hour';
    if (serie.group_by?.func && serie.group_by.func !== 'raw') return serie.group_by.duration;
  }
  return undefined;
}
