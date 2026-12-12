import { describe, expect, it } from 'vitest';
import { windowPoints } from './window-points';
import { HistoryPoint } from '../types/types';

describe('windowPoints, the points of a series between two times', () => {
  const history: HistoryPoint[] = [
    [0, 5],
    [10, 29],
    [30, 28],
    [40, 26],
    [60, 100],
  ];

  it('keeps the points from the start to the end, both included', () => {
    expect(windowPoints(history, 10, 40, false)).toEqual([
      [10, 29],
      [30, 28],
      [40, 26],
    ]);
  });

  it('carries in the state in effect at the start, at the start', () => {
    expect(windowPoints(history, 20, 40, true)).toEqual([
      [20, 29],
      [30, 28],
      [40, 26],
    ]);
  });

  it('carries nothing in when a point is right on the start', () => {
    expect(windowPoints(history, 10, 40, true)).toEqual([
      [10, 29],
      [30, 28],
      [40, 26],
    ]);
  });

  it('carries nothing in without a point before the start, or when not asked', () => {
    expect(windowPoints(history, -10, 5, true)).toEqual([[0, 5]]);
    expect(windowPoints(history, 20, 40, false)).toEqual([
      [30, 28],
      [40, 26],
    ]);
  });

  it('carries in an unavailable state as it is', () => {
    expect(
      windowPoints(
        [
          [0, null],
          [30, 1],
        ],
        20,
        40,
        true,
      ),
    ).toEqual([
      [20, null],
      [30, 1],
    ]);
  });

  it('carries the state in even with no change in the window', () => {
    expect(windowPoints(history, 45, 55, true)).toEqual([[45, 26]]);
  });
});
