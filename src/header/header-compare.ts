// `show.header_compare`: what the header shows beside a compared series' value, against its first compared period
import { compareChange } from '../data/compare';
import { StateSource } from '../series/series-state';
import { EntityCachePoints } from '../types/types';
import { HeaderCompare, TooltipCompare } from '../types/types-config';
import { statColor } from './header-stats';

/** What `show.header_compare` shows: diff_pct unless set, nothing with false */
export function headerCompareFunc(option: boolean | HeaderCompare | undefined): HeaderCompare | undefined {
  if (option === false) return undefined;
  return option === undefined || option === true ? 'diff_pct' : option;
}

/** What `show.tooltip_compare` shows: diff_pct unless set, nothing with false */
export function tooltipCompareFunc(option: boolean | TooltipCompare | undefined): TooltipCompare | undefined {
  if (option === false) return undefined;
  return option === undefined || option === true ? 'diff_pct' : option;
}

/**
 * When a series' compared copy is read, before its offset: when the header's value is from (`in_header`), so both
 * sides are the same moment of their period. That is `now`, or the point shown when it's later: a forecast's last
 * point, or the next one with after_now
 */
export function comparedMoment(source: StateSource, history: EntityCachePoints | undefined, now: number): number {
  const shown =
    source === true ? history?.[history.length - 1] : source === 'after_now' ? history?.find(([x]) => x > now) : undefined;
  return Math.max(now, shown?.[0] ?? now);
}

/**
 * The value shown against the compared period: the change of `value` in percent (diff_pct) or in the series' unit
 * (diff), or the compared value itself (last)
 */
export function compareStat(
  func: HeaderCompare,
  value: number | null | undefined,
  compared: number | null | undefined,
): number | null {
  if (func === 'last') return compared ?? null;
  if (func === 'diff_pct') return compareChange(value, compared);
  return value === null || value === undefined || compared === null || compared === undefined ? null : value - compared;
}

/**
 * How it's written: a change as an arrow for its direction and its size, the compared value as it is. `unit` before
 * the value with `before` (show.unit: before_value)
 */
export function compareParts(
  func: HeaderCompare,
  stat: number,
  format: (value: number) => string,
  unit: string,
  before = false,
): { arrow: string; text: string } {
  const size = func === 'last' ? stat : Math.abs(stat);
  const withUnit = (text: string) => (!unit ? text : before ? `${unit} ${text}` : `${text} ${unit}`);
  const text = func === 'diff_pct' ? `${format(size)}%` : withUnit(format(size));
  const arrow = func === 'last' || !stat ? '' : stat > 0 ? '▲' : '▼';
  return { arrow, text };
}

/**
 * The change a compared row of the tooltip shows (show.tooltip_compare), with its sign: in percent or in the series'
 * unit. `own` and `compared` are the values as drawn: an inverted series is counted from its real ones. undefined with
 * tooltip_compare: false, or without a change
 */
export function tooltipChange(
  func: TooltipCompare | undefined,
  own: number,
  compared: number,
  options: { invert: boolean; format: (value: number) => string; unit: string; colored?: boolean | 'inverted' },
): { text: string; color?: string } | undefined {
  if (!func) return undefined;
  const sign = options.invert ? -1 : 1;
  const change = compareStat(func, sign * own, sign * compared);
  if (change === null) return undefined;
  const unit = func === 'diff_pct' ? '%' : options.unit ? ` ${options.unit}` : '';
  return {
    text: `${change > 0 ? '+' : ''}${options.format(change)}${unit}`,
    color: options.colored ? statColor(func, change, options.colored === 'inverted') : undefined,
  };
}
