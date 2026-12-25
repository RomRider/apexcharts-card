// `cycle`: a series' period folded on one day, week, month or year. Its values are first grouped in buckets on the
// calendar (every hour, every day...), then those of the same slot of the cycle (every 14:00, every Monday...) are
// brought down to one.
import { moment } from '../card/const';
import { ChartCardCycleConfig, ChartCardSeriesExternalConfig, ChartCardStatisticsConfig, CycleLength, GroupByFunc, StatisticsPeriod } from '../types/types-config';
import { statisticsPeriodDuration } from './column-buckets';
import { parseDuration } from './duration';

type CycleFunc = NonNullable<ChartCardCycleConfig['func']>;

const MINUTE = 60 * 1000;
const DAY_MINUTES = 24 * 60;
// The slots without a group_by.duration
const SLOTS: Record<CycleLength, string> = { day: '1h', week: '1d', month: '1d', year: '1month' };
// What a bucket still filling up would distort: the energy of a day that isn't over is the lowest of all
const WHOLE_ONLY: CycleFunc[] = ['avg', 'median', 'min'];

export interface Cycle {
  length: CycleLength;
  func: CycleFunc;
  periods?: number;
  /** Whether the slot not over yet counts */
  current: boolean;
  /** How long a slot is: a month, a day or a part of the day in minutes. undefined: a duration that doesn't fit */
  slot: 'month' | 'day' | number | undefined;
}

export type CycleRows = NonNullable<ChartCardSeriesExternalConfig['rows']>;
// The rows each cycle can be split into: as long as it, or longer. A day of the week is a day
const ROWS: Record<CycleLength, CycleRows[]> = {
  day: ['weekday', 'day', 'week', 'month', 'year'],
  week: ['week', 'month', 'year'],
  month: ['month', 'year'],
  year: ['year'],
};

type CycleSerie = Pick<ChartCardSeriesExternalConfig, 'cycle' | 'rows' | 'group_by' | 'statistics' | 'entities'>;

/** The buckets on the calendar a group_by.duration makes: a month, a day or a part of it in minutes. undefined for others */
export function calendarSlot(duration: string, name: string): Cycle['slot'] {
  const { ms, calendar } = parseDuration(duration, `${name}.group_by.duration`);
  if (calendar?.unit === 'month') return calendar.count === 1 ? 'month' : undefined;
  const minutes = ms / MINUTE;
  if (minutes === DAY_MINUTES) return 'day';
  return Number.isInteger(minutes) && minutes > 0 && minutes < DAY_MINUTES && DAY_MINUTES % minutes === 0 ? minutes : undefined;
}

function slotOf(length: CycleLength, duration: string, name: string): Cycle['slot'] {
  const slot = calendarSlot(duration, name);
  const fits = slot === 'month' ? length === 'year' : slot === 'day' ? length !== 'day' : length === 'day' || length === 'week';
  return fits ? slot : undefined;
}

/** The cycle of a series, undefined without one. `name`: its place in the config, for the error of a wrong duration */
export function cycleOf(serie: CycleSerie, name = 'series'): Cycle | undefined {
  if (!serie.cycle) return undefined;
  const { length, func = 'avg', periods, include_current } = typeof serie.cycle === 'string' ? { length: serie.cycle } as ChartCardCycleConfig : serie.cycle;
  return {
    length,
    func,
    ...(periods === undefined ? {} : { periods }),
    current: include_current ?? !WHOLE_ONLY.includes(func),
    slot: slotOf(length, serie.group_by?.duration ?? SLOTS[length], name),
  };
}

