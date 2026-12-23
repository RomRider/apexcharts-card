import { describe, expect, it } from 'vitest';
import { radarFit, radarFitOf } from './radar';

describe('radarFit', () => {
  const label = { height: 11, width: 50 };

  it('fills the height with an even number of points, a label above and under it', () => {
    // (200 - 2 × (10 + 11)) / 2
    expect(radarFit(4, 400, 200, label)).toEqual({ size: 79, offsetY: 0 });
  });

  it('grows an odd number of points, which reach only r·cos(π/n) under the centre, and moves them down to centre them', () => {
    // (200 - 21 - 11) / (1 + cos(π/3)), then half of what it doesn't reach under its centre and of the label's gap
    const { size, offsetY } = radarFit(3, 400, 200, label);
    expect(size).toBeCloseTo(112);
    expect(offsetY).toBeCloseTo((112 * 0.5 + 10) / 2);
  });

  it('keeps the labels on the sides in the width', () => {
    // (200 / 2 - 10 - 50) / sin(π/2)
    expect(radarFit(4, 200, 300, label)).toEqual({ size: 40, offsetY: 0 });
    // The sides of a triangle reach sin(2π/3)
    expect(radarFit(3, 200, 300, label).size).toBeCloseTo(40 / Math.sin((2 * Math.PI) / 3));
  });

  it('never gives a negative size', () => {
    expect(radarFit(4, 50, 30, label).size).toBe(0);
  });

  it('keeps a third of what the plot leaves it with names too long to fit beside it, which then run over the sides', () => {
    // (160 - 2 × 21) / 2 / 3
    expect(radarFit(4, 160, 160, { height: 11, width: 75 }).size).toBeCloseTo(118 / 2 / 3);
    expect(radarFit(4, 160, 160, { height: 11, width: 300 }).size).toBeCloseTo(118 / 2 / 3);
  });

  it('centres a radar of one point, an axis from its centre straight up, its label over it', () => {
    const { size, offsetY } = radarFit(1, 300, 250, { height: 11, width: 140 });
    expect(offsetY).toBe(0);
    expect(size).toBe((250 - 2 * 21) / 2);
  });
});

describe('radarFitOf', () => {
  it("fits the radar in ApexCharts' plot, with its labels' size", () => {
    const w = {
      layout: { gridWidth: 400, gridHeight: 200, xAxisLabelsWidth: 50 },
      config: { xaxis: { labels: { show: true, style: { fontSize: '11px' } } } },
    };
    expect(radarFitOf(w, 4)).toEqual(radarFit(4, 400, 200, { height: 11, width: 50 }));
  });

  it("leaves apex_config's offsetY of room above it, under it when negative", () => {
    const w = (offsetY: number) => ({
      layout: { gridWidth: 400, gridHeight: 200, xAxisLabelsWidth: 50 },
      config: { xaxis: { labels: { show: true, style: { fontSize: '11px' } } }, plotOptions: { radar: { offsetY } } },
    });
    const fit = radarFit(3, 400, 170, { height: 11, width: 50 });
    expect(radarFitOf(w(30), 3)).toEqual({ size: fit.size, offsetY: fit.offsetY + 15 });
    expect(radarFitOf(w(-30), 3)).toEqual({ size: fit.size, offsetY: fit.offsetY - 15 });
  });

  it('leaves no room for hidden labels', () => {
    const w = {
      layout: { gridWidth: 400, gridHeight: 200, xAxisLabelsWidth: 50 },
      config: { xaxis: { labels: { show: false, style: { fontSize: '11px' } } } },
    };
    expect(radarFitOf(w, 4)).toEqual(radarFit(4, 400, 200, { height: 0, width: 0 }));
  });
});
