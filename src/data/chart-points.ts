import { CandlePoint, ChartCardSeriesConfig, EntityCachePoints, RangePoint } from '../types/types';
import { invertCandles } from '../series/candlestick';
import { invertRange } from '../series/range-area';
import { BandEdge, chartBand, followsSeries, isChartEdge } from '../series/band-edges';
import { StatisticsPeriod } from '../types/types-config';
import { invertData, objectPoints, offsetData } from '../utils/utils';
import { alignBuckets } from './bucket-align';
import { columnBucketDuration, padColumnBuckets } from './column-buckets';
import { parseDuration } from './duration';

// The points of a time series: a value per timestamp, or a band for a rangeArea series
export type ChartPoints = [number, number | null | RangePoint[1] | CandlePoint[1]][];

type Graph = { history: EntityCachePoints; range: RangePoint[]; candles: CandlePoint[]; statisticsPeriod?: StatisticsPeriod };

interface Options {
  start: number;
  end: number;
  now: number;
  // Where the buckets of columns stop
  lastBucket: number;
  // Where a point is drawn, undefined for one the chart has no date for (see offsetPointTime)
  drawnAt: (ts: number) => number | undefined;
  // Home Assistant's, when the chart isn't in it
  statisticsTimezone?: string;
}

/**
 * The band of a rangeArea series as the chart draws it. A band whose `range` has edges drawn from the chart is made
 * from them (`edgeOf`: the line of another series as drawn, by its id, or the value of `top` or `bottom` of the
 * y-axis) and its entity edges. `masked` (a series of states): only while the series is on, see chartBand. Any other
 * band is drawn as it is.
 */
export function bandPoints(
  serie: ChartCardSeriesConfig,
  graph: Graph & { edges: { low?: EntityCachePoints; high?: EntityCachePoints } },
  o: Options,
  masked: boolean,
  edgeOf: (id: string) => BandEdge | number | null | undefined,
): ChartPoints {
  // The series' value and its entity edges, drawn like its line
  const line = (history: EntityCachePoints) =>
    chartPoints({ ...serie, type: 'line', invert: false, data_generator: undefined }, { ...graph, history }, o) as EntityCachePoints;
  // A band of its own (two entities or attributes, a data_generator) all along: its states aren't what it shows
  if (!followsSeries(serie)) return chartPoints(serie, graph, o);
  const value = masked ? line(graph.history) : undefined;
  const edge = (side: 'low' | 'high'): BandEdge | number | null => {
    const config = serie.range?.[side];
    if (isChartEdge(config)) return edgeOf(config) ?? { points: [] };
    return { points: line(graph.edges[side] ?? []), outside: 'hold' };
  };
  return chartBand(edge('low'), edge('high'), value) as ChartPoints;
}

/** The points of a time series as the chart draws them. The times are those of the chart (see serverTimeToChartTime) */
export function chartPoints(serie: ChartCardSeriesConfig, graph: Graph, o: Options): ChartPoints {
  const range = serie.type === 'rangeArea';
  const candle = serie.type === 'candlestick';
  // rangeArea and candlestick series draw their band or candles, their history is the value shown in the header and legend
  const points: ChartPoints = range ? graph.range : candle ? graph.candles : graph.history;
  let data: ChartPoints = [];
  if (points.length > 0) {
    data = offsetData<ChartPoints[number][1]>(points, o.drawnAt);
    const lastPoint: ChartPoints[number] | undefined = data[data.length - 1];
    if (serie.type === 'column') {
      const bucket = columnBucketDuration(serie, graph.statisticsPeriod);
      if (bucket) {
        // Statistics are cut in Home Assistant's calendar, which isn't the browser's unless the card moved them there
        const timezone = serie.statistics ? o.statisticsTimezone : undefined;
        data = padColumnBuckets(data as EntityCachePoints, bucket, o.start, o.lastBucket, timezone);
      }
    } else if (!candle) {
      // Not for candles: a copy of the last candle would be a candle that never was
      const extendTo = serie.extend_to === 'end' ? o.end : serie.extend_to === 'now' ? o.now : undefined;
      // Not past a last point that already reaches the end: statistics' first one after it (see GraphEntry._leadsIn)
      if (extendTo !== undefined && lastPoint && lastPoint[0] < Math.min(extendTo, o.end)) data.push([extendTo, lastPoint[1]]);
    }
    const groupBy = serie.group_by;
    if (groupBy.func !== 'raw' && groupBy.align && groupBy.align !== 'start') {
      const bucket = parseDuration(groupBy.duration, `series[${serie.index}].group_by.duration`);
      data = alignBuckets(data, bucket, groupBy.align);
    }
    if (serie.invert) {
      if (range) data = invertRange(data as RangePoint[]);
      else if (candle) data = invertCandles(data as CandlePoint[]);
      else data = invertData(data as EntityCachePoints);
    }
    if (serie.data_generator) data = objectPoints(data) as ChartPoints;
  }
  return data;
}
