import { describe, expect, it } from 'vitest';
import { timeWeightedAverage } from './time-weighted';

const MIN = 60 * 1000;

describe('timeWeightedAverage', () => {
  it('weights each state by how long it held, until the end of the bucket', () => {
    expect(
      timeWeightedAverage(
        [
          [0, 20],
          [15 * MIN, 30],
        ],
        60 * MIN,
      ),
    ).toBe(27.5);
    expect(
      timeWeightedAverage(
        [
          [0, 20],
          [55 * MIN, 30],
        ],
        60 * MIN,
      ),
    ).toBeCloseTo(20.833, 3);
  });

  it('leaves the time without a value (unavailable) out', () => {
    expect(
      timeWeightedAverage(
        [
          [0, 10],
          [30 * MIN, null],
          [45 * MIN, 20],
        ],
        60 * MIN,
      ),
    ).toBeCloseTo(13.333, 3);
  });

  it('counts from the first state when nothing is known before it', () => {
    expect(timeWeightedAverage([[30 * MIN, 8]], 60 * MIN)).toBe(8);
  });

  it('gives the state when no time has passed yet', () => {
    expect(timeWeightedAverage([[60 * MIN, 8]], 60 * MIN)).toBe(8);
    expect(
      timeWeightedAverage(
        [
          [60 * MIN, 8],
          [60 * MIN, null],
        ],
        60 * MIN,
      ),
    ).toBe(8);
  });

  it('is null without any value', () => {
    expect(timeWeightedAverage([], 60 * MIN)).toBeNull();
    expect(timeWeightedAverage([[0, null]], 60 * MIN)).toBeNull();
  });

  it('is null when all the time that passed was unavailable, after a state that held no time', () => {
    expect(
      timeWeightedAverage(
        [
          [0, 8],
          [0, null],
        ],
        60 * MIN,
      ),
    ).toBeNull();
  });
});
