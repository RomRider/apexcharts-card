import { formatOffset } from '../i18n/localize';
import { HassEntityState } from 'home-assistant-js-websocket';
import { ChartCardConfig, ChartCardSeriesShowConfig, EntityCachePoints } from '../types/types';
import { TinyColor } from '@ctrl/tinycolor';
import parse from 'parse-duration';
import {
  ChartCardExternalConfig,
  ChartCardPrettyTime,
  ChartCardSeriesExternalConfig,
  ChartCardSeriesShowConfigExt,
  EntityNameItem,
} from '../types/types-config';
import {
  DEFAULT_FLOAT_PRECISION,
  DEFAULT_MAX,
  DEFAULT_MIN,
  DEFAULT_SHOW_IN_CHART,
  DEFAULT_SHOW_IN_HEADER,
  DEFAULT_SHOW_IN_LEGEND,
  DEFAULT_SHOW_IN_TOOLTIP,
  DEFAULT_SHOW_LEGEND_VALUE,
  DEFAULT_SHOW_NAME_IN_HEADER,
  DEFAULT_SHOW_HIGHLIGHT_ON_HOVER,
  DEFAULT_SHOW_NULL_IN_HEADER,
  DEFAULT_SHOW_OFFSET_IN_NAME,
  DEFAULT_SHOW_UNIT,
  DEFAULT_SHOW_ZERO_IN_HEADER,
  moment,
  NO_VALUE,
} from '../card/const';
import { formatNumber, FrontendLocaleData, HomeAssistant } from 'custom-card-helpers';
import { QUOTE_DECIMAL } from '../types/types-ha';

export function log(message: unknown): void {
  console.warn('apexcharts-card: ', message);
}

// What an error says. Home Assistant rejects with `{ code, message }`, or with `{ error: { code, message } }` when the connection is lost
export function errorText(e: unknown): string {
  const { message, error } = (e ?? {}) as { message?: string; error?: { message?: string } };
  return message ?? error?.message ?? String(e);
}

/**
 * Performs a deep merge of `source` into `target`.
 * Mutates `target` only but not its objects and arrays.
 * Arrays are not merged: an array in `source` replaces the value in `target`,
 * like ApexCharts does with its own options.
 *
 * @author inspired by [jhildenbiddle](https://stackoverflow.com/a/48218209).
 */
export function mergeDeep(target: unknown, source: unknown): unknown {
  const isObject = (obj: unknown): obj is Record<string, unknown> =>
    !!obj && typeof obj === 'object' && !Array.isArray(obj);

  if (!isObject(target) || !isObject(source)) {
    return source;
  }

  Object.keys(source).forEach((key) => {
    const targetValue = target[key];
    const sourceValue = source[key];

    if (Array.isArray(sourceValue)) {
      target[key] = [...sourceValue];
    } else if (isObject(targetValue) && isObject(sourceValue)) {
      target[key] = mergeDeep(Object.assign({}, targetValue), sourceValue);
    } else {
      target[key] = sourceValue;
    }
  });

  return target;
}

// Whether Home Assistant's `version` (`2025.11.0`, `2026.1.0b2`, ...) is at least `major`.`minor`
export function atLeastVersion(version: string, major: number, minor: number): boolean {
  const [haMajor, haMinor] = version.split('.', 2).map(Number);
  return haMajor > major || (haMajor === major && haMinor >= minor);
}

// The name of an entity the way the Home Assistant cards show it: built from the entity, device, area and floor
// names, or from the parts in `name`. Home Assistant knows `formatEntityName` with parts since 2025.11: before
// that, the friendly name. Parts that are all text need no entity.
export function formatEntityName(
  hass: HomeAssistant | undefined,
  entity: HassEntityState | undefined,
  name: EntityNameItem | EntityNameItem[] | undefined,
): string {
  const items = name === undefined ? undefined : Array.isArray(name) ? name : [name];
  if (items?.length && items.every((item) => item.type === 'text')) {
    return items.map((item) => (item as { text: string }).text).join(' ');
  }
  if (!entity) return '';
  if (hass?.formatEntityName && hass.config?.version && atLeastVersion(hass.config.version, 2025, 11)) {
    // HA's EntityNameItem lists the same parts
    return hass.formatEntityName(entity, items as Parameters<typeof hass.formatEntityName>[1]) || '';
  }
  return entity.attributes?.friendly_name || entity.entity_id || '';
}

