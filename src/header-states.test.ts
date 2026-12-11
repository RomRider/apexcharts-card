import { describe, expect, it } from 'vitest';
import { createCheckers } from 'ts-interface-checker';
import exportedTypeSuite from './types-config-ti';
import { statesAlignClass, stateOnRight } from './header-states';
import { ChartCardYAxisExternal } from './types-config';

describe('header.states_align', () => {
  it('spreads the states by default', () => {
    expect(statesAlignClass(undefined)).toBe('align-spread');
    expect(statesAlignClass({})).toBe('align-spread');
  });

  it('gives each value its class', () => {
    for (const align of ['start', 'center', 'end', 'spread', 'axis'] as const) {
      expect(statesAlignClass({ states_align: align })).toBe(`align-${align}`);
    }
  });

  it('is a valid option, with only these values', () => {
    const check = createCheckers(exportedTypeSuite).ChartCardExternalConfig;
    expect(() => check.strictCheck({ type: 'custom:apexcharts-card', series: [], header: { states_align: 'axis' } })).not.toThrow();
    expect(() => check.strictCheck({ type: 'custom:apexcharts-card', series: [], header: { states_align: 'left' } })).toThrow();
  });
});

describe('stateOnRight, with states_align: axis', () => {
  const yaxis: ChartCardYAxisExternal[] = [{ id: 'temp' }, { id: 'hum', opposite: true }];

  it('is the state of a series on an opposite y-axis', () => {
    expect(stateOnRight({ states_align: 'axis' }, yaxis, { yaxis_id: 'hum' })).toBe(true);
    expect(stateOnRight({ states_align: 'axis' }, yaxis, { yaxis_id: 'temp' })).toBe(false);
  });

  it('follows a single y-axis without an id', () => {
    expect(stateOnRight({ states_align: 'axis' }, [{ opposite: true }], {})).toBe(true);
    expect(stateOnRight({ states_align: 'axis' }, [{}], {})).toBe(false);
  });

  it('is never without a y-axis, an unknown one, or another alignment', () => {
    expect(stateOnRight({ states_align: 'axis' }, undefined, {})).toBe(false);
    expect(stateOnRight({ states_align: 'axis' }, yaxis, { yaxis_id: 'other' })).toBe(false);
    expect(stateOnRight({ states_align: 'spread' }, yaxis, { yaxis_id: 'hum' })).toBe(false);
    expect(stateOnRight(undefined, yaxis, { yaxis_id: 'hum' })).toBe(false);
  });
});
