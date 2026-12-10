import { describe, expect, it } from 'vitest';
import { invertRange, rangeAreaConfigError, rangePoints, splitGeneratedRange } from './range-area';
import { ChartCardExternalConfig } from './types-config';

describe('rangePoints', () => {
  it('pairs the low and high edges of each timestamp', () => {
    expect(
      rangePoints(
        [
          [1, 10],
          [2, 12],
        ],
        [
          [1, 20],
          [2, 25],
        ],
      ),
    ).toEqual([
      [1, [10, 20]],
      [2, [12, 25]],
    ]);
  });

  it('is a gap when an edge is missing: ApexCharts needs both', () => {
    expect(
      rangePoints(
        [
          [1, null],
          [2, 12],
          [3, null],
        ],
        [
          [1, null],
          [2, null],
          [3, 30],
        ],
      ),
    ).toEqual([
      [1, [null, null]],
      [2, [null, null]],
      [3, [null, null]],
    ]);
  });

  it('is empty without data', () => {
    expect(rangePoints([], [])).toEqual([]);
  });
});

describe('invertRange', () => {
  it('negates each edge in place, so that the tooltip still reads min - max once the card negates them back', () => {
    expect(
      invertRange([
        [1, [10, 20]],
        [2, [-5, 3]],
      ]),
    ).toEqual([
      [1, [-10, -20]],
      [2, [5, -3]],
    ]);
  });

  it('keeps the gaps', () => {
    expect(invertRange([[1, [null, null]]])).toEqual([[1, [null, null]]]);
  });
});

describe('rangeAreaConfigError', () => {
  const config = (serie: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    ({
      type: 'custom:apexcharts-card',
      series: [{ entity: 'sensor.a' }, { entity: 'sensor.b', ...serie }],
      ...extra,
    }) as unknown as ChartCardExternalConfig;
  const STATS = { statistics: { period: 'day' } };

  it('accepts a rangeArea series with statistics', () => {
    expect(rangeAreaConfigError(config({ type: 'rangeArea', ...STATS }))).toBeUndefined();
    expect(rangeAreaConfigError(config({ type: 'rangeArea', ...STATS }, { chart_type: 'line' }))).toBeUndefined();
  });

  it('ignores configs without a rangeArea series', () => {
    expect(rangeAreaConfigError(config({ type: 'area' }, { stacked: true, chart_type: 'scatter' }))).toBeUndefined();
  });

  it('needs statistics or a data_generator', () => {
    expect(rangeAreaConfigError(config({ type: 'rangeArea' }))).toBe(
      'series[1]: type: rangeArea needs statistics (the band goes from their min to their max) or a data_generator',
    );
  });

  it('accepts a data_generator instead of statistics', () => {
    expect(rangeAreaConfigError(config({ type: 'rangeArea', data_generator: 'return [];' }))).toBeUndefined();
  });

  it('is only for line charts, and not stacked', () => {
    expect(rangeAreaConfigError(config({ type: 'rangeArea', ...STATS }, { chart_type: 'scatter' }))).toBe(
      'series[1]: type: rangeArea is only supported with chart_type: line',
    );
    expect(rangeAreaConfigError(config({ type: 'rangeArea', ...STATS }, { stacked: true }))).toBe(
      'series[1]: type: rangeArea is not supported with stacked: true',
    );
  });
});

describe('splitGeneratedRange', () => {
  it('splits [timestamp, [low, high], value] points into the value and the edges of the band', () => {
    expect(
      splitGeneratedRange([
        [1, [10, 20], 15],
        [2, [12, 25], 18],
      ]),
    ).toEqual({
      history: [
        [1, 15],
        [2, 18],
      ],
      low: [
        [1, 10],
        [2, 12],
      ],
      high: [
        [1, 20],
        [2, 25],
      ],
    });
  });

  it('has no value without the third element', () => {
    expect(splitGeneratedRange([[1, [10, 20]]]).history).toEqual([[1, null]]);
  });

  it('keeps missing edges as null: a gap in the band', () => {
    expect(splitGeneratedRange([[1, [null, 20], 15]])).toEqual({
      history: [[1, 15]],
      low: [[1, null]],
      high: [[1, 20]],
    });
  });

  it('throws when the points are not [timestamp, [low, high]]', () => {
    const message =
      'data_generator of a rangeArea series must return [timestamp, [low, high]] or [timestamp, [low, high], value] points';
    expect(() => splitGeneratedRange([[1, 15]])).toThrow(message);
    expect(() => splitGeneratedRange([[1, [15]]])).toThrow(message);
    expect(() => splitGeneratedRange(undefined)).toThrow(message);
  });
});
