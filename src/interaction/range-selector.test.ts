import { describe, expect, it } from 'vitest';
import {
  bucketSize,
  builtInRange,
  compareChoices,
  comparePicked,
  tickCompare,
  findPreset,
  parseRangeSelector,
  presetConfig,
  followedPreset,
  rangeControls,
  rangeLabel,
  rangeLabelSamples,
  breakAfterDash,
  rangeNeedsYear,
  rangeNow,
  rangeStep,
  RangePreset,
} from './range-selector';
import { parseDuration, parseOffset } from '../data/duration';
import { spanDates } from '../data/span';
import { moment } from '../card/const';
import { ChartCardExternalConfig, ChartCardRangeSelectorExtConfig, ChartCardSpanExtConfig } from '../types/types-config';
import { HomeAssistant } from 'custom-card-helpers';

const TZ = 'Europe/Paris';
const paris = (iso: string): number => moment.tz(iso, TZ).valueOf();
const isoParis = (ts: number): string => moment.tz(ts, TZ).format('YYYY-MM-DD HH:mm');
const dur = (s: string) => parseDuration(s, 'p');
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

const selector = (conf: Partial<ChartCardRangeSelectorExtConfig>) =>
  parseRangeSelector({ presets: ['today'], ...conf } as ChartCardRangeSelectorExtConfig);

describe('builtInRange', () => {
  it('knows the calendar presets', () => {
    expect(builtInRange('today')).toEqual({ label: 'Today', graph_span: '1d', span: { start: 'day' } });
    expect(builtInRange('yesterday')).toEqual({
      label: 'Yesterday',
      graph_span: '1d',
      span: { start: 'day', offset: '-1d' },
    });
    expect(builtInRange('this_week')).toEqual({ label: 'Week', graph_span: '1w', span: { start: 'week' } });
    expect(builtInRange('last_week')).toEqual({
      label: 'Last week',
      graph_span: '1w',
      span: { start: 'week', offset: '-1w' },
    });
    expect(builtInRange('this_month')).toEqual({ label: 'Month', graph_span: '1month', span: { start: 'month' } });
    expect(builtInRange('last_month')?.span).toEqual({ start: 'month', offset: '-1month' });
    expect(builtInRange('this_year')).toEqual({ label: 'Year', graph_span: '1year', span: { start: 'year' } });
    expect(builtInRange('last_year')?.label).toBe('Last year');
  });

  it('reads any duration after last_ as a rolling window, labelled with the duration', () => {
    expect(builtInRange('last_24h')).toEqual({ label: '24h', graph_span: '24h' });
    expect(builtInRange('last_7d')).toEqual({ label: '7d', graph_span: '7d' });
    expect(builtInRange('last_30d')?.graph_span).toBe('30d');
    expect(builtInRange('last_1y')).toEqual({ label: '1y', graph_span: '1y' });
    expect(builtInRange('last_90min')?.graph_span).toBe('90min');
  });

  it('has nothing for other names', () => {
    expect(builtInRange('billing')).toBeUndefined();
    expect(builtInRange('last_')).toBeUndefined();
    expect(builtInRange('last_abc')).toBeUndefined();
    expect(builtInRange('last_0d')).toBeUndefined();
  });
});

