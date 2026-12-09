import { HassEntity } from 'home-assistant-js-websocket';
import { EntityCachePoints } from './types';
import { truncateFloat } from './utils';

// Which value of a series the header (`in_header`) or the legend (`legend_value`) shows
export type StateSource = boolean | 'raw' | 'before_now' | 'after_now' | 'sum' | 'average';

/**
 * The value of a series taken from the card's history: its last value, the one just before
 * or just after `now` (for series that go into the future, like forecasts), or the sum or the average
 * of its values up to `now`.
 * `undefined` for `raw` and `false`, which don't read the history.
 */
export function historyState(
  source: StateSource,
  graph:
    | {
        lastState: number | null;
        history: EntityCachePoints;
        nowValue(now: number, before: boolean): number | null;
      }
    | undefined,
  now: number,
): number | null | undefined {
  if (source === false || source === 'raw') return undefined;
  if (!graph) return null;
  if (source === 'before_now' || source === 'after_now') return graph.nowValue(now, source === 'before_now');
  if (source === 'sum' || source === 'average') return aggregateUntil(graph.history, now, source);
  return graph.lastState;
}

/**
 * The sum or the average of the values of `history` up to `now` included, so that the future points of a
 * forecast don't count. `null` values are left out, zeros count. `null` when there is no value.
 */
export function aggregateUntil(history: EntityCachePoints, now: number, func: 'sum' | 'average'): number | null {
  let sum = 0;
  let count = 0;
  for (const [time, value] of history) {
    if (time > now) break;
    if (value === null || Number.isNaN(value)) continue;
    sum += value;
    count += 1;
  }
  if (count === 0) return null;
  return func === 'sum' ? sum : sum / count;
}

// The entity's own state (or attribute), as `raw` shows it, bypassing the card's grouping and transforms
export function rawState(
  entity: HassEntity | undefined,
  attribute: string | undefined,
  precision: number | undefined,
): number | null {
  if (!entity) return null;
  const value = truncateFloat(attribute ? entity.attributes[attribute] : entity.state, precision);
  return value === null ? null : Number(value);
}

/**
 * The values the legend shows for the series whose `legend_value` isn't `true`, by series index: the entity's
 * state for `raw`, `nowStates` (from `historyState`) for `before_now`, `after_now`, `sum` and `average`,
 * `undefined` otherwise.
 */
export function legendStates(
  series: { entity: string; index: number; attribute?: string; float_precision?: number; show: { legend_value: StateSource } }[],
  nowStates: (number | null | undefined)[],
  states: Record<string, HassEntity | undefined>,
): (number | null | undefined)[] {
  return series.map((serie) => {
    const source = serie.show.legend_value;
    if (source === 'raw') return rawState(states[serie.entity], serie.attribute, serie.float_precision);
    if (source === 'before_now' || source === 'after_now' || source === 'sum' || source === 'average') {
      return nowStates[serie.index];
    }
    return undefined;
  });
}
