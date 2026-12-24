import { describe, expect, it } from 'vitest';
import {
  autoSampling,
  calendarChoice,
  calendarFields,
  calendarPeriod,
  calendarPreset,
  presetWindow,
  samplingOptions,
  syncedPeriod,
} from './range-calendar';
import { moment } from '../card/const';
import { parseRangeSelector, presetConfig, rangeNow, RangePreset } from './range-selector';
import { ChartCardExternalConfig } from '../types/types-config';

const TZ = 'Europe/Paris';
const paris = (iso: string): number => moment.tz(iso, TZ).valueOf();
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

describe('calendarPeriod', () => {
  it('takes whole days when the hours are empty: from the start of the first, to the end of the last', () => {
    expect(calendarPeriod({ from: '2026-12-07', to: '2026-12-13' }, TZ)).toEqual({
      start: paris('2026-12-07'),
      end: paris('2026-12-14'),
    });
    expect(calendarPeriod({ from: '2026-12-07', to: '2026-12-07' }, TZ)).toEqual({
      start: paris('2026-12-07'),
      end: paris('2026-12-08'),
    });
  });

  it('takes the hours when set, each on its own', () => {
    expect(calendarPeriod({ from: '2026-12-07', fromTime: '08:00', to: '2026-12-13', toTime: '20:30' }, TZ)).toEqual({
      start: paris('2026-12-07 08:00'),
      end: paris('2026-12-13 20:30'),
    });
    expect(calendarPeriod({ from: '2026-12-07', fromTime: '08:00', to: '2026-12-07' }, TZ)).toEqual({
      start: paris('2026-12-07 08:00'),
      end: paris('2026-12-08'),
    });
  });

  it('follows the time zone: a day of 23 hours on a DST change', () => {
    const period = calendarPeriod({ from: '2026-03-29', to: '2026-03-29' }, TZ);
    expect(period && period.end - period.start).toBe(23 * HOUR);
  });

  it('has no period without both dates, or with an end not after the start', () => {
    expect(calendarPeriod({ from: '', to: '2026-12-13' }, TZ)).toBeUndefined();
    expect(calendarPeriod({ from: '2026-12-07', to: '' }, TZ)).toBeUndefined();
    expect(calendarPeriod({ from: '2026-12-13', to: '2026-12-07' }, TZ)).toBeUndefined();
    expect(calendarPeriod({ from: '2026-12-07', fromTime: '10:00', to: '2026-12-07', toTime: '10:00' }, TZ)).toBeUndefined();
  });
});

describe('calendarFields', () => {
  it('gives whole days with empty hours, the last day included', () => {
    expect(calendarFields({ start: paris('2026-12-07'), end: paris('2026-12-14') }, TZ)).toEqual({
      from: '2026-12-07',
      fromTime: '',
      to: '2026-12-13',
      toTime: '',
    });
  });

  it('gives the hours of any other period', () => {
    expect(calendarFields({ start: paris('2026-12-07 08:00'), end: paris('2026-12-13 20:30') }, TZ)).toEqual({
      from: '2026-12-07',
      fromTime: '08:00',
      to: '2026-12-13',
      toTime: '20:30',
    });
  });

  it('gives back the period it was made from', () => {
    const fields = { from: '2026-12-07', fromTime: '08:00', to: '2026-12-13', toTime: '' };
    const period = calendarPeriod(fields, TZ);
    expect(period && calendarPeriod(calendarFields(period, TZ), TZ)).toEqual(period);
  });
});

describe('calendarPreset', () => {
  const calendar: RangePreset = {
    name: 'calendar',
    label: 'Custom',
    icon: 'mdi:calendar',
    config: { chart_type: 'line' },
    calendar: { sampling: true, ranges: [] },
  };

  it("is the calendar preset with the period's length as its window, without span", () => {
    const preset = calendarPreset(calendar, { start: paris('2026-12-07'), end: paris('2026-12-14') }, TZ);
    expect(preset.name).toBe('calendar');
    expect(preset.config).toEqual({ chart_type: 'line' });
    expect(preset.builtIn).toEqual({ label: 'Custom', graph_span: '7d' });
    expect(preset.step?.ms).toBe(7 * DAY);
  });
});

