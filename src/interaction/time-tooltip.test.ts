import { afterEach, describe, expect, it, vi } from 'vitest';
import { categoryTooltip, highlightPoints, hoveredPoints, placeTooltip, tooltipGap, TooltipContext, spansDays, hoverTime, timeClientX, nearestIndex, nearestPoint, overPlot, timeTooltip, TimeTooltipW, HighlightW } from './time-tooltip';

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

describe('timeClientX', () => {
  it('is where a time is over the plot, the reverse of hoverTime', () => {
    expect(timeClientX(2000, 50, 200, 1000, 3000)).toBe(150);
    expect(timeClientX(1000, 50, 200, 1000, 3000)).toBe(50);
    expect(timeClientX(3000, 50, 200, 1000, 3000)).toBe(250);
  });

  it('is undefined for a time the plot does not show', () => {
    expect(timeClientX(999, 50, 200, 1000, 3000)).toBeUndefined();
    expect(timeClientX(3001, 50, 200, 1000, 3000)).toBeUndefined();
  });
});

describe('placeTooltip', () => {
  // A card from (0, 0) to (400, 300), the tooltip 12px from the pointer
  const card = { left: 0, right: 400, top: 0, bottom: 300 };
  const size = (width: number, height = 80) => ({ width, height });

  it('puts it on the right of the pointer in the left half, on its left in the right half, centered on it', () => {
    expect(placeTooltip(size(100), card, { x: 100, y: 150 }, 12)).toEqual({ left: 112, top: 110 });
    expect(placeTooltip(size(100), card, { x: 300, y: 150 }, 12)).toEqual({ left: 188, top: 110 });
  });

  it('puts it above the pointer, or below it, centered on it, when it fits on neither side', () => {
    expect(placeTooltip(size(300), card, { x: 200, y: 200 }, 12)).toEqual({ left: 50, top: 108 });
    expect(placeTooltip(size(300), card, { x: 200, y: 60 }, 12)).toEqual({ left: 50, top: 72 });
    // centered, but inside the card
    expect(placeTooltip(size(300), card, { x: 290, y: 200 }, 12)).toEqual({ left: 100, top: 108 });
  });

  it('keeps it inside the card at the top and the bottom', () => {
    expect(placeTooltip(size(100), card, { x: 100, y: 10 }, 12)).toEqual({ left: 112, top: 0 });
    expect(placeTooltip(size(100), card, { x: 100, y: 290 }, 12)).toEqual({ left: 112, top: 220 });
  });
});

describe('tooltipGap', () => {
  it('is wider for a finger than for a mouse, so the finger does not hide the tooltip', () => {
    expect(tooltipGap({ type: 'pointermove', pointerType: 'mouse' } as unknown as Event)).toBe(12);
    expect(tooltipGap({ type: 'pointerdown', pointerType: 'touch' } as unknown as Event)).toBe(40);
    expect(tooltipGap({ type: 'touchmove', touches: [] } as unknown as Event)).toBe(40);
    // made up by sync, from another card
    expect(tooltipGap({ type: 'mousemove' } as unknown as Event)).toBe(12);
  });
});

