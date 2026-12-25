import { ChartCardSeriesConfig, EntityCachePoints, RangePoint } from '../types/types';
import { ChartCardExternalConfig } from '../types/types-config';
import { validateInterval } from '../utils/utils';
import {
  BandEdge,
  bandEdgesConfigError,
  edgeAt,
  entityEdge,
  followsSeries,
  sortedTimes,
  stepTimes,
} from './band-edges';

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
    const range = serie.range;
    if (!serie.entity && followsSeries(serie)) {
      return `series[${index}]: entity is required for a band along another series or up to the top or bottom: the band is drawn while its state is on`;
    }
    // A series with entities has no value of its own (see entrySeries)
    if (!serie.entity && !serie.entities && !(entityEdge(range?.low)?.entity && entityEdge(range?.high)?.entity)) {
      return `series[${index}]: entity is required, unless range.low.entity and range.high.entity are both set`;
    }
    if (range && serie.type !== 'rangeArea') return `series[${index}]: range is only supported with type: rangeArea`;
    if (serie.type !== 'rangeArea') continue;
    if (config.chart_type !== undefined && config.chart_type !== 'line') {
      return `series[${index}]: type: rangeArea is only supported with chart_type: line`;
    }
    if (config.stacked) return `series[${index}]: type: rangeArea is not supported with stacked: true`;
    if (!serie.statistics && !range && serie.data_generator === undefined) {
      return `series[${index}]: type: rangeArea needs statistics (the band goes from their min to their max), range (its low and high edges) or a data_generator`;
    }
    if (!range) continue;
    if (!range.low || !range.high) return `series[${index}]: range needs both low and high`;
    if (serie.data_generator !== undefined) {
      return `series[${index}]: range can not be used with a data_generator, which already returns the band`;
    }
    for (const edge of ['low', 'high'] as const) {
      const config = entityEdge(range[edge]);
      const duration = config?.group_by?.duration;
      if (duration) validateInterval(duration, `series[${index}].range.${edge}.group_by.duration`);
      if (config?.attribute && (config.statistics || serie.statistics)) {
        return `series[${index}]: range.${edge}.attribute can not be used with statistics: Home Assistant keeps no statistics of attributes`;
      }
    }
  }
  return bandEdgesConfigError(config);
}

/**
 * The config of the hidden series that fetches an edge of a `range`: the edge's entity (the series' one by default)
 * and attribute, and its statistics (the series' ones by default) with their min for the low edge and their max for
 * the high one. Its group_by is the series' one, with the edge's own on top.
 */
export function edgeConfig(serie: ChartCardSeriesConfig, edge: 'low' | 'high'): ChartCardSeriesConfig {
  const config = entityEdge(serie.range?.[edge]) || {};
  const func = edge === 'low' ? 'min' : 'max';
  const statistics = config.statistics || serie.statistics;
  return {
    ...serie,
    entity: config.entity || serie.entity,
    attribute: config.attribute,
    statistics: statistics && { ...statistics, type: config.statistics?.type || func },
    type: 'line',
    range: undefined,
    band_only: undefined,
    group_by: { ...serie.group_by, ...config.group_by },
  };
}

/**
 * The edges of a band on the same timestamps, which `rangePoints` needs: each edge gets a point at every timestamp
 * of the other one, between its own points as its curve goes (`between`, see curveBetween). A step edge also gets a
 * point 1 ms before each change, else the band would step across to the other edge's next time. Before its first
 * point an edge is a gap, after its last one it keeps its last value (a state holds until it changes).
 */
export function mergeEdges(
  low: EntityCachePoints,
  high: EntityCachePoints,
  between: BandEdge['between'] = 'linear',
): { low: EntityCachePoints; high: EntityCachePoints } {
  const [lowEdge, highEdge] = [low, high].map((points): BandEdge => ({ points, between, outside: 'hold' }));
  const times = sortedTimes([low, high, stepTimes(lowEdge), stepTimes(highEdge)]);
  const at = (edge: BandEdge): EntityCachePoints => edgeAt(edge, times).map((y, i) => [times[i], y]);
  return { low: at(lowEdge), high: at(highEdge) };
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