/** Why the cycle of a series can't be drawn, `name` its place in the config */
export function cycleError(serie: CycleSerie, name: string): string | undefined {
  if (!serie.cycle) return serie.rows && `${name}.rows needs a cycle, whose slots are the columns`;
  if (serie.entities) return `${name}.cycle is not supported with entities`;
  let cycle: Cycle;
  try {
    cycle = cycleOf(serie, name) as Cycle;
  } catch (e) {
    return (e as Error).message;
  }
  const { length, periods, slot } = cycle;
  if (periods !== undefined && !(Number.isInteger(periods) && periods > 0)) return `${name}.cycle.periods: a whole number, 1 or more`;
  if (slot === undefined) {
    const fits = { day: 'a part of a day (1h, 15min...)', week: '1d or a part of a day (1h, 15min...)', month: '1d', year: '1month or 1d' };
    return `${name}.group_by.duration: ${serie.group_by?.duration} doesn't fit in cycle: ${length}, which takes ${fits[length]}`;
  }
  if (serie.rows && !ROWS[length].includes(serie.rows)) {
    const fits = ROWS[length].join(', ').replace(/, (\w+)$/, ' or $1');
    return `${name}.rows: ${serie.rows} doesn't fit cycle: ${length}, which takes ${fits}`;
  }
  const period = serie.statistics?.period;
  return tooLong(period, slot) ? `${name}.statistics.period: ${period} doesn't fit in the slots of cycle: ${length}` : undefined;
}

/** Whether a statistics period doesn't fit in the buckets of a slot */
export function tooLong(period: StatisticsPeriod | undefined, slot: NonNullable<Cycle['slot']>): boolean {
  return !!period && (period === 'week' || statisticsPeriodDuration(period).ms > slotMinutes(slot) * MINUTE);
}

function slotMinutes(slot: NonNullable<Cycle['slot']>): number {
  return slot === 'month' ? statisticsPeriodDuration('month').ms / MINUTE : slot === 'day' ? DAY_MINUTES : slot;
}

// The value of a bucket holding several statistics, after what they are
const STATISTICS_FUNC: Record<NonNullable<ChartCardStatisticsConfig['type']>, GroupByFunc> = {
  mean: 'avg',
  max: 'max',
  min: 'min',
  sum: 'last',
  state: 'last',
  change: 'sum',
};

function statisticsPeriodOf(slot: NonNullable<Cycle['slot']>): StatisticsPeriod {
  if (typeof slot === 'string') return slot;
  return slot < 60 ? '5minute' : 'hour';
}

/** Fills in the buckets of a series with a cycle, in the series itself: its slots, on its history or its statistics */
export function fillCycle(serie: ChartCardSeriesExternalConfig): void {
  const cycle = cycleOf(serie);
  if (!cycle?.slot) return;
  fillSlots(serie, cycle.slot, SLOTS[cycle.length], cycle.func === 'min' || cycle.func === 'max' ? cycle.func : 'time_avg');
}

/**
 * The same for buckets of `slot`, whose duration is `duration` unless set: the function of a history is `historyFunc`
 * unless set, that of statistics after what they are
 */
export function fillSlots(serie: ChartCardSeriesExternalConfig, slot: NonNullable<Cycle['slot']>, duration: string, historyFunc: GroupByFunc): void {
  const { statistics, group_by: groupBy } = serie;
  const func = statistics ? STATISTICS_FUNC[statistics.type ?? 'mean'] : historyFunc;
  serie.group_by = {
    // No row: nothing happened, or Home Assistant didn't compute it yet. Not the value of the slot before
    ...(statistics ? { fill: 'null' } : {}),
    ...groupBy,
    duration: groupBy?.duration ?? duration,
    func: groupBy?.func && groupBy.func !== 'raw' ? groupBy.func : func,
  };
  if (statistics) serie.statistics = { ...statistics, period: statistics.period ?? statisticsPeriodOf(slot) };
}

const inZone = (ts: number, timezone?: string) => (timezone ? moment.tz(ts, timezone) : moment(ts));

/**
 * Where the buckets of a cycle start over `from`..`to`, on the calendar of `timezone`: the whole ones from the first,
 * and the one `to` is in. With one more before them, for the state the first starts with, and the start of the next.
 */
