import { describe, expect, it } from 'vitest';
import { zOrderRuns } from './z-index';

// The series as ApexCharts draws them, back to front: the group of their type, and their z_index
const drawn = (...series: [string, number][]) => series.map(([group, z]) => ({ group, z }));

describe('zOrderRuns, the series in z_index order, in runs of the same type group', () => {
  it('changes nothing without z_index: ApexCharts draws areas, then columns, then lines', () => {
    expect(zOrderRuns(drawn(['area', 0], ['bar', 0], ['line', 0]))).toBeUndefined();
  });

  it('puts a higher z_index in front, whatever its type', () => {
    expect(zOrderRuns(drawn(['area', 1], ['bar', 0], ['line', 0]))).toEqual([
      { group: 'bar', series: [1] },
      { group: 'line', series: [2] },
      { group: 'area', series: [0] },
    ]);
  });

  it('keeps the order of ApexCharts between series of the same z_index', () => {
    expect(zOrderRuns(drawn(['area', 0], ['area', 2], ['bar', 1], ['line', 0]))).toEqual([
      { group: 'area', series: [0] },
      { group: 'line', series: [3] },
      { group: 'bar', series: [2] },
      { group: 'area', series: [1] },
    ]);
  });

  it('keeps series of the same type next to each other in one run', () => {
    expect(zOrderRuns(drawn(['area', 0], ['area', 0], ['bar', -1]))).toEqual([
      { group: 'bar', series: [2] },
      { group: 'area', series: [0, 1] },
    ]);
  });
});