describe('parseRangeSelector', () => {
  it('fills in the defaults', () => {
    const sel = selector({ presets: ['today', 'this_week'] });
    expect(sel.type).toBe('buttons');
    expect(sel.layout).toEqual({ top: { start: ['navigation'], end: ['presets', 'compare'] } });
    expect(sel.adapt_period).toBe(true);
    expect(sel.navigation).toBeUndefined();
    expect(sel.default).toBe('today');
  });

  it('turns strings into built-in presets', () => {
    const sel = selector({ presets: ['today', 'last_7d'] });
    expect(sel.presets).toEqual([
      { name: 'today', label: 'Today', builtIn: { label: 'Today', graph_span: '1d', span: { start: 'day' } } },
      { name: 'last_7d', label: '7d', builtIn: { label: '7d', graph_span: '7d' } },
    ]);
  });

  it('extends a built-in preset named by an object, and keeps its own label, icon and range_label', () => {
    const sel = selector({
      presets: [
        {
          name: 'this_month',
          label: 'Mois',
          icon: 'mdi:calendar-month',
          range_label: 'MMMM',
          config: { header: { title: 'x' } },
        },
      ],
    });
    expect(sel.presets[0]).toEqual({
      name: 'this_month',
      label: 'Mois',
      icon: 'mdi:calendar-month',
      range_label: 'MMMM',
      config: { header: { title: 'x' } },
      builtIn: { label: 'Month', graph_span: '1month', span: { start: 'month' } },
    });
  });

  it('keeps custom presets, labelled with their name by default', () => {
    const sel = selector({ presets: [{ name: 'billing', config: { graph_span: '30d' } }, { name: 'as is' }] });
    expect(sel.presets[0]).toEqual({ name: 'billing', label: 'billing', config: { graph_span: '30d' } });
    expect(sel.presets[1]).toEqual({ name: 'as is', label: 'as is' });
  });

  it('takes the default preset by name', () => {
    expect(selector({ presets: ['today', 'this_week'], default: 'this_week' }).default).toBe('this_week');
  });

  it('reads the navigation', () => {
    expect(selector({ navigation: true }).navigation).toEqual({ show_range: true });
    expect(selector({ navigation: false }).navigation).toBeUndefined();
    // Its position goes into the layout
    const sel = selector({ navigation: { show_range: false, position: 'end' } });
    expect(sel.navigation).toEqual({ show_range: false });
    expect(sel.layout).toEqual({ top: { end: ['presets', 'compare', 'navigation'] } });
  });

  it('reads the step and skip of a preset', () => {
    const sel = selector({ presets: [{ name: 'session', step: '1d', skip: 'EVAL:() => false', max: 2 }] });
    expect(sel.presets[0]).toEqual({
      name: 'session',
      label: 'session',
      step: dur('1d'),
      skip: 'EVAL:() => false',
      max: 2,
    });
  });

  it('rejects mistakes', () => {
    expect(() => selector({ presets: [{ name: 'a', step: '0d' }] })).toThrow(/range_selector.presets\[0\].step/);
    expect(() => selector({ presets: [{ name: 'a', skip: '() => true' }] })).toThrow(
      /range_selector.presets\[0\].skip: .*\[\[\[ \]\]\]/,
    );
    expect(selector({ presets: [{ name: 'a', skip: '[[[ return false ]]]' }] }).presets[0].skip).toBe('[[[ return false ]]]');
    expect(() => selector({ presets: [] })).toThrow(/range_selector.presets: at least one preset/);
    expect(() => selector({ presets: ['tomorrow'] })).toThrow(/range_selector.presets\[0\]: 'tomorrow' is not a built-in/);
    expect(() => selector({ presets: ['today', { name: 'today' }] })).toThrow(/'today' is there twice/);
    expect(() => selector({ default: 'this_week' })).toThrow(/range_selector.default: no preset is named 'this_week'/);
    expect(() => selector({ presets: [{ name: 'a', max: -1 }] })).toThrow(/range_selector.presets\[0\].max/);
    expect(() => selector({ presets: [{ name: 'a', max: 1.5 }] })).toThrow(/range_selector.presets\[0\].max/);
  });

  describe('the calendar preset', () => {
    const DEFAULT_RANGES = ['yesterday', 'last_week', 'last_month', 'last_year', 'last_24h', 'last_7d', 'last_30d'];

    it('is a built-in: the pop-up, with sampling and the default ranges', () => {
      const cal = selector({ presets: ['today', 'calendar'] }).presets[1];
      expect(cal.name).toBe('calendar');
      expect(cal.label).toBe('Custom');
      expect(cal.icon).toBe('mdi:calendar');
      expect(cal.builtIn).toBeUndefined();
      expect(cal.calendar?.sampling).toBe(true);
      expect(cal.calendar?.ranges.map((r) => r.name)).toEqual(DEFAULT_RANGES);
      expect(cal.calendar?.ranges[1]).toEqual({ name: 'last_week', label: 'Last week', builtIn: builtInRange('last_week') });
      // In the pop-up's list, a rolling window says what it is, not just its length as on a button
      expect(cal.calendar?.ranges.slice(4).map((r) => r.label)).toEqual(['Last 24 hours', 'Last 7 days', 'Last 30 days']);
    });

    it("leaves out of the default ranges those the bar has, and none with ranges: false", () => {
      const cal = selector({ presets: ['last_week', 'calendar'] }).presets[1];
      expect(cal.calendar?.ranges.map((r) => r.name)).toEqual(DEFAULT_RANGES.filter((n) => n !== 'last_week'));
      expect(selector({ presets: ['today', { name: 'calendar', ranges: false }] }).presets[1].calendar?.ranges).toEqual([]);
    });

    it('reads its own config, label, icon, sampling and ranges, which are full presets', () => {
      const cal = selector({
        presets: [
          {
            name: 'calendar',
            label: 'Dates',
            icon: 'mdi:calendar-range',
            sampling: false,
            config: { chart_type: 'line' },
            ranges: [
              'yesterday',
              { name: 'season', label: 'Heating season', max: 1, config: { graph_span: '6month', span: { start: 'year', offset: '+9month' } } },
            ],
          },
        ],
      }).presets[0];
      expect(cal).toEqual({
        name: 'calendar',
        label: 'Dates',
        icon: 'mdi:calendar-range',
        config: { chart_type: 'line' },
        calendar: {
          sampling: false,
          ranges: [
            { name: 'yesterday', label: 'Yesterday', builtIn: builtInRange('yesterday') },
            {
              name: 'season',
              label: 'Heating season',
              max: 1,
              config: { graph_span: '6month', span: { start: 'year', offset: '+9month' } },
            },
          ],
        },
      });
    });

    it('finds the presets and the ranges by name; a range can be the default', () => {
      const sel = selector({ presets: ['today', { name: 'calendar', ranges: ['last_month'] }], default: 'last_month' });
      expect(sel.default).toBe('last_month');
      expect(findPreset(sel, 'today')?.name).toBe('today');
      expect(findPreset(sel, 'last_month')?.builtIn?.graph_span).toBe('1month');
      expect(findPreset(sel, 'calendar')?.calendar).toBeDefined();
      expect(findPreset(sel, 'nope')).toBeUndefined();
    });

    it('starts on the first other preset, or the first range, as it has no dates before one is picked', () => {
      expect(selector({ presets: ['calendar', 'today'] }).default).toBe('today');
      expect(selector({ presets: [{ name: 'calendar', ranges: ['last_month'] }] }).default).toBe('last_month');
      expect(() => selector({ presets: [{ name: 'calendar', ranges: false }] })).toThrow(
        /range_selector.presets: the calendar needs another preset or a range to start on/,
      );
    });

    it('rejects mistakes', () => {
      expect(() => selector({ presets: [{ name: 'calendar', max: 1 }] })).toThrow(
        /range_selector.presets\[0\].max: the calendar has no max/,
      );
      expect(() => selector({ presets: [{ name: 'calendar', step: '1d' }] })).toThrow(
        /range_selector.presets\[0\].step: the calendar has no step/,
      );
      expect(() => selector({ presets: ['today', 'calendar'], default: 'calendar' })).toThrow(
        /range_selector.default: the calendar can't be the default/,
      );
      expect(() => selector({ presets: [{ name: 'x', ranges: ['yesterday'] }] })).toThrow(
        /range_selector.presets\[0\].ranges: only the calendar preset has ranges/,
      );
      expect(() => selector({ presets: [{ name: 'calendar', ranges: ['calendar'] }] })).toThrow(
        /range_selector.presets\[0\].ranges\[0\]: the calendar can't be a range/,
      );
      expect(() => selector({ presets: [{ name: 'calendar', ranges: ['tomorrow'] }] })).toThrow(
        /range_selector.presets\[0\].ranges\[0\]: 'tomorrow' is not a built-in/,
      );
      expect(() => selector({ presets: ['yesterday', { name: 'calendar', ranges: ['yesterday'] }] })).toThrow(
        /'yesterday' is there twice/,
      );
    });
  });
});

