// `show.header_compare`: what the header shows beside a compared series' value, against its first compared period
import { compareChange } from '../data/compare';
import { HeaderCompare } from '../types/types-config';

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

/** How it's written: a change as an arrow for its direction and its size, the compared value as it is */
export function compareParts(
  func: HeaderCompare,
  stat: number,
  format: (value: number) => string,
  unit: string,
): { arrow: string; text: string } {
  const size = func === 'last' ? stat : Math.abs(stat);
  const text = func === 'diff_pct' ? `${format(size)}%` : `${format(size)}${unit ? ` ${unit}` : ''}`;
  const arrow = func === 'last' || !stat ? '' : stat > 0 ? '▲' : '▼';
  return { arrow, text };
}
