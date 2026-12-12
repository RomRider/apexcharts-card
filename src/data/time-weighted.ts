import { EntityCachePoints } from '../types/types';

/**
 * The average of `items` weighted by how long each state held: until the next one, the last one
 * until `end`. The time a state is null (unavailable) is left out. When no time has passed, the
 * last state; null without any state.
 */
export function timeWeightedAverage(items: EntityCachePoints, end: number): number | null {
  let sum = 0;
  let total = 0;
  let last: number | null = null;
  items.forEach(([ts, value], i) => {
    if (value === null) return;
    const held = Math.max(0, (items[i + 1]?.[0] ?? end) - ts);
    sum += value * held;
    total += held;
    last = value;
  });
  return total > 0 ? sum / total : last;
}