export function cycleStarts(from: number, to: number, slot: NonNullable<Cycle['slot']>, timezone?: string): number[] {
  const starts: number[] = [];
  const unit = slot === 'month' ? 'month' : 'day';
  // startOf after each step: where the clock changes at midnight, a day starts at 1:00, and those after it don't
  const day = inZone(from, timezone).startOf(unit).subtract(1, unit).startOf(unit);
  while (!starts.length || starts[starts.length - 1] < to) {
    const next = day.clone().add(1, unit).startOf(unit);
    if (typeof slot === 'string') starts.push(day.valueOf());
    // Up to an hour, one after the other: the day the clock goes back has one more. Longer, at the same time every day
    else if (slot <= 60) for (let ts = day.valueOf(); ts < next.valueOf(); ts += slot * MINUTE) starts.push(ts);
    else for (let at = 0; at < DAY_MINUTES; at += slot) starts.push(day.clone().hour(Math.floor(at / 60)).minute(at % 60).valueOf());
    day.add(1, unit).startOf(unit);
  }
  const first = starts.findIndex((ts) => ts >= from);
  const last = starts.findIndex((ts) => ts >= to);
  return starts.slice(first - 1, last + 1);
}

// Where a cycle starts, the one holding `ts`
function lengthStart(ts: number, length: CycleLength, timezone: string | undefined, weekStart: number) {
  const time = inZone(ts, timezone);
  if (length !== 'week') return time.startOf(length);
  return time.startOf('day').subtract((time.day() - weekStart + 7) % 7, 'day').startOf('day');
}

const LEAP_YEAR = 366;
// 29 February among the days of a year, in its slots
const LEAP_DAY = 59;

/** How many slots a cycle has */
export function slotCount({ length, slot }: Cycle): number {
  if (length === 'month') return 31;
  if (length === 'year') return slot === 'month' ? 12 : LEAP_YEAR;
  return (length === 'week' ? 7 : 1) * (typeof slot === 'number' ? DAY_MINUTES / slot : 1);
}