// The name of a series: its `name` text as is, else built by Home Assistant from the parts in `name`, or the way the
// Home Assistant cards name the entity when there's no `name`
export function computeName(
  index: number,
  series: ChartCardSeriesExternalConfig[] | undefined,
  hass: HomeAssistant | undefined,
  entity: HassEntityState | undefined,
): string {
  const serie = series?.[index];
  if (!serie) return '';
  const name =
    typeof serie.name === 'string' ? serie.name || formatEntityName(hass, entity, undefined) : formatEntityName(hass, entity, serie.name);
  if (!name) return '';
  return name + (serie.show?.offset_in_name && serie.offset ? ` (${formatOffset(serie.offset, hass?.language)})` : '');
}

// ApexCharts finds series by name (y-axis `seriesName`, `hideSeries`), so the names it gets must be unique.
// A repeated name gets zero-width spaces appended: it still looks the same in the legend and the tooltip.
export function uniqueSeriesNames(names: string[]): string[] {
  const seen = new Set<string>();
  return names.map((name) => {
    let unique = name;
    while (seen.has(unique)) unique += '\u200B';
    seen.add(unique);
    return unique;
  });
}

// The names ApexCharts knows the series by, made unique
export function seriesNames(series: ChartCardSeriesExternalConfig[], hass: HomeAssistant | undefined): string[] {
  return uniqueSeriesNames(series.map((serie, index) => computeName(index, series, hass, serie.entity ? hass?.states[serie.entity] : undefined)));
}

// The series sent to the chart on each update, with their names and whether they are `hidden`: an update without
// `hidden` makes ApexCharts go back to the series' first one, which `hidden_by_default` sets.
// `hidden` lists the positions of the series hidden in the chart now (see `hiddenSeries`).
export function seriesUpdates<T extends object>(
  series: T[],
  names: string[],
  hidden: number[],
): (T & { name: string; hidden: boolean })[] {
  return series.map((serie, index) => ({ ...serie, name: names[index], hidden: hidden.includes(index) }));
}

export function computeUom(
  index: number,
  series: ChartCardSeriesExternalConfig[] | undefined,
  entities: HassEntityState[] | undefined[] | undefined = undefined,
  entity: HassEntityState | undefined = undefined,
): string {
  if (!series || (!entities && !entity)) return '';
  if (entity) {
    return series[index].unit || entity.attributes?.unit_of_measurement || '';
  } else if (entities) {
    return series[index].unit || entities[index]?.attributes?.unit_of_measurement || '';
  }
  return '';
}

// `haContrast`: the rule of Home Assistant's history graph (state-history-chart-timeline-data.ts)
export function computeTextColor(backgroundColor: string, haContrast = false): string {
  const colorObj = new TinyColor(backgroundColor);
  const isLight = haContrast ? colorObj.getLuminance() > 0.5 : colorObj.isLight();
  if (colorObj.isValid && isLight) {
    return '#000'; // bright colors - black font
  } else {
    return '#fff'; // dark colors - white font
  }
}

export function validateInterval(interval: string, prefix: string): number {
  const parsed = parse(interval);
  if (parsed === null) {
    throw new Error(`'${prefix}: ${interval}' is not a valid range of time`);
  }
  return parsed;
}

export function validateOffset(interval: string, prefix: string): number {
  if (interval[0] !== '+' && interval[0] !== '-') {
    throw new Error(`'${prefix}: ${interval}' should start with a '+' or a '-'`);
  }
  return validateInterval(interval, prefix);
}

// Options of the {x, y, ...} points a data_generator returned, ApexCharts' format for per-point options like fillColor (#1241)
const pointOptions = new WeakSet<object>();

// A {x, y, ...} point as [x, y, options], so the card offsets, inverts and reads it like any other point
export function pointFromObject(point: unknown): unknown {
  if (!point || typeof point !== 'object' || Array.isArray(point) || !('x' in point)) return point;
  const { x, y, ...options } = point as { x: unknown; y?: unknown };
  pointOptions.add(options);
  return [x, y ?? null, options];
}

// Points made by pointFromObject back to the objects ApexCharts reads their options from
export function objectPoints<T extends unknown[]>(data: T[]): (T | Record<string, unknown>)[] {
  return data.map((point) =>
    pointOptions.has(point[2] as object) ? { ...(point[2] as object), x: point[0], y: point[1] } : point,
  );
}

