import { HistoryPoint } from '../types/types';

/**
 * The points of `history` (sorted by time) from `start` to `end`, both included. With `carryIn`, the state in
 * effect at the start, from the last point before it, comes first at the start, unless a point is right on it:
 * the line of a raw series enters the chart with it (from the cache, its last change is before the start, #1234).
 */
export function windowPoints(history: HistoryPoint[], start: number, end: number, carryIn: boolean): HistoryPoint[] {
  const first = history.findIndex(([ts]) => ts >= start);
  const inWindow = (first === -1 ? [] : history.slice(first)).filter(([ts]) => ts <= end);
  const before = first === -1 ? history[history.length - 1] : history[first - 1];
  if (!carryIn || !before || inWindow[0]?.[0] === start) return inWindow;
  return [[start, before[1]], ...inWindow];
}
