// `show.header_compare`: what the header shows beside a compared series' value, against its first compared period
import { compareChange } from '../data/compare';
import { HeaderCompare } from '../types/types-config';
import { statColor } from './header-stats';

/** What `show.header_compare` shows: diff_pct unless set, nothing with false */
export function headerCompareFunc(option: boolean | HeaderCompare | undefined): HeaderCompare | undefined {
  if (option === false) return undefined;
  return option === undefined || option === true ? 'diff_pct' : option;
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
 * The change a compared row of the tooltip shows, with its sign: in the series' unit with show.header_compare: diff,
 * else in percent (the row shows the compared value already). `own` and `compared` are the values as drawn: an
 * inverted series is counted from its real ones. undefined with header_compare: false, or without a change
 */
export function tooltipChange(
  func: HeaderCompare | undefined,
  own: number,
  compared: number,
  options: { invert: boolean; format: (value: number) => string; unit: string; colored?: boolean | 'inverted' },
): { text: string; color?: string } | undefined {
  if (!func) return undefined;
  const shown = func === 'diff' ? 'diff' : 'diff_pct';
  const sign = options.invert ? -1 : 1;
  const change = compareStat(shown, sign * own, sign * compared);
  if (change === null) return undefined;
  const unit = shown === 'diff_pct' ? '%' : options.unit ? ` ${options.unit}` : '';
  return {
    text: `${change > 0 ? '+' : ''}${options.format(change)}${unit}`,
    color: options.colored ? statColor(shown, change, options.colored === 'inverted') : undefined,
  };
}
