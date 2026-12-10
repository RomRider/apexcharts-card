import { EntityCachePoints, RangePoint } from './types';
import { ChartCardExternalConfig } from './types-config';

/**
 * The points of a band from its low and high edges, which share their timestamps.
 * ApexCharts needs both edges to draw a point: a point with only one is a gap.
 */
export function rangePoints(low: EntityCachePoints, high: EntityCachePoints): RangePoint[] {
  return low.map(([x, lo], index) => {
    const hi = high[index]?.[1] ?? null;
    return lo === null || hi === null ? [x, [null, null]] : [x, [lo, hi]];
  });
}

/**
 * A band drawn upside down (`invert`). Each edge is negated in place, so the low edge is now drawn above the high
 * one: the tooltip, which negates the values back, still reads `min - max`.
 */
export function invertRange(points: RangePoint[]): RangePoint[] {
  return points.map(([x, [lo, hi]]) => (lo === null || hi === null ? [x, [null, null]] : [x, [-lo, -hi]]));
}

/** What is wrong with the rangeArea series of a config (with all_series_config merged), if anything */
export function rangeAreaConfigError(config: ChartCardExternalConfig): string | undefined {
  for (const [index, serie] of (config.series || []).entries()) {
    if (serie.type !== 'rangeArea') continue;
    if (config.chart_type !== undefined && config.chart_type !== 'line') {
      return `series[${index}]: type: rangeArea is only supported with chart_type: line`;
    }
    if (config.stacked) return `series[${index}]: type: rangeArea is not supported with stacked: true`;
    if (!serie.statistics && serie.data_generator === undefined) {
      return `series[${index}]: type: rangeArea needs statistics (the band goes from their min to their max) or a data_generator`;
    }
  }
  return undefined;
}

/**
 * The value and the edges of the band a rangeArea series' data_generator returns, as `[timestamp, [low, high], value]`
 * points (`value`, shown in the header and legend, is optional)
 */
export function splitGeneratedRange(data: unknown): {
  history: EntityCachePoints;
  low: EntityCachePoints;
  high: EntityCachePoints;
} {
  const result = { history: [] as EntityCachePoints, low: [] as EntityCachePoints, high: [] as EntityCachePoints };
  if (!Array.isArray(data)) throw new Error(GENERATED_RANGE_ERROR);
  for (const point of data) {
    if (!Array.isArray(point) || !Array.isArray(point[1]) || point[1].length !== 2) {
      throw new Error(GENERATED_RANGE_ERROR);
    }
    const [x, [lo, hi], value] = point;
    result.history.push([x, value ?? null]);
    result.low.push([x, lo]);
    result.high.push([x, hi]);
  }
  return result;
}

const GENERATED_RANGE_ERROR =
  'data_generator of a rangeArea series must return [timestamp, [low, high]] or [timestamp, [low, high], value] points';
