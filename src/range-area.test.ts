import { describe, expect, it } from 'vitest';
import { invertRange, rangeAreaConfigError, rangePoints } from './range-area';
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

  it('needs statistics: the band goes from their min to their max', () => {
    expect(rangeAreaConfigError(config({ type: 'rangeArea' }))).toBe(
      'series[1]: type: rangeArea needs statistics (the band goes from their min to their max)',
    );
  });

  it('does not take a data_generator', () => {
    expect(rangeAreaConfigError(config({ type: 'rangeArea', ...STATS, data_generator: 'return [];' }))).toBe(
      'series[1].data_generator is not supported with type: rangeArea',
    );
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
