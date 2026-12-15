import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseAst } from 'rollup/parseAst';
import { fixMonotoneCurve, monotonePoints } from './monotone-curve.mjs';

/** Both ends and the two handles of each segment */
const segments = (points) =>
  monotonePoints(points)
    .slice(1)
    .map(([x1, y1, x2, y2, x, y], i) => ({ from: points[i], to: [x, y], handles: [[x1, y1], [x2, y2]] }));
const between = (v, a, b) => v >= Math.min(a, b) - 1e-9 && v <= Math.max(a, b) + 1e-9;

describe('monotonePoints', () => {
  it.each([
    ['a short interval after a long one', [[0, 0], [100, 10], [101, 80], [200, 85]]],
    ['a peak with one steep side', [[0, 0], [10, 10], [20, -80], [30, -85]]],
    ['from right to left, like the edge of a range band', [[200, 85], [101, 80], [100, 10], [0, 0]]],
    ['two points at the same time', [[0, 0], [10, 10], [10, 50], [20, 60]]],
    ['a flat part', [[0, 5], [10, 5], [20, 50], [30, 50]]],
    ['two points', [[0, 0], [10, 10]]],
  ])('keeps the curve between its points, in time and in value: %s', (_name, points) => {
    const all = segments(points);
    expect(all.map((s) => s.to)).toEqual(points.slice(1));
    for (const { from, to, handles } of all)
      for (const [x, y] of handles) {
        expect(between(x, from[0], to[0])).toBe(true);
        expect(between(y, from[1], to[1])).toBe(true);
      }
  });

  it('has the same slope on both sides of a point', () => {
    const [a, b] = segments([[0, 0], [10, 10], [20, 30]]);
    const before = (a.to[1] - a.handles[1][1]) / (a.to[0] - a.handles[1][0]);
    const after = (b.handles[0][1] - b.from[1]) / (b.handles[0][0] - b.from[0]);
    expect(before).toBeCloseTo(after);
    expect(before).toBeGreaterThan(0);
  });
});

describe('fixMonotoneCurve', () => {
  // Fails when an ApexCharts update changes this code: check if it is fixed there (#1337), then remove or adapt the patch.
  it('patches the ApexCharts module the card bundles', () => {
    const out = fixMonotoneCurve(readFileSync('node_modules/apexcharts/dist/apexcharts.esm.js', 'utf8'));
    expect(out).not.toContain('w.config.stroke.curve === "');
    expect(out).toContain('return monotonePoints(points);');
    expect(() => parseAst(out)).not.toThrow();
  });

  it('leaves other code alone', () => {
    expect(fixMonotoneCurve('export const a = 1;')).toBeNull();
  });
});