describe('rangeStep', () => {
  it('is the graph_span', () => {
    expect(rangeStep(dur('24h'), undefined)).toEqual(dur('24h'));
    expect(rangeStep(dur('1w'), { start: 'isoWeek' })).toEqual(dur('1w'));
    expect(rangeStep(dur('2d'), { start: 'day' })).toEqual(dur('2d'));
    expect(rangeStep(dur('1month'), { end: 'month' })).toEqual(dur('1month'));
  });

  it('is one unit of the span when the graph_span is as long, so that it follows clock changes', () => {
    expect(rangeStep(dur('24h'), { start: 'day' })).toEqual(dur('1d'));
    const step = rangeStep(dur('24h'), { start: 'day' });
    expect(isoParis(rangeNow(paris('2026-03-30 00:30'), step, -1, TZ))).toBe('2026-03-29 00:30');
    expect(isoParis(rangeNow(paris('2026-10-25 23:30'), step, -1, TZ))).toBe('2026-10-24 23:30');
  });

  it('is one unit of the span when the graph_span is shorter', () => {
    expect(rangeStep(dur('8h'), { start: 'day', offset: '+15h' })).toEqual(dur('1d'));
    expect(rangeStep(dur('3d'), { start: 'isoWeek' })).toEqual(dur('1w'));
    expect(rangeStep(dur('10min'), { end: 'hour' })).toEqual(dur('1h'));
    expect(rangeStep(dur('1w'), { start: 'month' })).toEqual(dur('1month'));
  });
});

describe('bucketSize', () => {
  it('picks a bucket for the length of the window', () => {
    expect(bucketSize(HOUR)).toEqual({ statistics: '5minute', group_by: '5min' });
    expect(bucketSize(6 * HOUR)).toEqual({ statistics: '5minute', group_by: '5min' });
    expect(bucketSize(DAY)).toEqual({ statistics: 'hour', group_by: '1h' });
    expect(bucketSize(2 * DAY)).toEqual({ statistics: 'hour', group_by: '1h' });
    expect(bucketSize(7 * DAY)).toEqual({ statistics: 'day', group_by: '1d' });
    expect(bucketSize(dur('1month').ms)).toEqual({ statistics: 'day', group_by: '1d' });
    expect(bucketSize(dur('1year').ms)).toEqual({ statistics: 'month', group_by: '1month' });
  });
});

