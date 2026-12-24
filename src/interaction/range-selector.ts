import { CardKey, formatOffset, localize } from '../i18n/localize';
import { HomeAssistant } from 'custom-card-helpers';
import { moment } from '../card/const';
import { Duration, parseDuration, subtractDuration } from '../data/duration';
import { evalString, isCode } from '../data/eval-hass';
import { isCompareOffset, resolveSpanOffset } from '../data/compare';
import {
  ChartCardExternalConfig,
  ChartCardRangePresetConfig,
  ChartCardRangePresetExtConfig,
  ChartCardRangeSelectorExtConfig,
  ChartCardSeriesExternalConfig,
  ChartCardSpanExtConfig,
  StatisticsPeriod,
} from '../types/types-config';
import { ChartCardSeriesConfig } from '../types/types';
import { withSeriesName } from '../series/entity-name';
import { drawsCompare, isCategoryChart } from '../series/category';
import { mergeDeep, mergeDeepConfig } from '../utils/utils';
import { parseRangeLayout, RangeLayout } from './range-layout';

/** The window of a built-in preset, and the label of its button */
export interface BuiltInRange {
  label: string;
  graph_span: string;
  span?: ChartCardSpanExtConfig;
}

export interface RangePreset {
  name: string;
  label: string;
  icon?: string;
  range_label?: string;
  // How far the arrows move this preset, the `EVAL:` code of the windows they skip, and how many steps they
  // can go past now
  step?: Duration;
  skip?: string;
  max?: number;
  config?: ChartCardRangePresetConfig;
  // Set when the preset is a built-in one, or extends one
  builtIn?: BuiltInRange;
  // The `calendar` preset: its pop-up picks a period, or one of its `ranges`, presets of their own
  calendar?: { sampling: boolean; ranges: RangePreset[] };
}

export interface RangeNavigation {
  show_range: boolean;
}

export interface RangeSelector {
  type: 'buttons' | 'dropdown';
  layout: RangeLayout;
  default: string;
  adapt_period: boolean;
  navigation?: RangeNavigation;
  // The compare control: the periods it offers, as series `compare` offsets (-1span, -1y), and those it starts with
  compare?: { choices: string[]; default: string[] };
  presets: RangePreset[];
}

// Their label is the text `range.<name>`
const CALENDAR_PRESETS: Record<string, Omit<BuiltInRange, 'label'>> = {
  today: { graph_span: '1d', span: { start: 'day' } },
  yesterday: { graph_span: '1d', span: { start: 'day', offset: '-1d' } },
  this_week: { graph_span: '1w', span: { start: 'week' } },
  last_week: { graph_span: '1w', span: { start: 'week', offset: '-1w' } },
  this_month: { graph_span: '1month', span: { start: 'month' } },
  last_month: { graph_span: '1month', span: { start: 'month', offset: '-1month' } },
  this_year: { graph_span: '1year', span: { start: 'year' } },
  last_year: { graph_span: '1year', span: { start: 'year', offset: '-1year' } },
};

export const CALENDAR = 'calendar';

// The ranges of the calendar's pop-up when it sets none: those the bar doesn't have already
const DEFAULT_RANGES = ['yesterday', 'last_week', 'last_month', 'last_year', 'last_24h', 'last_7d', 'last_30d'];

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/**
 * The built-in preset of that name: a calendar period (`today`, `this_week`, `last_month`...), or `last_`
 * followed by a duration for the window of that length ending now (`last_24h`, `last_7d`).
 */
export function builtInRange(name: string, lang?: string): BuiltInRange | undefined {
  const calendar = CALENDAR_PRESETS[name];
  if (calendar) return { ...clone(calendar), label: localize(lang, `range.${name}` as CardKey) };
  const match = /^last_(\d.*)$/.exec(name);
  if (!match) return undefined;
  try {
    if (parseDuration(match[1], name).ms <= 0) return undefined;
  } catch {
    return undefined;
  }
  return { label: match[1], graph_span: match[1] };
}

