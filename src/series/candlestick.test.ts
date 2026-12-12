import { describe, expect, it } from 'vitest';
import { candlePoints, candlestickConfigError, invertCandles, splitGeneratedCandles } from './candlestick';
import { ChartCardExternalConfig } from '../types/types-config';

describe('candlePoints', () => {
  it('puts the open, high, low and close of each timestamp together', () => {
    expect(
      candlePoints(
        [
          [1, 10],
          [2, 14],
        ],
        [
          [1, 20],
          [2, 18],
        ],
        [
          [1, 8],
          [2, 9],
        ],
        [
          [1, 14],
          [2, 11],
        ],
      ),
    ).toEqual([
      [1, [10, 20, 8, 14]],
      [2, [14, 18, 9, 11]],
    ]);
  });

  it('is a gap when a value is missing', () => {
    expect(candlePoints([[1, 10]], [[1, null]], [[1, 8]], [[1, 14]])).toEqual([[1, [null, null, null, null]]]);
    expect(candlePoints([[1, 10]], [], [], [])).toEqual([[1, [null, null, null, null]]]);
  });

  it('is empty without data', () => {
    expect(candlePoints([], [], [], [])).toEqual([]);
  });
});

describe('invertCandles', () => {
  it('negates the values and swaps high and low, so that the high is still above the low', () => {
    expect(
      invertCandles([
        [1, [10, 20, 8, 14]],
        [2, [null, null, null, null]],
      ]),
    ).toEqual([
      [1, [-10, -8, -20, -14]],
      [2, [null, null, null, null]],
    ]);
  });
});

describe('splitGeneratedCandles', () => {
  it('splits [timestamp, [open, high, low, close]] points, the close being the value of the series', () => {
    expect(
      splitGeneratedCandles([
        [1, [10, 20, 8, 14]],
        [2, [14, 18, 9, 11]],
      ]),
    ).toEqual({
      history: [
        [1, 14],
        [2, 11],
      ],
      open: [
        [1, 10],
        [2, 14],
      ],
      high: [
        [1, 20],
        [2, 18],
      ],
      low: [
        [1, 8],
        [2, 9],
      ],
    });
  });

  it('throws on anything else', () => {
    for (const data of [undefined, 3, [[1, 10]], [[1, [10, 20]]], [[1, [10, 20, 8]]]]) {
      expect(() => splitGeneratedCandles(data)).toThrow(
        'data_generator of a candlestick series must return [timestamp, [open, high, low, close]] points',
      );
    }
  });
});

describe('candlestickConfigError', () => {
  const config = (serie: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    ({
      type: 'custom:apexcharts-card',
      series: [{ entity: 'sensor.a' }, { entity: 'sensor.b', type: 'candlestick', ...serie }],
      ...extra,
    }) as ChartCardExternalConfig;

  it('accepts a candlestick series with a group_by duration or a data_generator', () => {
    expect(candlestickConfigError(config({ group_by: { duration: '1d' } }))).toBeUndefined();
    expect(candlestickConfigError(config({ group_by: { duration: '1d', func: 'last' } }))).toBeUndefined();
    expect(candlestickConfigError(config({ statistics: {}, group_by: { duration: '1d' } }))).toBeUndefined();
    expect(candlestickConfigError(config({ data_generator: 'return []' }))).toBeUndefined();
    expect(candlestickConfigError(config({ group_by: { duration: '1d' } }, { chart_type: 'line' }))).toBeUndefined();
  });

  it('needs group_by: each candle is a group_by bucket', () => {
    expect(candlestickConfigError(config({}))).toBe(
      'series[1]: type: candlestick needs group_by.duration (each candle is a group_by bucket) or a data_generator',
    );
    expect(candlestickConfigError(config({ group_by: { func: 'raw' } }))).toBe(
      'series[1]: type: candlestick needs group_by.duration (each candle is a group_by bucket) or a data_generator',
    );
  });

  it('only takes group_by.func last: the close of a candle is its last value', () => {
    expect(candlestickConfigError(config({ group_by: { duration: '1d', func: 'avg' } }))).toBe(
      'series[1]: type: candlestick only supports group_by.func: last (the close of each candle)',
    );
  });

  it('only works in a line chart, not stacked', () => {
    expect(candlestickConfigError(config({ group_by: { duration: '1d' } }, { chart_type: 'scatter' }))).toBe(
      'series[1]: type: candlestick is only supported with chart_type: line',
    );
    expect(candlestickConfigError(config({ group_by: { duration: '1d' } }, { stacked: true }))).toBe(
      'series[1]: type: candlestick is not supported with stacked: true',
    );
  });
});
