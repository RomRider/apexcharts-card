import { describe, expect, it } from 'vitest';
import { headerStats } from './header-stats';
import { HistoryPoint } from './types';

describe('headerStats, the stats a series shows under its value in the header', () => {
  // Before the window, in it (one empty bucket), after it
  const history: HistoryPoint[] = [
    [0, 100],
    [10, 4],
    [20, null],
    [30, 1],
    [40, 7],
    [50, 100],
  ];

  it('are computed over the points drawn in the window, in the order asked', () => {
    expect(headerStats(history, 10, 40, ['max', 'min', 'avg', 'sum', 'diff'])).toEqual([7, 1, 4, 12, 3]);
  });

  it('are null without a value in the window', () => {
    expect(headerStats(history, 15, 25, ['min', 'max', 'avg', 'sum', 'diff'])).toEqual([null, null, null, null, null]);
    expect(headerStats([], 0, 100, ['avg'])).toEqual([null]);
  });

  it('is a diff of 0 with one value', () => {
    expect(headerStats(history, 25, 35, ['diff'])).toEqual([0]);
  });

  // A raw series kept in the cache has its last change before the window, not on its start (#1234)
  it('count the state in effect at the start when asked', () => {
    expect(headerStats(history, 5, 40, ['max', 'min', 'diff'], true)).toEqual([100, 1, -93]);
    expect(headerStats(history, 5, 40, ['max', 'min', 'diff'])).toEqual([7, 1, 3]);
  });
});
