import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  areaGradientBox,
  findThresholdIndex,
  GradientStop,
  thresholdBlendedColor,
  thresholdGradientStops,
  thresholdStepColor,
} from './color-threshold';
import { ChartCardColorThreshold } from './types-config';

const BLUE = '#0000ff';
const GREEN = '#008000';
const RED = '#ff0000';
const DEFAULT = '#123456';

// Sorted by ascending value, as setConfig stores them
const THRESHOLDS: ChartCardColorThreshold[] = [
  { value: 0, color: 'blue' },
  { value: 10, color: 'green' },
  { value: 20, color: 'red' },
];

describe('findThresholdIndex', () => {
  it('is -1 below the first threshold', () => {
    expect(findThresholdIndex(THRESHOLDS, -5)).toBe(-1);
  });

  it('applies a threshold from its own value upward', () => {
    expect(findThresholdIndex(THRESHOLDS, 0)).toBe(0);
    expect(findThresholdIndex(THRESHOLDS, 10)).toBe(1);
    expect(findThresholdIndex(THRESHOLDS, 20)).toBe(2);
  });

  it('keeps the lower threshold between two thresholds', () => {
    expect(findThresholdIndex(THRESHOLDS, 9.99)).toBe(0);
    expect(findThresholdIndex(THRESHOLDS, 15)).toBe(1);
  });

  it('is the last threshold above every threshold', () => {
    expect(findThresholdIndex(THRESHOLDS, 1000)).toBe(2);
  });
});

describe('thresholdStepColor', () => {
  it('uses the first color below the first threshold', () => {
    expect(thresholdStepColor(THRESHOLDS, -5, DEFAULT)).toBe(BLUE);
  });

  it('switches color exactly on a threshold', () => {
    expect(thresholdStepColor(THRESHOLDS, 9.99, DEFAULT)).toBe(BLUE);
    expect(thresholdStepColor(THRESHOLDS, 10, DEFAULT)).toBe(GREEN);
    expect(thresholdStepColor(THRESHOLDS, 20, DEFAULT)).toBe(RED);
  });

  it('does not blend between thresholds', () => {
    expect(thresholdStepColor(THRESHOLDS, 15, DEFAULT)).toBe(GREEN);
  });

  it('uses the series color for a threshold without a color', () => {
    expect(thresholdStepColor([{ value: 0 }, { value: 10, color: 'red' }], 5, DEFAULT)).toBe(DEFAULT);
  });
});

describe('thresholdBlendedColor', () => {
  it('uses the first color below the first threshold and the last above the last', () => {
    expect(thresholdBlendedColor(THRESHOLDS, -5, DEFAULT)).toBe(BLUE);
    expect(thresholdBlendedColor(THRESHOLDS, 1000, DEFAULT)).toBe(RED);
  });

  it('is exactly the threshold color on a threshold', () => {
    expect(thresholdBlendedColor(THRESHOLDS, 0, DEFAULT)).toBe(BLUE);
    expect(thresholdBlendedColor(THRESHOLDS, 10, DEFAULT)).toBe(GREEN);
    expect(thresholdBlendedColor(THRESHOLDS, 20, DEFAULT)).toBe(RED);
  });

  it('blends between the two surrounding thresholds', () => {
    const black: ChartCardColorThreshold[] = [
      { value: 0, color: '#000000' },
      { value: 100, color: '#ffffff' },
    ];
    expect(thresholdBlendedColor(black, 50, DEFAULT)).toBe('#7f7f7f');
    expect(thresholdBlendedColor(black, 25, DEFAULT)).toBe('#3f3f3f');
  });

  it('uses the series color for a threshold without a color', () => {
    expect(thresholdBlendedColor([{ value: 0 }, { value: 10, color: 'red' }], 0, DEFAULT)).toBe(DEFAULT);
  });
});

describe('chart and header agree', () => {
  // The header colors a column series with thresholdStepColor and other series with
  // thresholdBlendedColor; both must give the threshold's own color on its value.
  it.each([0, 10, 20])('on threshold %d', (value) => {
    expect(thresholdBlendedColor(THRESHOLDS, value, DEFAULT)).toBe(thresholdStepColor(THRESHOLDS, value, DEFAULT));
  });
});