describe('a period of whole days over a clock change', () => {
  const calendar: RangePreset = { name: 'calendar', label: 'Custom', calendar: { sampling: true, ranges: [] } };
  // What the arrows show `shift` periods further, as the card computes it
  const moved = (from: string, to: string, shift: number) => {
    const period = { start: paris(from), end: paris(to) };
    const { step, builtIn } = calendarPreset(calendar, period, TZ);
    const now = rangeNow(period.end, step as NonNullable<typeof step>, shift, TZ);
    return presetWindow({ type: 'custom:apexcharts-card', series: [], graph_span: builtIn?.graph_span }, now, TZ);
  };

  it('moves by whole days, 23 or 25 hours long', () => {
    expect(moved('2026-03-30', '2026-04-06', -1)).toEqual({ start: paris('2026-03-23'), end: paris('2026-03-30') });
    expect(moved('2026-03-29', '2026-03-30', 0)).toEqual({ start: paris('2026-03-29'), end: paris('2026-03-30') });
    expect(moved('2026-03-29', '2026-03-30', 1)).toEqual({ start: paris('2026-03-30'), end: paris('2026-03-31') });
    expect(moved('2026-10-24', '2026-10-25', 1)).toEqual({ start: paris('2026-10-25'), end: paris('2026-10-26') });
  });

  it('keeps the exact length of a period of hours', () => {
    expect(moved('2026-03-28 12:00', '2026-03-29 13:30', 0)).toEqual({ start: paris('2026-03-28 12:00'), end: paris('2026-03-29 13:30') });
  });

  it('reaches the other cards of the sync group', () => {
    const period = { start: paris('2026-03-23'), end: paris('2026-03-30') };
    const graph_span = calendarPreset(calendar, period, TZ).builtIn?.graph_span as string;
    expect(syncedPeriod({ graph_span, end: period.end }, TZ)).toEqual(period);
  });
});

describe('presetWindow', () => {
  const now = paris('2026-12-12 15:30');
  const config = (extra: Partial<ChartCardExternalConfig>): ChartCardExternalConfig => ({
    type: 'custom:apexcharts-card',
    series: [],
    ...extra,
  });

  it("is the window a config shows at now: its graph_span, span and offset", () => {
    expect(presetWindow(config({ graph_span: '1month', span: { start: 'month', offset: '-1month' } }), now, TZ)).toEqual({
      start: paris('2026-11-01'),
      end: paris('2026-12-01'),
    });
    expect(presetWindow(config({ graph_span: '7d' }), now, TZ)).toEqual({ start: now - 7 * DAY, end: now });
  });

  it('starts the week on the day given', () => {
    const week = config({ graph_span: '1w', span: { start: 'week' } });
    expect(presetWindow(week, now, TZ, 0)).toEqual({ start: paris('2026-12-06'), end: paris('2026-12-13') });
    expect(presetWindow(week, now, TZ, 1)).toEqual({ start: paris('2026-12-07'), end: paris('2026-12-14') });
  });

  it('is the last 24 hours without graph_span, as the card', () => {
    expect(presetWindow(config({}), now, TZ)).toEqual({ start: now - DAY, end: now });
  });
});

describe('syncedPeriod', () => {
  it('is the period picked on another card of the sync group: its end and length', () => {
    expect(syncedPeriod({ graph_span: `${7 * DAY}ms`, end: paris('2026-12-14') })).toEqual({
      start: paris('2026-12-07'),
      end: paris('2026-12-14'),
    });
  });

  it('is nothing for a preset or range, which has no end of its own', () => {
    expect(syncedPeriod({ graph_span: '1d' })).toBeUndefined();
    expect(syncedPeriod(undefined)).toBeUndefined();
  });
});

describe('samplingOptions', () => {
  it('lists the statistics periods, those over 1000 buckets for the period disabled', () => {
    expect(samplingOptions(365 * DAY)).toEqual([
      { id: '5minute', tooMany: true },
      { id: 'hour', tooMany: true },
      { id: 'day', tooMany: false },
      { id: 'week', tooMany: false },
      { id: 'month', tooMany: false },
    ]);
    expect(samplingOptions(DAY).every((option) => !option.tooMany)).toBe(true);
  });
});

