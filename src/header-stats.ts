import { HeaderStat } from './types-config';
import { HistoryPoint } from './types';
import { windowPoints } from './window-points';

// How the header writes each stat, and the name its tooltip gives
export const HEADER_STAT_SYMBOLS: Record<HeaderStat, string> = { min: '↓', max: '↑', avg: '⌀', sum: 'Σ', diff: 'Δ' };
export const HEADER_STAT_NAMES: Record<HeaderStat, string> = {
  min: 'Min',
  max: 'Max',
  avg: 'Average',
  sum: 'Sum',
  diff: 'Change',
};

// `show.header_stats`: each stat over the values of the points drawn between `from` and `to`, in the order asked.
// null when there is no value. `avg` is the mean of the points, as drawn (after group_by), not weighted by time.
// `carryIn`: the state in effect at `from` counts too (see windowPoints).
export function headerStats(
  history: HistoryPoint[],
  from: number,
  to: number,
  stats: HeaderStat[],
  carryIn = false,
): (number | null)[] {
  const values = windowPoints(history, from, to, carryIn).flatMap(([, value]) => (value !== null ? [value] : []));
  if (!values.length) return stats.map(() => null);
  const sum = values.reduce((total, value) => total + value, 0);
  const result: Record<HeaderStat, number> = {
    min: Math.min(...values),
    max: Math.max(...values),
    avg: sum / values.length,
    sum,
    diff: values[values.length - 1] - values[0],
  };
  return stats.map((stat) => result[stat]);
}
