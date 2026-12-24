import { describe, expect, it } from 'vitest';
import { createCheckers } from 'ts-interface-checker';
import exportedTypeSuite from '../types/types-config-ti';
import { moment } from '../card/const';
import { ChartCardSeriesConfig } from '../types/types';
import { Cycle, CycleRows, cycleError, cycleLabels, cycleOf, cycleStarts, cycleTicks, fillCycle, fittingTicks, foldCycle, foldRows, rowLabels } from './cycle';

const TZ = 'Europe/Paris';
const at = (date: string, tz = TZ) => moment.tz(date, tz).valueOf();
const serie = (extra: object) => ({ entity: 'sensor.a', ...extra }) as unknown as ChartCardSeriesConfig;
const cycle = (config: unknown, duration?: string) => cycleOf(serie({ cycle: config, group_by: { duration } })) as Cycle;

describe('the cycle option', () => {
  const check = createCheckers(exportedTypeSuite).ChartCardExternalConfig;
  const card = (value: unknown) => ({ type: 'custom:apexcharts-card', chart_type: 'bar', series: [{ entity: 'sensor.a', cycle: value }] });

  it('is a length, or an object with one', () => {
    for (const value of ['day', 'week', 'month', 'year', { length: 'day' }, { length: 'week', func: 'max', periods: 2, include_current: true }]) {
      expect(() => check.strictCheck(card(value))).not.toThrow();
    }
    for (const value of ['hour', {}, { func: 'avg' }, { length: 'day', func: 'diff' }, { length: 'day', period: 1 }]) {
      expect(() => check.strictCheck(card(value))).toThrow();
    }
    expect(() => check.strictCheck(card('daily'))).toThrow('"day", "week", "month", "year"');
  });

  it('has slots of an hour, a day or a month by default, the average of their values', () => {
    expect(cycle('day')).toEqual({ length: 'day', func: 'avg', slot: 60, current: false });
    expect(cycle('week')).toMatchObject({ slot: 'day' });
    expect(cycle('month')).toMatchObject({ slot: 'day' });
    expect(cycle('year')).toMatchObject({ slot: 'month' });
    expect(cycleOf(serie({}))).toBeUndefined();
  });

  it('takes its slots from group_by.duration', () => {
    expect(cycle('day', '15min').slot).toBe(15);
    expect(cycle('week', '1h').slot).toBe(60);
    expect(cycle('week', '24h').slot).toBe('day');
    expect(cycle('year', '1d').slot).toBe('day');
  });

  it('leaves the slot not over yet out of what it would distort, unless include_current says', () => {
    const current = (func: string, include_current?: boolean) => cycle({ length: 'day', func, include_current }).current;
    expect(['avg', 'median', 'min'].map((func) => current(func))).toEqual([false, false, false]);
    expect(['max', 'sum', 'last'].map((func) => current(func))).toEqual([true, true, true]);
    expect([current('avg', true), current('max', false)]).toEqual([true, false]);
  });
});

describe('cycleError', () => {
  const error = (extra: object) => cycleError(serie(extra), 'series[0]');

  it('accepts the durations that fit in the cycle', () => {
    for (const [length, duration] of [['day', '5min'], ['day', '6h'], ['week', '1d'], ['week', '30min'], ['month', '1d'], ['year', '1month'], ['year', '1d']]) {
      expect(error({ cycle: length, group_by: { duration } })).toBeUndefined();
    }
    expect(error({})).toBeUndefined();
  });

  it('names the ones that do not', () => {
    const cases = [['day', '1d'], ['day', '7min'], ['day', '5h'], ['week', '2d'], ['week', '1w'], ['month', '1h'], ['month', '1month'], ['year', '1w'], ['year', '3month']];
    for (const [length, duration] of cases) {
      expect(error({ cycle: length, group_by: { duration } })).toMatch(`series[0].group_by.duration: ${duration} doesn't fit in cycle: ${length}`);
    }
    expect(error({ cycle: 'day', group_by: { duration: 'often' } })).toMatch('series[0].group_by.duration');
  });

  it('names a statistics.period longer than the slots, or of a week, which starts in a month or another', () => {
    expect(error({ cycle: 'day', statistics: { period: 'day' } })).toMatch("series[0].statistics.period: day doesn't fit in the slots of cycle: day");
    expect(error({ cycle: 'year', statistics: { period: 'week' } })).toMatch('series[0].statistics.period: week');
    expect(error({ cycle: 'week', statistics: { period: 'hour' } })).toBeUndefined();
    expect(error({ cycle: 'year', statistics: { period: 'month' } })).toBeUndefined();
  });

  it('needs whole periods, one or more', () => {
    for (const periods of [0, -1, 1.5]) expect(error({ cycle: { length: 'day', periods } })).toMatch('series[0].cycle.periods');
    expect(error({ cycle: { length: 'day', periods: 1 } })).toBeUndefined();
  });

  it('is not for a series with entities', () => {
    expect(error({ cycle: 'day', entities: [{}] })).toMatch('series[0].cycle is not supported with entities');
  });
});

