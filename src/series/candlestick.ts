import { CandlePoint, EntityCachePoints } from '../types/types';
import { ChartCardExternalConfig } from '../types/types-config';

/** The candles of a series from its open, high, low and close, which share their timestamps (the close's ones) */
export function candlePoints(
  open: EntityCachePoints,
  high: EntityCachePoints,
  low: EntityCachePoints,
  close: EntityCachePoints,
): CandlePoint[] {
  return open.map(([x, o], index) => {
    const values = [o, high[index]?.[1] ?? null, low[index]?.[1] ?? null, close[index]?.[1] ?? null];
    // ApexCharts needs all four values to draw a candle
    return values.includes(null) ? [x, [null, null, null, null]] : [x, values as CandlePoint[1]];
  });
}

/** Candles drawn upside down (`invert`): each value is negated, and high and low swap so that the high stays on top */
export function invertCandles(points: CandlePoint[]): CandlePoint[] {
  return points.map(([x, [o, h, l, c]]) =>
    o === null || h === null || l === null || c === null ? [x, [null, null, null, null]] : [x, [-o, -l, -h, -c]],
  );
}

/** What is wrong with the candlestick series of a config (with all_series_config merged), if anything */
export function candlestickConfigError(config: ChartCardExternalConfig): string | undefined {
  for (const [index, serie] of (config.series || []).entries()) {
    if (serie.type !== 'candlestick') continue;
    if (config.chart_type !== undefined && config.chart_type !== 'line') {
      return `series[${index}]: type: candlestick is only supported with chart_type: line`;
    }
    if (config.stacked) return `series[${index}]: type: candlestick is not supported with stacked: true`;
    const groupBy = serie.group_by;
    if ((!groupBy?.duration || groupBy.func === 'raw') && serie.data_generator === undefined) {
      return `series[${index}]: type: candlestick needs group_by.duration (each candle is a group_by bucket) or a data_generator`;
    }
    if (groupBy?.func && !['last', 'raw'].includes(groupBy.func)) {
      return `series[${index}]: type: candlestick only supports group_by.func: last (the close of each candle)`;
    }
  }
  return undefined;
}

/** The close (the value of the series) and the open, high and low of the `[timestamp, [o, h, l, c]]` points a data_generator returns */
export function splitGeneratedCandles(data: unknown): {
  history: EntityCachePoints;
  open: EntityCachePoints;
  high: EntityCachePoints;
  low: EntityCachePoints;
} {
  const result = {
    history: [] as EntityCachePoints,
    open: [] as EntityCachePoints,
    high: [] as EntityCachePoints,
    low: [] as EntityCachePoints,
  };
  if (!Array.isArray(data)) throw new Error(GENERATED_CANDLES_ERROR);
  for (const point of data) {
    if (!Array.isArray(point) || !Array.isArray(point[1]) || point[1].length !== 4) {
      throw new Error(GENERATED_CANDLES_ERROR);
    }
    const [x, [o, h, l, c]] = point;
    result.history.push([x, c]);
    result.open.push([x, o]);
    result.high.push([x, h]);
    result.low.push([x, l]);
  }
  return result;
}

const GENERATED_CANDLES_ERROR =
  'data_generator of a candlestick series must return [timestamp, [open, high, low, close]] points';