describe('presetConfig', () => {
  const card = (extra: Partial<ChartCardExternalConfig> = {}): ChartCardExternalConfig => ({
    type: 'custom:apexcharts-card',
    graph_span: '24h',
    span: { start: 'day', offset: '-1h' },
    series: [
      { entity: 'sensor.a', statistics: { type: 'change', period: 'hour' } },
      { entity: 'sensor.b', group_by: { func: 'avg', duration: '1h' } },
      { entity: 'sensor.c' },
      { entity: 'sensor.c', attribute: 'power', group_by: { duration: '5min' } },
    ],
    ...extra,
  });
  const preset = (p: Partial<RangePreset>): RangePreset => ({ name: 'p', label: 'p', ...p });
  const builtIn = (name: string, extra: Partial<RangePreset> = {}) =>
    preset({ name, builtIn: builtInRange(name), ...extra });

  it('applies the card config as it is to a preset without config', () => {
    const cfg = presetConfig(card(), preset({}), true);
    expect(cfg.graph_span).toBe('24h');
    expect(cfg.span).toEqual({ start: 'day', offset: '-1h' });
    expect(cfg.series[0].statistics?.period).toBe('hour');
  });

  it("replaces the card's span with the built-in's, offset included", () => {
    const week = presetConfig(card(), builtIn('this_week'), true);
    expect(week.graph_span).toBe('1w');
    expect(week.span).toEqual({ start: 'week' });
    const rolling = presetConfig(card(), builtIn('last_7d'), true);
    expect(rolling.graph_span).toBe('7d');
    expect(rolling.span).toBeUndefined();
  });

  it('sets the bucket size of the series that group their data, from the built-in window', () => {
    const cfg = presetConfig(card(), builtIn('this_year'), true);
    expect(cfg.series[0].statistics).toEqual({ type: 'change', period: 'month' });
    expect(cfg.series[1].group_by).toEqual({ func: 'avg', duration: '1month' });
    // No grouping, or `raw` (the default function): left alone
    expect(cfg.series[2].group_by).toBeUndefined();
    expect(cfg.series[2].statistics).toBeUndefined();
    expect(cfg.series[3].group_by).toEqual({ duration: '5min' });
  });

  it('keeps the bucket sizes of the series with adapt_period: false, and for custom presets', () => {
    expect(presetConfig(card(), builtIn('this_year'), false).series[0].statistics?.period).toBe('hour');
    const custom = presetConfig(card(), preset({ config: { graph_span: '1y' } }), true);
    expect(custom.series[0].statistics?.period).toBe('hour');
  });

  it('marks the 5-minute statistics it picks, which give way to the hourly ones where they are purged', () => {
    const own = { series: [{ entity: 'sensor.a', statistics: { type: 'change' as const, period: '5minute' as const } }] };
    const marked = (...args: [Parameters<typeof presetConfig>[1], boolean?, Parameters<typeof presetConfig>[3]?]) =>
      (presetConfig(own as ChartCardExternalConfig, args[0], args[1] ?? true, args[2]).series[0] as { period_picked?: true })
        .period_picked;
    expect(marked(builtIn('last_6h'))).toBe(true);
    expect(marked(builtIn('today'))).toBeUndefined();
    // Their own
    expect(marked(builtIn('last_6h'), false)).toBeUndefined();
    expect(marked(builtIn('last_30d', { config: { all_series_config: { statistics: { period: '5minute' } } } }))).toBeUndefined();
    // The sampling of the calendar's pop-up, over the preset's
    expect(marked(builtIn('today'), true, '5minute')).toBe(true);
    expect(marked(builtIn('last_6h'), true, 'hour')).toBeUndefined();
  });

  it('sets the sampling picked in the pop-up on the series that group their data, over everything else', () => {
    const cfg = presetConfig(
      card(),
      builtIn('this_month', { config: { series: [{ index: 1, group_by: { duration: '5min' } }] } }),
      true,
      'week',
    );
    expect(cfg.series[0].statistics).toEqual({ type: 'change', period: 'week' });
    expect(cfg.series[1].group_by).toEqual({ func: 'avg', duration: '1w' });
    expect(cfg.series[2].group_by).toBeUndefined();
    expect(cfg.series[3].group_by).toEqual({ duration: '5min' });
    const custom = presetConfig(card(), preset({}), false, '5minute');
    expect(custom.series[0].statistics?.period).toBe('5minute');
    expect(custom.series[1].group_by?.duration).toBe('5min');
  });

  it('leaves the buckets of group_by alone on a category chart, whose group_by covers the whole window', () => {
    const bar = card({ chart_type: 'bar' });
    const adapted = presetConfig(bar, builtIn('this_year'), true);
    expect(adapted.series[0].statistics).toEqual({ type: 'change', period: 'month' });
    expect(adapted.series[1].group_by).toEqual({ func: 'avg', duration: '1h' });
    expect(presetConfig(bar, builtIn('this_month'), true, 'week').series[1].group_by).toEqual({ func: 'avg', duration: '1h' });
  });

  it('leaves the statistics of a series with a cycle alone: their period is that of its slots', () => {
    const statistics = { type: 'change' as const };
    const bar = card({ chart_type: 'bar', series: [{ entity: 'sensor.a', statistics, cycle: 'day' }, { entity: 'sensor.a', statistics }] });
    for (const config of [presetConfig(bar, builtIn('this_year'), true), presetConfig(bar, preset({}), false, 'month')]) {
      expect(config.series.map((serie) => serie.statistics?.period)).toEqual([undefined, 'month']);
    }
  });

  it('leaves the buckets alone too when it is the preset that sets the cycle', () => {
    const usual = { chart_type: 'bar' as const, all_series_config: { cycle: 'week' as const } };
    const adapted = presetConfig(card(), builtIn('last_year', { config: usual }), true);
    expect(adapted.series.map((serie) => [serie.cycle, serie.statistics?.period, serie.group_by?.duration]).slice(0, 2)).toEqual([
      ['week', 'hour', undefined],
      ['week', undefined, '1h'],
    ]);
    const one = presetConfig(card(), builtIn('last_year', { config: { chart_type: 'bar', series: [{ index: 1, cycle: 'week' }] } }), true);
    expect(one.series[1].group_by?.duration).toBe('1h');
  });

  it('leaves the length of the points of an xy chart alone, also when it is the preset that makes the chart one', () => {
    const statistics = { type: 'change' as const };
    const series = [{ entity: 'sensor.a', x: 'sensor.b', statistics, group_by: { duration: '1d' } }, { entity: 'sensor.a', x: 'sensor.b', group_by: { func: 'avg' as const } }];
    const kept = [[undefined, '1d'], [undefined, undefined]];
    const buckets = (config: ReturnType<typeof presetConfig>) => config.series.map((serie) => [serie.statistics?.period, serie.group_by?.duration]);
    expect(buckets(presetConfig(card({ chart_type: 'xy', series }), builtIn('this_year'), true))).toEqual(kept);
    expect(buckets(presetConfig(card({ series }), builtIn('this_year', { config: { chart_type: 'xy' } }), true))).toEqual(kept);
  });

  it('gives the statistics of the entries of a category chart the bucket size too', () => {
    const bar = card({
      chart_type: 'bar',
      series: [{ name: 'Energy', entities: [{ entity: 'sensor.a', statistics: { type: 'change', period: 'hour' } }, { entity: 'sensor.b' }] }],
    });
    const entries = (config: ChartCardExternalConfig) => config.series[0].entities?.map((entry) => entry.statistics);
    expect(entries(presetConfig(bar, builtIn('this_year'), true))).toEqual([{ type: 'change', period: 'month' }, undefined]);
    expect(entries(presetConfig(bar, preset({}), false, 'week'))).toEqual([{ type: 'change', period: 'week' }, undefined]);
  });

  it('compares the series on the category charts that draw a previous period only', () => {
    const compares = (chart_type: ChartCardExternalConfig['chart_type']) =>
      presetConfig(card({ chart_type }), preset({}), false, undefined, ['-1span']).series[0].compare;
    expect(compares('bar')).toEqual(['-1span']);
    expect(compares('radar')).toEqual(['-1span']);
    expect(compares('line')).toEqual(['-1span']);
    expect(compares('polarArea')).toBeUndefined();
    expect(compares('funnel')).toBeUndefined();
    expect(compares('treemap')).toBeUndefined();
  });

  it("merges the card's all_series_config into the series, as a default", () => {
    const cfg = presetConfig(
      card({ all_series_config: { type: 'column', statistics: { type: 'max' } } }),
      preset({}),
      true,
    );
    expect(cfg.all_series_config).toBeUndefined();
    expect(cfg.series[0]).toEqual({ entity: 'sensor.a', type: 'column', statistics: { type: 'change', period: 'hour' } });
    expect(cfg.series[2]).toEqual({ entity: 'sensor.c', type: 'column', statistics: { type: 'max' } });
  });

  it("keeps a series' own name parts whole, as a card without presets", () => {
    const parts = card({ all_series_config: { name: [{ type: 'area' }, { type: 'entity' }] } });
    parts.series = [{ entity: 'sensor.a', name: [{ type: 'device' }] }, { entity: 'sensor.b' }];
    expect(presetConfig(parts, preset({}), true).series.map((serie) => serie.name)).toEqual([
      [{ type: 'device' }],
      [{ type: 'area' }, { type: 'entity' }],
    ]);
  });

  it("applies a preset's all_series_config over the series' own values", () => {
    const cfg = presetConfig(card(), preset({ config: { all_series_config: { statistics: { period: 'week' } } } }), true);
    expect(cfg.series[0].statistics).toEqual({ type: 'change', period: 'week' });
    expect(cfg.series[2].statistics).toEqual({ period: 'week' });
  });

  it('applies in order: series, card all_series_config, built-in bucket, preset all_series_config, preset series', () => {
    const cfg = presetConfig(
      card({ all_series_config: { statistics: { type: 'max', period: '5minute' } } }),
      builtIn('this_year', {
        config: {
          all_series_config: { color: 'red' },
          series: [{ entity: 'sensor.a', color: 'blue', statistics: { period: 'day' } }],
        },
      }),
      true,
    );
    expect(cfg.series[0]).toEqual({
      entity: 'sensor.a',
      color: 'blue',
      statistics: { type: 'change', period: 'day' },
    });
    expect(cfg.series[2]).toEqual({ entity: 'sensor.c', color: 'red', statistics: { type: 'max', period: 'month' } });
  });

  it('picks the series to change by index, or by entity and attribute', () => {
    const cfg = presetConfig(
      card(),
      preset({
        config: {
          series: [
            { index: 2, color: 'green' },
            { entity: 'sensor.c', attribute: 'power', color: 'pink' },
            { entity: 'sensor.b', name: 'B' },
          ],
        },
      }),
      true,
    );
    expect(cfg.series[2]).toEqual({ entity: 'sensor.c', color: 'green' });
    expect(cfg.series[3].color).toBe('pink');
    expect(cfg.series[1].name).toBe('B');
    expect(cfg.series).toHaveLength(4);
  });

  it('refuses a series change that matches no series, or several', () => {
    const run = (series: object[]) => () => presetConfig(card(), preset({ name: 'x', config: { series } }), true);
    expect(run([{ entity: 'sensor.z' }])).toThrow(/range_selector.presets\['x'\].config.series\[0\]: no series/);
    expect(run([{ entity: 'sensor.c' }])).toThrow(/series\[0\]: 2 series have entity 'sensor.c'.*`id`/);
    expect(run([{ id: 'z' }])).toThrow(/series\[0\]: no series has id 'z'/);
    expect(run([{ index: 4 }])).toThrow(/series\[0\]: no series at index 4/);
    expect(run([{ color: 'red' }])).toThrow(/series\[0\]: set `id`, `entity` or `index`/);
  });

  it('picks the series to change by id', () => {
    const series = [{ entity: 'sensor.c', id: 'low' }, { entity: 'sensor.c', id: 'high' }];
    const cfg = presetConfig(card({ series }), preset({ config: { series: [{ id: 'high', color: 'pink' }] } }), true);
    expect(cfg.series).toEqual([{ entity: 'sensor.c', id: 'low' }, { entity: 'sensor.c', id: 'high', color: 'pink' }]);
  });

  it("replaces the card's span and arrays, and merges objects", () => {
    const cfg = presetConfig(
      card({ header: { show: true, title: 'A' }, yaxis: [{ id: 'a' }, { id: 'b' }] }),
      preset({ config: { span: { end: 'day' }, header: { title: 'B' }, yaxis: [{ id: 'c' }] } }),
      true,
    );
    expect(cfg.span).toEqual({ end: 'day' });
    expect(cfg.header).toEqual({ show: true, title: 'B' });
    expect(cfg.yaxis).toEqual([{ id: 'c' }]);
  });

  it('leaves the card config untouched', () => {
    const original = card({ all_series_config: { color: 'red' } });
    const copy = JSON.parse(JSON.stringify(original));
    presetConfig(original, builtIn('this_year', { config: { series: [{ index: 0, name: 'x' }] } }), true);
    expect(original).toEqual(copy);
  });
});