describe('fillCycle, the group_by and the statistics of a series with a cycle', () => {
  const filled = (extra: object) => {
    const own = serie(extra);
    fillCycle(own);
    return { group_by: own.group_by, period: own.statistics?.period };
  };

  it('groups the history in slots: its average over time, or the extreme the cycle keeps', () => {
    expect(filled({ cycle: 'day' }).group_by).toEqual({ duration: '1h', func: 'time_avg' });
    expect(filled({ cycle: { length: 'week', func: 'max' } }).group_by).toEqual({ duration: '1d', func: 'max' });
    expect(filled({ cycle: { length: 'week', func: 'min' } }).group_by.func).toBe('min');
    expect(filled({ cycle: 'week', group_by: { func: 'raw' } }).group_by.func).toBe('time_avg');
    expect(filled({ cycle: 'week', group_by: { func: 'increase', fill: 'zero' } }).group_by).toEqual({ duration: '1d', func: 'increase', fill: 'zero' });
  });

  it('reads the statistics of the slots, a missing one left empty', () => {
    expect(filled({ cycle: 'week', statistics: { type: 'change' } })).toEqual({ group_by: { duration: '1d', func: 'sum', fill: 'null' }, period: 'day' });
    expect(filled({ cycle: 'day', statistics: {} })).toMatchObject({ group_by: { func: 'avg' }, period: 'hour' });
    expect(filled({ cycle: 'day', statistics: {}, group_by: { duration: '15min' } }).period).toBe('5minute');
    expect(filled({ cycle: 'year', statistics: { type: 'max' } })).toMatchObject({ group_by: { func: 'max' }, period: 'month' });
    expect(filled({ cycle: 'week', statistics: { type: 'state', period: 'hour' } })).toMatchObject({ group_by: { func: 'last' }, period: 'hour' });
  });

  it('leaves a series without a cycle alone', () => {
    expect(filled({ statistics: {} })).toEqual({ group_by: undefined, period: undefined });
  });
});

