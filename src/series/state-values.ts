import { ChartCardStateMap } from '../types/types-config';
import { HassEntityState } from 'home-assistant-js-websocket';
import { findStateEntry, stateLabel } from './timeline';
import { DEFAULT_FLOAT_PRECISION } from '../card/const';

type ApexYAxis = ApexCharts.ApexYAxis;

// #1386: states that aren't numbers, like a binary_sensor's, are drawn at a number: their state_map `value`, or 1 for
// on and 0 for off. Wherever the card shows a value of such a series, a value found here shows its state.
// A number shows as a number, unless the state_map names it: `1: { label: Heating }`.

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

/**
 * The states of a series and their numbers: the state_map values first, then the numbers the state_map names, then on
 * and off unless mapped. Only the named numbers for a series of numbers (without `hasStates`).
 */
export function stateTable(map?: ChartCardStateMap, hasStates = true): [string, number][] {
  const entries = Object.entries(map ?? {});
  const named = entries.flatMap(([key, entry]): [string, number][] =>
    entry?.label && !Number.isNaN(parseFloat(key)) ? [[key, parseFloat(key)]] : [],
  );
  if (!hasStates) return named;
  const mapped = entries.flatMap(([key, entry]): [string, number][] =>
    typeof entry?.value === 'number' && Number.isNaN(parseFloat(key)) ? [[KEY_STATES[key] ?? key, entry.value]] : [],
  );
  return [...mapped, ...named, ...DEFAULTS.filter(([state]) => !mapped.some(([name]) => name === state))];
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

type LabelledSerie = { entity: string; attribute?: string; state_map?: ChartCardStateMap };

function labelOf(state: string, serie: LabelledSerie, hass: unknown): string {
  return stateLabel(state, serie.state_map, stateFormatter(hass, serie.entity, serie.attribute));
}

/**
 * The text shown for a value of a series: the label of the state drawn at that value when the series has states
 * (GraphEntry.hasStates), or the name the state_map gives to the number. undefined for any other value, which shows
 * as a number.
 */
export function valueLabel(
  value: number | null | undefined,
  serie: LabelledSerie,
  hasStates: boolean | undefined,
  hass: unknown,
): string | undefined {
  const state = valueState(value, stateTable(serie.state_map, !!hasStates));
  return state === undefined ? undefined : labelOf(state, serie, hass);
}

/** The text of the entity's own state or attribute, which `raw` shows. undefined for a number without a name. */
export function rawLabel(entity: HassEntityState | undefined, serie: LabelledSerie, hass: unknown): string | undefined {
  const state = serie.attribute ? entity?.attributes[serie.attribute] : entity?.state;
  if (stateValue(state, serie.state_map) !== undefined) return labelOf(state, serie, hass);
  return valueLabel(parseFloat(state), serie, false, hass);
}

// What a series draws (GraphEntry): states that aren't numbers, or only numbers the state_map names
type Drawn = { hasStates: boolean; onlyNamed: boolean };
// undefined for a series that doesn't draw its values
type DrawnOf = (serie: { index: number }) => Drawn | undefined;

const drawsStates = (drawn: Drawn | undefined): drawn is Drawn => !!drawn && (drawn.hasStates || drawn.onlyNamed);

/**
 * The label of `value` on a y-axis whose series all have one there: the state drawn there, each one when the series
 * draw different states there ("On / Eco"). When the series only draw states, it's empty between them. undefined
 * otherwise: the axis keeps its number.
 */
export function axisStateLabel(
  series: (LabelledSerie & { invert?: boolean; index: number })[],
  value: number,
  drawnOf: DrawnOf,
  hass: unknown,
): string | undefined {
  // ApexCharts stacks positive columns a millionth higher (Range.js), which its top tick takes
  const tick = Number(value.toPrecision(6));
  const labels = series.map((serie) => {
    const drawn = drawnOf(serie);
    // An inverted series is drawn upside down
    return drawn && valueLabel(serie.invert ? -tick : tick, serie, drawn.hasStates, hass);
  });
  const texts = labels.filter((label) => label !== undefined);
  if (!series.length || (texts.length < labels.length && !series.every((serie) => drawsStates(drawnOf(serie))))) return undefined;
  return [...new Set(texts)].join(' / ');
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
  drawnOf: DrawnOf,
): [number, number] | undefined {
  if (!series.length || !series.every((serie) => drawsStates(drawnOf(serie)))) return undefined;
  const values = series.flatMap((serie) =>
    stateTable(serie.state_map, drawnOf(serie)?.hasStates).map(([, value]) => (serie.invert && value ? -value : value)),
  );
  return [Math.min(...values), Math.max(...values)];
}

type Extremes = { min: [number, number | null]; max: [number, number | null] };

/** A series' extremes on its y-axis, stretched to all its states when it draws states. */
export function withStateRange<T extends Extremes>(
  range: T | undefined,
  map: ChartCardStateMap | undefined,
  drawn: Drawn | undefined,
): T | undefined {
  if (!range || !drawsStates(drawn)) return range;
  const values = stateTable(map, drawn.hasStates).map(([, value]) => value);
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