/** The `range_selector` of the config with its defaults, its presets resolved. Throws on a mistake. */
export function parseRangeSelector(conf: ChartCardRangeSelectorExtConfig, lang?: string): RangeSelector {
  if (!conf.presets?.length) throw new Error('range_selector.presets: at least one preset is needed');
  const barNames = conf.presets.map((entry) => (typeof entry === 'string' ? entry : entry.name));
  const presets = conf.presets.map((entry, index) => parsePreset(entry, `range_selector.presets[${index}]`, lang, barNames));
  const names = new Set<string>();
  presets.flatMap((preset) => [preset, ...(preset.calendar?.ranges ?? [])]).forEach((preset) => {
    if (names.has(preset.name)) throw new Error(`range_selector.presets: '${preset.name}' is there twice`);
    names.add(preset.name);
  });
  if (conf.default === CALENDAR) {
    throw new Error("range_selector.default: the calendar can't be the default, it has no dates before one is picked");
  }
  if (conf.default !== undefined && !names.has(conf.default)) {
    throw new Error(`range_selector.default: no preset is named '${conf.default}'`);
  }
  return {
    type: conf.type ?? 'buttons',
    layout: parseRangeLayout(conf),
    default: conf.default ?? firstShown(presets),
    adapt_period: conf.adapt_period ?? true,
    navigation: parseNavigation(conf.navigation),
    compare: parseCompare(conf.compare),
    presets,
  };
}

// A preset of the bar, or of the calendar's `ranges` (without `barNames`)
function parsePreset(
  entry: string | ChartCardRangePresetExtConfig,
  prefix: string,
  lang: string | undefined,
  barNames?: string[],
): RangePreset {
  const name = typeof entry === 'string' ? entry : entry.name;
  if (name === CALENDAR) {
    if (!barNames) throw new Error(`${prefix}: the calendar can't be a range`);
    return parseCalendar(typeof entry === 'string' ? { name } : entry, prefix, lang, barNames);
  }
  if (typeof entry !== 'string' && entry.ranges !== undefined) {
    throw new Error(`${prefix}.ranges: only the calendar preset has ranges`);
  }
  if (typeof entry === 'string') {
    const builtIn = builtInRange(entry, lang);
    if (!builtIn) {
      throw new Error(
        `${prefix}: '${entry}' is not a built-in preset (${Object.keys(CALENDAR_PRESETS).join(
          ', ',
        )}, or last_ followed by a duration, like last_24h). Your own presets need a name and a config.`,
      );
    }
    return { name: entry, label: rangeListLabel(builtIn, lang, barNames) ?? builtIn.label, builtIn };
  }
  const builtIn = builtInRange(entry.name, lang);
  const preset: RangePreset = {
    ...clone(entry),
    label: entry.label ?? (builtIn && (rangeListLabel(builtIn, lang, barNames) ?? builtIn.label)) ?? entry.name,
    step: entry.step === undefined ? undefined : parseStep(entry.step, `${prefix}.step`),
  };
  if (preset.step === undefined) delete preset.step;
  if (entry.max !== undefined && (!Number.isInteger(entry.max) || entry.max < 0)) {
    throw new Error(`${prefix}.max: '${entry.max}' must be a whole number, 0 or more`);
  }
  if (entry.skip !== undefined && !isCode(entry.skip)) {
    throw new Error(`${prefix}.skip: must be [[[ ]]] code returning true for a window to skip`);
  }
  if (builtIn) preset.builtIn = builtIn;
  return preset;
}

// A rolling built-in in the calendar's list (no `barNames`): "Last 24 hours", not just "24h" as on a button
function rangeListLabel(builtIn: BuiltInRange, lang: string | undefined, barNames?: string[]): string | undefined {
  if (barNames || builtIn.span) return undefined;
  return lastDurationLabel(parseDuration(builtIn.graph_span, 'graph_span'), lang);
}

