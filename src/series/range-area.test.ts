import { describe, expect, it } from 'vitest';
import { edgeConfig, invertRange, mergeEdges, rangeAreaConfigError, rangePoints, splitGeneratedRange } from './range-area';
import { ChartCardSeriesConfig, EntityCachePoints } from '../types/types';
import { ChartCardExternalConfig } from '../types/types-config';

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

  it('needs statistics, range or a data_generator', () => {
    expect(rangeAreaConfigError(config({ type: 'rangeArea' }))).toBe(
      'series[1]: type: rangeArea needs statistics (the band goes from their min to their max), range (its low and high edges) or a data_generator',
    );
  });

  it('checks the group_by duration of an edge', () => {
    const edges = (duration: string) => ({
      type: 'rangeArea',
      range: { low: { entity: 'sensor.min', group_by: { duration } }, high: { entity: 'sensor.max' } },
    });
    expect(rangeAreaConfigError(config(edges('1d')))).toBeUndefined();
    expect(() => rangeAreaConfigError(config(edges('soon')))).toThrow(
      "'series[1].range.low.group_by.duration: soon' is not a valid range of time",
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

describe('mergeEdges', () => {
  it('keeps edges that share their timestamps as they are', () => {
    const low: EntityCachePoints = [
      [1, 10],
      [2, 12],
    ];
    const high: EntityCachePoints = [
      [1, 20],
      [2, 25],
    ];
    expect(mergeEdges(low, high)).toEqual({ low, high });
  });

  it('interpolates an edge at the timestamps of the other one', () => {
    expect(
      mergeEdges(
        [
          [0, 12],
          [30, 15],
        ],
        [[10, 20]],
      ),
    ).toEqual({
      low: [
        [0, 12],
        [10, 13],
        [30, 15],
      ],
      high: [
        [0, null], // before the first point of the edge: a gap
        [10, 20],
        [30, 20], // after its last point: the state holds
      ],
    });
  });

  it('is a gap between an edge point and a null one', () => {
    expect(
      mergeEdges(
        [
          [0, 10],
          [20, null],
        ],
        [
          [0, 20],
          [10, 22],
          [20, 24],
        ],
      ).low,
    ).toEqual([
      [0, 10],
      [10, null],
      [20, null],
    ]);
  });

  it('holds the values of a stepline band and steps 1 ms before each change', () => {
    expect(
      mergeEdges(
        [
          [0, 34],
          [30, 35],
        ],
        [
          [0, 28],
          [10, 29],
        ],
        'previous',
      ),
    ).toEqual({
      low: [
        [0, 34],
        [9, 34],
        [10, 34], // held, not 34.33
        [29, 34],
        [30, 35],
      ],
      high: [
        [0, 28],
        [9, 28],
        [10, 29],
        [29, 29],
        [30, 29],
      ],
    });
  });

  it('is empty when an edge has no data', () => {
    expect(mergeEdges([], [[1, 20]])).toEqual({ low: [[1, null]], high: [[1, 20]] });
    expect(mergeEdges([], [])).toEqual({ low: [], high: [] });
  });
});

describe('edgeConfig', () => {
  const serie = (extra: Record<string, unknown> = {}) =>
    ({
      index: 1,
      entity: 'sensor.temp',
      attribute: 'value',
      type: 'rangeArea',
      transform: 'return x * 2;',
      group_by: { func: 'raw', duration: '1h', fill: 'last' },
      range: { low: { entity: 'sensor.temp_min' }, high: { attribute: 'max' } },
      ...extra,
    }) as unknown as ChartCardSeriesConfig;

  it('reads the entity of the edge, the series one by default, and only the attribute of the edge', () => {
    const low = edgeConfig(serie(), 'low');
    expect(low.entity).toBe('sensor.temp_min');
    expect(low.attribute).toBeUndefined();
    const high = edgeConfig(serie(), 'high');
    expect(high.entity).toBe('sensor.temp');
    expect(high.attribute).toBe('max');
  });

  it('is a line keeping the transform of the series, without range', () => {
    const low = edgeConfig(serie(), 'low');
    expect(low.type).toBe('line');
    expect(low.range).toBeUndefined();
    expect(low.transform).toBe('return x * 2;');
  });

  it('takes the min of the statistics for the low edge and the max for the high one', () => {
    const stats = { statistics: { type: 'mean', period: 'day', align: 'start' } };
    expect(edgeConfig(serie(stats), 'low').statistics).toEqual({ type: 'min', period: 'day', align: 'start' });
    expect(edgeConfig(serie(stats), 'high').statistics).toEqual({ type: 'max', period: 'day', align: 'start' });
    expect(edgeConfig(serie(), 'low').statistics).toBeUndefined();
  });

  it('uses the statistics of the edge over the series ones', () => {
    const own = serie({
      statistics: { period: 'day' },
      range: { low: { statistics: { period: 'hour', type: 'mean' } }, high: { statistics: { period: 'week' } } },
    });
    expect(edgeConfig(own, 'low').statistics).toEqual({ period: 'hour', type: 'mean' });
    expect(edgeConfig(own, 'high').statistics).toEqual({ period: 'week', type: 'max' });
  });

  it('groups the edges like the series by default', () => {
    const grouped = serie({ group_by: { func: 'last', duration: '1d', fill: 'last' } });
    expect(edgeConfig(grouped, 'low').group_by).toEqual({ func: 'last', duration: '1d', fill: 'last' });
    expect(edgeConfig(grouped, 'high').group_by).toEqual({ func: 'last', duration: '1d', fill: 'last' });
    expect(edgeConfig(serie(), 'low').group_by.func).toBe('raw');
  });

  it('uses the group_by of the edge over the series one', () => {
    const grouped = serie({
      group_by: { func: 'avg', duration: '1h', fill: 'last' },
      range: {
        low: { entity: 'sensor.temp_min', group_by: { func: 'min' } },
        high: { group_by: { func: 'max', duration: '1d', start_with_last: true } },
      },
    });
    expect(edgeConfig(grouped, 'low').group_by).toEqual({ func: 'min', duration: '1h', fill: 'last' });
    expect(edgeConfig(grouped, 'high').group_by).toEqual({ func: 'max', duration: '1d', fill: 'last', start_with_last: true });
  });
});

describe('rangeAreaConfigError with range', () => {
  const config = (serie: Record<string, unknown>) =>
    ({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a' }, serie] }) as unknown as ChartCardExternalConfig;
  const RANGE = { low: { entity: 'sensor.min' }, high: { entity: 'sensor.max' } };

  it('accepts range as the source of the band, with or without the entity of the series', () => {
    expect(rangeAreaConfigError(config({ entity: 'sensor.b', type: 'rangeArea', range: RANGE }))).toBeUndefined();
    expect(rangeAreaConfigError(config({ type: 'rangeArea', range: RANGE }))).toBeUndefined();
  });

  it('needs the entity of the series, unless both edges have one', () => {
    expect(rangeAreaConfigError(config({ type: 'line' }))).toBe(
      'series[1]: entity is required, unless range.low.entity and range.high.entity are both set',
    );
    expect(rangeAreaConfigError(config({ type: 'rangeArea', range: { ...RANGE, high: { attribute: 'x' } } }))).toBe(
      'series[1]: entity is required, unless range.low.entity and range.high.entity are both set',
    );
    // An edge drawn from the chart has no entity to set: the band's own draws it while on
    expect(rangeAreaConfigError(config({ type: 'rangeArea', range: { low: RANGE.low, high: 'top' } }))).toBe(
      'series[1]: entity is required for a band along another series or up to the top or bottom: the band is drawn while its state is on',
    );
  });

  it('needs both edges', () => {
    expect(rangeAreaConfigError(config({ entity: 'sensor.b', type: 'rangeArea', range: { low: RANGE.low } }))).toBe(
      'series[1]: range needs both low and high',
    );
  });

  it('is only for rangeArea series', () => {
    expect(rangeAreaConfigError(config({ entity: 'sensor.b', type: 'line', range: RANGE }))).toBe(
      'series[1]: range is only supported with type: rangeArea',
    );
  });

  it('is not for a data_generator, which returns the band', () => {
    expect(
      rangeAreaConfigError(config({ entity: 'sensor.b', type: 'rangeArea', range: RANGE, data_generator: 'return [];' })),
    ).toBe('series[1]: range can not be used with a data_generator, which already returns the band');
  });

  it('refuses an attribute with statistics, its own or the series ones', () => {
    const error =
      'series[1]: range.high.attribute can not be used with statistics: Home Assistant keeps no statistics of attributes';
    const high = { entity: 'sensor.max', attribute: 'x' };
    expect(
      rangeAreaConfigError(
        config({ entity: 'sensor.b', type: 'rangeArea', range: { ...RANGE, high: { ...high, statistics: {} } } }),
      ),
    ).toBe(error);
    expect(
      rangeAreaConfigError(
        config({ entity: 'sensor.b', type: 'rangeArea', statistics: {}, range: { ...RANGE, high } }),
      ),
    ).toBe(error);
  });
});
