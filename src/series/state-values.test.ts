import { describe, expect, it } from 'vitest';
import { axisStateLabel, axisStateRange, rawLabel, statShowsState, stateTable, withStateRange, stateValue, valueLabel, valueState, withStateLabels } from './state-values';

describe('stateValue', () => {
  it('draws on at 1 and off at 0 by default', () => {
    expect(stateValue('on')).toBe(1);
    expect(stateValue('off')).toBe(0);
  });

  it('takes the value of the state_map', () => {
    const map = { heat: { value: 2 }, 'on': { value: 5 } };
    expect(stateValue('heat', map)).toBe(2);
    expect(stateValue('on', map)).toBe(5);
    expect(stateValue('off', map)).toBe(0);
  });

  it('keeps the default of a state whose entry has no value', () => {
    expect(stateValue('on', { 'on': { label: 'Burning' } })).toBe(1);
  });

  // Home Assistant reads unquoted on/off keys as true/false
  it('matches the true and false keys of unquoted on and off', () => {
    expect(stateValue('on', { true: { value: 3 } })).toBe(3);
    expect(stateValue('off', { false: { value: -1 } })).toBe(-1);
  });

  it('leaves numbers and other states alone', () => {
    expect(stateValue('12.5')).toBeUndefined();
    expect(stateValue(7)).toBeUndefined();
    expect(stateValue('heat')).toBeUndefined();
    expect(stateValue('heat', { heat: { label: 'Heating' } })).toBeUndefined();
    expect(stateValue('unavailable')).toBeUndefined();
    expect(stateValue(null)).toBeUndefined();
    expect(stateValue(undefined)).toBeUndefined();
  });
});

describe('stateTable', () => {
  it('has on and off by default', () => {
    expect(stateTable()).toEqual([
      ['on', 1],
      ['off', 0],
    ]);
  });

  it('puts the state_map values first, on and off after unless mapped', () => {
    expect(stateTable({ heat: { value: 2 }, idle: { label: 'Idle' }, true: { value: 5 } })).toEqual([
      ['heat', 2],
      ['on', 5],
      ['off', 0],
    ]);
  });

  it('has the numbers the state_map names, all there is for a series of numbers', () => {
    const map = { 0: { label: 'Idle' }, '1.0': { label: 'Heating', value: 7 }, 2: { color: 'red' }, eco: { value: 3 } };
    expect(stateTable(map, false)).toEqual([
      ['0', 0],
      ['1.0', 1],
    ]);
    expect(stateTable(map, true)).toEqual([
      ['eco', 3],
      ['0', 0],
      ['1.0', 1],
      ['on', 1],
      ['off', 0],
    ]);
    expect(stateTable(undefined, false)).toEqual([]);
  });
});

describe('valueState', () => {
  const table = stateTable({ heat: { value: 2 }, cool: { value: 2 } });

  it('is the state drawn at that value, the first one when several are', () => {
    expect(valueState(1, table)).toBe('on');
    expect(valueState(0, table)).toBe('off');
    expect(valueState(2, table)).toBe('heat');
  });

  it('is undefined for any other value', () => {
    expect(valueState(0.5, table)).toBeUndefined();
    expect(valueState(null, table)).toBeUndefined();
    expect(valueState(undefined, table)).toBeUndefined();
  });
});