// The `calendar` preset: its period is picked in its pop-up, so it has no step nor max of its own
function parseCalendar(
  entry: ChartCardRangePresetExtConfig,
  prefix: string,
  lang: string | undefined,
  barNames: string[],
): RangePreset {
  if (entry.max !== undefined) throw new Error(`${prefix}.max: the calendar has no max, its dates can be any`);
  if (entry.step !== undefined) {
    throw new Error(`${prefix}.step: the calendar has no step, its arrows move by the length of the period picked`);
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { ranges, sampling, step, max, ...rest } = clone(entry);
  const list = ranges === false ? [] : ranges ?? DEFAULT_RANGES.filter((name) => !barNames.includes(name));
  if (rest.skip !== undefined && !isCode(rest.skip)) {
    throw new Error(`${prefix}.skip: must be [[[ ]]] code returning true for a window to skip`);
  }
  const preset: RangePreset = {
    ...rest,
    name: CALENDAR,
    label: entry.label ?? localize(lang, 'range.custom'),
    icon: entry.icon ?? 'mdi:calendar',
    calendar: {
      sampling: sampling ?? true,
      ranges: list.map((range, index) => parsePreset(range, `${prefix}.ranges[${index}]`, lang)),
    },
  };
  return preset;
}

/** The preset of that name: in the bar, or among the calendar's ranges */
export function findPreset(selector: RangeSelector | undefined, name: string | undefined): RangePreset | undefined {
  if (!selector || name === undefined) return undefined;
  for (const preset of selector.presets) {
    if (preset.name === name) return preset;
    const range = preset.calendar?.ranges.find((r) => r.name === name);
    if (range) return range;
  }
  return undefined;
}

// The preset shown first when none is the default: the calendar has no dates before one is picked
function firstShown(presets: RangePreset[]): string {
  const first = presets.find((preset) => !preset.calendar) ?? presets.find((preset) => preset.calendar?.ranges.length)?.calendar?.ranges[0];
  if (!first) throw new Error('range_selector.presets: the calendar needs another preset or a range to start on');
  return first.name;
}

function parseNavigation(conf: ChartCardRangeSelectorExtConfig['navigation']): RangeNavigation | undefined {
  if (!conf) return undefined;
  const options = conf === true ? {} : conf;
  return { show_range: options.show_range ?? true };
}

function parseCompare(conf: ChartCardRangeSelectorExtConfig['compare']): RangeSelector['compare'] {
  if (conf === undefined || conf === false) return undefined;
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 1;
  if (typeof conf === 'number' && !count(conf)) {
    throw new Error(`range_selector.compare: '${conf}' must be a number of periods, 1 or more`);
  }
  const options =
    conf === true ? {} : typeof conf === 'number' ? { choices: Array.from({ length: conf }, (_, i) => i + 1) } : Array.isArray(conf) ? { choices: conf } : conf;
  const given = options.choices ?? [1];
  if (!given.length || !given.every((c) => count(c) || isCompareOffset(c))) {
    const prefix = Array.isArray(conf) ? 'range_selector.compare' : 'range_selector.compare.choices';
    throw new Error(`${prefix}: '${JSON.stringify(given)}' must be previous periods (1, 2...) or offsets (-1y, -1span)`);
  }
  // A number N is the Nth previous period
  const offset = (choice: number | string) => (typeof choice === 'number' ? `-${choice}span` : choice);
  // A period offered once, however it's written (1 and -1span)
  const choices = [...new Set(given.map(offset))];
  const first = options.default ?? [];
  const ticked = (Array.isArray(first) ? first : first === 0 ? [] : [first]).map(offset);
  if (!ticked.every((choice) => choices.includes(choice))) {
    throw new Error(`range_selector.compare.default: '${JSON.stringify(first)}' must be among the choices: ${given.join(', ')}`);
  }
  return { choices, default: choices.filter((choice) => ticked.includes(choice)) };
}

/** The choices of the compare control, each named by its offset, graph_spans counted in that graph_span */
export function compareChoices(choices: string[], graphSpan: string, lang?: string): { value: string; label: string; short: string }[] {
  return choices.map((value) => {
    const short = formatOffset(resolveSpanOffset(value, graphSpan), lang);
    return { value, label: localize(lang, 'compare.vs', { offset: short }), short };
  });
}

/** The choices ticked once `value` is ticked or unticked, in the order of the choices */
export function tickCompare(choices: string[], picked: string[], value: string, on: boolean): string[] {
  return choices.filter((choice) => (choice === value ? on : picked.includes(choice)));
}

/** What the compare control says of the periods ticked; beside its icon, the one ticked or how many */
export function comparePicked(picked: string[], graphSpan: string, lang?: string): { label: string; badge: string } {
  if (!picked.length) return { label: localize(lang, 'range.compare_off'), badge: '' };
  const shorts = compareChoices(picked, graphSpan, lang).map((choice) => choice.short);
  return { label: localize(lang, 'compare.vs', { offset: shorts.join(', ') }), badge: shorts.length === 1 ? shorts[0] : String(shorts.length) };
}

function parseStep(value: string, prefix: string): Duration {
  const step = parseDuration(value, prefix);
  if (step.ms <= 0) throw new Error(`${prefix}: '${value}' must be a positive duration`);
  return step;
}

/**
 * How far the arrows move the chart when no `step` is set: its graph_span, or one unit of its `span` when the
 * graph_span is shorter (8h from the start of the day must move a whole day, or the arrows land on the same day) or
 * as long (24h doesn't follow clock changes, a day does).
 */
export function rangeStep(graphSpan: Duration, span: ChartCardSpanExtConfig | undefined): Duration {
  const unit = span?.start ?? span?.end;
  if (!unit) return graphSpan;
  const one = parseDuration(`1${unit === 'isoWeek' ? 'week' : unit}`, 'span');
  return graphSpan.ms <= one.ms ? one : graphSpan;
}

// The sampling picked in the calendar's pop-up: a statistics period, and the group_by duration that matches it
export const SAMPLINGS: Record<StatisticsPeriod, string> = {
  '5minute': '5min',
  hour: '1h',
  day: '1d',
  week: '1w',
  month: '1month',
};

// Sets the bucket size of the series that group their data: statistics, or a group_by function other than raw
// Not the group_by of a category chart, which covers the whole window
function setBucket(config: ChartCardExternalConfig, period: StatisticsPeriod) {
  const groups = !isCategoryChart(config.chart_type);
  const setPeriod = (serie: { statistics?: ChartCardSeriesExternalConfig['statistics'] } & Pick<ChartCardSeriesConfig, 'period_picked'>) => {
    serie.statistics = { ...serie.statistics, period };
    if (period === '5minute') serie.period_picked = true;
    else delete serie.period_picked;
  };
  config.series.forEach((serie: ChartCardSeriesExternalConfig & Pick<ChartCardSeriesConfig, 'period_picked'>) => {
    // An entry's own statistics would replace its series' period
    serie.entities?.forEach((entry) => entry.statistics && setPeriod(entry));
    // A cycle has its own slots, whatever the window, and an xy chart its points
    if (serie.cycle || config.chart_type === 'xy') return;
    if (serie.statistics) setPeriod(serie);
    else if (groups && serie.group_by?.func && serie.group_by.func !== 'raw') {
      serie.group_by = { ...serie.group_by, duration: SAMPLINGS[period] };
    }
  });
}

/** The bucket size that suits a window of that length, for `statistics.period` and for `group_by.duration` */
export function bucketSize(windowMs: number): { statistics: StatisticsPeriod; group_by: string } {
  const HOUR = 3600 * 1000;
  if (windowMs <= 6 * HOUR) return { statistics: '5minute', group_by: '5min' };
  if (windowMs <= 48 * HOUR) return { statistics: 'hour', group_by: '1h' };
  if (windowMs <= 62 * 24 * HOUR) return { statistics: 'day', group_by: '1d' };
  return { statistics: 'month', group_by: '1month' };
}

/**
 * The card's config with a preset applied. The series get, from weakest to strongest: their own values, the
 * card's `all_series_config` (a default, merged into them here), the bucket size of a built-in preset (with
 * `adaptPeriod`, only for series that group their data), the preset's `all_series_config`, then the preset's
 * changes to that series, then the `sampling` picked in the calendar's pop-up. The series without a `compare` of their
 * own then compare the `compare` offsets ticked (the range_selector's compare control). The preset's options are merged into
 * the card's, except `span` and arrays, which replace them. Throws when a change to a series doesn't pick exactly
 * one series.
 */
export function presetConfig(
  card: ChartCardExternalConfig,
  preset: RangePreset,
  adaptPeriod: boolean,
  sampling?: StatisticsPeriod,
  compare: string[] = [],
): ChartCardExternalConfig {
  const config = presetChanges(card, preset, adaptPeriod);
  if (sampling) setBucket(config, sampling);
  if (compare.length && drawsCompare(config.chart_type)) config.series.forEach((serie) => (serie.compare ??= [...compare]));
  return config;
}

function presetChanges(card: ChartCardExternalConfig, preset: RangePreset, adaptPeriod: boolean): ChartCardExternalConfig {
  const config = clone(card);
  const allSeries = config.all_series_config;
  delete config.all_series_config;
  if (allSeries) {
    config.series = config.series.map(
      (serie) => withSeriesName(mergeDeepConfig(clone(allSeries), serie) as ChartCardSeriesExternalConfig, serie),
    );
  }
  if (preset.builtIn) {
    config.graph_span = preset.builtIn.graph_span;
    if (preset.builtIn.span) config.span = clone(preset.builtIn.span);
    else delete config.span;
    // A cycle has its own slots, and an xy chart its points, also one that only the preset sets
    const { series: own = [], all_series_config: all } = preset.config ?? {};
    const cycle = [all, ...own].some((change) => change?.cycle);
    if (adaptPeriod && !cycle && preset.config?.chart_type !== 'xy') setBucket(config, bucketSize(parseDuration(preset.builtIn.graph_span, 'graph_span').ms).statistics);
  }
  if (!preset.config) return config;
  const { series: changes, all_series_config: presetAllSeries, span, ...options } = clone(preset.config);
  mergeDeep(config, options);
  if ('span' in preset.config) {
    if (span) config.span = span;
    else delete config.span;
  }
  if (presetAllSeries) {
    config.series = config.series.map(
      (serie) => mergeDeep(serie, clone(presetAllSeries)) as ChartCardSeriesExternalConfig,
    );
  }
  changes?.forEach((change, index) => {
    const prefix = `range_selector.presets['${preset.name}'].config.series[${index}]`;
    const { id, index: seriesIndex, entity, attribute, ...values } = change;
    let target: ChartCardSeriesExternalConfig | undefined;
    if (id !== undefined) {
      target = config.series.find((serie) => serie.id === id);
      if (!target) throw new Error(`${prefix}: no series has id '${id}'`);
    } else if (seriesIndex !== undefined) {
      target = config.series[seriesIndex];
      if (!target) throw new Error(`${prefix}: no series at index ${seriesIndex}`);
    } else if (entity !== undefined) {
      const matches = config.series.filter(
        (serie) => serie.entity === entity && (attribute === undefined || serie.attribute === attribute),
      );
      const what = `entity '${entity}'${attribute !== undefined ? ` and attribute '${attribute}'` : ''}`;
      if (matches.length === 0) throw new Error(`${prefix}: no series has ${what}`);
      if (matches.length > 1) {
        throw new Error(`${prefix}: ${matches.length} series have ${what}, pick one with \`id\` or \`index\` (0 is the first)`);
      }
      target = matches[0];
    } else {
      throw new Error(`${prefix}: set \`id\`, \`entity\` or \`index\` to say which series to change`);
    }
    mergeDeep(target, values);
  });
  return config;
}

/**
 * What the card shows of its range_selector: undefined for nothing. A follower (`sync.follow`) only uses its presets.
 * A single preset is not shown: it is always the one picked
 */
export function rangeControls(
  selector: RangeSelector | undefined,
  follow: boolean,
): { presets: boolean; navigation: boolean; compare: boolean } | undefined {
  if (!selector || follow) return undefined;
  const controls = {
    presets: selector.presets.length > 1 || selector.presets.some((preset) => preset.calendar),
    navigation: !!selector.navigation,
    compare: !!selector.compare,
  };
  return controls.presets || controls.navigation || controls.compare ? controls : undefined;
}

/** `sync.follow`: the preset of the main card for a follower without a preset of that name: its time window only */
export function followedPreset(name: string, window: { graph_span: string; span?: ChartCardSpanExtConfig }): RangePreset {
  return { name, label: name, builtIn: { label: name, graph_span: window.graph_span, span: window.span && clone(window.span) } };
}

// How many steps a skip rule may pass over before it's given up
const MAX_SKIPPED = 1000;

/**
 * The "now" of the chart moved by `shift` steps (back when negative), following the calendar for calendar steps.
 * `skip` (a preset's `skip`) rejects the window at a "now": at shift 0 the chart goes back to the last window
 * it doesn't reject, and each step goes on to the next one in its direction. Steps count from `now`, so a month
 * step from 31 March still lands on the last day of each month.
 */
export function rangeNow(
  now: number,
  step: Duration,
  shift: number,
  timezone?: string,
  skip?: (ts: number) => boolean,
): number {
  const at = (steps: number) => (steps === 0 ? now : subtractDuration(now, step, -steps, timezone));
  if (!skip) return at(shift);
  let steps = 0;
  let tries = 0;
  const skipped = (at_: number) => ++tries < MAX_SKIPPED && skip(at(at_));
  // At now: the latest window that isn't skipped
  while (skipped(steps)) steps -= 1;
  for (let i = 0; i < Math.abs(shift); i += 1) {
    do steps += Math.sign(shift);
    while (skipped(steps));
  }
  // A rule that skips everything: as if there were none
  return tries < MAX_SKIPPED ? at(steps) : at(shift);
}

export interface RangeLabelOptions {
  // The window shown: its end is not part of it
  start: number;
  end: number;
  // The real now, and how many steps the arrows moved the chart from it
  now: number;
  shift: number;
  graphSpan: Duration;
  span?: ChartCardSpanExtConfig;
  lang: string;
  timezone?: string;
  hour12?: boolean;
  // The preset's `range_label`
  rangeLabel?: string;
  // A period picked in the calendar: its dates, never "Today" or "Last 7 days"
  pinned?: boolean;
  hass: HomeAssistant;
}

// Formats are slow to make, and rangeLabelSamples needs the same ones many times
const dateFormats = new Map<string, Intl.DateTimeFormat>();
function dateFormat(lang: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify([lang, options]);
  let format = dateFormats.get(key);
  if (!format) dateFormats.set(key, (format = new Intl.DateTimeFormat(lang, options)));
  return format;
}

const capitalize = (text: string, lang: string) => text.charAt(0).toLocaleUpperCase(lang) + text.slice(1);

// A date range, shortened where both ends share a month or a year when the browser knows how
function formatRange(format: Intl.DateTimeFormat, start: number, end: number): string {
  const withRange = format as Intl.DateTimeFormat & { formatRange?: (a: number, b: number) => string };
  if (typeof withRange.formatRange === 'function') return withRange.formatRange(start, end);
  return `${format.format(start)} – ${format.format(end)}`;
}

// "Last 24 hours", for a window of that length ending now
function lastDurationLabel(graphSpan: Duration, lang: string | undefined): string {
  let count: number;
  let unit: string;
  if (graphSpan.calendar) {
    ({ count, unit } = graphSpan.calendar);
  } else {
    const units: [string, number][] = [
      ['hour', 3600 * 1000],
      ['minute', 60 * 1000],
      ['second', 1000],
    ];
    const [name, ms] = units.find(([, length]) => graphSpan.ms % length === 0) ?? ['millisecond', 1];
    count = graphSpan.ms / ms;
    unit = name;
  }
  return localize(lang, `range.last.${unit}`, { count });
}

/**
 * The text between the arrows: what the window shows. A whole day is "Today", "Yesterday" or "Tomorrow", else
 * its date; a whole week its days (without the current year); a whole month or year its name; a window ending now its length; anything
 * else its dates and times. A preset's `range_label` replaces it: a moment format of the start, or
 * code giving a function of the start, the last moment of the window and `hass`.
 */
export function rangeLabel(o: RangeLabelOptions): string {
  const last = o.end - 1;
  if (o.rangeLabel !== undefined) {
    if (isCode(o.rangeLabel)) {
      const fn = evalString(o.rangeLabel, o.hass, 'start, end') as (start: Date, end: Date, hass: HomeAssistant) => unknown;
      return String(fn(new Date(o.start), new Date(last), o.hass));
    }
    return (o.timezone ? moment.tz(o.start, o.timezone) : moment(o.start)).format(o.rangeLabel);
  }
  const timeZone = o.timezone;
  const at = (ts: number) => (timeZone ? moment.tz(ts, timeZone) : moment(ts));
  const thisYear = at(o.now).year();
  const sameYear = at(o.start).year() === thisYear;
  const datesAndTimes = () =>
    formatRange(
      dateFormat(o.lang, {
        day: 'numeric',
        month: 'short',
        ...(sameYear && at(last).year() === thisYear ? {} : { year: 'numeric' }),
        hour: '2-digit',
        minute: '2-digit',
        ...(o.hour12 === undefined ? {} : o.hour12 ? { hour12: true } : { hourCycle: 'h23' }),
        timeZone,
      }),
      o.start,
      o.end,
    );
  if (o.pinned) {
    const midnight = (ts: number) => at(ts).valueOf() === at(ts).startOf('day').valueOf();
    if (midnight(o.start) && midnight(o.end)) {
      return formatRange(dateFormat(o.lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone }), o.start, last);
    }
    return datesAndTimes();
  }
  const spanUnit = o.span?.start ?? o.span?.end;
  const unit = spanUnit === 'isoWeek' ? 'week' : spanUnit;
  const whole = o.graphSpan.calendar?.count === 1 && o.graphSpan.calendar.unit === unit;
  if (whole && unit === 'day') {
    const days = Math.round(at(o.start).startOf('day').diff(at(o.now).startOf('day'), 'days', true));
    if (Math.abs(days) <= 1 && typeof Intl.RelativeTimeFormat === 'function') {
      return capitalize(new Intl.RelativeTimeFormat(o.lang, { numeric: 'auto' }).format(days, 'day'), o.lang);
    }
    return dateFormat(o.lang, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      ...(sameYear ? {} : { year: 'numeric' }),
      timeZone,
    }).format(o.start);
  }
  if (whole && unit === 'week') {
    const short = dateFormat(o.lang, { day: 'numeric', month: 'short', timeZone });
    const withYear = dateFormat(o.lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone });
    // Across two years: the last one only, as the first is obvious
    if (at(o.start).year() !== at(last).year()) return `${short.format(o.start)} – ${withYear.format(last)}`;
    return formatRange(at(last).year() === thisYear ? short : withYear, o.start, last);
  }
  if (whole && unit === 'month') {
    return dateFormat(o.lang, { month: 'long', year: 'numeric', timeZone }).format(o.start);
  }
  if (whole && unit === 'year') return dateFormat(o.lang, { year: 'numeric', timeZone }).format(o.start);
  if (o.shift === 0 && !o.span?.start && !o.span?.end && !o.span?.offset) return lastDurationLabel(o.graphSpan, o.lang);
  return datesAndTimes();
}