// `data` moved to where each point is drawn, without the points `drawnAt` has no date for
// Points keep what follows their value: a data_generator may add data there for a tooltip or formatter (#1237)
export function offsetData<T = number | null>(data: [number, T][], drawnAt: (ts: number) => number | undefined): [number, T][] {
  return data.flatMap((point) => {
    const x = drawnAt(point[0]);
    return x === undefined ? [] : [movedPoint(point, x, point[1])];
  });
}

// A copy, not the point itself: it may be one of the history, kept for the next updates. With slice(): `[x, ...rest]`
// takes three times the memory, and the chart keeps every point
function movedPoint<P extends [number, unknown]>(point: P, x: P[0], y: P[1]): P {
  const copy = point.slice() as P;
  copy[0] = x;
  copy[1] = y;
  return copy;
}

export function invertData(data: EntityCachePoints): EntityCachePoints {
  return data.map((item) => (item[1] === null ? item : movedPoint(item, item[0], -item[1])));
}

const DURATION_UNITS = [
  ['days', 'd'],
  ['hours', 'h'],
  ['minutes', 'm'],
  ['seconds', 's'],
  ['milliseconds', 'ms'],
] as const;

export function prettyPrintTime(value: string | number | null, unit: ChartCardPrettyTime): string {
  if (value === null) return NO_VALUE;
  const duration = moment.duration(value, unit);
  if (!duration.isValid()) return '0ms';
  const rest = moment.duration(Math.abs(duration.asMilliseconds()));
  // Counted in months: a year is 12 of them, and not always 365 days
  let years = Math.floor(moment.duration(Math.abs(duration.asMonths()), 'months').asYears());
  rest.subtract(years, 'years');
  const parts = DURATION_UNITS.map(([name, symbol]): [number, string] => {
    let count = name === 'milliseconds' ? Math.round(rest.as(name)) : Math.floor(rest.as(name));
    rest.subtract(count, name);
    if (name === 'days' && count === 365) [years, count] = [years + 1, 0];
    return [count, symbol];
  });
  parts.unshift([years, 'y']);
  // From the first unit that counts to the last one
  while (parts.length > 1 && !parts[0][0]) parts.shift();
  while (parts.length > 1 && !parts[parts.length - 1][0]) parts.pop();
  const text = parts.map(([count, symbol]) => `${count.toLocaleString('en-US')}${symbol}`).join(' ');
  return duration.asMilliseconds() < 0 && parts[0][0] ? `-${text}` : text;
}

export function getPercentFromValue(value: number, min: number | undefined, max: number | undefined): number {
  const lMin = min === undefined ? DEFAULT_MIN : min;
  const lMax = max === undefined ? DEFAULT_MAX : max;
  return ((value - lMin) * 100) / (lMax - lMin);
}

/** The inverse of getPercentFromValue */
export function getValueFromPercent(percent: number, min = DEFAULT_MIN, max = DEFAULT_MAX): number {
  return min + (percent * (max - min)) / 100;
}

// The parts of Home Assistant's dashboard object that the card reads
export interface Lovelace {
  config: { apexcharts_card_templates?: Record<string, unknown> };
  editMode?: boolean;
}

export function getLovelace(): Lovelace | null {
  let root: Element | ShadowRoot | null | undefined = document.querySelector('home-assistant');
  root = root?.shadowRoot;
  root = root?.querySelector('home-assistant-main');
  root = root?.shadowRoot;
  root = root?.querySelector('app-drawer-layout partial-panel-resolver, ha-drawer partial-panel-resolver');
  root = (root instanceof Element && root.shadowRoot) || root;
  root = root?.querySelector('ha-panel-lovelace');
  root = root?.shadowRoot;
  const huiRoot = root?.querySelector('hui-root') as (Element & { lovelace?: Lovelace }) | null | undefined;
  return huiRoot?.lovelace || null;
}

const HEX_RGB_A_REGEX = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;

// [r, g, b, a] of a #rrggbb or #rrggbbaa color, 0 to 255; undefined for anything else.
function hexChannels(color: string): number[] | undefined {
  const match = HEX_RGB_A_REGEX.exec(color);
  if (!match) return undefined;
  const hex = match[1] + (match[2] ?? 'ff');
  return [0, 2, 4, 6].map((i) => parseInt(hex.substring(i, i + 2), 16));
}

