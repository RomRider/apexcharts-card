import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeColor, computeColors, fadeTransparent, haColor } from './color';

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

describe('fadeTransparent', () => {
  it('fades a transparent color, and leaves the others to the opacity of the series', () => {
    expect(fadeTransparent('#ff980080', 0.5)).toBe('#ff980040');
    expect(fadeTransparent('#ff9800', 0.5)).toBe('#ff9800');
    expect(fadeTransparent('not-a-color', 0.5)).toBe('not-a-color');
  });
});

describe('computeColors', () => {
  it('converts each color', () => {
    expect(computeColors(['red', 'transparent'])).toEqual(['#ff0000', '#00000000']);
  });
});

describe("Home Assistant's color names", () => {
  const theme = (variables: Record<string, string>) => {
    vi.stubGlobal('document', { documentElement: {} });
    vi.stubGlobal('window', {
      getComputedStyle: () => ({ getPropertyValue: (name: string) => variables[name] ?? '' }),
    });
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('are the variables of the theme', () => {
    expect(haColor('light-green')).toBe('var(--light-green-color, light-green)');
    expect(haColor(' primary-text ')).toBe('var(--primary-text-color, primary-text)');
  });

  it('leaves any other color as it is', () => {
    ['tomato', 'lightgreen', '#ff0000', 'rgb(1, 2, 3)', 'var(--red-color)', ''].forEach((color) =>
      expect(haColor(color)).toBe(color),
    );
  });

  it('win over the CSS colors of the same name', () => {
    theme({ '--red-color': '#f44336', '--light-green-color': '#8bc34a' });
    expect(computeColors(['red', 'light-green', 'tomato', '#ff0000'])).toEqual(['#f44336', '#8bc34a', '#ff6347', '#ff0000']);
  });

  it('take the CSS color when the theme has no such variable, or when its variable is that name', () => {
    theme({});
    expect(computeColor('red')).toBe('#ff0000');
    theme({ '--red-color': 'red' });
    expect(computeColor('red')).toBe('#ff0000');
  });
});
