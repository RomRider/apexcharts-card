import { HassEntityState } from 'home-assistant-js-websocket';
import { truncateFloat } from '../utils/utils';

// Which value of a series the header (`in_header`) or the legend (`legend_value`) shows
export type StateSource = boolean | 'raw' | 'before_now' | 'after_now';

/**
 * The value of a series taken from the card's history: its last value, or the one just before
 * or just after `now` (for series that go into the future, like forecasts).
 * `undefined` for `raw` and `false`, which don't read the history.
 */
export function historyState(
  source: StateSource,
  graph: { lastState: number | null; nowValue(now: number, before: boolean): number | null } | undefined,
  now: number,
): number | null | undefined {
  if (source === false || source === 'raw') return undefined;
  if (!graph) return null;
  if (source === 'before_now' || source === 'after_now') return graph.nowValue(now, source === 'before_now');
  return graph.lastState;
}

// The entity's own state (or attribute), as `raw` shows it, bypassing the card's grouping and transforms
export function rawState(
  entity: HassEntityState | undefined,
  attribute: string | undefined,
  precision: number | undefined,
): number | null {
  if (!entity) return null;
  const value = truncateFloat(attribute ? entity.attributes[attribute] : entity.state, precision);
  return value === null ? null : Number(value);
}

/**
 * The values the legend shows for the series whose `legend_value` isn't `true`, by series index: the entity's
 * state for `raw`, `nowStates` (from `historyState`) for `before_now` and `after_now`, `undefined` otherwise.
 * A rangeArea series also takes its value from `nowStates` with `true`: the chart only has its band. So does a
 * column series: its chart data ends with the empty buckets that fill the rest of the chart (#1210).
 */
export function legendStates(
  series: {
    entity: string;
    index: number;
    type?: string;
    attribute?: string;
    float_precision?: number;
    show: { legend_value: StateSource };
  }[],
  nowStates: (number | null | undefined)[],
  states: Record<string, HassEntityState | undefined>,
): (number | null | undefined)[] {
  return series.map((serie) => {
    const source = serie.show.legend_value;
    if (source === 'raw') return rawState(states[serie.entity], serie.attribute, serie.float_precision);
    if (source === 'before_now' || source === 'after_now') return nowStates[serie.index];
    if (source === true && ['rangeArea', 'candlestick', 'column'].includes(serie.type ?? '')) return nowStates[serie.index];
    return undefined;
  });
}
