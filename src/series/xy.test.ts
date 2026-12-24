import { describe, expect, it } from 'vitest';
import { createCheckers } from 'ts-interface-checker';
import exportedTypeSuite from '../types/types-config-ti';
import { ChartCardExternalConfig } from '../types/types-config';
import { configError } from '../card/card-defaults';
import { compareSeries } from '../data/compare';
import { fillXY, generatedPairs, niceAxis, trendLine, xyConfigError, xyPoints, xySeries } from './xy';

const config = (series: Record<string, unknown>[], extra: Record<string, unknown> = {}) =>
  ({ type: 'custom:apexcharts-card', chart_type: 'xy', graph_span: '30d', series, ...extra }) as unknown as ChartCardExternalConfig;
const energy = { entity: 'sensor.energy', x: 'sensor.outside', statistics: { type: 'change' }, group_by: { duration: '1d' } };

describe('an xy chart in the config', () => {
  const check = createCheckers(exportedTypeSuite).ChartCardExternalConfig;
  const error = (series: Record<string, unknown>[], extra: Record<string, unknown> = {}) => xyConfigError(config(series, extra));

  it('takes x as an entity or with its options, and trend', () => {
    const long = { entity: 'sensor.outside', attribute: 'temperature', func: 'max', statistics: { type: 'max' }, transform: 'return x;', name: 'Outside', unit: '°C', float_precision: 1 };
    for (const x of ['sensor.outside', long, { attribute: 'azimuth' }]) expect(() => check.strictCheck(config([{ ...energy, x, trend: true }]))).not.toThrow();
    for (const x of [5, { func: 'raw' }, { entities: [] }]) expect(() => check.strictCheck(config([{ ...energy, x }]))).toThrow();
    expect(error([energy, { entity: 'sensor.curve', type: 'line', data_generator: 'return [];' }])).toBeUndefined();
  });

  it('takes the types it documents through all the checks of a config', () => {
    for (const type of ['scatter', 'line', 'area', undefined]) {
      expect(configError(config([{ ...energy, type }, { entity: 'sensor.curve', type, data_generator: 'return [];' }]))).toBeUndefined();
    }
  });

  it('keeps x and trend to xy charts, where each series needs an x', () => {
    expect(error([energy], { chart_type: 'line' })).toBe('series[0].x is only supported with chart_type: xy');
    expect(error([{ entity: 'sensor.a', trend: true }], { chart_type: undefined })).toBe('series[0].trend is only supported with chart_type: xy');
    expect(error([energy, { entity: 'sensor.a' }])).toBe('series[1]: an xy chart needs its x, or a data_generator that returns [x, y]');
    // In the header only
    expect(error([energy, { entity: 'sensor.a', show: { in_chart: false } }])).toBeUndefined();
    // x is another entity, or another attribute
    expect(error([{ ...energy, x: { func: 'max' } }])).toBe('series[0].x: needs an entity or an attribute');
    // But for the name and the unit of the pairs of a data_generator
    expect(error([{ entity: 'sensor.a', data_generator: 'return [];', x: { name: 'Charge', unit: '%' } }])).toBeUndefined();
  });

  it('refuses what needs a time axis, stacks and other types', () => {
    const refused = (what: string) => `${what} is not supported with chart_type: xy`;
    expect(error([{ ...energy, type: 'column' }])).toBe(refused('series[0].type: column'));
    for (const type of ['scatter', 'line', 'area']) expect(error([{ ...energy, type }])).toBeUndefined();
    for (const [extra, name] of [[{ stacked: true }, 'stacked'], [{ now: { show: true } }, 'now'], [{ downsample: true }, 'downsample'], [{ zoom: true }, 'zoom']] as const) {
      expect(error([energy], extra)).toBe(refused(name));
    }
    for (const [extra, name] of [[{ extend_to: 'now' }, 'extend_to'], [{ time_delta: '1h' }, 'time_delta'], [{ color_threshold: [] }, 'color_threshold'], [{ show: { extremas: true } }, 'show.extremas']] as const) {
      expect(error([{ ...energy, ...extra }])).toBe(refused(`series[0].${name}`));
    }
    expect(error([{ ...energy, show: { in_brush: true } }])).toBe(refused('brush'));
  });

  it('takes a point per month, day or part of a day', () => {
    for (const duration of ['1month', '1d', '1h', '15min', '6h', undefined]) expect(error([{ ...energy, statistics: undefined, group_by: { duration } }])).toBeUndefined();
    for (const duration of ['1w', '5h', '2d']) {
      expect(error([{ ...energy, group_by: { duration } }])).toBe(`series[0].group_by.duration: ${duration} doesn't fit an xy chart, which takes 1month, 1d or a part of a day (1h, 15min...)`);
    }
    expect(error([{ ...energy, statistics: { type: 'change', period: 'month' } }])).toBe("series[0].statistics.period: month doesn't fit in points of 1d");
    expect(error([{ ...energy, x: { entity: 'sensor.a', statistics: { period: 'month' } } }])).toBe("series[0].x.statistics.period: month doesn't fit in points of 1d");
    const pairs = { entity: 'sensor.a', data_generator: 'return [];' };
    expect(error([{ ...pairs, show: { header_stats: ['min'] } }])).toBe('series[0].show.header_stats needs times: without x, its data_generator returns [x, y]');
    expect(error([{ ...pairs, group_by: { func: 'avg' } }])).toBe('series[0].group_by needs times: without x, its data_generator returns [x, y]');
  });
});

