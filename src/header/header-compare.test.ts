import { describe, expect, it } from 'vitest';
import { compareParts, compareStat, headerCompareFunc, tooltipChange, tooltipCompareFunc } from './header-compare';

describe('headerCompareFunc, what show.header_compare shows', () => {
  it('is diff_pct by default and with true, nothing with false', () => {
    expect(headerCompareFunc(undefined)).toBe('diff_pct');
    expect(headerCompareFunc(true)).toBe('diff_pct');
    expect(headerCompareFunc(false)).toBeUndefined();
    expect(headerCompareFunc('diff')).toBe('diff');
    expect(headerCompareFunc('last')).toBe('last');
  });
});

describe('tooltipCompareFunc, what show.tooltip_compare shows', () => {
  it('is diff_pct by default and with true, nothing with false', () => {
    expect(tooltipCompareFunc(undefined)).toBe('diff_pct');
    expect(tooltipCompareFunc(true)).toBe('diff_pct');
    expect(tooltipCompareFunc(false)).toBeUndefined();
    expect(tooltipCompareFunc('diff')).toBe('diff');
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

  it('writes the unit before the value where the series does', () => {
    expect(compareParts('diff', 5, format, '€', true)).toEqual({ arrow: '▲', text: '€ 5.0' });
    expect(compareParts('diff_pct', 5, format, '€', true)).toEqual({ arrow: '▲', text: '5.0%' });
  });

  it('writes no arrow without a change, nor for the compared value', () => {
    expect(compareParts('diff_pct', 0, format, '')).toEqual({ arrow: '', text: '0.0%' });
    expect(compareParts('last', 20.8, format, '°C')).toEqual({ arrow: '', text: '20.8 °C' });
  });
});

describe('tooltipChange, the change a compared row of the tooltip shows', () => {
  const format = (n: number) => n.toFixed(1);

  it('is the change in percent, or in the unit with diff, with its sign', () => {
    expect(tooltipChange('diff_pct', 10, 8, { invert: false, format, unit: 'kWh' })).toEqual({ text: '+25.0%', color: undefined });
    expect(tooltipChange('diff', 10, 8, { invert: false, format, unit: 'kWh' })).toEqual({ text: '+2.0 kWh', color: undefined });
  });

  it('counts an inverted series from its real values, not the drawn ones', () => {
    expect(tooltipChange('diff_pct', -10, -8, { invert: true, format, unit: '' })?.text).toBe('+25.0%');
  });

  it('is coloured like the header stats', () => {
    expect(tooltipChange('diff_pct', 10, 8, { invert: false, format, unit: '', colored: 'inverted' })?.color).toBe('var(--error-color)');
  });

  it('is nothing with tooltip_compare false, and without a change', () => {
    expect(tooltipChange(undefined, 10, 8, { invert: false, format, unit: '' })).toBeUndefined();
    expect(tooltipChange('diff_pct', 10, 0, { invert: false, format, unit: '' })).toBeUndefined();
  });
});
