import { describe, expect, it } from 'vitest';
import { headerStats, statColor, statLines, statName, statsConfigError, statSymbol } from './header-stats';
import { ChartCardExternalConfig } from '../types/types-config';
import { CandlePoint, HistoryPoint } from '../types/types';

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

  // Against the first value's size, so a rise from a negative value stays positive
  it('diff_pct is the change in percent of the first value', () => {
    expect(headerStats(history, 10, 40, ['diff_pct'])).toEqual([75]);
    expect(headerStats([[0, -4], [10, -2]], 0, 10, ['diff_pct'])).toEqual([50]);
    expect(headerStats([[0, 0], [10, 2]], 0, 10, ['diff_pct'])).toEqual([null]);
    expect(headerStats([], 0, 10, ['diff_pct'])).toEqual([null]);
  });

  // A raw series kept in the cache has its last change before the window, not on its start (#1234)
  it('count the state in effect at the start when asked', () => {
    expect(headerStats(history, 5, 40, ['max', 'min', 'diff'], true)).toEqual([100, 1, -93]);
    expect(headerStats(history, 5, 40, ['max', 'min', 'diff'])).toEqual([7, 1, 3]);
  });
});

describe('headerStats of a candlestick series', () => {
  // The history is the close of each candle; the window takes the middle two
  const history: HistoryPoint[] = [
    [0, 50],
    [10, 342],
    [20, 348],
    [30, 1],
  ];
  const candles: CandlePoint[] = [
    [0, [40, 60, 30, 50]],
    [10, [324, 345, 313, 342]],
    [20, [342, 353, 340, 348]],
    [30, [1, 2, 0, 1]],
  ];

  it('change from the first open, reach the lowest low and the highest high', () => {
    expect(
      headerStats(history, 10, 20, ['diff', 'diff_pct', 'first', 'min', 'max', 'range'], false, candles),
    ).toEqual([24, (24 / 324) * 100, 324, 313, 353, 40]);
  });

  it('keep the closes for the other stats', () => {
    expect(headerStats(history, 10, 20, ['last', 'avg', 'sum', 'median'], false, candles)).toEqual([348, 345, 690, 345]);
  });

  it('are null without a candle in the window', () => {
    expect(headerStats(history, 12, 18, ['diff_pct', 'min'], false, candles)).toEqual([null, null]);
  });
});