describe('rangeNow', () => {
  it('is now at step 0', () => {
    expect(rangeNow(paris('2026-12-09 14:20'), dur('1w'), 0, TZ)).toBe(paris('2026-12-09 14:20'));
  });

  it('moves now by whole steps, following the calendar', () => {
    expect(isoParis(rangeNow(paris('2026-12-09 14:20'), dur('1w'), -1, TZ))).toBe('2026-12-02 14:20');
    expect(isoParis(rangeNow(paris('2026-12-09 14:20'), dur('1w'), 2, TZ))).toBe('2026-12-23 14:20');
    expect(isoParis(rangeNow(paris('2026-03-31 12:00'), dur('1month'), -1, TZ))).toBe('2026-02-28 12:00');
    // Across the switch to summer time: a calendar day, 23 hours
    expect(isoParis(rangeNow(paris('2026-03-30 12:00'), dur('1d'), -1, TZ))).toBe('2026-03-29 12:00');
    expect(isoParis(rangeNow(paris('2026-12-09 14:20'), dur('24h'), -1, TZ))).toBe('2026-12-08 14:20');
  });

  // The 15:00-23:00 session of each weekday
  const session = (ts: number) => spanDates(ts, dur('8h'), { start: 'day' }, parseOffset('+15h', 'p'), TZ);
  const weekend = (ts: number) => [0, 6].includes(moment.tz(session(ts).start.getTime(), TZ).day());
  const skipped = (now: number, shift: number, skip: (ts: number) => boolean) =>
    isoParis(session(rangeNow(now, dur('1d'), shift, TZ, skip)).start.getTime());

  it('skips the windows the skip rule rejects, at now too', () => {
    // Friday 11 December 2026
    expect(skipped(paris('2026-12-11 18:00'), 0, weekend)).toBe('2026-12-11 15:00');
    // Saturday and Sunday show Friday
    expect(skipped(paris('2026-12-12 18:00'), 0, weekend)).toBe('2026-12-11 15:00');
    expect(skipped(paris('2026-12-13 18:00'), 0, weekend)).toBe('2026-12-11 15:00');
    // Monday: one step back is Friday, two is Thursday
    expect(skipped(paris('2026-12-14 18:00'), -1, weekend)).toBe('2026-12-11 15:00');
    expect(skipped(paris('2026-12-14 18:00'), -2, weekend)).toBe('2026-12-10 15:00');
    // Sunday (shows Friday): one step forward is Monday, one back is Thursday
    expect(skipped(paris('2026-12-13 18:00'), 1, weekend)).toBe('2026-12-14 15:00');
    expect(skipped(paris('2026-12-13 18:00'), -1, weekend)).toBe('2026-12-10 15:00');
  });

  it('skips a session that has not started yet', () => {
    const now = paris('2026-12-11 10:00');
    const future = (ts: number) => session(ts).start.getTime() > now;
    expect(skipped(now, 0, future)).toBe('2026-12-10 15:00');
    expect(skipped(now, -1, future)).toBe('2026-12-09 15:00');
  });

  it('gives up on a skip rule that skips everything', () => {
    expect(rangeNow(paris('2026-12-11 18:00'), dur('1d'), -1, TZ, () => true)).toBe(paris('2026-12-10 18:00'));
  });

  it('gives the previous window of a calendar span', () => {
    const now = rangeNow(paris('2026-12-09 14:20'), dur('1w'), -1, TZ);
    const { start, end } = spanDates(now, dur('1w'), { start: 'isoWeek' }, undefined, TZ);
    expect([isoParis(start.getTime()), isoParis(end.getTime())]).toEqual(['2026-11-30 00:00', '2026-12-07 00:00']);
  });
});