describe('thresholdGradientStops', () => {
  // Sharp steps: blue below 60, green from 60 to 80, red from 80
  const STEPS: ChartCardColorThreshold[] = [
    { value: 60, color: 'blue' },
    { value: 60, color: 'green' },
    { value: 80, color: 'green' },
    { value: 80, color: 'red' },
  ];
  const BW: ChartCardColorThreshold[] = [
    { value: 0, color: '#000000' },
    { value: 100, color: '#ffffff' },
  ];
  const brief = (stops: GradientStop[]) => stops.map((s) => [s.offset, s.color, s.opacity]);

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('places each threshold at its value, top (offset 0) to bottom (offset 100)', () => {
    // Box 50 (bottom) to 100 (top): 80 is 40% down, 60 is 80% down
    expect(brief(thresholdGradientStops(STEPS, { top: 100, bottom: 50 }, DEFAULT, 1))).toEqual([
      [40, RED, 1],
      [40, GREEN, 1],
      [80, GREEN, 1],
      [80, BLUE, 1],
    ]);
  });

  it('mirrors the stops for an inverted series, keeping thresholds on the original values', () => {
    // Plotted -50 (top) to -100 (bottom): original 60 is 20% down, 80 is 60% down
    expect(brief(thresholdGradientStops(STEPS, { top: -50, bottom: -100, invert: true }, DEFAULT, 1))).toEqual([
      [20, BLUE, 1],
      [20, GREEN, 1],
      [60, GREEN, 1],
      [60, RED, 1],
    ]);
  });

  it('uses the color at the edge of the box for a threshold beyond it', () => {
    // 100 is half way from black (0) to white (200)
    const above = thresholdGradientStops(
      [
        { value: 0, color: '#000000' },
        { value: 200, color: '#ffffff' },
      ],
      { top: 100, bottom: 0 },
      DEFAULT,
      1,
    );
    expect(brief(above)).toEqual([
      [0, '#7f7f7f', 1],
      [100, '#000000', 1],
    ]);
    const below = thresholdGradientStops(
      [
        { value: -100, color: '#000000' },
        { value: 100, color: '#ffffff' },
      ],
      { top: 100, bottom: 0 },
      DEFAULT,
      1,
    );
    expect(brief(below)).toEqual([
      [0, '#ffffff', 1],
      [100, '#7f7f7f', 1],
    ]);
  });

  it('drops thresholds that are beyond another threshold outside the box', () => {
    const stops = thresholdGradientStops(
      [-300, -200, 0, 100, 200, 300].map((value) => ({ value, color: 'red' })),
      { top: 100, bottom: 0 },
      DEFAULT,
      1,
    );
    expect(stops.map((s) => s.offset)).toEqual([0, 0, 100, 100]);
  });

  it('blends the opacity at the edge of the box', () => {
    const stops = thresholdGradientStops(
      [
        { value: 0, color: 'red', opacity: 0 },
        { value: 200, color: 'red', opacity: 1 },
      ],
      { top: 100, bottom: 0 },
      DEFAULT,
      1,
    );
    expect(stops.map((s) => s.opacity)).toEqual([0.5, 0]);
  });

  it('uses the series color and opacity for thresholds without them', () => {
    expect(brief(thresholdGradientStops([{ value: 50 }], { top: 100, bottom: 0 }, DEFAULT, 0.7))).toEqual([
      [50, DEFAULT, 0.7],
    ]);
  });

  it('keeps the opacity out of the color, so it is not applied twice', () => {
    const stops = thresholdGradientStops(STEPS, { top: 100, bottom: 50 }, DEFAULT, 0.5);
    stops.forEach((s) => {
      expect(s.color).toMatch(/^#[0-9a-f]{6}$/);
      expect(s.opacity).toBe(0.5);
    });
  });

  it('resolves var(--...) colors', () => {
    vi.stubGlobal('document', { documentElement: {} });
    vi.stubGlobal('window', {
      getComputedStyle: () => ({ getPropertyValue: (name: string) => (name === '--my-color' ? ' #00ff00 ' : '') }),
    });
    const stops = thresholdGradientStops(
      [{ value: 50, color: 'var(--my-color)' }],
      { top: 100, bottom: 0 },
      DEFAULT,
      1,
    );
    expect(stops[0].color).toBe('#00ff00');
  });

  it('does not produce NaN offsets for a flat series', () => {
    const stops = thresholdGradientStops(BW, { top: 50, bottom: 50 }, DEFAULT, 1);
    stops.forEach((s) => expect(Number.isFinite(s.offset)).toBe(true));
  });

  it.each([false, true])('returns offsets in ascending order (invert: %s)', (invert) => {
    const thresholds = [-20, 0, 10, 10, 35, 70, 120].map((value) => ({ value, color: 'red' }));
    const box = invert ? { top: -5, bottom: -90, invert } : { top: 90, bottom: 5 };
    const offsets = thresholdGradientStops(thresholds, box, DEFAULT, 1).map((s) => s.offset);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    offsets.forEach((o) => expect(o >= 0 && o <= 100).toBe(true));
  });
});

describe('areaGradientBox', () => {
  it('reaches down to 0 when 0 is on the axis', () => {
    expect(areaGradientBox(50, 100, 0)).toEqual({ top: 100, bottom: 0 });
    expect(areaGradientBox(50, 100, -20)).toEqual({ top: 100, bottom: 0 });
  });

  it('reaches down to the bottom of the axis when it is above 0', () => {
    expect(areaGradientBox(52, 97, 50)).toEqual({ top: 97, bottom: 50 });
  });

  it('reaches up to 0 for a series below 0', () => {
    // e.g. an inverted series, plotted from -100 to -50
    expect(areaGradientBox(-100, -50, -100)).toEqual({ top: 0, bottom: -100 });
  });

  it('is the series range when it crosses 0', () => {
    expect(areaGradientBox(-30, 70, -40)).toEqual({ top: 70, bottom: -30 });
  });

  it('reaches down to the bottom of the axis with fillTo: end', () => {
    expect(areaGradientBox(-30, 70, -40, true)).toEqual({ top: 70, bottom: -40 });
    expect(areaGradientBox(-100, -50, -100, true)).toEqual({ top: -50, bottom: -100 });
  });

  it('is the series range while the axis is not known', () => {
    expect(areaGradientBox(50, 100, undefined)).toEqual({ top: 100, bottom: 50 });
  });
});
