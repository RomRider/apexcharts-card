import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  drawnAxes,
  drawnRange,
  findThresholdIndex,
  gradientBox,
  GradientStop,
  headerThresholdColor,
  seriesGradientStops,
  thresholdBlendedColor,
  thresholdGradientStops,
  thresholdStepColor,
  thresholdStrokeColors,
  usesStepColors,
  ColorThreshold,
  parseThresholds,
  resolveThresholds,
} from './color-threshold';
import { liveHass } from '../data/eval-hass';
import { HomeAssistant } from 'custom-card-helpers';

const BLUE = '#0000ff';
const GREEN = '#008000';
const RED = '#ff0000';
const DEFAULT = '#123456';

// Sorted by ascending value, as setConfig stores them
const THRESHOLDS: ColorThreshold[] = [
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
    const black: ColorThreshold[] = [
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
  const STEPS: ColorThreshold[] = [
    { value: 60, color: 'blue' },
    { value: 60, color: 'green' },
    { value: 80, color: 'green' },
    { value: 80, color: 'red' },
  ];
  const BW: ColorThreshold[] = [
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

describe('drawnRange', () => {
  const series = (...values: (number | null)[]) => values.map((v, i) => [i, v]);

  it('is the range of the series', () => {
    expect(drawnRange(series(5, 1, 9, 3))).toEqual({ min: 1, max: 9 });
  });

  it('skips gaps', () => {
    expect(drawnRange(series(5, null, 1, 9, null, 3, 4))).toEqual({ min: 1, max: 9 });
  });

  it('leaves out points between two gaps, or at an end next to a gap, which are not drawn', () => {
    expect(drawnRange(series(60, null, 80, 82, 85, null, 120))).toEqual({ min: 80, max: 85 });
    expect(drawnRange(series(null, 60, null, 80, 85, null))).toEqual({ min: 80, max: 85 });
  });

  it('is undefined when nothing is drawn', () => {
    expect(drawnRange(series())).toBeUndefined();
    expect(drawnRange(series(5))).toBeUndefined();
    expect(drawnRange(series(5, null, 6))).toBeUndefined();
    expect(drawnRange(series(null, null))).toBeUndefined();
  });

  it('spans both edges of a rangeArea band', () => {
    const band = (...values: ([number, number] | [null, null])[]) => values.map((v, i) => [i, v]);
    expect(drawnRange(band([10, 20], [12, 25], [3, 19]))).toEqual({ min: 3, max: 25 });
    // A band between two gaps is not drawn either
    expect(drawnRange(band([10, 20], [null, null], [0, 90], [null, null], [12, 25], [11, 24]))).toEqual({
      min: 11,
      max: 25,
    });
    // An inverted band has its edges the other way round
    expect(drawnRange(band([-10, -20], [-12, -25]))).toEqual({ min: -25, max: -10 });
  });

  it('is undefined for data that is not a time series (pie, donut, radialBar)', () => {
    expect(drawnRange([42])).toBeUndefined();
    expect(drawnRange(undefined)).toBeUndefined();
  });
});

describe('drawnAxes', () => {
  it('gives every series the only range ApexCharts keeps with a single y axis', () => {
    const state = { minYArr: [10], maxYArr: [30], seriesCount: 3, yaxis: [{}] };
    expect(drawnAxes(state)).toEqual([
      { min: 10, max: 30, reversed: false },
      { min: 10, max: 30, reversed: false },
      { min: 10, max: 30, reversed: false },
    ]);
  });

  it('gives each series its own range with several y axes', () => {
    const state = {
      minYArr: [-8, -8, -25],
      maxYArr: [3, 3, 45],
      seriesCount: 3,
      yaxis: [{}, { reversed: true }],
      seriesYAxisReverseMap: [0, 0, 1],
    };
    expect(drawnAxes(state)).toEqual([
      { min: -8, max: 3, reversed: false },
      { min: -8, max: 3, reversed: false },
      { min: -25, max: 45, reversed: true },
    ]);
  });

  it('reads reversed from a single y axis object', () => {
    const state = { minYArr: [0], maxYArr: [5], seriesCount: 2, yaxis: { reversed: true } };
    expect(drawnAxes(state)?.[1]).toEqual({ min: 0, max: 5, reversed: true });
  });

  it('gives nothing before the chart is drawn', () => {
    expect(drawnAxes({ minYArr: undefined, maxYArr: undefined, seriesCount: 1 })).toBeUndefined();
    expect(drawnAxes({ minYArr: [], maxYArr: [], seriesCount: 1 })).toBeUndefined();
  });
});

describe('gradientBox', () => {
  const range = (min: number, max: number) => ({ min, max });
  const axis = (min: number, max: number, reversed = false) => ({ min, max, reversed });

  it('is the drawn range for a line, whatever the axis', () => {
    expect(gradientBox(range(50, 100), axis(0, 120))).toEqual({ top: 100, bottom: 50 });
    expect(gradientBox(range(50, 100), undefined)).toEqual({ top: 100, bottom: 50 });
  });

  it('is upside down on a reversed axis', () => {
    expect(gradientBox(range(50, 100), axis(0, 120, true))).toEqual({ top: 50, bottom: 100 });
  });

  describe('for an area', () => {
    it('reaches down to 0 when 0 is on the axis', () => {
      expect(gradientBox(range(50, 100), axis(0, 100), true)).toEqual({ top: 100, bottom: 0 });
      expect(gradientBox(range(50, 100), axis(-20, 100), true)).toEqual({ top: 100, bottom: 0 });
    });

    it('reaches down to the bottom of the axis when it is above 0', () => {
      expect(gradientBox(range(52, 97), axis(50, 100), true)).toEqual({ top: 97, bottom: 50 });
    });

    it('reaches up to 0 for a series below 0', () => {
      // e.g. an inverted series, plotted from -100 to -50
      expect(gradientBox(range(-100, -50), axis(-100, -50), true)).toEqual({ top: 0, bottom: -100 });
    });

    it('is the series range when it crosses 0', () => {
      expect(gradientBox(range(-30, 70), axis(-40, 80), true)).toEqual({ top: 70, bottom: -30 });
    });

    it('reaches down to the bottom of the axis with fillTo: end', () => {
      expect(gradientBox(range(-30, 70), axis(-40, 80), true, true)).toEqual({ top: 70, bottom: -40 });
      expect(gradientBox(range(-100, -50), axis(-100, -50), true, true)).toEqual({ top: -50, bottom: -100 });
    });

    it('on a reversed axis, reaches 0 or the edge the top of the axis is drawn on', () => {
      // 0 at the top of the plot area: the fill goes up to it
      expect(gradientBox(range(50, 100), axis(0, 120, true), true)).toEqual({ top: 0, bottom: 100 });
      // Every value below 0: the fill ends at the bottom edge, where the axis' top (-10) is drawn
      expect(gradientBox(range(-100, -50), axis(-120, -10, true), true)).toEqual({ top: -100, bottom: -10 });
      expect(gradientBox(range(50, 100), axis(0, 120, true), true, true)).toEqual({ top: 50, bottom: 120 });
    });

    it('is the drawn range while the axis is not known', () => {
      expect(gradientBox(range(50, 100), undefined, true)).toEqual({ top: 100, bottom: 50 });
    });
  });
});

describe('usesStepColors', () => {
  it.each(['pie', 'donut', 'radialBar', 'scatter'])('uses plain colors for chart_type %s', (chartType) => {
    expect(usesStepColors(chartType, undefined)).toBe(true);
  });

  it('uses plain colors for a column series', () => {
    expect(usesStepColors('line', 'column')).toBe(true);
    expect(usesStepColors(undefined, 'column')).toBe(true);
  });

  it.each([undefined, 'line', 'area'])('uses a gradient for a %s series in a line chart', (type) => {
    expect(usesStepColors('line', type)).toBe(false);
    expect(usesStepColors(undefined, type)).toBe(false);
  });
});

describe('seriesGradientStops', () => {
  const STEPS: ColorThreshold[] = [
    { value: 60, color: 'blue' },
    { value: 60, color: 'green' },
    { value: 80, color: 'green' },
    { value: 80, color: 'red' },
  ];
  const ramp = (from: number, to: number) => [
    [0, from],
    [1, to],
  ];
  const axis = (min: number, max: number, reversed = false) => ({ min, max, reversed });
  const brief = (stops: GradientStop[]) => stops.map((s) => [s.offset, s.color]);
  const offsets = (stops: GradientStop[]) => stops.map((s) => s.offset);

  it('has no gradient without thresholds, for a column series, or without anything drawn', () => {
    expect(seriesGradientStops({ type: 'line' }, ramp(50, 100), DEFAULT)).toEqual([]);
    expect(seriesGradientStops({ type: 'column', thresholds: STEPS }, ramp(50, 100), DEFAULT)).toEqual([]);
    expect(seriesGradientStops({ type: 'line', thresholds: STEPS }, [], DEFAULT)).toEqual([]);
  });

  it('draws the series in its own color while none of its thresholds has a value', () => {
    const flat = (opacity: number) => [
      { offset: 0, color: DEFAULT, opacity },
      { offset: 100, color: DEFAULT, opacity },
    ];
    expect(seriesGradientStops({ type: 'line', thresholds: [] }, ramp(50, 100), DEFAULT)).toEqual(flat(1));
    expect(seriesGradientStops({ type: 'area', thresholds: [] }, ramp(50, 100), DEFAULT)).toEqual(flat(0.7));
    expect(seriesGradientStops({ type: 'area', thresholds: [], opacity: 0.3 }, ramp(50, 100), DEFAULT)).toEqual(flat(0.3));
    expect(seriesGradientStops({ type: 'column', thresholds: [] }, ramp(50, 100), DEFAULT)).toEqual([]);
  });

  it('fades out a modern area without thresholds, which would otherwise be drawn empty', () => {
    const fade = (opacity: number) => [
      { offset: 0, color: DEFAULT, opacity },
      { offset: 100, color: DEFAULT, opacity: 0 },
    ];
    expect(seriesGradientStops({ type: 'area' }, ramp(0, 1), DEFAULT, undefined, false, undefined, true)).toEqual(
      fade(0.5),
    );
    expect(
      seriesGradientStops({ type: 'area', opacity: 1 }, ramp(0, 1), DEFAULT, undefined, false, undefined, true),
    ).toEqual(fade(1));
    // Not with fade: false, drawn flat
    expect(
      seriesGradientStops({ type: 'area', fade: false }, ramp(0, 1), DEFAULT, undefined, false, undefined, true),
    ).toEqual([]);
    // Not in the classic layout, nor for other types, which aren't gradients there
    expect(seriesGradientStops({ type: 'area' }, ramp(0, 1), DEFAULT)).toEqual([]);
    expect(seriesGradientStops({ type: 'line' }, ramp(0, 1), DEFAULT, undefined, false, undefined, true)).toEqual([]);
  });

  describe('modern fade towards zero', () => {
    const fade = (data: unknown, drawn?: ReturnType<typeof axis>, fillToEnd = false) =>
      seriesGradientStops({ type: 'area', opacity: 1 }, data, DEFAULT, drawn, fillToEnd, undefined, true).map((s) => [
        s.offset,
        s.opacity,
      ]);

    it.each([
      ['above zero', ramp(20, 100), axis(0, 100)],
      ['above an axis that starts over zero', ramp(60, 100), axis(50, 100)],
      ['above zero, axis not known yet', ramp(20, 100), undefined],
      ['flat on zero', ramp(0, 0), axis(0, 1)],
      ['without anything drawn', [], axis(0, 1)],
    ])('goes down to nothing %s', (_, data, drawn) => {
      expect(fade(data, drawn)).toEqual([
        [0, 1],
        [100, 0],
      ]);
    });

    it.each([
      ['below zero', ramp(-20, -100), axis(-100, 0)],
      ['below zero, axis not known yet', ramp(-20, -100), undefined],
    ])('goes up to nothing %s', (_, data, drawn) => {
      expect(fade(data, drawn)).toEqual([
        [0, 0],
        [100, 1],
      ]);
    });

    it('is as strong at the same distance on both sides of zero', () => {
      expect(fade(ramp(-25, 75), axis(-100, 100))).toEqual([
        [0, 1],
        [75, 0],
        [100, 25 / 75],
      ]);
      expect(fade(ramp(-75, 25), axis(-100, 100))).toEqual([
        [0, 25 / 75],
        [25, 0],
        [100, 1],
      ]);
    });

    it('ends at the edge of the chart when zero is past it', () => {
      // Filled up to 0, of which -50 is the top of the chart
      expect(fade(ramp(-60, -100), axis(-100, -50))).toEqual([
        [0, 0],
        [50, 0],
        [100, 1],
      ]);
    });

    it('follows a reversed axis', () => {
      expect(fade(ramp(20, 100), axis(0, 100, true))).toEqual([
        [0, 0],
        [100, 1],
      ]);
      expect(fade(ramp(-25, 75), axis(-100, 100, true))).toEqual([
        [0, 25 / 75],
        [25, 0],
        [100, 1],
      ]);
    });

    it('goes down to the bottom of the chart with fillTo: end', () => {
      expect(fade(ramp(-20, -90), axis(-100, 0), true)).toEqual([
        [0, 1],
        [100, 0],
      ]);
    });
  });

  it('spans the drawn range for a line, whatever the axis', () => {
    // 50 to 100: 80 is 40% down, 60 is 80% down
    expect(
      offsets(seriesGradientStops({ type: 'line', thresholds: STEPS }, ramp(50, 100), DEFAULT, axis(0, 120))),
    ).toEqual([40, 40, 80, 80]);
    // A series without a type is a line
    expect(offsets(seriesGradientStops({ thresholds: STEPS }, ramp(50, 100), DEFAULT))).toEqual([40, 40, 80, 80]);
  });

  it('spans the drawn band for a rangeArea, like a line', () => {
    const band = [
      [0, [50, 70]],
      [1, [60, 100]],
    ];
    expect(
      offsets(seriesGradientStops({ type: 'rangeArea', thresholds: STEPS }, band, DEFAULT, axis(0, 120))),
    ).toEqual([40, 40, 80, 80]);
  });

  it('ignores points between two gaps, which are not drawn (#1111)', () => {
    // Only 60 to 100 is drawn: 80 is half way down, 60 at the bottom
    const data = [
      [0, 20],
      [1, null],
      [2, 60],
      [3, 100],
      [4, null],
      [5, 140],
    ];
    expect(offsets(seriesGradientStops({ type: 'line', thresholds: STEPS }, data, DEFAULT))).toEqual([
      50, 50, 100, 100,
    ]);
  });

  it('reaches down to where the fill ends for an area', () => {
    // 0 to 100: 80 is 20% down, 60 is 40% down
    expect(
      offsets(seriesGradientStops({ type: 'area', thresholds: STEPS }, ramp(50, 100), DEFAULT, axis(0, 100))),
    ).toEqual([20, 20, 40, 40]);
    // Axis drawn from 50: the fill ends there
    expect(
      offsets(seriesGradientStops({ type: 'area', thresholds: STEPS }, ramp(52, 100), DEFAULT, axis(50, 100))),
    ).toEqual([40, 40, 80, 80]);
    // fillTo: end on an axis from -100
    expect(
      offsets(
        seriesGradientStops({ type: 'area', thresholds: STEPS }, ramp(50, 100), DEFAULT, axis(-100, 100), true),
      ),
    ).toEqual([10, 10, 20, 20]);
  });

  it('reaches up to 0 for an inverted area', () => {
    // Values 50 to 100, sent to the chart as -50 to -100, filled up to 0: 60 is 60% down, 80 is 80% down
    const stops = seriesGradientStops(
      { type: 'area', invert: true, thresholds: STEPS },
      ramp(-50, -100),
      DEFAULT,
      axis(-100, -50),
    );
    expect(brief(stops)).toEqual([
      [60, BLUE],
      [60, GREEN],
      [80, GREEN],
      [80, RED],
    ]);
  });

  it('puts the low values at the top on a reversed axis (#1124)', () => {
    // 50 at the top, 100 at the bottom: 60 is 20% down, 80 is 60% down
    const stops = seriesGradientStops(
      { type: 'line', thresholds: STEPS },
      ramp(50, 100),
      DEFAULT,
      axis(0, 120, true),
    );
    expect(brief(stops)).toEqual([
      [20, BLUE],
      [20, GREEN],
      [60, GREEN],
      [60, RED],
    ]);
  });

  it('defaults the opacity to 0.7 for an area, 1 for a line, or the series opacity', () => {
    const opacity = (serie: Parameters<typeof seriesGradientStops>[0]) =>
      seriesGradientStops({ ...serie, thresholds: [{ value: 75 }] }, ramp(50, 100), DEFAULT)[0].opacity;
    expect(opacity({ type: 'area' })).toBe(0.7);
    expect(opacity({ type: 'line' })).toBe(1);
    expect(opacity({ type: 'area', opacity: 0.2 })).toBe(0.2);
  });

  it('uses the series color for thresholds without a color', () => {
    expect(
      seriesGradientStops({ type: 'line', thresholds: [{ value: 75 }] }, ramp(50, 100), DEFAULT)[0].color,
    ).toBe(DEFAULT);
  });
});

describe('headerThresholdColor', () => {
  it('uses the plain color for a column series', () => {
    expect(headerThresholdColor({ type: 'column', thresholds: THRESHOLDS }, 15, DEFAULT)).toBe(GREEN);
  });

  it.each([undefined, 'line', 'area'] as const)('blends for a %s series', (type) => {
    // Half way from green (10) to red (20)
    expect(headerThresholdColor({ type, thresholds: THRESHOLDS }, 15, DEFAULT)).toBe(
      thresholdBlendedColor(THRESHOLDS, 15, DEFAULT),
    );
    expect(headerThresholdColor({ type, thresholds: THRESHOLDS }, 15, DEFAULT)).not.toBe(GREEN);
  });

  it('has no color without thresholds', () => {
    expect(headerThresholdColor({ type: 'line' }, 15, DEFAULT)).toBeUndefined();
    expect(headerThresholdColor({ type: 'line', thresholds: [] }, 15, DEFAULT)).toBeUndefined();
  });
});

describe('thresholdStrokeColors', () => {
  // A column series with color_threshold, as _computeChartColors builds it
  const stepColor = ({ value }: { value: number }) => thresholdStepColor(THRESHOLDS, value, DEFAULT);

  it('gives the columns their threshold colours as border colours (#729)', () => {
    const colors = [stepColor, '#ff9800'];
    const strokeColors = thresholdStrokeColors(undefined, colors, undefined);
    expect(strokeColors).toEqual(colors);
    // The function ApexCharts calls for each column, and the line keeps its own colour
    expect((strokeColors?.[0] as typeof stepColor)({ value: 15 })).toBe(GREEN);
    expect(strokeColors?.[1]).toBe('#ff9800');
  });

  it("works with chart_type 'line'", () => {
    expect(thresholdStrokeColors('line', [stepColor], undefined)).toEqual([stepColor]);
  });

  it('sets nothing without a column using color_threshold', () => {
    expect(thresholdStrokeColors(undefined, ['#ff9800', '#123456'], undefined)).toBeUndefined();
    expect(thresholdStrokeColors(undefined, [], undefined)).toBeUndefined();
    expect(thresholdStrokeColors(undefined, undefined, undefined)).toBeUndefined();
  });

  it('keeps the stroke.colors of apex_config', () => {
    expect(thresholdStrokeColors(undefined, [stepColor], ['#000000'])).toBeUndefined();
  });

  it.each(['pie', 'donut', 'radialBar', 'scatter'])('keeps the strokes of a %s chart', (chartType) => {
    expect(thresholdStrokeColors(chartType, [stepColor], undefined)).toBeUndefined();
  });
});

describe('parseThresholds / resolveThresholds', () => {
  const RANGE = { min: 10, max: 30 };
  let states: Record<string, { state: string; attributes: Record<string, unknown> }>;
  const makeHass = () => {
    states = {
      'sensor.avg': { state: '21.5', attributes: { cheap: 12 } },
      'sensor.off': { state: 'unavailable', attributes: {} },
    };
    return liveHass(() => ({ states }) as unknown as HomeAssistant);
  };
  // null: the series has no data
  const resolve = (values: (number | string)[], range: { min: number; max: number } | null = RANGE) =>
    resolveThresholds(
      parseThresholds(
        values.map((value) => ({ value })),
        makeHass().hass,
        'series[0]',
      ),
      range ?? undefined,
    ).map((thres) => thres.value);

  afterEach(() => vi.restoreAllMocks());

  it('keeps numbers, sorted by value', () => {
    expect(resolve([20, 0, 10])).toEqual([0, 10, 20]);
  });

  it('keeps thresholds with the same value in their order, for a hard step', () => {
    const parsed = parseThresholds(
      [
        { value: '50%', color: 'blue' },
        { value: 20, color: 'green' },
        { value: 30, color: 'red' },
        { value: 20, color: 'red' },
      ],
      makeHass().hass,
      'series[0]',
    );
    expect(resolveThresholds(parsed, RANGE).map((t) => t.color)).toEqual(['blue', 'green', 'red', 'red']);
  });

  it('takes a number written as a string', () => {
    expect(resolve(['20', ' -1.5 '])).toEqual([-1.5, 20]);
  });

  it('keeps the color and opacity of each threshold, sorted with its value', () => {
    const parsed = parseThresholds(
      [
        { value: 20, color: 'red', opacity: 0.5 },
        { value: '0%', color: 'blue' },
      ],
      makeHass().hass,
      'series[0]',
    );
    expect(resolveThresholds(parsed, RANGE)).toEqual([
      { value: 10, color: 'blue' },
      { value: 20, color: 'red', opacity: 0.5 },
    ]);
  });

  it('places a percentage between the min (0%) and the max (100%) of the series', () => {
    expect(resolve(['0%', '50%', '100%', '12.5%'])).toEqual([10, 12.5, 20, 30]);
  });

  it('allows a percentage below 0% or above 100%', () => {
    expect(resolve(['-10%', '150%'])).toEqual([8, 40]);
  });

  it('puts every percentage on the value when the series is flat', () => {
    expect(resolve(['0%', '80%'], { min: 5, max: 5 })).toEqual([5, 5]);
  });

  it('leaves out percentages while the series has no data', () => {
    expect(resolve([0, '50%'], null)).toEqual([0]);
  });

  it("reads an entity's state each time it resolves", () => {
    const { hass } = makeHass();
    const parsed = parseThresholds([{ value: 'sensor.avg' }], hass, 'series[0]');
    expect(resolveThresholds(parsed, RANGE).map((t) => t.value)).toEqual([21.5]);
    states['sensor.avg'] = { state: '25', attributes: {} };
    expect(resolveThresholds(parsed, RANGE).map((t) => t.value)).toEqual([25]);
  });

  it('leaves out an entity that has no number for a state, or does not exist', () => {
    expect(resolve([0, 'sensor.off', 'sensor.missing'])).toEqual([0]);
  });

  it('takes the number an EVAL gives as a fixed value', () => {
    expect(resolve(['EVAL:2 * 10'])).toEqual([20]);
  });

  it("calls an EVAL function with the series' min and max", () => {
    expect(resolve(['EVAL:function (min, max) { return min + (max - min) / 4; }'])).toEqual([15]);
  });

  it("runs a [[[ ]]] body with the series' min and max", () => {
    expect(resolve(['[[[ return min + (max - min) / 4; ]]]'])).toEqual([15]);
    expect(resolve(['[[[ return 20 ]]]'])).toEqual([20]);
  });

  it('calls an EVAL function without a range while the series has no data', () => {
    expect(resolve(['EVAL:function (min, max) { return min === undefined && max === undefined ? 7 : 0; }'], null)).toEqual([7]);
  });

  it('gives an EVAL function hass, and tracks the entities it reads', () => {
    const tracked = makeHass();
    const parsed = parseThresholds(
      [{ value: 'EVAL:function () { return hass.states["sensor.avg"].attributes.cheap * 1.5; }' }],
      tracked.hass,
      'series[0]',
    );
    expect(resolveThresholds(parsed, RANGE).map((t) => t.value)).toEqual([18]);
    expect([...tracked.entities]).toEqual(['sensor.avg']);
  });

  it('leaves out an EVAL function that throws or gives no number', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(resolve([0, 'EVAL:function () { throw new Error("oops"); }', 'EVAL:function () { return "x"; }'])).toEqual([0]);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('marks the thresholds that change with the states', () => {
    const parsed = parseThresholds(
      ['sensor.avg', 'EVAL:function () { return 1; }', 'EVAL:3', '50%', 4].map((value) => ({ value })),
      makeHass().hass,
      'series[0]',
    );
    expect(parsed.map((thres) => thres.dynamic)).toEqual([true, true, false, false, false]);
  });

  it.each(['abc', '50 %%', '%', 'sensor', 'sensor.avg.cheap', 'EVAL:"x"', ''])('rejects %j', (value) => {
    expect(() => parseThresholds([{ value: 0 }, { value }], makeHass().hass, 'series[2]')).toThrow(
      `series[2].color_threshold[1].value`,
    );
  });
});