describe('xySeries, the series a chart draws from', () => {
  it('adds a series for each x, and for each trend line, out of the header and the legend', () => {
    const all = xySeries(config([{ ...energy, name: 'Heat pump', trend: true, color: 'red' }, { entity: 'sensor.curve', data_generator: 'return [];' }])) as any[];
    expect(all).toHaveLength(4);
    expect(all[2]).toMatchObject({ entity: 'sensor.outside', x_of: 0, group_by: { duration: '1d' }, show: { in_chart: false, in_header: false } });
    expect(all[2].statistics).toBeUndefined();
    expect(all[3]).toMatchObject({ entity: 'sensor.energy', trend_of: 0, type: 'line', color: 'red', show: { in_chart: true, in_header: false, in_legend: false, in_tooltip: false } });
    // The options of the series go no further
    expect([all[2].x, all[3].x, all[3].statistics, all[3].data_generator]).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('names what the pairs of a data_generator are drawn against, without loading anything', () => {
    const pairs = { entity: 'sensor.curve', data_generator: 'return [];' };
    const [serie, x] = xySeries(config([{ ...pairs, x: { name: 'Charge', unit: '%' } }])) as any[];
    expect([serie.only_name, serie.show.legend_value]).toEqual([true, false]);
    // Its last value, or nothing, when asked
    for (const in_header of [true, false, 'raw']) {
      const [own] = xySeries(config([{ ...pairs, show: { in_header } }])) as any[];
      expect([own.only_name, own.show.in_header]).toEqual([undefined, in_header]);
    }
    expect(x).toMatchObject({ entity: 'sensor.curve', x_of: 0, name: 'Charge', unit: '%', pairs: true, show: { unit: true } });
    // Not the unit of its entity, which is that of y
    expect((xySeries(config([{ ...pairs, x: { name: 'Charge' } }])) as any[])[1].show.unit).toBe(false);
  });

  it('takes an attribute of its own entity, its own options and the offset of its series', () => {
    const [, x] = xySeries(config([{ entity: 'sun.sun', attribute: 'elevation', offset: '-1d', x: { attribute: 'azimuth', func: 'max', transform: 'return x;', unit: '°' } }])) as any[];
    expect(x).toMatchObject({ entity: 'sun.sun', attribute: 'azimuth', offset: '-1d', transform: 'return x;', unit: '°', group_by: { func: 'max' } });
    expect(x.group_by.start_with_last).toBeUndefined();
    // A meter counts from its value before the hour or the day, not from its first change in it
    for (const func of ['increase', 'delta', 'diff']) {
      expect((xySeries(config([{ ...energy, x: { entity: 'sensor.meter', func } }])) as any[])[1].group_by).toMatchObject({ func, start_with_last: true });
    }
  });

  it("draws a trend line on its series' y axis", () => {
    expect((xySeries(config([{ ...energy, trend: true, yaxis_id: 'right' }])) as any[])[2]).toMatchObject({ trend_of: 0, yaxis_id: 'right' });
  });

  it('gives a previous period its own x and its own trend line, fainter', () => {
    const base = config([{ ...energy, compare: '-1y', trend: true }]);
    const all = xySeries({ ...base, series: compareSeries(base) }) as any[];
    expect(all.map((serie) => [serie.offset, serie.compare_of, serie.x_of, serie.trend_of])).toEqual([
      [undefined, undefined, undefined, undefined],
      ['-1y', 0, undefined, undefined],
      [undefined, undefined, 0, undefined],
      [undefined, undefined, undefined, 0],
      ['-1y', undefined, 1, undefined],
      ['-1y', undefined, undefined, 1],
    ]);
    // Faded as a line, less than its points
    expect([all[3].opacity, all[5].opacity]).toEqual([undefined, 0.8]);
    // Its points fainter
    expect(all[1].opacity).toBeLessThan(1);
    // The tooltip says once which period it is
    expect(all[4].show.offset_in_name).toBe(false);
    // Trend lines look like the average line of chart_stats, in every layout
    for (const trend of [all[3], all[5]]) expect(trend).toMatchObject({ stroke_width: 1, stroke_dash: 4 });
  });

  it('leaves other charts alone', () => {
    const line = config([{ entity: 'sensor.a' }], { chart_type: 'line' });
    expect(xySeries(line)).toBe(line.series);
  });
});

describe('fillXY, the buckets of its points', () => {
  const filled = (serie: Record<string, unknown>) => {
    const own = { entity: 'sensor.a', ...serie } as any;
    fillXY(own);
    return own;
  };

  it('has a point per hour, its average, or as the statistics are', () => {
    expect(filled({})).toMatchObject({ group_by: { duration: '1h', func: 'time_avg' }, point_slot: 60 });
    expect(filled({ group_by: { duration: '1d' }, statistics: { type: 'change' } })).toMatchObject({ group_by: { duration: '1d', func: 'sum', fill: 'null' }, statistics: { period: 'day' }, point_slot: 'day' });
    expect(filled({ group_by: { duration: '1month', func: 'max' } })).toMatchObject({ group_by: { func: 'max' }, point_slot: 'month' });
  });

  it('leaves the pairs of a data_generator alone, not the times of one with an x', () => {
    expect(filled({ data_generator: 'return [];' }).point_slot).toBeUndefined();
    expect(filled({ data_generator: 'return [];', x: 'sensor.b' }).point_slot).toBe(60);
    expect(filled({ data_generator: 'return [];', x: { name: 'Charge' } }).point_slot).toBeUndefined();
  });
});

describe('the points', () => {
  it('pair the values of the same time, without those that miss one', () => {
    expect(xyPoints([[1, 10], [2, 20], [3, null], [4, 40], [6, 60]], [[1, -5], [2, null], [3, 3], [4, 4.5], [5, 5]])).toEqual([[-5, 10, 1], [4.5, 40, 4]]);
    expect(xyPoints([[1, 10]], undefined)).toEqual([]);
  });

  it('leaves a gap in a line where hours are missing between two points, not before the first nor after the last', () => {
    const y: [number, number | null][] = [[1, null], [2, 20], [3, 30], [4, null], [5, null], [6, 60], [7, null]];
    const x: [number, number | null][] = y.map(([ts]) => [ts, ts * 10]);
    expect(xyPoints(y, x, true)).toEqual([[20, 20, 2], [30, 30, 3], [30, null, 4], [60, 60, 6]]);
    expect(xyPoints(y, x)).toEqual([[20, 20, 2], [30, 30, 3], [60, 60, 6]]);
    // Whatever side misses
    expect(xyPoints([[1, 1], [2, 2], [3, 3]], [[1, 1], [3, 3]], true)).toEqual([[1, 1, 1], [1, null, 2], [3, 3, 3]]);
  });

  it('reads the pairs of a data_generator: numbers, or in text, or objects', () => {
    const value = (raw: unknown) => (raw === null || raw === '' ? null : Number(raw));
    expect(generatedPairs([[16.13, 1.2], ['18.75', '0.2'], { x: 3, y: 4 }, [5, null], null, ['a', 1], [NaN, 2]] as unknown[], value)).toEqual([[16.13, 1.2], [18.75, 0.2], [3, 4]]);
  });
});

describe('trendLine', () => {
  it('fits the points, from the lowest x to the highest', () => {
    expect(trendLine([[0, 1], [2, 5], [1, 3]])).toEqual([[0, 1], [2, 5]]);
    const [[x0, y0], [x1, y1]] = trendLine([[0, 0], [1, 2], [2, 1], [3, 3]]);
    expect([x0, x1]).toEqual([0, 3]);
    expect(y0).toBeCloseTo(0.3);
    expect(y1).toBeCloseTo(2.7);
  });

  it('has none without two different x', () => {
    // Not the gaps of a line
    expect(trendLine([[0, 1], [0, null], [2, 5]])).toEqual([[0, 1], [2, 5]]);
    for (const points of [[], [[1, 2]], [[1, 2], [1, 5]]] as [number, number][][]) expect(trendLine(points)).toEqual([]);
  });
});

describe('niceAxis', () => {
  it('has round numbers around the values', () => {
    expect(niceAxis(-5.2, 16.3, 8)).toEqual({ min: -7.5, max: 17.5, step: 2.5 });
    expect(niceAxis(0, 100, 8)).toEqual({ min: 0, max: 100, step: 20 });
    expect(niceAxis(18.6, 22.4, 8)).toEqual({ min: 18.5, max: 22.5, step: 0.5 });
    expect(niceAxis(0.001, 0.0042, 5)).toMatchObject({ step: 0.001 });
  });

  it('has room for one value, and none without', () => {
    const one = niceAxis(5, 5, 8);
    expect(one && one.min < 5 && one.max > 5).toBe(true);
    expect(niceAxis(Infinity, -Infinity, 8)).toBeUndefined();
  });
});
