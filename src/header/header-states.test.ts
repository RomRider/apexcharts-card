import { describe, expect, it } from 'vitest';
import { createCheckers } from 'ts-interface-checker';
import exportedTypeSuite from '../types/types-config-ti';
import { statesAlignClass, stateOnRight, statesPosition, tableStatColumns } from './header-states';
import { ChartCardYAxisExternal } from '../types/types-config';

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

describe('header.position', () => {
  it('is top by default, and while the header floats', () => {
    expect(statesPosition(undefined)).toBe('top');
    expect(statesPosition({})).toBe('top');
    expect(statesPosition({ position: 'left', floating: true })).toBe('top');
  });

  it('moves the states', () => {
    for (const position of ['top', 'bottom', 'left', 'right'] as const) {
      expect(statesPosition({ position })).toBe(position);
    }
  });

  it('aligns the states vertically on the sides, from the top by default', () => {
    expect(statesAlignClass({ position: 'left' })).toBe('valign-start');
    expect(statesAlignClass({ position: 'right', states_align: 'center' })).toBe('valign-center');
    expect(statesAlignClass({ position: 'right', states_align: 'spread' })).toBe('valign-spread');
    // axis has no meaning in a column
    expect(statesAlignClass({ position: 'left', states_align: 'axis' })).toBe('valign-start');
    expect(statesAlignClass({ position: 'bottom', states_align: 'axis' })).toBe('align-axis');
  });

  it('keeps every state on the left of a side column', () => {
    const yaxis: ChartCardYAxisExternal[] = [{ id: 'hum', opposite: true }];
    expect(stateOnRight({ states_align: 'axis', position: 'right' }, yaxis, { yaxis_id: 'hum' })).toBe(false);
    expect(stateOnRight({ states_align: 'axis', position: 'bottom' }, yaxis, { yaxis_id: 'hum' })).toBe(true);
  });
});

describe('header.mode: table', () => {
  it('has a column for each stat of any series, in the order they first appear', () => {
    expect(tableStatColumns([undefined, []])).toEqual([]);
    expect(tableStatColumns([['min', 'max'], undefined, ['avg', 'max', 'min']])).toEqual(['min', 'max', 'avg']);
  });
});

describe('header position, size and mode options', () => {
  const check = createCheckers(exportedTypeSuite).ChartCardExternalConfig;
  const valid = (header: unknown) => () =>
    check.strictCheck({ type: 'custom:apexcharts-card', series: [], header });

  it('accept only their values', () => {
    expect(valid({ position: 'right', size: 'large', mode: 'table' })).not.toThrow();
    expect(valid({ position: 'middle' })).toThrow();
    expect(valid({ size: 'huge' })).toThrow();
    expect(valid({ mode: 'grid' })).toThrow();
  });
});
