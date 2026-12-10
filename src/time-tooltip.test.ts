import { describe, expect, it } from 'vitest';
import { hoveredPoints, hoverTime, nearestIndex, nearestPoint, timeTooltip, TimeTooltipW } from './time-tooltip';

describe('nearestIndex', () => {
  it('is the point nearest in time', () => {
    expect(nearestIndex([0, 10, 20], 14)).toBe(1);
    expect(nearestIndex([0, 10, 20], 16)).toBe(2);
    expect(nearestIndex([0, 10, 20], -5)).toBe(0);
    expect(nearestIndex([0, 10, 20], 99)).toBe(2);
  });

  it('is -1 without a point', () => {
    expect(nearestIndex([], 5)).toBe(-1);
  });
});

describe('hoverTime', () => {
  it('turns the position of the pointer over the plot into a time', () => {
    // plot from x=50 to x=250 (200px), from 1000 to 3000
    expect(hoverTime(150, 50, 200, 1000, 3000)).toBe(2000);
    expect(hoverTime(50, 50, 200, 1000, 3000)).toBe(1000);
  });
});

describe('timeTooltip', () => {
  // An area every 15 min and a column every 30 min: ApexCharts shows them together only at the same times
  const w = (collapsed: number[] = []): TimeTooltipW => ({
    globals: {
      seriesNames: ['Humidity', 'Power', 'Empty'],
      colors: ['orange', 'blue', 'red'],
      collapsedSeriesIndices: collapsed,
    },
    seriesData: {
      seriesX: [
        [0, 15, 30, 45],
        [0, 30],
        [0, 30],
      ],
      series: [
        [40, 45, 50, 55],
        [100, 200],
        [null, null],
      ],
    },
  });
  const formatY = (value: number) => [`<strong>${value}</strong>`];
  const formatX = (time: number) => `t${time}`;

  it('picks the point of each visible series with a value, the nearest the hovered time', () => {
    expect(hoveredPoints(w(), 27)).toEqual([
      { i: 0, j: 2 },
      { i: 1, j: 1 },
    ]);
    expect(hoveredPoints(w([0]), 27)).toEqual([{ i: 1, j: 1 }]);
  });

  it('moves the crosshair to the point nearest the hovered time, the first series on a tie', () => {
    expect(nearestPoint(w(), hoveredPoints(w(), 27), 27)).toEqual({ i: 0, j: 2 });
    expect(nearestPoint(w(), hoveredPoints(w(), 8), 8)).toEqual({ i: 0, j: 1 });
    expect(nearestPoint(w(), [], 8)).toBeUndefined();
  });

  it('shows every series at the hovered time: the nearest point of each, over a column its own value', () => {
    const html = timeTooltip(w(), 27, formatX, formatY);
    expect(html).toContain('Humidity');
    expect(html).toContain('<strong>50</strong>');
    expect(html).toContain('Power');
    expect(html).toContain('<strong>200</strong>');
    // the time of the point nearest the pointer
    expect(html).toContain('>t30<');
  });

  it('leaves out the hidden series and the empty buckets', () => {
    const html = timeTooltip(w([1]), 27, formatX, formatY);
    expect(html).not.toContain('Power');
    expect(html).not.toContain('Empty');
  });

  it('shows the low and the high of a range band', () => {
    const band: TimeTooltipW = {
      globals: { seriesNames: ['Range'], colors: ['orange'], collapsedSeriesIndices: [] },
      seriesData: { seriesX: [[0, 30]], series: [[1, 2]] },
      config: {
        series: [
          {
            data: [
              [0, [1, 5]],
              [30, [2, 6]],
            ],
          },
        ],
      },
    };
    expect(timeTooltip(band, 27, formatX, formatY)).toContain('<strong>2</strong> – <strong>6</strong>');
  });

  it('leaves a candle to its formatter: its points hold four values', () => {
    const candle: TimeTooltipW = {
      globals: { seriesNames: ['Price'], colors: ['green'], collapsedSeriesIndices: [] },
      seriesData: { seriesX: [[0]], series: [[4]] },
      config: { series: [{ data: [[0, [1, 9, 0, 4]]] }] },
    };
    expect(timeTooltip(candle, 0, formatX, formatY)).toContain('<strong>4</strong></span>');
  });

  it('takes the marker color the card gives the tooltip when the series color is a function (color_threshold)', () => {
    const threshold: TimeTooltipW = {
      globals: { seriesNames: ['Temp'], colors: [() => 'red'], collapsedSeriesIndices: [] },
      seriesData: { seriesX: [[0]], series: [[4]] },
      config: { series: [{ data: [[0, 4]] }], tooltip: { marker: { fillColors: ['#ff0000'] } } },
    };
    expect(timeTooltip(threshold, 0, formatX, formatY)).toContain('background-color: #ff0000');
  });

  it('is empty without a value to show', () => {
    expect(timeTooltip(w([0, 1]), 27, formatX, formatY)).toBe('');
  });
});
