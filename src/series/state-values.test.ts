import { describe, expect, it } from 'vitest';
import { stateTable, stateValue, valueLabel, valueState } from './state-values';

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