describe('rangeLabel', () => {
  const now = paris('2026-12-09 14:20');
  const label = (
    start: string,
    end: string,
    graphSpan: string,
    span: object | undefined,
    extra: { shift?: number; rangeLabel?: string; pinned?: boolean } = {},
  ) =>
    // The browser's Intl decides the spaces (thin or not) and commas: compare the words
    rangeLabel({
      start: paris(start),
      end: paris(end),
      now,
      shift: extra.shift ?? 0,
      graphSpan: dur(graphSpan),
      span,
      lang: 'en-GB',
      timezone: TZ,
      rangeLabel: extra.rangeLabel,
      pinned: extra.pinned,
      hass: {} as HomeAssistant,
    }).replace(/[\u2009\u202f\u00a0]/g, ' ');

  it('names the day relative to today, or gives its date', () => {
    expect(label('2026-12-09', '2026-12-10', '1d', { start: 'day' })).toBe('Today');
    expect(label('2026-12-08', '2026-12-09', '1d', { start: 'day', offset: '-1d' })).toBe('Yesterday');
    expect(label('2026-12-10', '2026-12-11', '1d', { start: 'day' })).toBe('Tomorrow');
    expect(label('2026-12-07', '2026-12-08', '1d', { start: 'day' })).toBe('Mon 7 Dec');
    expect(label('2025-12-08', '2025-12-09', '1d', { start: 'day' })).toBe('Mon, 8 Dec 2025');
  });

  it('gives the days of a week, the month or the year', () => {
    expect(label('2026-12-07', '2026-12-14', '1w', { start: 'isoWeek' })).toBe('7 – 13 Dec');
    expect(label('2026-11-30', '2026-12-07', '1w', { start: 'isoWeek' })).toBe('30 Nov – 6 Dec');
    expect(label('2026-12-01', '2027-01-01', '1month', { start: 'month' })).toBe('December 2026');
    expect(label('2026-01-01', '2027-01-01', '1year', { start: 'year' })).toBe('2026');
  });

  it('gives the year of a week only when it is not the current one, once', () => {
    expect(label('2025-12-22', '2025-12-29', '1w', { start: 'isoWeek' })).toBe('22 – 28 Dec 2025');
    expect(label('2025-12-29', '2026-01-05', '1w', { start: 'isoWeek' })).toBe('29 Dec – 4 Jan 2026');
    expect(label('2026-12-28', '2027-01-04', '1w', { start: 'isoWeek' })).toBe('28 Dec – 3 Jan 2027');
  });

  it('says how long a rolling window ending now is', () => {
    expect(label('2026-12-08 14:20', '2026-12-09 14:20', '24h', undefined)).toBe('Last 24 hours');
    expect(label('2026-12-02 14:20', '2026-12-09 14:20', '7d', undefined)).toBe('Last 7 days');
    expect(label('2026-12-09 13:20', '2026-12-09 14:20', '1h', undefined)).toBe('Last hour');
    expect(label('2026-12-09 12:50', '2026-12-09 14:20', '90min', undefined)).toBe('Last 90 minutes');
    expect(label('2025-12-09 14:20', '2026-12-09 14:20', '1y', undefined)).toBe('Last year');
  });

  it('gives the dates and times of any other window', () => {
    expect(label('2026-11-25 14:20', '2026-12-02 14:20', '7d', undefined, { shift: -1 })).toBe(
      '25 Nov, 14:20 – 2 Dec, 14:20',
    );
    expect(label('2026-12-09 06:00', '2026-12-09 18:00', '12h', { start: 'hour' })).toBe('9 Dec, 06:00–18:00');
  });

  it('gives the dates of a period picked in the calendar, its hours unless whole days', () => {
    const pinned = { pinned: true };
    expect(label('2026-12-07', '2026-12-14', '7d', undefined, pinned)).toBe('7 – 13 Dec 2026');
    expect(label('2026-12-09', '2026-12-10', '1d', undefined, pinned)).toBe('9 Dec 2026');
    expect(label('2026-12-07 08:00', '2026-12-13 20:30', '6d', undefined, pinned)).toBe('7 Dec, 08:00 – 13 Dec, 20:30');
    expect(label('2026-11-25', '2026-12-02', '7d', undefined, { ...pinned, shift: -1 })).toBe('25 Nov – 1 Dec 2026');
  });

  it('gives the year of dates and times in another one', () => {
    expect(label('2024-12-15 08:00', '2024-12-15 18:00', '10h', undefined, { pinned: true })).toBe('15 Dec 2024, 08:00–18:00');
    expect(label('2025-11-15 10:00', '2025-12-15 10:00', '30d', undefined, { shift: -12 })).toBe(
      '15 Nov 2025, 10:00 – 15 Dec 2025, 10:00',
    );
  });

  it("uses the preset's range_label: a moment format of the start, or EVAL: code", () => {
    expect(label('2026-01-01', '2027-01-01', '1year', { start: 'year' }, { rangeLabel: 'YYYY' })).toBe('2026');
    expect(label('2026-12-07', '2026-12-14', '1w', { start: 'isoWeek' }, { rangeLabel: '[Week] W' })).toBe('Week 50');
    expect(
      label('2026-12-07', '2026-12-14', '1w', { start: 'isoWeek' }, {
        rangeLabel: 'EVAL:(start, end) => start.toISOString() + " to " + end.toISOString()',
      }),
    ).toBe('2026-12-06T23:00:00.000Z to 2026-12-13T22:59:59.999Z');
    expect(
      label('2026-12-07', '2026-12-14', '1w', { start: 'isoWeek' }, {
        rangeLabel: '[[[ return start.toISOString() + " to " + end.toISOString() ]]]',
      }),
    ).toBe('2026-12-06T23:00:00.000Z to 2026-12-13T22:59:59.999Z');
  });
});