describe('valueLabel', () => {
  const entity = { entity_id: 'binary_sensor.boiler', state: 'on', attributes: { action: 'heating' } };
  const hass = {
    states: { 'binary_sensor.boiler': entity },
    formatEntityState: (_: unknown, state: string) => `«${state}»`,
    formatEntityAttributeValue: (_: unknown, attribute: string, value: string) => `${attribute}:${value}`,
  } as any;
  const serie = (extra: object = {}) => ({ entity: 'binary_sensor.boiler', ...extra });

  it("is Home Assistant's text of the state drawn at the value", () => {
    expect(valueLabel(1, serie(), true, hass)).toBe('«on»');
    expect(valueLabel(0, serie(), true, hass)).toBe('«off»');
  });

  it('is the state_map label', () => {
    expect(valueLabel(1, serie({ state_map: { true: { label: 'Burning' } } }), true, hass)).toBe('Burning');
    expect(valueLabel(2, serie({ state_map: { heat: { value: 2, label: 'Heating' } } }), true, hass)).toBe('Heating');
  });

  it("is Home Assistant's text of an attribute value", () => {
    expect(valueLabel(2, serie({ attribute: 'action', state_map: { heating: { value: 2 } } }), true, hass)).toBe(
      'action:heating',
    );
  });

  it('is the state itself without Home Assistant', () => {
    expect(valueLabel(1, serie(), true, undefined)).toBe('on');
  });

  it('is undefined for any other value, or a series without states', () => {
    expect(valueLabel(0.5, serie(), true, hass)).toBeUndefined();
    expect(valueLabel(null, serie(), true, hass)).toBeUndefined();
    expect(valueLabel(1, serie(), false, hass)).toBeUndefined();
  });

  const mode = serie({ state_map: { 1: { label: 'Low' }, 2: { label: 'High' }, 100: { value: 100 } } });

  it('is the name the state_map gives to a number', () => {
    expect(valueLabel(1, mode, false, hass)).toBe('Low');
    expect(valueLabel(1.5, mode, false, hass)).toBeUndefined();
    expect(valueLabel(0, mode, false, hass)).toBeUndefined();
    expect(valueLabel(100, mode, false, hass)).toBeUndefined();
  });

  it('names the numbers of a series of states and numbers: a fan that is off, 1 or 2', () => {
    expect([0, 1, 2].map((value) => valueLabel(value, mode, true, hass))).toEqual(['«off»', 'Low', 'High']);
  });
});

describe('rawLabel', () => {
  const hass = {
    states: { 'switch.valve': { attributes: {} } },
    formatEntityState: (_: unknown, state: string) => `«${state}»`,
  } as any;
  const raw = (state: string, state_map?: object, attribute?: string) =>
    rawLabel({ state, attributes: { mode: 2 } } as any, { entity: 'switch.valve', attribute, state_map } as any, hass);

  it("is the text of the entity's state", () => {
    expect(raw('on')).toBe('«on»');
    expect(raw('eco', { eco: { value: 2, label: 'Eco' } })).toBe('Eco');
    expect(['5', 'unavailable'].map((state) => raw(state))).toEqual([undefined, undefined]);
    expect(rawLabel(undefined, { entity: 'switch.valve' }, hass)).toBeUndefined();
  });

  it('is the name of a number, of the state or an attribute', () => {
    const map = { '2': { label: 'Boost' } };
    expect(raw('2.0', map)).toBe('Boost');
    expect(raw('on', map, 'mode')).toBe('Boost');
  });

  it('is not the name of the number the state is drawn at: a transform may draw on at 0', () => {
    expect(raw('on', { 0: { label: 'Open' }, 1: { label: 'Closed' } })).toBe('«on»');
  });
});

