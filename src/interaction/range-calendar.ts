import { DEFAULT_GRAPH_SPAN, moment } from '../card/const';
import { parseDuration, parseOffset, subtractDuration } from '../data/duration';
import { spanDates } from '../data/span';
import { presetConfig, RangePreset, SAMPLINGS } from './range-selector';
import { isCategoryChart } from '../series/category';
import { ChartCardExternalConfig, StatisticsPeriod } from '../types/types-config';
import { log } from '../utils/utils';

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

// What the pop-up holds while it is open: its fields, the range picked in its list, and the sampling picked
export interface CalendarDraft {
  fields: CalendarFields;
  range?: string;
  sampling?: StatisticsPeriod;
}

// What Apply shows: a range of the list, or the period typed, with the sampling picked
export interface CalendarPick {
  range?: RangePreset;
  period?: CalendarPeriod;
  sampling?: StatisticsPeriod;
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

// Whole days follow the calendar: they are 23 or 25 hours long when the clock changes
function periodLength({ start, end }: CalendarPeriod, timezone?: string): string {
  const zoned = (ts: number) => (timezone ? moment.tz(ts, timezone) : moment(ts));
  const days = zoned(end).diff(zoned(start), 'days');
  return days > 0 && zoned(start).add(days, 'days').valueOf() === end ? `${days}d` : `${end - start}ms`;
}

/** The calendar preset showing a period: a window of its length, with the calendar's own config; arrows move by it */
export function calendarPreset(calendar: RangePreset, period: CalendarPeriod, timezone?: string): RangePreset {
  const graphSpan = periodLength(period, timezone);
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
export function syncedPeriod(
  window: { graph_span: string; end?: number } | undefined,
  timezone?: string,
): CalendarPeriod | undefined {
  if (window?.end === undefined) return undefined;
  return { start: subtractDuration(window.end, parseDuration(window.graph_span, 'graph_span'), 1, timezone), end: window.end };
}

/** The window a config shows at `now`, as the card computes it: for a range picked in the pop-up */
export function presetWindow(config: ChartCardExternalConfig, now: number, timezone?: string, weekStart?: number): CalendarPeriod {
  const { start, end } = spanDates(
    now,
    parseDuration(config.graph_span || DEFAULT_GRAPH_SPAN, 'graph_span'),
    config.span,
    config.span?.offset ? parseOffset(config.span.offset, 'span.offset') : undefined,
    timezone,
    weekStart,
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
  // The points of an xy chart keep their length
  if (config.chart_type === 'xy') return undefined;
  // A category chart's group_by covers the whole window: the sampling doesn't change it
  const groups = !isCategoryChart(config.chart_type);
  for (const serie of config.series) {
    if (serie.statistics) return serie.statistics.period ?? 'hour';
    const entry = serie.entities?.find((e) => e.statistics);
    if (entry) return entry.statistics?.period ?? 'hour';
    if (groups && serie.group_by?.func && serie.group_by.func !== 'raw') return serie.group_by.duration;
  }
  return undefined;
}

/**
 * What Apply would show for the pop-up's draft (neither range nor period: nothing to show), and the sampling choices
 * for it. `auto` is undefined when no series groups its data.
 */
export function calendarChoice(
  draft: CalendarDraft,
  calendar: RangePreset,
  raw: ChartCardExternalConfig,
  adapt: boolean,
  now: number,
  timezone?: string,
  weekStart?: number,
): CalendarPick & { auto?: string; options: ReturnType<typeof samplingOptions> } {
  const range = calendar.calendar?.ranges.find((r) => r.name === draft.range);
  const period = range ? undefined : calendarPeriod(draft.fields, timezone);
  const picked = range ?? (period ? calendarPreset(calendar, period, timezone) : undefined);
  let config: ChartCardExternalConfig | undefined;
  try {
    config = picked && presetConfig(raw, picked, adapt);
  } catch (e) {
    log(e);
  }
  const window = range && config ? presetWindow(config, now, timezone, weekStart) : period;
  const options = window ? samplingOptions(window.end - window.start) : [];
  return {
    range,
    period,
    sampling: options.some((o) => o.id === draft.sampling && !o.tooMany) ? draft.sampling : undefined,
    auto: config && autoSampling(config),
    options,
  };
}