describe('cycleStarts, the buckets of a cycle on the calendar', () => {
  const dates = (from: string, to: string, slot: NonNullable<Cycle['slot']>, tz = TZ) =>
    cycleStarts(at(from, tz), at(to, tz), slot, tz).map((ts) => moment.tz(ts, tz).format('MM-DD HH:mm'));

  it('starts at the first whole one, after the one before it, and ends with the one after the window', () => {
    expect(dates('2026-06-10 09:20', '2026-06-10 12:10', 60)).toEqual(['06-10 09:00', '06-10 10:00', '06-10 11:00', '06-10 12:00', '06-10 13:00']);
    expect(dates('2026-06-10 09:20', '2026-06-13 08:00', 'day')).toEqual(['06-10 00:00', '06-11 00:00', '06-12 00:00', '06-13 00:00', '06-14 00:00']);
    expect(dates('2025-12-24 09:20', '2026-02-10 00:00', 'month')).toEqual(['12-01 00:00', '01-01 00:00', '02-01 00:00', '03-01 00:00']);
  });

  it('takes a window that starts and ends on a slot whole', () => {
    expect(dates('2026-06-10', '2026-06-12', 'day')).toEqual(['06-09 00:00', '06-10 00:00', '06-11 00:00', '06-12 00:00']);
  });

  it('has none in a window without a whole one', () => {
    expect(cycleStarts(at('2026-06-10 09:20'), at('2026-06-10 09:40'), 60, TZ).length).toBeLessThan(3);
  });

  it('keeps the hours of the clock on the days the clock changes', () => {
    // 23 hours on 29 March 2026, 25 on 25 October
    expect(dates('2026-03-29', '2026-03-30', 60).slice(1, -1)).toHaveLength(23);
    expect(dates('2026-10-25', '2026-10-26', 60).slice(1, -1)).toHaveLength(25);
    expect(dates('2026-03-29', '2026-03-30', 360)).toEqual(['03-28 18:00', '03-29 00:00', '03-29 06:00', '03-29 12:00', '03-29 18:00', '03-30 00:00']);
    expect(dates('2026-10-25', '2026-10-26', 'day')).toEqual(['10-24 00:00', '10-25 00:00', '10-26 00:00']);
  });

  it('starts the days after one without a midnight at midnight again', () => {
    // In Chile, 6 September 2026 starts at 1:00
    const days = ['09-04 00:00', '09-05 00:00', '09-06 01:00', '09-07 00:00', '09-08 00:00'];
    expect(dates('2026-09-05', '2026-09-08', 'day', 'America/Santiago')).toEqual(days);
    expect(dates('2026-09-06 01:00', '2026-09-08', 'day', 'America/Santiago')).toEqual(days.slice(1));
  });
});