describe('the y-axis of series with states', () => {
  const boiler = { entity: 'binary_sensor.boiler', index: 0 };
  const pump = { entity: 'binary_sensor.pump', index: 1, state_map: { 'on': { value: 2, label: 'Pumping' } } };
  const temperature = { entity: 'sensor.temperature', index: 2 };
  const states = (...indexes: number[]) => (serie: { index: number }) => ({
    hasStates: indexes.includes(serie.index),
    onlyNamed: false,
  });

  it('labels the numbers of the states', () => {
    expect(axisStateLabel([boiler], 1, states(0), undefined)).toBe('on');
    expect(axisStateLabel([boiler, pump], 2, states(0, 1), undefined)).toBe('Pumping');
    expect(axisStateLabel([boiler, pump], 0, states(0, 1), undefined)).toBe('off');
  });

  it('names every state at a number the series give different states', () => {
    const mode = { entity: 'sensor.mode', index: 3, state_map: { eco: { value: 1, label: 'Eco' } } };
    expect(axisStateLabel([boiler, mode], 1, states(0, 3), undefined)).toBe('on / Eco');
    expect(axisStateLabel([boiler, mode], 0, states(0, 3), undefined)).toBe('off');
  });

  it('leaves the other ticks empty', () => {
    expect(axisStateLabel([boiler], 0.5, states(0), undefined)).toBe('');
  });

  it("names the top tick of stacked columns, which ApexCharts sets a millionth higher", () => {
    expect(axisStateLabel([boiler], 1.000001, states(0), undefined)).toBe('on');
    expect(axisStateLabel([boiler], 0.1666668, states(0), undefined)).toBe('');
  });

  it('counts an inverted series upside down', () => {
    expect(axisStateLabel([{ ...boiler, invert: true }], -1, states(0), undefined)).toBe('on');
  });

  it('keeps the numbers of an axis shared with another series, or without series', () => {
    expect(axisStateLabel([boiler, temperature], 1, states(0), undefined)).toBeUndefined();
    expect(axisStateLabel([], 1, states(), undefined)).toBeUndefined();
  });

  const mode = { entity: 'sensor.mode', index: 4, state_map: { 0: { label: 'Idle' }, 2: { label: 'Boost' } } };
  const label = (series: any[], value: number, onlyNamed: boolean) =>
    axisStateLabel(series, value, () => ({ hasStates: false, onlyNamed }), undefined);

  it('shows the names of numbers, and nothing between them when the series only draws these', () => {
    expect([0, 1, 2].map((value) => label([mode], value, true))).toEqual(['Idle', '', 'Boost']);
    expect([0, 1, 2].map((value) => label([mode], value, false))).toEqual(['Idle', undefined, 'Boost']);
    expect(label([{ ...mode, invert: true }], -2, true)).toBe('Boost');
  });

  it('keeps a number that only some series of the axis name, and those of a band', () => {
    expect(label([mode, temperature], 0, false)).toBeUndefined();
    expect(axisStateLabel([mode], 0, () => undefined, undefined)).toBeUndefined();
  });

  it('wraps the formatter of the axis', () => {
    const formatter = (value: number) => value.toFixed(1);
    const axis = withStateLabels({ labels: { formatter, style: { colors: 'red' } } }, (value) => (value === 1 ? 'On' : undefined));
    expect(axis.labels?.style).toEqual({ colors: 'red' });
    expect(axis.labels?.formatter?.(1)).toBe('On');
    expect(axis.labels?.formatter?.(0.5)).toBe('0.5');
  });

  it('formats the numbers with the decimals of an axis without a formatter', () => {
    const axis = withStateLabels({ decimalsInFloat: 2 }, () => undefined);
    expect(axis.labels?.formatter?.(0.5)).toBe('0.50');
  });
});

describe('statShowsState', () => {
  it('is true for the stats that are values of the series', () => {
    expect(['min', 'max', 'first', 'last', 'median', 'p95', 'p0'].every(statShowsState)).toBe(true);
  });

  it('is false for averages, sums and changes', () => {
    expect(['avg', 'time_avg', 'sum', 'diff', 'diff_pct', 'range'].some(statShowsState)).toBe(false);
  });
});

describe('the range of series with states', () => {
  const boiler = { index: 0 };
  const pump = { index: 1, state_map: { heat: { value: 3 } } };
  const numbers = { hasStates: false, onlyNamed: false };
  const words = { hasStates: true, onlyNamed: false };
  const named = { hasStates: false, onlyNamed: true };
  const all = () => words;

  it('covers every state of the series of a y-axis', () => {
    expect(axisStateRange([boiler], all)).toEqual([0, 1]);
    expect(axisStateRange([boiler, pump], all)).toEqual([0, 3]);
    expect(axisStateRange([{ ...boiler, invert: true }], all)).toEqual([-1, 0]);
  });

  it('is undefined when a series of the axis has no states, or there is none', () => {
    expect(axisStateRange([boiler, pump], (serie) => (serie.index === 0 ? words : numbers))).toBeUndefined();
    expect(axisStateRange([], all)).toBeUndefined();
  });

  it("stretches a series' extremes to all its states", () => {
    const range = { min: [10, 0] as [number, number], max: [20, 0] as [number, number] };
    expect(withStateRange(range, undefined, words)).toEqual({ min: [10, 0], max: [20, 1] });
    expect(withStateRange(range, undefined, numbers)).toBe(range);
    expect(withStateRange(range, undefined, undefined)).toBe(range);
    expect(withStateRange(undefined, undefined, words)).toBeUndefined();
  });

  it('covers every number with a name when the series only draws these, without on and off', () => {
    const state_map = { 2: { label: 'Low' }, 3: { label: 'High' } };
    expect(axisStateRange([{ index: 0, state_map }], () => named)).toEqual([2, 3]);
    const range = { min: [10, 2] as [number, number], max: [20, 2] as [number, number] };
    expect(withStateRange(range, state_map, named)).toEqual({ min: [10, 2], max: [20, 3] });
  });
});
