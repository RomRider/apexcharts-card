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

/**
 * Align two scalar histories onto their combined timestamps (forward-filling each side's last value)
 * and return the low edge, high edge, and midpoint arrays for a two-entity `rangeArea` band.
 */
export function mergeRangeEdges(
  a: EntityCachePoints,
  b: EntityCachePoints,
): { low: EntityCachePoints; high: EntityCachePoints; mid: EntityCachePoints } {
  const low: EntityCachePoints = [];
  const high: EntityCachePoints = [];
  const mid: EntityCachePoints = [];
  let i = 0;
  let j = 0;
  let lastA: number | null = null;
  let lastB: number | null = null;
  let hasEmitted = false;

  while (i < a.length || j < b.length) {
    const tA = i < a.length ? a[i][0] : Infinity;
    const tB = j < b.length ? b[j][0] : Infinity;
    const t = Math.min(tA, tB);

    while (i < a.length && a[i][0] === t) {
      lastA = a[i][1];
      i++;
    }
    while (j < b.length && b[j][0] === t) {
      lastB = b[j][1];
      j++;
    }

    if (lastA !== null && lastB !== null) {
      low.push([t, Math.min(lastA, lastB)]);
      high.push([t, Math.max(lastA, lastB)]);
      mid.push([t, (lastA + lastB) / 2]);
      hasEmitted = true;
    } else if (hasEmitted) {
      low.push([t, null]);
      high.push([t, null]);
      mid.push([t, null]);
    }
  }

  return { low, high, mid };
}

/** What is wrong with the rangeArea series of a config (with all_series_config merged), if anything */
export function rangeAreaConfigError(config: ChartCardExternalConfig): string | undefined {
  for (const [index, serie] of (config.series || []).entries()) {
    if (serie.range_attribute !== undefined && !serie.range_entity) {
      return `series[${index}].range_attribute requires range_entity`;
    }
    if (serie.range_entity !== undefined && serie.type !== 'rangeArea') {
      return `series[${index}].range_entity is only supported with type: rangeArea`;
    }
    if (serie.type !== 'rangeArea') continue;
    if (config.chart_type !== undefined && config.chart_type !== 'line') {
      return `series[${index}]: type: rangeArea is only supported with chart_type: line`;
    }
    if (config.stacked) return `series[${index}]: type: rangeArea is not supported with stacked: true`;
    if (serie.data_generator !== undefined) {
      return `series[${index}].data_generator is not supported with type: rangeArea`;
    }
    if (!serie.statistics && !serie.range_entity) {
      return `series[${index}]: type: rangeArea needs statistics (the band goes from their min to their max) or range_entity`;
    }
  }
  return undefined;
}