describe('autoSampling', () => {
  const card = (series: ChartCardExternalConfig['series']): ChartCardExternalConfig => ({
    type: 'custom:apexcharts-card',
    series,
  });

  it('is the bucket of the first series that groups its data', () => {
    expect(autoSampling(card([{ entity: 'a' }, { entity: 'b', statistics: { period: 'day' } }]))).toBe('day');
    expect(autoSampling(card([{ entity: 'a', group_by: { func: 'avg', duration: '1h' } }]))).toBe('1h');
  });

  it("is the statistics of an entry of a category chart, not its group_by, which covers the whole window", () => {
    const bar = (series: ChartCardExternalConfig['series']) => ({ ...card(series), chart_type: 'bar' as const });
    expect(autoSampling(bar([{ name: 'Max', group_by: { func: 'max', duration: '1h' }, entities: [{ entity: 'a' }] }]))).toBeUndefined();
    expect(autoSampling(bar([{ name: 'Energy', entities: [{ entity: 'a' }, { entity: 'b', statistics: { period: 'day' } }] }]))).toBe('day');
  });

  it('is nothing on an xy chart: its points keep their length', () => {
    const xy = (serie: Record<string, unknown>) => ({ ...card([{ entity: 'a', x: 'b', ...serie }]), chart_type: 'xy' as const });
    expect(autoSampling(xy({ statistics: { type: 'change' }, group_by: { duration: '1d' } }))).toBeUndefined();
    expect(autoSampling(xy({ group_by: { func: 'avg', duration: '1d' } }))).toBeUndefined();
  });

  it('is nothing when no series groups its data', () => {
    expect(autoSampling(card([{ entity: 'a' }, { entity: 'b', group_by: { duration: '1h' } }]))).toBeUndefined();
    expect(autoSampling(card([{ entity: 'a', group_by: { func: 'raw', duration: '1h' } }]))).toBeUndefined();
  });
});

describe('calendarChoice', () => {
  const now = paris('2026-12-11 10:00');
  const conf = {
    type: 'custom:apexcharts-card',
    series: [{ entity: 'sensor.a', group_by: { func: 'avg', duration: '10min' } }],
  } as unknown as ChartCardExternalConfig;
  const preset = (ranges: unknown[]): RangePreset =>
    parseRangeSelector({ presets: ['today', { name: 'calendar', ranges }] } as never, 'en').presets[1];
  const calendar = preset(['last_7d']);
  const typed = { from: '2026-12-07', to: '2026-12-08' };
  const choice = (draft: Parameters<typeof calendarChoice>[0], cal = calendar) =>
    calendarChoice(draft, cal, conf, true, now, TZ);

  it('shows the dates typed, with the sampling Auto would use', () => {
    const { range, period, auto } = choice({ fields: typed });
    expect(range).toBeUndefined();
    expect(period).toEqual({ start: paris('2026-12-07'), end: paris('2026-12-09') });
    expect(auto).toBe(autoSampling(presetConfig(conf, calendarPreset(calendar, period as never), true)));
    expect(auto).toBeDefined();
  });

  it('shows the range picked in the list, not the dates in the fields', () => {
    const { range, period, options } = choice({ fields: typed, range: 'last_7d' });
    expect(range?.name).toBe('last_7d');
    expect(period).toBeUndefined();
    expect(options).toEqual(samplingOptions(7 * DAY));
  });

  it('has nothing to show while the dates are missing or the wrong way round', () => {
    for (const fields of [
      { from: '', to: '' },
      { from: '2026-12-08', to: '2026-12-07' },
    ]) {
      const { range, period, auto, options } = choice({ fields });
      expect([range, period, auto, options]).toEqual([undefined, undefined, undefined, []]);
    }
  });

  it('keeps the sampling picked, unless it would draw too many buckets', () => {
    expect(choice({ fields: typed, sampling: '5minute' }).sampling).toBe('5minute');
    expect(choice({ fields: { from: '2026-01-01', to: '2026-12-08' }, sampling: '5minute' }).sampling).toBeUndefined();
  });
});
