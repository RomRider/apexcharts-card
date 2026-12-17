import { ChartCardStateMap } from '../types/types-config';
import { HassEntityState } from 'home-assistant-js-websocket';
import { findStateEntry, stateLabel } from './timeline';
import { DEFAULT_FLOAT_PRECISION } from '../card/const';

type ApexYAxis = ApexCharts.ApexYAxis;

// #1386: states that aren't numbers, like a binary_sensor's, are drawn at a number: their state_map `value`, or 1 for
// on and 0 for off. Wherever the card shows a value of such a series, a value found here shows its state.

const DEFAULTS: [string, number][] = [
  ['on', 1],
  ['off', 0],
];

// The state of a state_map key: unquoted on/off reach the card as true/false
const KEY_STATES: Record<string, string> = { true: 'on', false: 'off' };

/** The number drawn for a state that isn't a number, undefined for a number or a state without one. */
export function stateValue(state: unknown, map?: ChartCardStateMap): number | undefined {
  if (typeof state !== 'string' || !Number.isNaN(parseFloat(state))) return undefined;
  const value = findStateEntry(state, map)?.value;
  if (typeof value === 'number') return value;
  return DEFAULTS.find(([name]) => name === state)?.[1];
}

/** The states of a series and their numbers: the state_map values first, then on and off unless mapped. */
export function stateTable(map?: ChartCardStateMap): [string, number][] {
  const mapped = Object.entries(map ?? {}).flatMap(([key, entry]): [string, number][] =>
    typeof entry?.value === 'number' ? [[KEY_STATES[key] ?? key, entry.value]] : [],
  );
  return [...mapped, ...DEFAULTS.filter(([state]) => !mapped.some(([name]) => name === state))];
}

/** The state drawn at `value`, the first one when several are; undefined for any other value. */
export function valueState(value: number | null | undefined, table: [string, number][]): string | undefined {
  return table.find(([, number]) => number === value)?.[0];
}

type FormattingHass = {
  states: Record<string, HassEntityState | undefined>;
  formatEntityState?: (stateObj: HassEntityState, state?: string) => string;
  formatEntityAttributeValue?: (stateObj: HassEntityState, attribute: string, value?: unknown) => string;
};

/** Home Assistant's own text for a state of an entity or an attribute ("Open" for a door's "on"). */
export function stateFormatter(
  hass: unknown,
  entity: string,
  attribute?: string,
): ((state: string) => string) | undefined {
  const ha = hass as FormattingHass | undefined;
  const stateObj = ha?.states[entity];
  if (!ha || !stateObj) return undefined;
  if (attribute) {
    if (!ha.formatEntityAttributeValue) return undefined;
    return (state) => ha.formatEntityAttributeValue?.(stateObj, attribute, state) ?? state;
  }
  if (!ha.formatEntityState) return undefined;
  return (state) => ha.formatEntityState?.(stateObj, state) ?? state;
}

/**
 * The text shown for a value of a series that has states (GraphEntry.hasStates): the label of the state drawn at
 * that value. undefined for any other value, which shows as a number.
 */
export function valueLabel(
  value: number | null | undefined,
  serie: { entity: string; attribute?: string; state_map?: ChartCardStateMap },
  hasStates: boolean | undefined,
  hass: unknown,
): string | undefined {
  if (!hasStates) return undefined;
  const state = valueState(value, stateTable(serie.state_map));
  return state === undefined ? undefined : stateLabel(state, serie.state_map, stateFormatter(hass, serie.entity, serie.attribute));
}

/**
 * The label of `value` on a y-axis whose series all draw states: the state drawn there, each one when the series draw
 * different states there ("On / Eco"), empty between states. undefined when one of the series doesn't draw states (or
 * there is none): the axis keeps its numbers.
 */
export function axisStateLabel(
  series: { entity: string; attribute?: string; state_map?: ChartCardStateMap; invert?: boolean; index: number }[],
  value: number,
  hasStates: (serie: { index: number }) => boolean | undefined,
  hass: unknown,
): string | undefined {
  if (!series.length || !series.every(hasStates)) return undefined;
  // An inverted series is drawn upside down
  const labels = series.flatMap((serie) => valueLabel(serie.invert ? -value : value, serie, true, hass) ?? []);
  return [...new Set(labels)].join(' / ');
}

type AxisFormatter = (value: number, ...rest: unknown[]) => string | string[];

/** A y-axis whose labels are `label`'s text, its own where `label` has none. */
export function withStateLabels(axis: ApexYAxis, label: (value: number) => string | undefined): ApexYAxis {
  const own = axis.labels?.formatter as AxisFormatter | undefined;
  const decimals = typeof axis.decimalsInFloat === 'number' ? axis.decimalsInFloat : DEFAULT_FLOAT_PRECISION;
  const formatter = (value: number, ...rest: unknown[]) => {
    const text = typeof value === 'number' ? label(value) : undefined;
    if (text !== undefined) return text;
    if (own) return own(value, ...rest);
    return typeof value === 'number' ? value.toFixed(decimals) : value;
  };
  return { ...axis, labels: { ...axis.labels, formatter: formatter as (value: number) => string | string[] } };
}

/** Whether an apex_config y-axis sets its own labels, which the card leaves alone. */
export function ownAxisLabels(apexYAxis: unknown): boolean {
  return !!(apexYAxis as ApexYAxis | undefined)?.labels?.formatter;
}

/** Whether a stat is one of the series' values, which shows as its state: not an average, a sum or a change. */
export function statShowsState(stat: string): boolean {
  return ['min', 'max', 'first', 'last', 'median'].includes(stat) || /^p\d+$/.test(stat);
}

/**
 * The range a y-axis must show when its series all draw states (see axisStateLabel): all their states, so that each
 * one has its label even when the chart only shows one of them. undefined otherwise.
 */
export function axisStateRange(
  series: { state_map?: ChartCardStateMap; invert?: boolean; index: number }[],
  hasStates: (serie: { index: number }) => boolean | undefined,
): [number, number] | undefined {
  if (!series.length || !series.every(hasStates)) return undefined;
  const values = series.flatMap((serie) => stateTable(serie.state_map).map(([, value]) => (serie.invert && value ? -value : value)));
  return [Math.min(...values), Math.max(...values)];
}

type Extremes = { min: [number, number | null]; max: [number, number | null] };

/** A series' extremes on its y-axis, stretched to all its states when it draws states. */
export function withStateRange<T extends Extremes>(
  range: T | undefined,
  map: ChartCardStateMap | undefined,
  hasStates: boolean | undefined,
): T | undefined {
  if (!range || !hasStates) return range;
  const values = stateTable(map).map(([, value]) => value);
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const [min, max] = [range.min[1], range.max[1]];
  return {
    ...range,
    min: [range.min[0], min === null ? lowest : Math.min(min, lowest)],
    max: [range.max[0], max === null ? highest : Math.max(max, highest)],
  };
}

/**
 * An axis of states that shows a label more than once, which ApexCharts leaves empty otherwise: an inverted series
 * has On at 1 and at -1 on an axis shared with a series that isn't.
 */
export function withRepeatedLabels(axis: ApexYAxis): ApexYAxis {
  return { ...axis, labels: { ...axis.labels, showDuplicates: true } as ApexYAxis['labels'] };
}
