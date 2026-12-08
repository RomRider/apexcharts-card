import { describe, expect, it } from 'vitest';
import { findThresholdIndex, thresholdBlendedColor, thresholdStepColor } from './color-threshold';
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
