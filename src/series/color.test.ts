import { describe, expect, it } from 'vitest';
import { computeColor, computeColors } from './color';

describe('computeColor', () => {
  it('returns opaque colors as 6-digit hex, as before', () => {
    expect(computeColor('red')).toBe('#ff0000');
    expect(computeColor('#F00')).toBe('#ff0000');
    expect(computeColor('#3498db')).toBe('#3498db');
    expect(computeColor('rgb(0, 128, 0)')).toBe('#008000');
    expect(computeColor('#ff0000ff')).toBe('#ff0000');
  });

  it('keeps the transparency of transparent colors', () => {
    expect(computeColor('transparent')).toBe('#00000000');
    expect(computeColor('rgba(255, 0, 0, 0.5)')).toBe('#ff000080');
    expect(computeColor('hsla(0, 100%, 50%, 0.25)')).toBe('#ff000040');
  });

  it('keeps the transparency of hex colors with an alpha', () => {
    expect(computeColor('#ff000080')).toBe('#ff000080');
    expect(computeColor('#f008')).toBe('#ff000088');
  });

  it('keeps the transparency of a CSS variable fallback', () => {
    expect(computeColor('var(--undefined-in-tests, transparent)')).toBe('#00000000');
    expect(computeColor('var(--undefined-in-tests, rgba(0, 0, 255, 0.5))')).toBe('#0000ff80');
  });

  it('is empty without a color', () => {
    expect(computeColor(undefined)).toBe('');
    expect(computeColor('')).toBe('');
  });
});

describe('computeColors', () => {
  it('converts each color', () => {
    expect(computeColors(['red', 'transparent'])).toEqual(['#ff0000', '#00000000']);
  });
});