describe('rangeLabelSamples', () => {
  const now = paris('2026-12-09 14:20');
  const samples = (graphSpan: string, span?: ChartCardSpanExtConfig, rangeLabel?: string, from = now) => {
    const { thisYear, all } = rangeLabelSamples(
      { now, graphSpan: dur(graphSpan), span, lang: 'en-GB', timezone: TZ, rangeLabel, hass: {} as HomeAssistant },
      from,
      rangeStep(dur(graphSpan), span),
      (ts) => spanDates(ts, dur(graphSpan), span, undefined, TZ),
    );
    const plain = (texts: string[]) => texts.map((text) => text.replace(/[\u2009\u202f\u00a0]/g, ' '));
    return { thisYear: plain(thisYear), all: plain(all) };
  };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  it('has the names of the days around now, and every weekday and month', () => {
    const { thisYear } = samples('1d', { start: 'day' });
    expect(thisYear).toEqual(expect.arrayContaining(['Today', 'Yesterday', 'Tomorrow']));
    for (const name of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', ...MONTHS]) expect(thisYear.join(' ')).toContain(name);
  });

  it('keeps the texts with another year apart: they are only needed once the chart goes there', () => {
    for (const [graphSpan, start] of [['1d', 'day'], ['1w', 'isoWeek']] as const) {
      const { thisYear, all } = samples(graphSpan, { start });
      expect(thisYear.join(' ')).not.toMatch(/20\d\d/);
      expect(all).toEqual(expect.arrayContaining(thisYear));
      for (const month of MONTHS) expect(all.join(' ')).toMatch(new RegExp(`${month}\\w* 2025`));
    }
    expect(samples('1w', { start: 'isoWeek' }).all).toContain('29 Dec – 4 Jan 2026');
  });

  it('has every month of the year, even in January', () => {
    const january = paris('2026-01-03 10:00');
    const { thisYear } = samples('1w', { start: 'isoWeek' }, undefined, january);
    for (const month of MONTHS) expect(thisYear.join(' ')).toContain(month);
    expect(samples('1month', { start: 'month' }, undefined, january).thisYear).toHaveLength(12);
  });

  it('has the length of a rolling window, and its dates once moved', () => {
    const { thisYear } = samples('24h');
    expect(thisYear).toContain('Last 24 hours');
    expect(thisYear).toContain('7 Dec, 14:20 – 8 Dec, 14:20');
  });

  it('gives each text once, and few of them however short the steps', () => {
    expect(samples('1year', { start: 'year' }, '[Same]').all).toEqual(['Same']);
    expect(samples('1min').all.length).toBeLessThan(250);
  });

  it('leaves out the periods whose range_label code fails', () => {
    const { all } = samples('1month', { start: 'month' }, '[[[ if (start.getMonth() === 4) throw new Error("no"); return "M" + start.getMonth(); ]]]');
    expect(all).toContain('M3');
    expect(all).not.toContain('M4');
  });
});

describe('breakAfterDash', () => {
  it('lets a range go on a second line after its dash only', () => {
    expect(breakAfterDash('13 Jun, 12:00 – 14 Jun, 12:00')).toBe('13\u00a0Jun,\u00a012:00\u00a0– 14\u00a0Jun,\u00a012:00');
    expect(breakAfterDash('mine - yours')).toBe('mine\u00a0- yours');
    // Intl's thin spaces
    expect(breakAfterDash('7\u2009–\u200913 Dec')).toBe('7\u202f–\u200913\u00a0Dec');
  });

  it('keeps any other text on a line', () => {
    expect(breakAfterDash('Last 24 hours')).toBe('Last\u00a024\u00a0hours');
  });
});

describe('rangeNeedsYear', () => {
  const needsYear = (start: string, end: string, now = '2026-12-09 14:20') => rangeNeedsYear(paris(start), paris(end), paris(now), TZ);

  it('needs no room for a year in the current one', () => {
    expect(needsYear('2026-12-07', '2026-12-14')).toBe(false);
    expect(needsYear('2026-01-01', '2027-01-01')).toBe(false);
    expect(needsYear('2026-02-01', '2026-02-02', '2026-02-01 00:10')).toBe(false);
  });

  it('needs it for a period in another year, even in part', () => {
    expect(needsYear('2025-12-22', '2025-12-29')).toBe(true);
    expect(needsYear('2025-12-29', '2026-01-05')).toBe(true);
    expect(needsYear('2026-12-28', '2027-01-04')).toBe(true);
  });

  it('needs it all January: the previous year is a few clicks away', () => {
    expect(needsYear('2026-01-19', '2026-01-26', '2026-01-20 10:00')).toBe(true);
    expect(needsYear('2026-01-31', '2026-02-01', '2026-01-31 23:50')).toBe(true);
  });
});

describe('followedPreset', () => {
  const card = {
    type: 'custom:apexcharts-card',
    graph_span: '1h',
    span: { end: 'hour' },
    series: [{ entity: 'sensor.a', group_by: { func: 'avg', duration: '1min' } }],
  } as ChartCardExternalConfig;

  it('gives a follower the window of the main card, and its bucket size when the main card adapts it', () => {
    const config = presetConfig(card, followedPreset('this_week', { graph_span: '1w', span: { start: 'isoWeek' } }), true);
    expect(config.graph_span).toBe('1w');
    expect(config.span).toEqual({ start: 'isoWeek' });
    expect(config.series[0].group_by?.duration).toBe('1d');
  });

  it('drops the span of the follower when the main card has none, and keeps its buckets without adapt', () => {
    const config = presetConfig(card, followedPreset('mine', { graph_span: '6h' }), false);
    expect(config.graph_span).toBe('6h');
    expect(config.span).toBeUndefined();
    expect(config.series[0].group_by?.duration).toBe('1min');
  });
});

describe('rangeControls', () => {
  const selector = (presets: string[], navigation?: boolean) => parseRangeSelector({ presets, navigation });

  it('shows the presets and the arrows of a card', () => {
    expect(rangeControls(selector(['today', 'this_week'], true), false)).toEqual({ presets: true, navigation: true, compare: false });
    expect(rangeControls(selector(['today', 'this_week']), false)).toEqual({ presets: true, navigation: false, compare: false });
  });

  it('hides a single preset: the arrows only, or nothing without them', () => {
    expect(rangeControls(selector(['today'], true), false)).toEqual({ presets: false, navigation: true, compare: false });
    expect(rangeControls(selector(['today']), false)).toBeUndefined();
  });

  it('shows the calendar even alone: its pop-up has the ranges', () => {
    expect(rangeControls(selector(['calendar']), false)).toEqual({ presets: true, navigation: false, compare: false });
  });

  it('shows the compare control even with a single preset and no arrows', () => {
    expect(rangeControls(parseRangeSelector({ presets: ['today'], compare: 2 }), false)).toEqual({
      presets: false,
      navigation: false,
      compare: true,
    });
  });

  it('shows nothing on a follower, nor without a range_selector', () => {
    expect(rangeControls(selector(['today', 'this_week'], true), true)).toBeUndefined();
    expect(rangeControls(undefined, false)).toBeUndefined();
  });
});

describe('range_selector compare', () => {
  it('has none unless asked', () => {
    expect(selector({}).compare).toBeUndefined();
    expect(selector({ compare: false }).compare).toBeUndefined();
  });

  it('offers the previous period with true, each of the N previous periods with a number N', () => {
    expect(selector({ compare: true }).compare).toEqual({ choices: ['-1span'], default: [] });
    expect(selector({ compare: 3 }).compare).toEqual({ choices: ['-1span', '-2span', '-3span'], default: [] });
    expect(selector({ compare: {} }).compare).toEqual({ choices: ['-1span'], default: [] });
  });

  it('takes a list of choices: a number is that previous period, or an offset', () => {
    expect(selector({ compare: [1, '-1y'] }).compare).toEqual({ choices: ['-1span', '-1y'], default: [] });
    expect(selector({ compare: [2, 1] }).compare).toEqual({ choices: ['-2span', '-1span'], default: [] });
  });

  it('offers a period once, however it is written', () => {
    expect(selector({ compare: [1, '-1span', '-1y', '-1y'] }).compare).toEqual({ choices: ['-1span', '-1y'], default: [] });
    expect(selector({ compare: { choices: [1, '-1span'], default: ['-1span', 1] } }).compare?.default).toEqual(['-1span']);
  });

  it('starts with the choices of default ticked: one, or a list of them', () => {
    expect(selector({ compare: { default: 1 } }).compare).toEqual({ choices: ['-1span'], default: ['-1span'] });
    expect(selector({ compare: { choices: [1, '-1y'], default: '-1y' } }).compare?.default).toEqual(['-1y']);
    // In the order of the choices
    expect(selector({ compare: { choices: [1, 2, '-1y'], default: ['-1y', 1] } }).compare?.default).toEqual(['-1span', '-1y']);
    expect(selector({ compare: { choices: [1, '-1y'], default: 0 } }).compare?.default).toEqual([]);
  });

  it('refuses a choice that is no previous period nor offset, and a default not among the choices', () => {
    expect(() => selector({ compare: [] })).toThrow(/range_selector.compare/);
    expect(() => selector({ compare: [1, '1y'] })).toThrow(/range_selector.compare/);
    expect(() => selector({ compare: [0] })).toThrow(/range_selector.compare/);
    expect(() => selector({ compare: 0 })).toThrow(/range_selector.compare/);
    expect(() => selector({ compare: 1.5 })).toThrow(/range_selector.compare/);
    expect(() => selector({ compare: { choices: [1, '-1y'], default: 2 } })).toThrow(/range_selector.compare.default/);
    expect(() => selector({ compare: { choices: [1, 2], default: ['-1y'] } })).toThrow(/range_selector.compare.default/);
  });

  describe('presetConfig', () => {
    const card: ChartCardExternalConfig = {
      type: 'custom:apexcharts-card',
      graph_span: '1w',
      series: [{ entity: 'sensor.a' }, { entity: 'sensor.b', compare: false }, { entity: 'sensor.c', compare: 1 }],
    };
    const preset: RangePreset = { name: 'p', label: 'p' };

    it('compares the series without a compare of their own with the periods ticked', () => {
      const cfg = presetConfig(card, preset, true, undefined, ['-1span', '-1y']);
      expect(cfg.series.map((s) => s.compare)).toEqual([['-1span', '-1y'], false, 1]);
    });

    it("leaves the series alone with none ticked, and the preset's own compare wins", () => {
      expect(presetConfig(card, preset, true, undefined, []).series.map((s) => s.compare)).toEqual([undefined, false, 1]);
      const own = { ...preset, config: { series: [{ index: 0, compare: 3 }] } };
      expect(presetConfig(card, own, true, undefined, ['-1y']).series[0].compare).toBe(3);
    });
  });

  it('names each choice by its offset, graph_spans counted in the graph_span', () => {
    expect(compareChoices(['-1span', '-2span', '-1y'], '1w', 'en')).toEqual([
      { value: '-1span', label: 'vs -1w', short: '-1w' },
      { value: '-2span', label: 'vs -2w', short: '-2w' },
      { value: '-1y', label: 'vs -1y', short: '-1y' },
    ]);
    expect(compareChoices(['-1span'], '1month', 'en')[0].label).toBe('vs -1 mth');
  });

  it('ticks and unticks a choice, keeping the order of the choices', () => {
    const choices = ['-1span', '-2span', '-1y'];
    expect(tickCompare(choices, [], '-1y', true)).toEqual(['-1y']);
    expect(tickCompare(choices, ['-1y'], '-1span', true)).toEqual(['-1span', '-1y']);
    expect(tickCompare(choices, ['-1span', '-1y'], '-1span', false)).toEqual(['-1y']);
  });

  it('sums up the periods ticked: the button shows the one ticked, or how many', () => {
    expect(comparePicked([], '1w', 'en')).toEqual({ label: 'No comparison', badge: '' });
    expect(comparePicked(['-1y'], '1w', 'en')).toEqual({ label: 'vs -1y', badge: '-1y' });
    expect(comparePicked(['-1span', '-1y'], '1w', 'en')).toEqual({ label: 'vs -1w, -1y', badge: '2' });
  });
});