describe('foldCycle', () => {
  const HOUR = 3600000;
  // Buckets one after the other: `[start, value]`, the last one until `end`
  const buckets = (end: string, ...points: [string, number | null][]) =>
    points.map(([start, value], i) => ({ start: at(start), end: at(points[i + 1]?.[0] ?? end), value }));
  const week = (config: unknown = 'week') => cycle(config);
  // Two weeks of days from Monday 1 June 2026
  const days = (values: (number | null)[]) =>
    values.map((value, i) => ({ start: at(`2026-06-${String(i + 1).padStart(2, '0')}`), end: at(`2026-06-${String(i + 2).padStart(2, '0')}`), value }));
  const two = days([1, 2, 3, 4, 5, 6, 7, 3, 4, 5, 6, 7, 8, 9]);
  const over = at('2026-06-15');

  it('averages the values of each slot, from the first day of the week', () => {
    expect(foldCycle(two, week(), over, TZ, 1)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(foldCycle(two, week(), over, TZ, 0)).toEqual([8, 2, 3, 4, 5, 6, 7]);
  });

  it('keeps the function asked for', () => {
    const first = (func: string) => foldCycle(days([1, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 8]), week({ length: 'week', func }), at('2026-06-16'), TZ, 1)[0];
    expect(['avg', 'median', 'min', 'max', 'sum', 'last'].map(first)).toEqual([4, 3, 1, 8, 12, 8]);
  });

  it('skips the empty values, and leaves a slot without any empty', () => {
    expect(foldCycle(days([1, null, 3, null, 5, 6, 7, 3, 4]), week(), over, TZ, 1)).toEqual([2, 4, 3, null, 5, 6, 7]);
    expect(foldCycle([], week(), over, TZ, 1)).toEqual(Array(7).fill(null));
  });

  it('leaves the day not over yet out of the average, but where it is alone', () => {
    // Monday 15 June at 9:00, 1 so far
    const now = at('2026-06-15 09:00');
    const values = days([...two.map(({ value }) => value), 1]);
    expect(foldCycle(values, week(), now, TZ, 1)[0]).toBe(2);
    expect(foldCycle(values, week({ length: 'week', include_current: true }), now, TZ, 1)[0]).toBeCloseTo(5 / 3);
    expect(foldCycle(values, week({ length: 'week', func: 'sum' }), now, TZ, 1)[0]).toBe(5);
    expect(foldCycle(values.slice(-1), week(), now, TZ, 1)[0]).toBe(1);
  });

  it('counts the last periods only, the one not over yet the first of them', () => {
    const now = at('2026-06-15 09:00');
    const values = days([...two.map(({ value }) => value), 1]);
    expect(foldCycle(values, week({ length: 'week', periods: 1 }), now, TZ, 1)).toEqual([1, null, null, null, null, null, null]);
    expect(foldCycle(values, week({ length: 'week', periods: 2 }), now, TZ, 1)).toEqual([3, 4, 5, 6, 7, 8, 9]);
    // A window over: its last week, not the one that starts at its end
    expect(foldCycle(two, week({ length: 'week', periods: 1 }), over, TZ, 1)).toEqual([3, 4, 5, 6, 7, 8, 9]);
  });

  it('counts the last days from their start, also after one without a midnight', () => {
    const tz = 'America/Santiago';
    // 6 September 2026 starts at 1:00 there
    const starts = ['2026-09-04', '2026-09-05', '2026-09-06 01:00', '2026-09-07', '2026-09-08'].map((date) => at(date, tz));
    const values = starts.slice(0, -1).map((start, i) => ({ start, end: starts[i + 1], value: i + 1 }));
    const last = (config: object, until: number) => foldCycle(values, cycle(config, '1d'), until, tz, 1);
    // Friday to Monday; the last week starts on Monday, the one before on 31 August
    expect(last({ length: 'week', periods: 1 }, starts[4])).toEqual([4, null, null, null, null, null, null]);
    expect(last({ length: 'week', periods: 2 }, starts[4])).toEqual([4, null, null, null, 1, 2, 3]);
    const hours = Array.from({ length: 24 }, (_, i) => ({ start: starts[1] + i * HOUR, end: starts[1] + (i + 1) * HOUR, value: i }));
    expect(foldCycle(hours, cycle({ length: 'day', periods: 2 }), starts[3], tz, 1)[0]).toBe(0);
  });

  it('puts the hours in the slots of the clock, twice the same one when it goes back', () => {
    // 2:00 comes twice on 25 October 2026 in Paris
    const start = at('2026-10-25');
    const hours = Array.from({ length: 25 }, (_, i) => ({ start: start + i * HOUR, end: start + (i + 1) * HOUR, value: i }));
    const values = foldCycle(hours, cycle('day'), at('2026-10-26'), TZ, 1);
    expect(values).toHaveLength(24);
    expect(values.slice(0, 5)).toEqual([0, 1, 2.5, 4, 5]);
  });

  it('has a slot per part of the week, per date and per month', () => {
    const wednesday = buckets('2026-06-03 15:00', ['2026-06-03 14:00', 9]);
    expect(foldCycle(wednesday, cycle('week', '1h'), over, TZ, 1).indexOf(9)).toBe(2 * 24 + 14);
    expect(foldCycle(wednesday, cycle('month'), over, TZ, 1).indexOf(9)).toBe(2);
    expect(foldCycle(wednesday, cycle('year'), over, TZ, 1).indexOf(9)).toBe(5);
    // 29 February has its slot every year
    const year = foldCycle(buckets('2026-03-02', ['2026-03-01', 9]), cycle('year', '1d'), over, TZ, 1);
    expect([year.length, year.indexOf(9)]).toEqual([366, 60]);
  });
});

describe('cycleLabels', () => {
  const labels = (length: string, duration?: string, format: object = {}) => cycleLabels(cycle(length, duration), { lang: 'en', hour12: false, weekStart: 1, ...format });

  it('names the hours as Home Assistant shows them', () => {
    const hours = labels('day');
    expect(hours).toHaveLength(24);
    expect([hours[0], hours[14]]).toEqual(['00:00', '14:00']);
    const hours12 = labels('day', undefined, { hour12: true });
    expect([hours12[0], hours12[14]]).toEqual(['12 AM', '2 PM']);
    expect(labels('day', '15min')[57]).toBe('14:15');
    expect(labels('day', '15min', { hour12: true })[57]).toBe('2:15 PM');
  });

  it('names the days from the first of the week, the dates and the months, in the language', () => {
    expect(labels('week')).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(labels('week', undefined, { weekStart: 0 })[0]).toBe('Sun');
    expect(labels('week', undefined, { lang: 'fr' })[0]).toBe('lun.');
    expect(labels('week', '1h')[2 * 24 + 14]).toBe('Wed 14:00');
    expect([labels('month').length, labels('month')[30]]).toEqual([31, '31']);
    expect([labels('year').length, labels('year')[11]]).toEqual([12, 'Dec']);
    expect([labels('year', '1d').length, labels('year', '1d')[60]]).toEqual([366, 'Mar 1']);
  });

  it('gives each slot a name of its own, in every language', () => {
    for (const lang of ['en', 'fr', 'de', 'ja', 'ar', 'zh-Hant', 'pt-BR', 'he', 'fa', 'th']) {
      for (const [length, duration] of [['day', '15min'], ['week', '1h'], ['year', undefined], ['year', '1d']] as const) {
        for (const hour12 of [true, false]) {
          const all = labels(length, duration, { lang, hour12 });
          expect(new Set(all).size, `${lang} ${length} ${duration}`).toBe(all.length);
        }
      }
    }
  });
});

describe('cycleTicks, the names under the axis, from all of them to the fewest', () => {
  const format = { lang: 'en', hour12: false, weekStart: 1 };
  const ticks = (length: string, duration?: string) => cycleTicks(cycle(length, duration), format).map((names) => names.filter((name) => name).join(' '));

  it('keeps round hours', () => {
    const hours = ticks('day');
    expect(hours[0].split(' ')).toHaveLength(24);
    expect(hours.slice(2)).toEqual([
      '00:00 03:00 06:00 09:00 12:00 15:00 18:00 21:00',
      '00:00 04:00 08:00 12:00 16:00 20:00',
      '00:00 06:00 12:00 18:00',
      '00:00 12:00',
    ]);
    // Not 1:15, 2:30: the quarters are named by their hours
    expect(ticks('day', '15min').slice(0, 4).map((names) => names.split(' ')[1])).toEqual(['00:15', '00:30', '01:00', '02:00']);
    expect(ticks('day', '3h').slice(0, 2)).toEqual(['00:00 03:00 06:00 09:00 12:00 15:00 18:00 21:00', '00:00 06:00 12:00 18:00']);
  });

  it('names a week of hours by its days, a year of days by its months, where they start', () => {
    const week = cycleTicks(cycle('week', '1h'), format).slice(-1)[0];
    expect([week.length, week[0], week[24], week[25]]).toEqual([168, 'Mon', 'Tue', '']);
    const [year, quarters] = cycleTicks(cycle('year', '1d'), format);
    expect([year.length, year[0], year[31], year[60], year[61]]).toEqual([366, 'Jan', 'Feb', 'Mar', '']);
    expect(quarters.filter((name) => name)).toEqual(['Jan', 'Apr', 'Jul', 'Oct']);
  });

  it('keeps some days, dates and months', () => {
    expect(ticks('week')).toEqual(['Mon Tue Wed Thu Fri Sat Sun', 'Mon Wed Fri Sun']);
    expect(ticks('month').slice(1)).toEqual(['1 5 10 15 20 25 30', '1 10 20 30']);
    expect(ticks('year').slice(1)).toEqual(['Jan Mar May Jul Sep Nov', 'Jan Apr Jul Oct']);
  });
});

describe('fittingTicks', () => {
  const candidates = [['00:00', '01:00', '02:00', '03:00'], ['00:00', '', '02:00', ''], ['00:00', '', '', '']];
  const fitting = (width: number) => candidates.indexOf(fittingTicks(candidates, width));

  it('is the most names that fit in the width of the slots, with a space between them', () => {
    expect(fitting(400)).toBe(0);
    expect(fitting(100)).toBe(1);
    expect(fitting(40)).toBe(2);
  });

  it('is the fewest when none fits, all of them before the width is known', () => {
    expect(fittingTicks([['00:00', '01:00'], ['00:00', '01:00']], 10)).toEqual(['00:00', '01:00']);
    expect(fitting(0)).toBe(0);
  });
});

describe('rows, a cycle split over a heatmap', () => {
  const EN = { lang: 'en', hour12: false, weekStart: 1 };
  // The buckets of a cycle over a window, each worth what `value` gives
  const folded = (of: Cycle, rows: CycleRows, from: string, to: string, value: (ts: number) => number | null, now = at(to), tz = TZ, weekStart = 1) => {
    const starts = cycleStarts(at(from, tz), at(to, tz), of.slot as NonNullable<Cycle['slot']>, tz);
    const buckets = starts.slice(1, -1).map((start, i) => ({ start, end: starts[i + 2], value: start < now ? value(start) : null }));
    const grid = foldRows(buckets, starts.slice(1, -1), of, rows, at(from, tz), now, tz, weekStart);
    return grid.map(({ start, values }, i) => ({ name: rowLabels(rows, grid.map((row) => row.start), { ...EN, weekStart }, tz)[i], start, values }));
  };
  const hourOf = (ts: number) => moment.tz(ts, TZ).hour();
  const dayOf = (ts: number) => moment.tz(ts, TZ).date();

  it('has a row for each day of the week, from its first, averaged', () => {
    // Two weeks from Monday 1 June 2026: the hour, and 100 more the second week
    const grid = folded(cycle('day'), 'weekday', '2026-06-01', '2026-06-15', (ts) => hourOf(ts) + (dayOf(ts) > 7 ? 100 : 0));
    expect(grid.map(({ name }) => name)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(grid[2].values).toEqual(Array.from({ length: 24 }, (_, hour) => hour + 50));
    expect(folded(cycle('day'), 'weekday', '2026-06-01', '2026-06-15', hourOf, undefined, TZ, 0).map(({ name }) => name)[0]).toBe('Sun');
    // Those without data too
    const short = folded(cycle('day'), 'weekday', '2026-06-03', '2026-06-04', hourOf);
    expect(short.map(({ values }) => values[5])).toEqual([null, null, 5, null, null, null, null]);
  });

  it('has a row for each day of the window, today up to now', () => {
    const grid = folded(cycle('day'), 'day', '2026-06-01', '2026-06-04', (ts) => dayOf(ts), at('2026-06-03 02:30'));
    expect(grid.map(({ name }) => name)).toEqual(['Jun 1', 'Jun 2', 'Jun 3']);
    expect(grid[1].values).toEqual(Array(24).fill(2));
    // The hour in progress shows: it has no other
    expect(grid[2].values.slice(0, 4)).toEqual([3, 3, 3, null]);
  });

  it('has a row for each week, named after its first day, and for each month and year', () => {
    const weeks = folded(cycle('week'), 'week', '2026-06-03', '2026-06-17', dayOf);
    expect(weeks.map(({ name, values }) => [name, values])).toEqual([
      ['Jun 1', [null, null, 3, 4, 5, 6, 7]],
      ['Jun 8', [8, 9, 10, 11, 12, 13, 14]],
      ['Jun 15', [15, 16, null, null, null, null, null]],
    ]);
    expect(folded(cycle('week'), 'week', '2026-06-07', '2026-06-21', dayOf, undefined, TZ, 0).map(({ name }) => name)).toEqual(['Jun 7', 'Jun 14']);
    const months = folded(cycle('month'), 'month', '2026-01-01', '2026-04-01', dayOf);
    expect(months.map(({ name }) => name)).toEqual(['Jan', 'Feb', 'Mar']);
    expect(months[1].values.slice(26)).toEqual([27, 28, null, null, null]);
    const years = folded(cycle('year'), 'year', '2025-01-01', '2027-01-01', (ts) => moment.tz(ts, TZ).month() + 1);
    expect(years.map(({ name, values }) => [name, values.length])).toEqual([['2025', 12], ['2026', 12]]);
  });

  it('folds the days of a month or a year on one', () => {
    const grid = folded(cycle('day'), 'month', '2026-01-01', '2026-03-01', dayOf);
    expect(grid.map(({ name, values }) => [name, values[0]])).toEqual([['Jan', 16], ['Feb', 14.5]]);
  });

  it('adds the year where a name would come twice', () => {
    const months = folded(cycle('month'), 'month', '2025-11-01', '2027-01-01', dayOf);
    expect(months.map(({ name }) => name)).toEqual(['Nov 2025', 'Dec 2025', ...['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((name) => `${name} 2026`)]);
  });

  it('starts at the first whole row of a window that starts during a day, not of one on the calendar', () => {
    const names = (of: Cycle, rows: CycleRows, from: string, to: string) => folded(of, rows, from, to, dayOf).map(({ name }) => name);
    expect(names(cycle('day'), 'day', '2026-06-01 09:20', '2026-06-04 09:20')).toEqual(['Jun 2', 'Jun 3', 'Jun 4']);
    expect(names(cycle('month'), 'month', '2025-06-10 09:20', '2026-06-10 09:20')).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']);
    expect(names(cycle('month'), 'month', '2026-06-30 09:20', '2026-08-10 09:20')).toEqual(['Jul', 'Aug']);
    // A month of weeks has all its days, from the 1st
    expect(names(cycle('week'), 'week', '2026-07-01', '2026-08-01')).toEqual(['Jun 29', 'Jul 6', 'Jul 13', 'Jul 20', 'Jul 27']);
    // The only one, and the days of the week
    expect(names(cycle('day'), 'day', '2026-06-01 09:20', '2026-06-01 18:00')).toEqual(['Jun 1']);
    expect(names(cycle('day'), 'weekday', '2026-06-01 09:20', '2026-06-04 09:20')).toHaveLength(7);
  });

  it('has a row for the last periods only', () => {
    const grid = folded(cycle({ length: 'day', periods: 2 }), 'day', '2026-06-01', '2026-06-06', dayOf);
    expect(grid.map(({ name }) => name)).toEqual(['Jun 4', 'Jun 5']);
  });

  it('keeps its days where the clock changes, in the time zone given', () => {
    // 23 hours on 29 March 2026 in Paris; no midnight on 6 September in Chile
    const paris = folded(cycle('day'), 'day', '2026-03-28', '2026-03-31', hourOf);
    expect(paris.map(({ name, values }) => [name, values.filter((value) => value !== null).length])).toEqual([['Mar 28', 24], ['Mar 29', 23], ['Mar 30', 24]]);
    const chile = folded(cycle('day'), 'day', '2026-09-05', '2026-09-08', () => 1, undefined, 'America/Santiago');
    expect(chile.map(({ name }) => name)).toEqual(['Sep 5', 'Sep 6', 'Sep 7']);
  });

  it('takes rows as long as its cycle or longer, and a cycle', () => {
    const error = (extra: object) => cycleError(serie(extra), 'series[0]');
    for (const [length, rows] of [['day', 'weekday'], ['day', 'day'], ['day', 'week'], ['day', 'month'], ['day', 'year'], ['week', 'week'], ['week', 'month'], ['month', 'month'], ['month', 'year'], ['year', 'year']]) {
      expect(error({ cycle: length, rows }), `${length} ${rows}`).toBeUndefined();
    }
    expect(error({ cycle: 'week', rows: 'day' })).toBe("series[0].rows: day doesn't fit cycle: week, which takes week, month or year");
    expect(error({ cycle: 'month', rows: 'weekday' })).toBe("series[0].rows: weekday doesn't fit cycle: month, which takes month or year");
    expect(error({ cycle: 'year', rows: 'month' })).toBe("series[0].rows: month doesn't fit cycle: year, which takes year");
    expect(error({ rows: 'day' })).toBe('series[0].rows needs a cycle, whose slots are the columns');
  });
});
