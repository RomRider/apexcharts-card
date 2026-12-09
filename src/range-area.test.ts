import { describe, expect, it } from 'vitest';
import { invertRange, mergeRangeEdges, rangeAreaConfigError, rangePoints } from './range-area';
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

  it('needs statistics or range_entity', () => {
    expect(rangeAreaConfigError(config({ type: 'rangeArea' }))).toBe(
      'series[1]: type: rangeArea needs statistics (the band goes from their min to their max) or range_entity',
    );
  });

  it('accepts range_entity on rangeArea series (with or without statistics)', () => {
    expect(rangeAreaConfigError(config({ type: 'rangeArea', range_entity: 'sensor.c' }))).toBeUndefined();
    expect(
      rangeAreaConfigError(
        config({ type: 'rangeArea', range_entity: 'sensor.c', range_attribute: 'temp', ...STATS }),
      ),
    ).toBeUndefined();
  });

  it('rejects range_entity on non-rangeArea series and range_attribute without range_entity', () => {
    expect(rangeAreaConfigError(config({ type: 'line', range_entity: 'sensor.c' }))).toBe(
      'series[1].range_entity is only supported with type: rangeArea',
    );
    expect(rangeAreaConfigError(config({ type: 'rangeArea', ...STATS, range_attribute: 'temp' }))).toBe(
      'series[1].range_attribute requires range_entity',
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

describe('mergeRangeEdges', () => {
  it('merges two histories onto combined timestamps with min/max edges and midpoint', () => {
    const merged = mergeRangeEdges(
      [
        [1, 70],
        [3, 68],
        [5, 72],
      ],
      [
        [2, 69],
        [4, 71],
      ],
    );
    expect(merged.low).toEqual([
      [2, 69],
      [3, 68],
      [4, 68],
      [5, 71],
    ]);
    expect(merged.high).toEqual([
      [2, 70],
      [3, 69],
      [4, 71],
      [5, 72],
    ]);
    expect(merged.mid).toEqual([
      [2, 69.5],
      [3, 68.5],
      [4, 69.5],
      [5, 71.5],
    ]);
  });

  it('emits gaps when either entity becomes null after emitting', () => {
    const merged = mergeRangeEdges(
      [
        [1, 64],
        [2, null],
        [3, 71],
      ],
      [
        [1, 66],
        [3, 69],
      ],
    );
    expect(merged.low).toEqual([
      [1, 64],
      [2, null],
      [3, 69],
    ]);
    expect(merged.high).toEqual([
      [1, 66],
      [2, null],
      [3, 71],
    ]);
    expect(merged.mid).toEqual([
      [1, 65],
      [2, null],
      [3, 70],
    ]);
  });
});
