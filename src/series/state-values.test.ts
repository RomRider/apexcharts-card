import { describe, expect, it } from 'vitest';
import { axisStateLabel, axisStateRange, statShowsState, stateTable, withStateRange, stateValue, valueLabel, valueState, withStateLabels } from './state-values';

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
});

describe('the y-axis of series with states', () => {
  const boiler = { entity: 'binary_sensor.boiler', index: 0 };
  const pump = { entity: 'binary_sensor.pump', index: 1, state_map: { 'on': { value: 2, label: 'Pumping' } } };
  const temperature = { entity: 'sensor.temperature', index: 2 };
  const states = (...indexes: number[]) => (serie: { index: number }) => indexes.includes(serie.index);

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

  it('counts an inverted series upside down', () => {
    expect(axisStateLabel([{ ...boiler, invert: true }], -1, states(0), undefined)).toBe('on');
  });

  it('keeps the numbers of an axis shared with another series, or without series', () => {
    expect(axisStateLabel([boiler, temperature], 1, states(0), undefined)).toBeUndefined();
    expect(axisStateLabel([], 1, states(), undefined)).toBeUndefined();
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
  const all = () => true;

  it('covers every state of the series of a y-axis', () => {
    expect(axisStateRange([boiler], all)).toEqual([0, 1]);
    expect(axisStateRange([boiler, pump], all)).toEqual([0, 3]);
    expect(axisStateRange([{ ...boiler, invert: true }], all)).toEqual([-1, 0]);
  });

  it('is undefined when a series of the axis has no states, or there is none', () => {
    expect(axisStateRange([boiler, pump], (serie) => serie.index === 0)).toBeUndefined();
    expect(axisStateRange([], all)).toBeUndefined();
  });

  it("stretches a series' extremes to all its states", () => {
    const range = { min: [10, 0] as [number, number], max: [20, 0] as [number, number] };
    expect(withStateRange(range, undefined, true)).toEqual({ min: [10, 0], max: [20, 1] });
    expect(withStateRange(range, undefined, false)).toBe(range);
    expect(withStateRange(undefined, undefined, true)).toBeUndefined();
  });
});
