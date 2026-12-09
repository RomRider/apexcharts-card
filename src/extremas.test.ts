import { describe, expect, it } from 'vitest';
import { extremaLabelOffsets, extremaOnLowSide, extremaPlot, EXTREMA_ROOM_ABOVE, EXTREMA_ROOM_BELOW } from './extremas';

describe('extremaLabelOffsets', () => {
  const above = { value: 0, time: -22 };
  const below = { value: 30, time: 38 };

  describe('before the chart is drawn', () => {
    it('puts the labels of the lowest point below the line', () => {
      expect(extremaLabelOffsets(-3, true)).toEqual(below);
      expect(extremaLabelOffsets(0.06, true)).toEqual(below);
    });

    it('puts the labels of the highest point above the line', () => {
      expect(extremaLabelOffsets(0.21, false)).toEqual(above);
      expect(extremaLabelOffsets(-2, false)).toEqual(above);
    });

    it('keeps the labels above the line without a value', () => {
      expect(extremaLabelOffsets(null, true)).toEqual(above);
      expect(extremaLabelOffsets(undefined, true)).toEqual(above);
    });
  });

  describe('with the drawn y axis', () => {
    // 200px high plot from -10 to 10: 10px per unit
    const plot = { min: -10, max: 10, height: 200 };

    it('puts the labels of the lowest point below the line when there is room under it', () => {
      expect(extremaLabelOffsets(-2, true, false, plot)).toEqual(below);
      expect(extremaLabelOffsets(5, true, true, plot)).toEqual(below);
    });

    it('puts the labels of the highest point above the line when there is room over it', () => {
      expect(extremaLabelOffsets(2, false, false, plot)).toEqual(above);
      expect(extremaLabelOffsets(-5, false, true, plot)).toEqual(above);
    });

    it('puts the labels of the lowest point above the line when they would run into the x axis', () => {
      expect(extremaLabelOffsets(-10, true, false, plot)).toEqual(above);
      expect(extremaLabelOffsets(-9, true, true, plot)).toEqual(above);
    });

    it('puts the labels of the highest point below the line when they would go past the top of the chart', () => {
      expect(extremaLabelOffsets(10, false, false, plot)).toEqual(below);
      expect(extremaLabelOffsets(9, false, true, plot)).toEqual(below);
    });

    it('needs more room under the point when the time is shown', () => {
      // just enough room for the value, not for the time
      const y = -10 + (EXTREMA_ROOM_BELOW.value + 1) / 10;
      expect(extremaLabelOffsets(y, true, false, plot)).toEqual(below);
      expect(extremaLabelOffsets(y, true, true, plot)).toEqual(above);
    });

    it('needs more room over the point when the time is shown', () => {
      const y = 10 - (EXTREMA_ROOM_ABOVE.value + 1) / 10;
      expect(extremaLabelOffsets(y, false, false, plot)).toEqual(above);
      expect(extremaLabelOffsets(y, false, true, plot)).toEqual(below);
    });

    it('takes the side with the most room when the labels fit on neither', () => {
      // 30px high plot: the labels with the time fit neither above nor below
      const small = { min: -10, max: 10, height: 30 };
      expect(extremaLabelOffsets(-8, true, true, small)).toEqual(above);
      expect(extremaLabelOffsets(8, false, true, small)).toEqual(below);
    });

    it('swaps the sides on a reversed axis, where the lowest value is drawn at the top', () => {
      const reversed = { ...plot, reversed: true };
      expect(extremaLabelOffsets(-5, true, false, reversed)).toEqual(above);
      expect(extremaLabelOffsets(5, false, false, reversed)).toEqual(below);
      // ...and still keeps them inside the plot area
      expect(extremaLabelOffsets(-10, true, false, reversed)).toEqual(below);
      expect(extremaLabelOffsets(10, false, false, reversed)).toEqual(above);
    });

    it('counts the space between the top of the chart and the plot area as room over the point', () => {
      const withSpace = { ...plot, spaceAbove: 30 };
      // at the top edge: the value fits in the space above, the time doesn't
      expect(extremaLabelOffsets(10, false, false, withSpace)).toEqual(above);
      expect(extremaLabelOffsets(10, false, true, withSpace)).toEqual(below);
      expect(extremaLabelOffsets(9, false, true, withSpace)).toEqual(above);
    });

    it('falls back on the drawn order with an empty axis', () => {
      expect(extremaLabelOffsets(-2, true, false, { min: -2, max: -2, height: 100 })).toEqual(below);
      expect(extremaLabelOffsets(-2, false, false, { min: -10, max: 10, height: 0 })).toEqual(above);
    });
  });

  it('puts the time label further from the line than the value label', () => {
    for (const lowest of [true, false]) {
      const offsets = extremaLabelOffsets(5, lowest);
      expect(Math.abs(offsets.time)).toBeGreaterThan(Math.abs(offsets.value));
    }
  });
});

describe('extremaOnLowSide', () => {
  it('puts the labels of a line under its min and over its max', () => {
    expect(extremaOnLowSide('min', { type: 'line' }, 5)).toBe(true);
    expect(extremaOnLowSide('max', { type: 'area' }, -5)).toBe(false);
    expect(extremaOnLowSide('min', {}, -5)).toBe(true);
  });

  it('swaps the sides for an inverted series, whose max is drawn lowest', () => {
    expect(extremaOnLowSide('max', { type: 'line', invert: true }, -5)).toBe(true);
    expect(extremaOnLowSide('min', { type: 'line', invert: true }, 2)).toBe(false);
  });

  it('puts the labels of a column past the end of the bar, away from zero', () => {
    expect(extremaOnLowSide('min', { type: 'column' }, 43.4)).toBe(false);
    expect(extremaOnLowSide('max', { type: 'column' }, 58.3)).toBe(false);
    expect(extremaOnLowSide('min', { type: 'column' }, -3)).toBe(true);
    expect(extremaOnLowSide('max', { type: 'column', invert: true }, -3)).toBe(true);
  });
});

describe('extremaPlot', () => {
  const first = { min: -6, max: 2 };
  const second = { min: 0, max: 100, reversed: true };

  it('gives each series its own axis on a chart with several y axes', () => {
    expect(extremaPlot([first, second], 0, 300)).toEqual({ ...first, height: 300 });
    expect(extremaPlot([first, second], 1, 300)).toEqual({ ...second, height: 300 });
  });

  it('gives every series the only y axis of the chart', () => {
    expect(extremaPlot([first], 0, 300)).toEqual({ ...first, height: 300 });
    expect(extremaPlot([first], 2, 300)).toEqual({ ...first, height: 300 });
  });

  it('keeps the space above the plot area', () => {
    expect(extremaPlot([first], 0, 300, 30)).toEqual({ ...first, height: 300, spaceAbove: 30 });
  });

  it('gives nothing before the chart is drawn', () => {
    expect(extremaPlot(undefined, 0, 300)).toBeUndefined();
    expect(extremaPlot([first], 0, undefined)).toBeUndefined();
    expect(extremaPlot([first, second], 2, 300)).toBeUndefined();
  });
});
