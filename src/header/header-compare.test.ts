import { describe, expect, it } from 'vitest';
import { compareParts, compareStat, headerCompareFunc } from './header-compare';

describe('headerCompareFunc, what show.header_compare shows', () => {
  it('is diff_pct by default and with true, nothing with false', () => {
    expect(headerCompareFunc(undefined)).toBe('diff_pct');
    expect(headerCompareFunc(true)).toBe('diff_pct');
    expect(headerCompareFunc(false)).toBeUndefined();
    expect(headerCompareFunc('diff')).toBe('diff');
    expect(headerCompareFunc('last')).toBe('last');
  });
});

describe('compareStat, the value shown against the compared period', () => {
  it('is the change in percent, the change, or the compared value', () => {
    expect(compareStat('diff_pct', 20.5, 21)).toBeCloseTo(-2.381);
    expect(compareStat('diff', 20.5, 21)).toBeCloseTo(-0.5);
    expect(compareStat('last', 20.5, 21)).toBe(21);
  });

  it('is nothing without both values, and no percentage from zero', () => {
    expect(compareStat('diff_pct', null, 21)).toBeNull();
    expect(compareStat('diff', 20, null)).toBeNull();
    expect(compareStat('diff_pct', 20, 0)).toBeNull();
    expect(compareStat('diff', 20, 0)).toBe(20);
    expect(compareStat('last', null, 21)).toBe(21);
    expect(compareStat('last', 20, undefined)).toBeNull();
  });
});

describe('compareParts, how it is written', () => {
  const format = (n: number) => n.toFixed(1);

  it('writes a change with an arrow for its direction, then its size', () => {
    expect(compareParts('diff_pct', -2.381, format, '°C')).toEqual({ arrow: '▼', text: '2.4%' });
    expect(compareParts('diff', 0.5, format, '°C')).toEqual({ arrow: '▲', text: '0.5 °C' });
    expect(compareParts('diff', 0.5, format, '')).toEqual({ arrow: '▲', text: '0.5' });
  });

  it('writes no arrow without a change, nor for the compared value', () => {
    expect(compareParts('diff_pct', 0, format, '')).toEqual({ arrow: '', text: '0.0%' });
    expect(compareParts('last', 20.8, format, '°C')).toEqual({ arrow: '', text: '20.8 °C' });
  });
});
