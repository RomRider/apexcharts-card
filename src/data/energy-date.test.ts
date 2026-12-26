import { describe, expect, it } from 'vitest';
import {
  checkEnergyDate,
  energyCollectionKey,
  energyConfig,
  energyPeriod,
  energySampling,
  energyToday,
  EnergyState,
  energyWindow,
} from './energy-date';
import { moment } from '../card/const';
import { ChartCardExternalConfig } from '../types/types-config';

const TZ = 'Europe/Paris';
const at = (date: string) => moment.tz(date, TZ).valueOf();
// Home Assistant ends a period at the last millisecond of its last day
const endOf = (date: string) => moment.tz(date, TZ).endOf('day').toDate();

describe('energyCollectionKey, where Home Assistant keeps the period its energy date picker shows', () => {
  it("is the dashboard's own collection by default, as the picker of that dashboard uses", () => {
    expect(energyCollectionKey(true, 'lovelace-energy')).toBe('_energy_lovelace-energy');
  });

  it('is the global one without a dashboard', () => {
    expect(energyCollectionKey(true, undefined)).toBe('_energy');
  });

  it("is the picker's collection_key when it has one", () => {
    expect(energyCollectionKey({ collection_key: 'energy_garage' }, 'lovelace')).toBe('_energy_garage');
  });
});

describe('checkEnergyDate', () => {
  const card = (extra: Partial<ChartCardExternalConfig>) => ({ type: 'custom:apexcharts-card', series: [], ...extra }) as ChartCardExternalConfig;

  it('takes a card without range_selector', () => {
    expect(() => checkEnergyDate(card({ energy_date_selection: true }))).not.toThrow();
    expect(() => checkEnergyDate(card({ range_selector: { presets: ['today'] } }))).not.toThrow();
  });

  it('refuses a range_selector: the picker sets the period', () => {
    expect(() => checkEnergyDate(card({ energy_date_selection: true, range_selector: { presets: ['today'] } }))).toThrow(
      /energy_date_selection.*range_selector/,
    );
  });

  it("refuses sync.follow: the period can't come from both", () => {
    expect(() => checkEnergyDate(card({ energy_date_selection: true, sync: { group: 'a', follow: true } }))).toThrow(
      /energy_date_selection.*sync\.follow/,
    );
    expect(() => checkEnergyDate(card({ energy_date_selection: true, sync: { group: 'a' } }))).not.toThrow();
  });

  it("refuses a collection_key Home Assistant wouldn't take", () => {
    expect(() => checkEnergyDate(card({ energy_date_selection: { collection_key: 'garage' } }))).toThrow(
      /collection_key.*energy_/,
    );
  });
});

describe('energyPeriod', () => {
  it("is the picker's period, its end after its last millisecond", () => {
    expect(energyPeriod({ start: new Date(at('2026-12-01')), end: endOf('2026-12-31') })).toEqual({
      start: at('2026-12-01'),
      end: at('2027-01-01'),
    });
  });

  it('ends now without an end', () => {
    expect(energyPeriod({ start: new Date(at('2026-12-01')) }, at('2026-12-12 10:00')).end).toBe(at('2026-12-12 10:00'));
  });
});

describe("energySampling, Home Assistant's energy cards' buckets", () => {
  const sampling = (start: string, end: string) => energySampling(at(start), endOf(end).getTime() + 1, TZ);

  it('is hours up to 3 days', () => {
    expect(sampling('2026-12-12', '2026-12-12')).toBe('hour');
    expect(sampling('2026-12-10', '2026-12-12')).toBe('hour');
  });

  it('is days beyond', () => {
    expect(sampling('2026-12-09', '2026-12-12')).toBe('day');
    expect(sampling('2026-12-07', '2026-12-13')).toBe('day');
    expect(sampling('2026-12-01', '2026-12-31')).toBe('day');
  });

  it('is months for whole months over 35 days', () => {
    expect(sampling('2026-01-01', '2026-12-31')).toBe('month');
    expect(sampling('2026-10-01', '2026-11-30')).toBe('month');
    // Not from the first of a month
    expect(sampling('2026-01-02', '2026-12-31')).toBe('day');
  });
});