/** The text between the arrows, which can go on a second line after the dash of a range, and nowhere else */
export function breakAfterDash(text: string): string {
  return text.replace(/[–～〜-]?[ \u2009]/g, (match) => (match.length > 1 ? match : match === ' ' ? '\u00a0' : '\u202f'));
}

const DAY = 24 * 3600 * 1000;

/**
 * Whether the room between the arrows has to fit a text with a year: the window isn't all in the current year, or it is
 * January, when the previous year is a few clicks away.
 */
export function rangeNeedsYear(start: number, end: number, now: number, timezone?: string): boolean {
  const at = (ts: number) => (timezone ? moment.tz(ts, timezone) : moment(ts));
  return at(now).month() === 0 || at(start).year() !== at(now).year() || at(end - 1).year() !== at(now).year();
}

/**
 * The texts the arrows can show: the card keeps the room of the widest one, so that the arrows stay in place. `thisYear`:
 * those of the current year, `all`: with those of other years. Those around `from` (the "now" of the chart before the
 * arrows moved it), then a sample from the end of its year to two years back, for every month with and without its year:
 * at most one every 5 days, which goes through all weekdays.
 */
export function rangeLabelSamples(
  options: Omit<RangeLabelOptions, 'start' | 'end' | 'shift'>,
  from: number,
  step: Duration,
  windowAt: (now: number) => { start: Date; end: Date },
): { thisYear: string[]; all: string[] } {
  const { now, timezone } = options;
  const at = (ts: number) => (timezone ? moment.tz(ts, timezone) : moment(ts));
  const stride = Math.floor((4 * DAY) / step.ms) + 1;
  const shifts = [1, 0, -1];
  const toYearEnd = Math.floor((at(from).endOf('year').valueOf() - from) / step.ms / stride) * stride;
  for (let shift = toYearEnd; -shift * step.ms <= 2 * 366 * DAY; shift -= stride) shifts.push(shift);
  const thisYear = new Set<string>();
  const all = new Set<string>();
  shifts.forEach((shift) => {
    const window = windowAt(rangeNow(from, step, shift, timezone));
    const [start, end] = [window.start.getTime(), window.end.getTime()];
    try {
      const text = rangeLabel({ ...options, start, end, shift });
      all.add(text);
      if (at(start).year() === at(now).year() && at(end - 1).year() === at(now).year()) thisYear.add(text);
    } catch {
      // A mistake in the `range_label` code: reported when its period is shown
    }
  });
  return { thisYear: [...thisYear], all: [...all] };
}