// The slot of a cycle a bucket goes to. A year of days has a 29 February
function slotAt(ts: number, { length, slot }: Cycle, timezone: string | undefined, weekStart: number): number {
  const time = inZone(ts, timezone);
  if (length === 'month') return time.date() - 1;
  if (length === 'year') return slot === 'month' ? time.month() : (Date.UTC(2024, time.month(), time.date()) - Date.UTC(2024, 0, 1)) / (DAY_MINUTES * MINUTE);
  const part = typeof slot === 'number' ? Math.floor((time.hour() * 60 + time.minute()) / slot) : 0;
  if (length === 'day') return part;
  return ((time.day() - weekStart + 7) % 7) * (typeof slot === 'number' ? DAY_MINUTES / slot : 1) + part;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const FUNCS: Record<CycleFunc, (values: number[]) => number> = {
  avg: (values) => sum(values) / values.length,
  median: (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  },
  min: (values) => values.reduce((a, b) => Math.min(a, b)),
  max: (values) => values.reduce((a, b) => Math.max(a, b)),
  sum,
  last: (values) => values[values.length - 1],
};

/**
 * The value of each slot of a cycle, from its buckets in order; null without any. `until`: now, or the end of a window
 * that is over. A bucket that ends later isn't whole: it counts if the cycle says so, or if its slot has no other.
 * `weekStart`: the first day of the week, 0 for Sunday.
 */
export function foldCycle(
  buckets: { start: number; end: number; value: number | null }[],
  cycle: Cycle,
  until: number,
  timezone: string | undefined,
  weekStart: number,
): (number | null)[] {
  const slots = Array.from({ length: slotCount(cycle) }, (): { value: number; whole: boolean }[] => []);
  const from = countedFrom(cycle, until, timezone, weekStart);
  buckets.forEach(({ start, end, value }) => {
    if (value === null || start < from) return;
    slots[slotAt(start, cycle, timezone, weekStart)].push({ value, whole: end <= until });
  });
  return slots.map((values) => {
    const whole = values.filter((value) => value.whole);
    const counted = cycle.current || !whole.length ? values : whole;
    return counted.length ? FUNCS[cycle.func](counted.map(({ value }) => value)) : null;
  });
}

// Where the last `periods` of a cycle start, back from `until`
function countedFrom({ length, periods }: Cycle, until: number, timezone: string | undefined, weekStart: number): number {
  if (periods === undefined) return -Infinity;
  // Right at the end of a cycle, the one that is over
  const last = lengthStart(until - 1, length, timezone, weekStart);
  return last.subtract(periods - 1, length).startOf('day').valueOf();
}

/**
 * The rows of a series with `rows`, in order: the day, week, month or year each starts, or for `weekday` the days from
 * the first of the week, 0 to 6; and the values of its slots (see foldCycle). `starts`: of all the buckets of the window,
 * each day, week, month or year of which has a row, also without data. The first only if it is whole when the window
 * starts (`windowStart`) during a day: one on the calendar, a month in rows of weeks, shows all its days.
 */
export function foldRows(
  buckets: Parameters<typeof foldCycle>[0],
  starts: number[],
  cycle: Cycle,
  rows: CycleRows,
  windowStart: number,
  until: number,
  timezone: string | undefined,
  weekStart: number,
): { start: number; values: (number | null)[] }[] {
  const rowOf = (ts: number) =>
    rows === 'weekday' ? (inZone(ts, timezone).day() - weekStart + 7) % 7 : lengthStart(ts, rows, timezone, weekStart).valueOf();
  const from = countedFrom(cycle, until, timezone, weekStart);
  const all = rows === 'weekday' ? [0, 1, 2, 3, 4, 5, 6] : starts.filter((ts) => ts >= from).map(rowOf);
  const own = new Map(all.map((row): [number, typeof buckets] => [row, []]));
  const rolling = inZone(windowStart, timezone).startOf('day').valueOf() !== windowStart;
  if (rows !== 'weekday' && rolling && own.size > 1 && all[0] < windowStart) own.delete(all[0]);
  buckets.forEach((bucket) => own.get(rowOf(bucket.start))?.push(bucket));
  return [...own].map(([start, group]) => ({ start, values: foldCycle(group, cycle, until, timezone, weekStart) }));
}

/** The names of the rows of foldRows: with their year when two would have the same */
export function rowLabels(rows: CycleRows, starts: number[], format: CycleFormat, timezone: string | undefined): string[] {
  if (rows === 'weekday') return cycleLabels({ length: 'week', func: 'avg', current: false, slot: 'day' }, format);
  const names = (options: Intl.DateTimeFormatOptions) => {
    const intl = new Intl.DateTimeFormat(format.lang, { ...options, calendar: 'gregory', timeZone: timezone });
    return starts.map((start) => intl.format(start));
  };
  if (rows === 'year') return names({ year: 'numeric' });
  const options: Intl.DateTimeFormatOptions = { month: 'short', ...(rows === 'month' ? {} : { day: 'numeric' }) };
  const short = names(options);
  return new Set(short).size < short.length ? names({ ...options, year: 'numeric' }) : short;
}

/** The name of 29 February in the slots of a year of days, undefined in others */
export function leapDay(slots: [string, unknown][] | undefined): string | undefined {
  return slots?.length === LEAP_YEAR ? slots[LEAP_DAY][0] : undefined;
}

/** How the card writes hours and days: its language, on 12 hours or 24, and the first day of the week, 0 for Sunday */
export interface CycleFormat {
  lang: string;
  hour12: boolean;
  weekStart: number;
}

/** The names of the slots of a cycle, in order */
export function cycleLabels(cycle: Cycle, { lang, hour12, weekStart }: CycleFormat): string[] {
  const { length, slot } = cycle;
  // On 2024: a leap year, whose 7 January is a Sunday
  const format = (options: Intl.DateTimeFormatOptions) => {
    // The slots are those of this calendar, whatever the language's own (Persian months in Farsi)
    const intl = new Intl.DateTimeFormat(lang, { ...options, calendar: 'gregory', timeZone: 'UTC' });
    return (month: number, day: number, minutes = 0) => intl.format(Date.UTC(2024, month, day, 0, minutes));
  };
  const count = slotCount(cycle);
  const list = (label: (index: number) => string) => Array.from({ length: count }, (_, index) => label(index));
  if (length === 'month') return list((index) => String(index + 1));
  if (length === 'year') {
    const name = format(slot === 'month' ? { month: 'short' } : { month: 'short', day: 'numeric' });
    return list((index) => (slot === 'month' ? name(index, 1) : name(0, index + 1)));
  }
  const day = format({ weekday: 'short' });
  if (typeof slot !== 'number') return list((index) => day(0, 7 + weekStart + index));
  const wholeHours = slot % 60 === 0;
  const time = format(hour12 ? { hour: 'numeric', ...(wholeHours ? {} : { minute: '2-digit' }), hour12: true } : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const perDay = DAY_MINUTES / slot;
  return list((index) => {
    const at = time(0, 7, (index % perDay) * slot);
    return length === 'day' ? at : `${day(0, 7 + weekStart + Math.floor(index / perDay))} ${at}`;
  });
}

/**
 * The names under the axis of a chart of a cycle, for each slot, '' where it has none: all of them, then fewer and
 * fewer. ApexCharts draws them all, slanted or on top of each other. Round hours; for the hours of a week and the days
 * of a year, their day and their month, where it starts.
 */
export function cycleTicks(cycle: Cycle, format: CycleFormat): string[][] {
  const { length, slot } = cycle;
  const names = (of: Cycle) => cycleLabels(of, format);
  const all = () => names(cycle);
  const every = (steps: number[]) => steps.map((step) => all().map((name, index) => (index % step ? '' : name)));
  if (length === 'month') return [1, 5, 10].map((step) => all().map((name, index) => (index && (index + 1) % step ? '' : name)));
  if (length === 'year') {
    if (slot === 'month') return every([1, 2, 3]);
    const months = names({ ...cycle, slot: 'month' });
    const starts = months.map((_, month) => slotAt(Date.UTC(2024, month, 1), cycle, 'UTC', 0));
    return [1, 3].map((step) => {
      const year = Array.from({ length: slotCount(cycle) }, () => '');
      months.forEach((name, month) => month % step || (year[starts[month]] = name));
      return year;
    });
  }
  if (typeof slot !== 'number') return every([1, 2]);
  if (length === 'day') return every([1, ...[30, 60, 120, 180, 240, 360, 720].filter((minutes) => minutes > slot && minutes % slot === 0).map((minutes) => minutes / slot)]);
  const perDay = DAY_MINUTES / slot;
  const days = names({ ...cycle, slot: 'day' });
  return [all(), all().map((_, index) => (index % perDay ? '' : days[index / perDay]))];
}

// shortcut: the width of a character of the axis' small text, not measured: a language of wide characters gets its names closer
const CHARACTER = 6;
const NAMES_GAP = 8;

/** The most names of `ticks` (see cycleTicks) that fit in a plot this wide: all of them while it isn't known */
export function fittingTicks(ticks: string[][], width: number): string[] {
  if (!width) return ticks[0];
  const fits = (names: string[]) => {
    const shown = names.flatMap((name, index) => (name ? [index] : []));
    const closest = Math.min(...shown.slice(1).map((index, i) => index - shown[i]));
    const widest = Math.max(...names.map((name) => name.length));
    return (closest * width) / names.length >= widest * CHARACTER + NAMES_GAP;
  };
  return ticks.find(fits) ?? ticks[ticks.length - 1];
}