export function interpolateColor(a: string, b: string, factor: number): string {
  const from = hexChannels(a);
  const to = hexChannels(b);
  if (!from || !to) {
    // Both colors must be plain hex values to be interpolated (see computeColor()).
    return a;
  }
  const [r, g, bl, alpha] = from.map((channel, i) => Math.trunc(channel + factor * (to[i] - channel)));
  const hex = (channel: number) => channel.toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(bl)}${alpha === 255 ? '' : hex(alpha)}`;
}

export function mergeConfigTemplates(ll: Lovelace | null, config: ChartCardExternalConfig): ChartCardExternalConfig {
  const tpl = config.config_templates;
  if (!tpl) return config;
  let result: unknown = {};
  const tpls = tpl && Array.isArray(tpl) ? tpl : [tpl];
  tpls?.forEach((template) => {
    const templateConfig = ll?.config.apexcharts_card_templates?.[template];
    if (!templateConfig) throw new Error(`apexchart-card template '${template}' is missing from your config!`);
    const res = mergeConfigTemplates(ll, JSON.parse(JSON.stringify(templateConfig)));
    result = mergeDeepConfig(result, res);
  });
  result = mergeDeepConfig(result, config);
  return result as ChartCardExternalConfig;
}

// Unlike mergeDeep, arrays are merged item by item.
export function mergeDeepConfig(target: unknown, source: unknown): unknown {
  // Arrays included: their indexes are the keys
  const isObject = (obj: unknown): obj is Record<string, unknown> => !!obj && typeof obj === 'object';

  if (!isObject(target) || !isObject(source)) {
    return source;
  }

  Object.keys(source).forEach((key) => {
    const targetValue = target[key];
    const sourceValue = source[key];

    if (Array.isArray(targetValue) && Array.isArray(sourceValue)) {
      target[key] = mergeDeepConfig(targetValue, sourceValue);
    } else if (isObject(targetValue) && isObject(sourceValue)) {
      target[key] = mergeDeepConfig(Object.assign({}, targetValue), sourceValue);
    } else {
      target[key] = sourceValue;
    }
  });

  return target;
}

export function is12HourFromLocale(locale: string): boolean {
  return !(new Date(2021, 1, 1, 15, 0, 0, 0).toLocaleTimeString(locale).indexOf('15') > -1);
}

export function is12Hour(config: ChartCardConfig | undefined, hass: HomeAssistant | undefined): boolean {
  if (config?.hours_12 !== undefined) {
    return config.hours_12;
  } else {
    const hassLocale = hass?.locale;
    if (hassLocale?.time_format) {
      if (hassLocale.time_format === 'language') {
        return is12HourFromLocale(hassLocale.language);
      } else if (hassLocale.time_format === 'system') {
        return is12HourFromLocale(navigator.language);
      } else {
        return hassLocale.time_format === '12';
      }
    } else {
      return is12HourFromLocale(getLang(config, hass));
    }
  }
}

export function formatApexDate(
  config: ChartCardConfig,
  hass: HomeAssistant | undefined,
  value: Date,
  withDate = true,
): string {
  const hours12: Intl.DateTimeFormatOptions = is12Hour(config, hass) ? { hour12: true } : { hourCycle: 'h23' };
  const lang = getLang(config, hass);
  if (withDate) {
    return new Intl.DateTimeFormat(lang, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      ...hours12,
    }).format(value);
  } else {
    return new Intl.DateTimeFormat(lang, {
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      ...hours12,
    }).format(value);
  }
}

export function getLang(config: ChartCardConfig | undefined, hass: HomeAssistant | undefined): string {
  // `pt_BR`: Intl only knows `pt-BR`, and throws
  return (config?.locale || hass?.language || 'en').replace(/_/g, '-');
}

export function truncateFloat(
  value: string | number | null | undefined,
  precision: number | undefined,
): string | number | null {
  let lValue: string | number | null | undefined = value;
  if (lValue === undefined) return null;
  if (typeof lValue === 'string') {
    lValue = parseFloat(lValue);
  }
  // Non-numeric states (unavailable, unknown, ...) have no value to show
  if (typeof lValue === 'number' && !Number.isFinite(lValue)) return null;
  if (lValue !== null && typeof lValue === 'number' && !Number.isInteger(lValue)) {
    lValue = (lValue as number).toFixed(precision === undefined ? DEFAULT_FLOAT_PRECISION : precision);
  }
  return lValue;
}

/**
 * custom-card-helpers doesn't know Home Assistant's "1'234'567.89" number format and
 * falls back to the language's format for it. Home Assistant formats it as Swiss
 * German (de-CH), so pass that locale instead.
 */
function withQuoteDecimal(localeOptions: FrontendLocaleData | undefined): FrontendLocaleData | undefined {
  if ((localeOptions?.number_format as string | undefined) !== QUOTE_DECIMAL) return localeOptions;
  return { ...localeOptions, number_format: 'language', language: 'de-CH' } as FrontendLocaleData;
}

export function myFormatNumber(
  num: string | number | null | undefined,
  localeOptions?: FrontendLocaleData,
  precision?: number | undefined,
): string | null {
  let lValue: string | number | null | undefined = num;
  if (lValue === undefined || lValue === null) return null;
  if (typeof lValue === 'string') {
    lValue = parseFloat(lValue);
    if (Number.isNaN(lValue)) {
      return num as string;
    }
  }
  return formatNumber(lValue, withQuoteDecimal(localeOptions), {
    minimumFractionDigits: precision === undefined ? 0 : precision,
    maximumFractionDigits: precision === undefined ? DEFAULT_FLOAT_PRECISION : precision,
  });
}

/**
 * Returns a function moving a timestamp so that the chart, which draws in the browser's
 * time zone, shows the wall-clock time `timezone` had at that instant. Both zones' offsets
 * are taken at each timestamp, so points on either side of a DST change (of either zone)
 * are placed right. Returns undefined when there is nothing to convert.
 */
export function serverTimeToChartTime(timezone: string | undefined): ((ts: number) => number) | undefined {
  const zone = timezone ? moment.tz.zone(timezone) : null;
  if (!zone) return undefined;
  // zone.utcOffset() and Date.getTimezoneOffset() are both in minutes west of UTC.
  return (ts: number): number => {
    // The server's wall-clock time, written as if it were UTC.
    const serverWall = ts - zone.utcOffset(ts) * 60000;
    // The instant showing that wall-clock time locally: try the local offset at ts, then
    // correct it once in case a local DST change lies in between.
    const guess = serverWall + new Date(ts).getTimezoneOffset() * 60000;
    return serverWall + new Date(guess).getTimezoneOffset() * 60000;
  };
}

export function isUsingServerTimezone(/*config: ChartCardConfig, */ hass: HomeAssistant | undefined): boolean {
  // An older browser may not know a recent zone: its own is closer than UTC
  return hass?.locale?.time_zone === 'server' && !!moment.tz.zone(hass.config.time_zone);
}

// A series' `show:` options, with the default applied to every option the user left out.
// Series with and without a `show:` block go through the same code, so they get the same defaults.
export function seriesShowWithDefaults(show: ChartCardSeriesShowConfigExt | undefined): ChartCardSeriesShowConfig {
  const userShow = show || {};
  const orDefault = <T, D>(value: T | undefined, def: D): T | D => (value === undefined ? def : value);
  const inChart = orDefault(userShow.in_chart, DEFAULT_SHOW_IN_CHART);
  return {
    ...userShow,
    in_legend: orDefault(userShow.in_legend, DEFAULT_SHOW_IN_LEGEND),
    in_tooltip: orDefault(userShow.in_tooltip, DEFAULT_SHOW_IN_TOOLTIP),
    legend_value: orDefault(userShow.legend_value, DEFAULT_SHOW_LEGEND_VALUE),
    in_chart: inChart,
    // A series only shown in the brush isn't shown in the header unless asked for
    in_header: orDefault(userShow.in_header, !inChart && userShow.in_brush ? false : DEFAULT_SHOW_IN_HEADER),
    unit: orDefault(userShow.unit, DEFAULT_SHOW_UNIT),
    name_in_header: orDefault(userShow.name_in_header, DEFAULT_SHOW_NAME_IN_HEADER),
    highlight_on_hover: orDefault(userShow.highlight_on_hover, DEFAULT_SHOW_HIGHLIGHT_ON_HOVER),
    null_in_header: orDefault(userShow.null_in_header, DEFAULT_SHOW_NULL_IN_HEADER),
    zero_in_header: orDefault(userShow.zero_in_header, DEFAULT_SHOW_ZERO_IN_HEADER),
    offset_in_name: orDefault(userShow.offset_in_name, DEFAULT_SHOW_OFFSET_IN_NAME),
  };
}
