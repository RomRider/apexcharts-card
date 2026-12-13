import { describe, expect, it } from 'vitest';
import { compareParts, compareStat, comparedMoment, headerCompareFunc, tooltipChange, tooltipCompareFunc } from './header-compare';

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

describe('comparedMoment, when a compared copy is read', () => {
  const H = 3600e3;
  const NOW = 14.5 * H;
  // Hourly points up to 14:00 (stops at now) or 23:00 (a forecast)
  const points = (last: number): [number, number][] => Array.from({ length: last + 1 }, (_, h) => [h * H, h]);

  it('is now when the header shows a value at or before now', () => {
    expect(comparedMoment(true, points(14), NOW)).toBe(NOW);
    expect(comparedMoment('before_now', points(23), NOW)).toBe(NOW);
    expect(comparedMoment('raw', points(23), NOW)).toBe(NOW);
    expect(comparedMoment(false, points(23), NOW)).toBe(NOW);
  });

  it("is the shown point's time when it is after now: a forecast's last point, after_now's next one", () => {
    expect(comparedMoment(true, points(23), NOW)).toBe(23 * H);
    expect(comparedMoment('after_now', points(23), NOW)).toBe(15 * H);
  });

  it('is now without points, or without one after now for after_now', () => {
    expect(comparedMoment(true, [], NOW)).toBe(NOW);
    expect(comparedMoment(true, undefined, NOW)).toBe(NOW);
    expect(comparedMoment('after_now', points(14), NOW)).toBe(NOW);
  });
});
