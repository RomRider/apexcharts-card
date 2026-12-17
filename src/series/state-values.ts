import { ChartCardStateMap } from '../types/types-config';
import { findStateEntry } from './timeline';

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