describe('overPlot', () => {
  // The chart's svg at (100, 50) on the page, its plot 40px from its left and 20px from its top, 200 x 100
  const w = (barPad = 0) =>
    ({
      globals: { seriesNames: [], colors: [], collapsedSeriesIndices: [], minX: 0, maxX: 1, barPadForNumericAxis: barPad },
      seriesData: { seriesX: [], series: [] },
      dom: { Paper: { node: { getBoundingClientRect: () => ({ left: 100, top: 50 }) } as Element } },
      layout: { translateX: 40, translateY: 20, gridWidth: 200, gridHeight: 100 },
    }) as HighlightW;

  it('is over the plot, not over the legend above or below it, nor beside it', () => {
    expect(overPlot(w(), 200, 120)).toBe(true);
    expect(overPlot(w(), 200, 60)).toBe(false);
    expect(overPlot(w(), 200, 180)).toBe(false);
    expect(overPlot(w(), 130, 120)).toBe(false);
    expect(overPlot(w(), 350, 120)).toBe(false);
  });

  it('takes in the half columns past the edges of the plot', () => {
    expect(overPlot(w(10), 135, 120)).toBe(true);
    expect(overPlot(w(10), 345, 120)).toBe(true);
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

  it('never picks a point outside the chart, which only draws a line in or out of it', () => {
    const inside = (minX: number, maxX: number): TimeTooltipW => ({ ...w(), globals: { ...w().globals, minX, maxX } });
    expect(hoveredPoints(inside(10, 40), 2)).toEqual([
      { i: 0, j: 1 },
      { i: 1, j: 1 },
    ]);
    expect(hoveredPoints(inside(0, 40), 44)[0]).toEqual({ i: 0, j: 2 });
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

  it('shows the name of a series without a colon after it: its value is aligned on the right', () => {
    const html = timeTooltip(w(), 27, formatX, formatY);
    expect(html).toContain('<span class="apexcharts-tooltip-text-y-label">Humidity</span>');
    expect(html).not.toContain('Humidity:');
  });

  it('leaves out the series the tooltip is not enabled on (show.in_tooltip: false): no row, no highlight', () => {
    const only = (enabledOnSeries: number[]): TimeTooltipW => ({ ...w(), config: { series: [], tooltip: { enabledOnSeries } } });
    expect(hoveredPoints(only([1]), 27)).toEqual([{ i: 1, j: 1 }]);
    const html = timeTooltip(only([1]), 27, formatX, formatY);
    expect(html).not.toContain('Humidity');
    expect(html).toContain('Power');
  });

  describe('compared series (series compare)', () => {
    // Power is Humidity one day back
    const power = { of: 0, label: '-1d', color: 'var(--accent-color)', dash: [2, 3], width: 1, opacity: 0.7 };
    const compared = [undefined, power];

    it('shows a previous period as a sub-entry under its series: its offset and its value, without a dot', () => {
      const html = timeTooltip(w(), 27, formatX, formatY, undefined, compared);
      expect(html).toContain('apexcharts-tooltip-series-group apexcharts-active compare-row');
      expect(html).toContain('<span class="apexcharts-tooltip-text-y-label">-1d</span><span class="apexcharts-tooltip-text-y-value"><strong>200</strong>');
      expect(html).not.toContain('>Power<');
      expect(html.indexOf('Humidity')).toBeLessThan(html.indexOf('-1d'));
    });

    it("shows, in place of the dot, a sample of the period's line: its colour, its dash, faded", () => {
      const html = timeTooltip(w(), 27, formatX, formatY, undefined, compared);
      expect(html).toContain('<line x1="0" y1="6" x2="12" y2="6" stroke="var(--accent-color)" stroke-opacity="0.7" stroke-width="1.5" stroke-dasharray="2 3"/>');
    });

    it("shows a column's as a square of its colour, faded", () => {
      const column = [undefined, { of: 0, label: '-1d', color: 'orange', opacity: 0.35 }];
      const html = timeTooltip(w(), 27, formatX, formatY, undefined, column);
      expect(html).toContain('<rect x="1" y="1" width="10" height="10" rx="2" fill="orange" fill-opacity="0.35"/>');
    });

    it('shows it as a series of its own when its series has no row', () => {
      const html = timeTooltip(w([0]), 27, formatX, formatY, undefined, compared);
      expect(html).not.toContain('compare-row');
      expect(html).toContain('>Power<');
    });

    it('lists the previous periods, last in the chart, right after their series', () => {
      const three: TimeTooltipW = {
        globals: { seriesNames: ['A', 'B', 'A (-1d)'], colors: ['red', 'blue', 'red'], collapsedSeriesIndices: [] },
        seriesData: { seriesX: [[27], [27], [27]], series: [[1], [2], [3]] },
      };
      let indexes: number[] = [];
      const custom = ({ rows }: TooltipContext) => void (indexes = rows.map((row) => row.seriesIndex));
      const html = timeTooltip(three, 27, formatX, formatY, custom, [undefined, undefined, { of: 0, label: '-1d', color: 'red' }]);
      expect(indexes).toEqual([0, 2, 1]);
      expect(html.indexOf('-1d')).toBeLessThan(html.indexOf('>B<'));
    });

    it("shows beside its offset the change of the series' value against it, as the period gives it", () => {
      // The change as the series shows it: here in percent
      const change = (own: number, before: number) => {
        const pct = ((own - before) / Math.abs(before)) * 100;
        return { text: `${pct > 0 ? '+' : ''}${pct}%`, color: pct < 0 ? 'red' : undefined };
      };
      const html = timeTooltip(w(), 27, formatX, formatY, undefined, [undefined, { ...power, change }]);
      // Humidity 50 against 200 a day back
      expect(html).toContain('<span class="apexcharts-tooltip-text-y-label">-1d<span class="compare-change" style="color: red">-75%</span></span>');
    });

    it('shows no change without a way to show it, or when it has none', () => {
      const change = (own: number, before: number) => (before ? { text: `${own - before}` } : undefined);
      expect(timeTooltip(w(), 27, formatX, formatY, undefined, compared)).not.toContain('compare-change');
      const zero: TimeTooltipW = { ...w(), seriesData: { ...w().seriesData, series: [[40, 45, 50, 55], [100, 0], [null, null]] } };
      expect(timeTooltip(zero, 27, formatX, formatY, undefined, [undefined, { ...power, change }])).not.toContain('compare-change');
    });

    it('gives custom the rows as they are', () => {
      let names: string[] = [];
      timeTooltip(w(), 27, formatX, formatY, ({ rows }) => void (names = rows.map((row) => row.name)), compared);
      expect(names).toEqual(['Humidity', 'Power']);
    });
  });

  describe('modern_tooltip.custom', () => {
    const humidityOnly: TimeTooltipW = { ...w(), config: { series: [], tooltip: { enabledOnSeries: [1] } } };

    it('gets the title, the time, and a row per listed series: its value, its text, its point, its default html', () => {
      let got: TooltipContext | undefined;
      const html = timeTooltip(w(), 27, formatX, formatY, (ctx) => {
        got = ctx;
        return 'mine';
      });
      expect(html).toBe('mine');
      expect(got?.title).toBe('t30');
      expect(got?.time).toEqual(new Date(30));
      expect(got?.rows.map((r) => [r.seriesIndex, r.dataPointIndex, r.name, r.color, r.value, r.text])).toEqual([
        [0, 2, 'Humidity', 'orange', 50, '<strong>50</strong>'],
        [1, 1, 'Power', 'blue', 200, '<strong>200</strong>'],
      ]);
      expect(got?.rows[0].html).toContain('<strong>50</strong>');
      expect(got?.rows[0].html).toContain('Humidity');
    });

    it('gets the points of every visible series in points, those out of the tooltip (in_tooltip: false) included', () => {
      let got: TooltipContext | undefined;
      timeTooltip(humidityOnly, 27, formatX, formatY, (ctx) => {
        got = ctx;
        return 'mine';
      });
      expect(got?.rows.map((r) => r.seriesIndex)).toEqual([1]);
      expect(got?.points.map((p) => [p.seriesIndex, p.value])).toEqual([
        [0, 50],
        [1, 200],
      ]);
      // hidden from the legend: not in points either
      timeTooltip({ ...humidityOnly, globals: { ...w([0]).globals } }, 27, formatX, formatY, (ctx) => {
        got = ctx;
        return 'mine';
      });
      expect(got?.points.map((p) => p.seriesIndex)).toEqual([1]);
    });

    it('gets the point as the card gave it, with what a data_generator put after the value', () => {
      const extras: TimeTooltipW = {
        globals: { seriesNames: ['Power'], colors: ['blue'], collapsedSeriesIndices: [] },
        seriesData: { seriesX: [[0]], series: [[4]] },
        config: { series: [{ data: [[0, 4, { voltage: 231 }]] }] },
      };
      let point: unknown;
      timeTooltip(extras, 0, formatX, formatY, (ctx) => {
        point = ctx.rows[0].point;
        return 'mine';
      });
      expect(point).toEqual([0, 4, { voltage: 231 }]);
    });

    it('gives rows without a flex order: lines added between them stay where they are put', () => {
      expect(timeTooltip(w(), 27, formatX, formatY)).not.toContain('order:');
    });

    it('shows the default tooltip when it returns nothing or fails', () => {
      const plain = timeTooltip(w(), 27, formatX, formatY);
      expect(timeTooltip(w(), 27, formatX, formatY, () => undefined)).toBe(plain);
      expect(timeTooltip(w(), 27, formatX, formatY, () => '')).toBe(plain);
      expect(
        timeTooltip(w(), 27, formatX, formatY, () => {
          throw new Error('oops');
        }),
      ).toBe(plain);
    });

    it('is not called when no series has a value', () => {
      let called = false;
      const empty = timeTooltip(w([0, 1]), 27, formatX, formatY, () => {
        called = true;
        return 'mine';
      });
      expect(empty).toBe('');
      expect(called).toBe(false);
    });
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

  // A heater drawn up to the temperature while it is on: its state, not the temperature
  it('shows the value of the series of a band drawn while it is on, also where it is off', () => {
    const band = (data: unknown[]): TimeTooltipW => ({
      globals: { seriesNames: ['Heater'], colors: ['orange'], collapsedSeriesIndices: [] },
      seriesData: { seriesX: [[0, 30]], series: [[21, null]] },
      config: { series: [{ data }] },
    });
    const on = band([
      [0, [18, 21], 1],
      [30, [null, null], 0],
    ]);
    expect(timeTooltip(on, 2, formatX, formatY)).toContain('<strong>1</strong>');
    expect(timeTooltip(on, 2, formatX, formatY)).not.toContain('–');
    expect(timeTooltip(on, 27, formatX, formatY)).toContain('<strong>0</strong>');
    // Before its first state
    expect(timeTooltip(band([[0, [18, 21], 1], [30, [null, null], null]]), 27, formatX, formatY)).toBe('');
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

  // A line and columns with the same points, every 30 min, and no point from 60 to 150
  const holes = (type: string): TimeTooltipW => ({
    globals: { seriesNames: ['Line', 'Power'], colors: ['orange', 'blue'], collapsedSeriesIndices: [] },
    seriesData: {
      seriesX: [
        [0, 30, 60, 150, 180],
        [0, 30, 60, 150, 180],
      ],
      series: [
        [1, 2, 3, 4, 5],
        [10, 20, 30, 40, 50],
      ],
    },
    config: { series: [{ type: 'line' }, { type }] },
  });

  it('lists a column or a candle only in its slot: half the spacing of its points around it, not across a hole', () => {
    for (const type of ['column', 'bar', 'candlestick']) {
      // in the hole: the line goes across it, its nearest point is shown
      expect(hoveredPoints(holes(type), 105)).toEqual([{ i: 0, j: 2 }]);
      // in the slot of the column at 60
      expect(hoveredPoints(holes(type), 75)).toEqual([
        { i: 0, j: 2 },
        { i: 1, j: 2 },
      ]);
    }
    expect(hoveredPoints(holes('area'), 105)).toHaveLength(2);
  });

  it('lists a column alone in its series wherever the mouse is', () => {
    const single: TimeTooltipW = {
      globals: { seriesNames: ['Power'], colors: ['blue'], collapsedSeriesIndices: [] },
      seriesData: { seriesX: [[60]], series: [[10]] },
      config: { series: [{ type: 'column' }] },
    };
    expect(hoveredPoints(single, 500)).toEqual([{ i: 0, j: 0 }]);
  });

  it('is empty without a value to show', () => {
    expect(timeTooltip(w([0, 1]), 27, formatX, formatY)).toBe('');
  });
});

describe('spansDays', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();

  it('is false when the chart starts and ends on the same local day', () => {
    expect(spansDays(at(10, 8), at(10, 20))).toBe(false);
  });

  it('is true when the chart crosses midnight', () => {
    expect(spansDays(at(9, 22), at(10, 2))).toBe(true);
  });

  it('is false for a whole day ending at the next midnight', () => {
    expect(spansDays(at(10, 0), at(11, 0))).toBe(false);
  });
});

describe('highlightPoints', () => {
  afterEach(() => vi.unstubAllGlobals());

  // Sized from the column's own box, the filter cut off the outline of a low column, and hid a column without height
  it('brightens with a filter that covers the plot, not only the box of the column', () => {
    const group = { classList: { add: vi.fn() }, innerHTML: '' };
    vi.stubGlobal('document', { createElementNS: () => group });
    const node = {
      querySelectorAll: () => [],
      querySelector: () => null,
      classList: { add: vi.fn(), remove: vi.fn() },
      appendChild: vi.fn(),
    };
    const w = {
      globals: { seriesNames: [], colors: [], collapsedSeriesIndices: [], minX: 0, maxX: 10 },
      seriesData: { seriesX: [], series: [] },
      dom: { elGraphical: { node } },
    };
    highlightPoints(w as unknown as HighlightW, 5);
    expect(node.appendChild).toHaveBeenCalledWith(group);
    expect(group.innerHTML).toMatch(/<filter [^>]*filterUnits="userSpaceOnUse"/);
  });
});

describe('categoryTooltip', () => {
  // Two series in three slots, the second without a value in the middle one
  const w = (collapsed: number[] = [], enabledOnSeries?: number[]): TimeTooltipW => ({
    globals: { seriesNames: ['Temperature', 'Target'], colors: ['orange', 'blue'], collapsedSeriesIndices: collapsed },
    seriesData: {
      seriesX: [],
      series: [
        [21, 19, 23],
        [20, null, 22],
      ],
    },
    config: { series: [{}, {}], tooltip: { enabledOnSeries } },
  });
  const formatY = (value: number, i: number, j: number) => [`<strong>${value} (${i}, ${j})</strong>`];

  it('lists every series that has a value in the slot, under its label', () => {
    const html = categoryTooltip(w(), 1, 'Bedroom', formatY);
    expect(html).toContain('<div class="apexcharts-tooltip-title">Bedroom</div>');
    expect(html).toContain('Temperature');
    expect(html).toContain('<strong>19 (0, 1)</strong>');
    expect(html).not.toContain('Target');
    expect(categoryTooltip(w(), 2, 'Office', formatY)).toContain('<strong>22 (1, 2)</strong>');
  });

  it('leaves out the series hidden from the legend and those with show.in_tooltip: false', () => {
    expect(categoryTooltip(w([0]), 0, 'Kitchen', formatY)).not.toContain('Temperature');
    expect(categoryTooltip(w([], [1]), 0, 'Kitchen', formatY)).not.toContain('Temperature');
  });

  it('is empty in a slot without any value', () => {
    expect(categoryTooltip(w([0]), 1, 'Bedroom', formatY)).toBe('');
  });

  it('gives modern_tooltip.custom the slot and its rows, without a time', () => {
    let context: TooltipContext | undefined;
    const html = categoryTooltip(w([], [0]), 0, 'K&B', formatY, (c) => {
      context = c;
      return 'mine';
    });
    expect(html).toBe('mine');
    expect(context?.category).toBe('K&B');
    expect(context?.title).toBe('K&#38;B');
    expect(context?.time).toBeUndefined();
    expect(context?.rows.map((row) => [row.name, row.value, row.dataPointIndex])).toEqual([['Temperature', 21, 0]]);
    // Every series with a value, those out of the tooltip too
    expect(context?.points.map((row) => row.name)).toEqual(['Temperature', 'Target']);
  });

  it('shows a compared period under its series, with the change', () => {
    const compared = [undefined, { of: 0, label: '-1d', color: 'orange', opacity: 0.5, change: (own: number, then: number) => ({ text: `${own - then}` }) }];
    const html = categoryTooltip(w(), 0, 'Kitchen', formatY, undefined, compared);
    expect(html).toContain('compare-row');
    expect(html).toContain('-1d');
    expect(html).toContain('<span class="compare-change">1</span>');
  });
});