describe('the other stats', () => {
  const history: HistoryPoint[] = [
    [0, 2],
    [10, 8],
    [20, null],
    [30, 4],
    [40, 6],
  ];

  it('median, first, last and range', () => {
    expect(headerStats(history, 0, 40, ['median', 'first', 'last', 'range'])).toEqual([5, 2, 6, 6]);
    expect(headerStats(history, 0, 30, ['median'])).toEqual([4]);
  });

  it('percentiles interpolate between the sorted values', () => {
    // sorted: 2, 4, 6, 8
    const values = headerStats(history, 0, 40, ['p0', 'p50', 'p100', 'p25', 'p90', 'p12.5']);
    [2, 5, 8, 3.5, 7.4, 2.75].forEach((expected, i) => expect(values[i]).toBeCloseTo(expected));
  });

  it('time_avg weighs each value by how long it held, until the end of the window, without the null time', () => {
    // 2 for 10, 8 for 10, (null 10), 4 for 10, 6 for 20 → (20 + 80 + 40 + 120) / 50
    expect(headerStats(history, 0, 60, ['time_avg', 'avg'])).toEqual([5.2, 5]);
  });

  it('time_avg counts the state in effect at the start when asked', () => {
    // 8 from 15 (carried in) for 5, null for 10, 4 for 10, 6 for 10
    expect(headerStats(history, 15, 50, ['time_avg'], true)).toEqual([5.6]);
  });

  it('are null without a value', () => {
    expect(headerStats([], 0, 10, ['median', 'first', 'last', 'range', 'p90', 'time_avg'])).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('statSymbol and statName', () => {
  it('give the symbol and the tooltip of each stat', () => {
    expect(['min', 'max', 'avg', 'sum', 'diff', 'range'].map(statSymbol)).toEqual(['↓', '↑', '⌀', 'Σ', 'Δ', '↕']);
    expect(statSymbol('p95')).toBe('P₉₅');
    expect(statSymbol('p99.5')).toBe('P₉₉.₅');
    expect(statName('p95')).toBe('95th percentile');
    expect(statName('p99.9')).toBe('99.9th percentile');
    expect(statName('time_avg')).toBe('Time-weighted average');
  });
});

describe('statsConfigError', () => {
  const config = (show: object, extra: object = {}) =>
    ({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a' }, { entity: 'sensor.b', show }], ...extra }) as ChartCardExternalConfig;

  it('accepts the known stats and percentiles from 0 to 100', () => {
    expect(
      statsConfigError(config({ header_stats: ['min', 'time_avg', 'median', 'first', 'last', 'range', 'p0', 'p99.5', 'p100'] })),
    ).toBeUndefined();
    expect(statsConfigError(config({ chart_stats: ['avg', 'p95'] }))).toBeUndefined();
  });

  it('refuses an unknown stat or a percentile out of range', () => {
    expect(statsConfigError(config({ header_stats: ['average'] }))).toBe(
      "series[1].show.header_stats: unknown stat 'average'",
    );
    expect(statsConfigError(config({ chart_stats: ['p101'] }))).toBe("series[1].show.chart_stats: unknown stat 'p101'");
    expect(statsConfigError(config({ header_stats: ['p'] }))).toBe("series[1].show.header_stats: unknown stat 'p'");
  });

  it('refuses in chart_stats the stats that are not a level of the series', () => {
    expect(statsConfigError(config({ chart_stats: ['sum'] }))).toBe(
      "series[1].show.chart_stats: 'sum' can't be drawn as a line",
    );
    expect(statsConfigError(config({ chart_stats: ['range'] }))).toBe(
      "series[1].show.chart_stats: 'range' can't be drawn as a line",
    );
    expect(statsConfigError(config({ chart_stats: ['diff_pct'] }))).toBe(
      "series[1].show.chart_stats: 'diff_pct' can't be drawn as a line",
    );
  });

  it('refuses chart_stats on a stacked chart or a timeline', () => {
    expect(statsConfigError(config({ chart_stats: ['avg'] }, { stacked: true }))).toBe(
      'series[1].show.chart_stats is not supported with stacked: true',
    );
    expect(statsConfigError(config({ chart_stats: ['avg'] }, { chart_type: 'timeline' }))).toBe(
      'series[1].show.chart_stats is not supported with chart_type: timeline',
    );
  });
});

describe('statLines, the lines chart_stats draws', () => {
  const style = { color: '#ff0000', textColor: '#ffffff', yAxisIndex: 1, format: (value: number) => `${value} W` };

  it('draws a dashed line per stat with a value, labelled with its symbol and value', () => {
    expect(statLines(['avg', 'p95', 'max'], [12, null, 20], style)).toEqual([
      {
        y: 12,
        yAxisIndex: 1,
        borderColor: '#ff0000',
        strokeDashArray: 4,
        label: {
          text: '⌀ 12 W',
          position: 'right',
          textAnchor: 'end',
          borderColor: 'var(--card-background-color)',
          borderWidth: 2,
          style: { color: '#ffffff', background: '#ff0000' },
        },
      },
      expect.objectContaining({ y: 20, label: expect.objectContaining({ text: '↑ 20 W' }) }),
    ]);
  });

  it('formats each value as its stat', () => {
    const format = (value: number, stat: string) => `${stat}=${value}`;
    expect(statLines(['min', 'avg'], [0, 0.4], { ...style, format }).map((line) => line.label?.text)).toEqual([
      '↓ min=0',
      '⌀ avg=0.4',
    ]);
  });

  it('draws an inverted series below 0, still labelled with its own value', () => {
    expect(statLines(['avg'], [12], { ...style, invert: true })).toEqual([
      expect.objectContaining({ y: -12, label: expect.objectContaining({ text: '⌀ 12 W' }) }),
    ]);
  });
});

describe('statColor, show.header_stats_color', () => {
  it('colors a rise green and a fall red', () => {
    expect(statColor('diff', 3)).toBe('var(--success-color)');
    expect(statColor('diff_pct', -2)).toBe('var(--error-color)');
  });

  it('leaves no change and the other stats as they are', () => {
    expect(statColor('diff', 0)).toBeUndefined();
    expect(statColor('max', 3)).toBeUndefined();
    expect(statColor('diff', null)).toBeUndefined();
  });

  it('inverted: a rise red and a fall green', () => {
    expect(statColor('diff', 3, true)).toBe('var(--error-color)');
    expect(statColor('diff_pct', -2, true)).toBe('var(--success-color)');
  });
});