describe('energyConfig, the config that shows the picked period', () => {
  const card: ChartCardExternalConfig = {
    type: 'custom:apexcharts-card',
    graph_span: '1h',
    span: { start: 'day' },
    energy_date_selection: true,
    all_series_config: { stroke_width: 2 },
    series: [
      { entity: 'sensor.energy', statistics: { type: 'change' } },
      { entity: 'sensor.solar', statistics: { type: 'change', period: '5minute' } },
      { entity: 'sensor.grid', group_by: { func: 'sum' } },
      { entity: 'sensor.temp', group_by: { func: 'avg', duration: '10min' } },
      { entity: 'sensor.raw' },
    ],
  };
  const period = { start: at('2026-12-01'), end: at('2027-01-01') };

  it("shows the period: its length from its start, in the calendar, the card's span left out", () => {
    const config = energyConfig(card, { period }, TZ);
    expect(config.graph_span).toBe('1month');
    expect(config.span).toBeUndefined();
    expect(config.all_series_config).toBeUndefined();
    expect(config.series[4]).toEqual({ entity: 'sensor.raw', stroke_width: 2 });
  });

  it("is a copy of the card's config before the picker gives a period, its buckets left unset", () => {
    const config = energyConfig(card, undefined, TZ);
    expect(config).toEqual(card);
    expect(config.series[2]).not.toBe(card.series[2]);
  });

  it("gives the series that group their data without a bucket of their own Home Assistant's", () => {
    const config = energyConfig(card, { period }, TZ);
    expect(config.series[0].statistics?.period).toBe('day');
    expect(config.series[1].statistics?.period).toBe('5minute');
    expect(config.series[2].group_by?.duration).toBe('1d');
    expect(config.series[3].group_by?.duration).toBe('10min');
  });

  it('leaves group_by without a bucket on a category chart: one over the whole period', () => {
    const config = energyConfig({ ...card, chart_type: 'bar' }, { period }, TZ);
    expect(config.series[0].statistics?.period).toBe('day');
    expect(config.series[2].group_by?.duration).toBeUndefined();
  });

  it('leaves the statistics of a series with a cycle alone: their period is that of its slots', () => {
    const series = [{ entity: 'sensor.a', statistics: { type: 'change' as const }, cycle: 'week' as const }];
    expect(energyConfig({ ...card, chart_type: 'bar', series }, { period }, TZ).series[0].statistics?.period).toBeUndefined();
  });

  it('leaves the length of the points of an xy chart alone', () => {
    const series = [{ entity: 'sensor.a', x: 'sensor.b', statistics: { type: 'change' as const } }, { entity: 'sensor.a', x: 'sensor.b', group_by: { func: 'avg' as const } }];
    const config = energyConfig({ ...card, chart_type: 'xy', series }, { period }, TZ);
    expect(config.series.map((serie) => [serie.statistics?.period, serie.group_by?.duration])).toEqual([[undefined, undefined], [undefined, undefined]]);
  });

  it('gives the statistics of the entries of a category chart without a period of their own the picker\'s', () => {
    const series = [{ name: 'Energy', entities: [{ entity: 'sensor.a', statistics: { type: 'change' as const } }, { entity: 'sensor.b', statistics: { period: 'hour' as const } }] }];
    const config = energyConfig({ ...card, chart_type: 'bar', series }, { period }, TZ);
    expect(config.series[0].entities?.map((entry) => entry.statistics?.period)).toEqual(['day', 'hour']);
  });

  it("doesn't compare a polar area, a funnel or a treemap, which draw no previous period", () => {
    const series = [{ name: 'Energy', entities: [{ entity: 'sensor.a' }] }];
    const compare = { period, compare: at('2026-11-01') };
    for (const chart_type of ['polarArea', 'funnel', 'treemap'] as const)
      expect(energyConfig({ ...card, chart_type, series }, compare, TZ).series.map((s) => s.compare)).toEqual([undefined]);
    expect(energyConfig({ ...card, chart_type: 'bar', series }, compare, TZ).series.length).toBe(2);
  });

  it('compares the series with the previous period when the picker does, unless they compare more', () => {
    const series = [{ entity: 'sensor.a' }, { entity: 'sensor.b', compare: 3 }];
    const compare = { period, compare: at('2026-11-01') };
    expect(energyConfig({ ...card, series }, compare, TZ).series.map((s) => [s.entity, s.offset])).toEqual([
      ['sensor.a', undefined],
      ['sensor.b', undefined],
      ['sensor.a', '-1month'],
      ['sensor.b', '-1month'],
      ['sensor.b', '-2month'],
      ['sensor.b', '-3month'],
    ]);
    // Without the picker comparing, the series' own `compare` is left to the card (see compareSeries)
    expect(energyConfig({ ...card, series }, { period }, TZ).series.map((s) => s.compare)).toEqual([undefined, 3]);
  });

  it("goes back as far as the picker's compared period: the same month last year when it compares year over year", () => {
    const series = [{ entity: 'sensor.a' }];
    const yoy = energyConfig({ ...card, series }, { period, compare: at('2025-12-01') }, TZ).series;
    expect(yoy.map((s) => s.offset)).toEqual([undefined, '-1y']);
  });

  it('draws the period the picker compares with in its compare_styles', () => {
    const series = [{ entity: 'sensor.a', compare_styles: [{ offset: '-1span', color: 'grey' }, { offset: '-1y', color: 'orange' }] }];
    const colors = (compare: string) => energyConfig({ ...card, series }, { period, compare: at(compare) }, TZ).series.slice(1).map((s) => s.color);
    expect(colors('2026-11-01')).toEqual(['grey']);
    expect(colors('2025-12-01')).toEqual(['orange']);
  });

  it('is -1span back when the picker compares with the previous period, also when the two are named differently', () => {
    const styles = [{ offset: '-1span', color: 'grey' }, { offset: '-1y', color: 'orange' }];
    const color = (state: EnergyState, options: Partial<ChartCardExternalConfig> = {}, now?: number) =>
      energyConfig({ ...card, ...options, series: [{ entity: 'sensor.a', compare_styles: styles }] }, energyWindow(state), TZ, now).series[1].color;
    const state = (start: string, end: string, startCompare: string, compareMode: 'previous' | 'yoy' = 'previous') =>
      ({ start: new Date(at(start)), end: new Date(at(end) - 1), startCompare: new Date(at(startCompare)), compareMode });
    // The picker's "Last 30 days", 31 days with today: 31d against 1month
    expect(color(state('2026-11-25', '2026-12-26', '2026-10-25'))).toBe('grey');
    // "Last 365 days", 366 with today: 366d against 1y, which is not last year's look
    expect(color(state('2024-12-25', '2025-12-26', '2023-12-25'))).toBe('grey');
    expect(color(state('2026-12-01', '2027-01-01', '2025-12-01', 'yoy'))).toBe('orange');
    // Today, its last 12 hours
    const rolling = { graph_span: '12h', energy_date_selection: { today: 'graph_span' as const } };
    expect(color(state('2026-12-14', '2026-12-15', '2026-12-13'), rolling, at('2026-12-14 09:30'))).toBe('grey');
  });

  it("names the series whose compare_styles are wrong", () => {
    const series = [{ entity: 'sensor.a' }, { entity: 'sensor.b', compare_styles: [{ offset: 'yesterday' }] }];
    expect(() => energyConfig({ ...card, series }, { period, compare: at('2026-11-01') }, TZ)).toThrow(/series\[1\]\.compare_styles\[0\]\.offset/);
  });
});

describe('energy_date_selection.today: graph_span, the picker on today', () => {
  const card: ChartCardExternalConfig = {
    type: 'custom:apexcharts-card',
    graph_span: '24h',
    span: { end: 'hour' },
    energy_date_selection: { today: 'graph_span' },
    series: [
      { entity: 'sensor.power', statistics: { type: 'mean' } },
      { entity: 'sensor.grid', group_by: { func: 'avg' } },
    ],
  };
  const now = at('2026-12-14 09:30');
  const today = { start: at('2026-12-14'), end: at('2026-12-15') };

  it('rolls only on the day that holds now', () => {
    expect(energyToday(card, today, TZ, now)).toBe(true);
    // Yesterday, the current week or month, and the default
    expect(energyToday(card, { start: at('2026-12-13'), end: at('2026-12-14') }, TZ, now)).toBe(false);
    expect(energyToday(card, { start: at('2026-12-14'), end: at('2026-12-21') }, TZ, now)).toBe(false);
    expect(energyToday(card, { start: at('2026-12-01'), end: at('2027-01-01') }, TZ, now)).toBe(false);
    expect(energyToday({ ...card, energy_date_selection: true }, today, TZ, now)).toBe(false);
    expect(energyToday({ ...card, energy_date_selection: { today: 'period' } }, today, TZ, now)).toBe(false);
  });

  it("shows the card's graph_span up to now, its span left out, with the energy cards' buckets", () => {
    const config = energyConfig(card, { period: today }, TZ, now);
    expect(config.graph_span).toBe('24h');
    expect(config.span).toBeUndefined();
    expect(config.series[0].statistics?.period).toBe('hour');
    expect(config.series[1].group_by?.duration).toBe('1h');
  });

  it('takes the default graph_span when the card has none', () => {
    expect(energyConfig({ ...card, graph_span: undefined }, { period: today }, TZ, now).graph_span).toBe('24h');
  });

  it('buckets a longer graph_span like the energy cards do', () => {
    const config = energyConfig({ ...card, graph_span: '7d' }, { period: today }, TZ, now);
    expect(config.series[0].statistics?.period).toBe('day');
  });

  it("still compares as far back as the picker's compared period", () => {
    const config = energyConfig(card, { period: today, compare: at('2026-12-13') }, TZ, now);
    expect(config.series.map((s) => s.offset)).toEqual([undefined, undefined, '-1d', '-1d']);
  });

  it("shows any other period as the picker's", () => {
    const config = energyConfig(card, { period: { start: at('2026-12-13'), end: at('2026-12-14') } }, TZ, now);
    expect(config.graph_span).toBe('1d');
  });
});
