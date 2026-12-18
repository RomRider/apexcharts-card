import { EntityCachePoints, RangePoint } from '../types/types';
import { ChartCardExternalConfig, ChartCardRangeEdgeConfig, ChartCardSeriesExternalConfig } from '../types/types-config';

// The bands of rangeArea series whose `range` edges are drawn from the chart: other series, by their id (the band
// follows their lines as drawn), or `top` and `bottom` of the y-axis. A band of a series of states (on/off…) is only
// drawn while its state isn't 0.

/** An edge of a band: points, what it is between two of them, and before the first or after the last one */
export interface BandEdge {
  points: EntityCachePoints;
  // `previous`, `next`: the value of the point before or after, like a stepline or linestep line
  between?: 'linear' | 'previous' | 'next';
  // `gap`: nothing, a line drawn from its first to its last point. `hold`: gap before, the last value after (a state)
  outside?: 'gap' | 'hold';
}

// A point of a band, and the value of its series at that time when the band is masked by it (for the tooltip)
export type BandPoint = [number, [number | null, number | null], (number | null)?];

/** An edge drawn from the chart: the id of another series, `top` or `bottom`. Not an entity */
export function isChartEdge(edge: ChartCardRangeEdgeConfig | string | undefined): edge is string {
  return typeof edge === 'string';
}

/** Whether a series is a band with an edge at the `top` or `bottom` of its y-axis */
export function hasSideEdge(serie: Pick<ChartCardSeriesExternalConfig, 'type' | 'range'>): boolean {
  return serie.type === 'rangeArea' && [serie.range?.low, serie.range?.high].some(chartSide);
}

/** `top` or `bottom` of the y-axis, undefined for any other edge */
export function chartSide(edge: ChartCardRangeEdgeConfig | string | undefined): 'top' | 'bottom' | undefined {
  return edge === 'top' || edge === 'bottom' ? edge : undefined;
}

/** The value of the top or the bottom of a y-axis, null while it has no range */
export function chartSideValue(axis: { min?: unknown; max?: unknown; reversed?: boolean } | undefined, side: 'top' | 'bottom') {
  const value = (side === 'top') !== !!axis?.reversed ? axis?.max : axis?.min;
  return typeof value === 'number' ? value : null;
}

/** The entity edge of a `range`, undefined for a series edge */
export function entityEdge(edge: ChartCardRangeEdgeConfig | string | undefined): ChartCardRangeEdgeConfig | undefined {
  return isChartEdge(edge) ? undefined : edge;
}

/** Whether a series is a band with an edge drawn from the chart (see isChartEdge) */
export function followsSeries(serie: Pick<ChartCardSeriesExternalConfig, 'type' | 'range'>): boolean {
  return serie.type === 'rangeArea' && [serie.range?.low, serie.range?.high].some(isChartEdge);
}

/** The position of the series of this id, not the compared copies that share it. -1 when there is none */
export function edgeSeriesIndex(series: { id?: string; compare_of?: number }[], id: string): number {
  return series.findIndex((serie) => serie.id === id && serie.compare_of === undefined);
}

/** How a series edge goes from a point to the next, from the curve of its series */
export function curveBetween(curve: string | undefined): BandEdge['between'] {
  return curve === 'stepline' ? 'previous' : curve === 'linestep' ? 'next' : 'linear';
}

const OWN_ERROR = 'can not be used on a band that follows another series';

/** What is wrong with the series edges of the bands of a config (with all_series_config merged), if anything */
export function bandEdgesConfigError(config: ChartCardExternalConfig): string | undefined {
  const series = config.series || [];
  // Which y-axis a series is on is the card's to know: ApexCharts' own y-axes pair them their own way
  const apexYAxis = (config.apex_config as { yaxis?: unknown } | undefined)?.yaxis;
  const apexAxes = !config.yaxis && Array.isArray(apexYAxis) && apexYAxis.length > 1;
  for (const [index, serie] of series.entries()) {
    if (!followsSeries(serie)) continue;
    // The card makes the copies of `compare` before it checks the config: they would follow today's lines
    const compareOf = (serie as { compare_of?: number }).compare_of;
    if (compareOf !== undefined) return `series[${compareOf}]: compare ${OWN_ERROR}`;
    for (const edge of ['low', 'high'] as const) {
      const id = serie.range?.[edge];
      if (!isChartEdge(id)) continue;
      const at = `series[${index}]: range.${edge}`;
      if (apexAxes) {
        return `${at}: a band along another series or up to the top or bottom needs the yaxis option of the card when apex_config has several y-axes`;
      }
      if (chartSide(id)) continue;
      const followed = edgeSeriesIndex(series, id);
      if (followed < 0) return `${at}: '${id}' is not the id of a series`;
      if (followed === index) return `${at}: a band can not follow its own series`;
      const type = series[followed].type || 'line';
      if (type !== 'line' && type !== 'area') return `${at}: series '${id}' is a ${type}: a band can only follow a line or an area`;
      if ((config.yaxis?.length ?? 0) > 1 && series[followed].yaxis_id !== serie.yaxis_id) {
        return `${at}: series '${id}' is on another y-axis than the band`;
      }
      // shortcut: offsets compared as written (-1d isn't -24h here), parse them if users write them both ways
      if (series[followed].offset !== serie.offset) return `${at}: series '${id}' has another offset than the band`;
    }
    // Drawn at the values of the series (its states), which aren't where its band is
    const own = [
      serie.invert && 'invert',
      serie.show?.extremas && 'show.extremas',
      serie.show?.chart_stats?.length && 'show.chart_stats',
    ].find(Boolean);
    if (own) return `series[${index}]: ${own} ${OWN_ERROR}`;
  }
  return undefined;
}

/**
 * The band between `low` and `high`, at the times of all their points. With the `value` of its series (a state:
 * on/off…), only where that value isn't 0 or null, with points where it changes so that the band starts and ends
 * there. Each point then also has that value, which the tooltip shows.
 */
export function chartBand(low: BandEdge | number | null, high: BandEdge | number | null, value?: EntityCachePoints): BandPoint[] {
  const edges = [low, high].filter(isEdge);
  const times = sortedTimes([...edges.map((edge) => edge.points), ...edges.map(stepTimes), value ?? []]);
  const lows = edgeAt(low, times);
  const highs = edgeAt(high, times);
  if (!value) return times.map((t, i) => bandPoint(t, lows[i], highs[i]));
  let next = 0;
  let before: number | null = null;
  return times.flatMap((t, i): BandPoint[] => {
    let state = before;
    while (next < value.length && value[next][0] <= t) state = value[next++][1];
    // Where it turns off, the band still ends on the change, then a gap: edges at the top and bottom have no points
    // of their own that would leave one before it turns on again
    const ends = !isOn(state) && isOn(before) && value[next - 1]?.[0] === t;
    before = state;
    if (ends) return [[...bandPoint(t, lows[i], highs[i]), state], [t, [null, null], state]];
    return [isOn(state) ? [...bandPoint(t, lows[i], highs[i]), state] : [t, [null, null], state]];
  });
}

const isOn = (state: number | null) => state !== null && state !== 0;

const isEdge = (edge: BandEdge | number | null): edge is BandEdge => edge !== null && typeof edge === 'object';

const bandPoint = (t: number, lo: number | null, hi: number | null): RangePoint =>
  lo === null || hi === null ? [t, [null, null]] : [t, [lo, hi]];

// A step edge changes 1 ms before its next point (stepline) or after the one before (linestep): the band then steps
// there too, and not across to the next time of its other edge
export function stepTimes({ points, between }: BandEdge): EntityCachePoints {
  if (between !== 'previous' && between !== 'next') return [];
  return points.flatMap(([x, y], index): EntityCachePoints => {
    if (index === 0 || y === points[index - 1][1]) return [];
    return [[between === 'previous' ? x - 1 : points[index - 1][0] + 1, null]];
  });
}

export function sortedTimes(lists: EntityCachePoints[]): number[] {
  const times = new Set<number>();
  lists.forEach((points) => points.forEach(([x]) => times.add(x)));
  return [...times].sort((a, b) => a - b);
}

// The values of an edge at sorted times: the same all along for the top or bottom of the y-axis
export function edgeAt(edge: BandEdge | number | null, times: number[]): (number | null)[] {
  if (!isEdge(edge)) return times.map(() => edge);
  const { points, between = 'linear', outside = 'gap' } = edge;
  let next = 0;
  return times.map((t) => {
    while (next < points.length && points[next][0] < t) next++;
    if (next === points.length) return outside === 'hold' ? (points[next - 1]?.[1] ?? null) : null;
    const [x1, y1] = points[next];
    if (x1 === t) return y1;
    if (next === 0) return null;
    const [x0, y0] = points[next - 1];
    if (between === 'previous') return y0;
    if (between === 'next') return y1;
    return y0 === null || y1 === null ? null : y0 + ((y1 - y0) * (t - x0)) / (x1 - x0);
  });
}

/**
 * The y-axis of a card without `yaxis` whose bands have a `top` or `bottom` edge: the card then sets its range, which
 * these edges stay out of (ApexCharts would count them), rounded like ApexCharts does. With what apex_config sets of
 * its y-axis, its `min`, `max` and `show` as the card's own. undefined when not needed.
 */
export function sideYAxes(config: ChartCardExternalConfig): ChartCardExternalConfig['yaxis'] {
  if (config.yaxis || !config.series.some(hasSideEdge)) return undefined;
  const apex = (config.apex_config as { yaxis?: unknown } | undefined)?.yaxis;
  // A list of one y-axis is that axis (several are refused, see bandEdgesConfigError)
  const axis = Array.isArray(apex) ? apex[0] : apex;
  const own = axis ? { ...(axis as Record<string, unknown>) } : {};
  // The card's own: it sets them itself otherwise
  const kept: { min?: number; max?: number; show?: boolean } = {};
  for (const [key, type] of [['min', 'number'], ['max', 'number'], ['show', 'boolean']] as const) {
    if (typeof own[key] !== type) continue;
    (kept as Record<string, unknown>)[key] = own[key];
    delete own[key];
  }
  return [{ ...kept, apex_config: { forceNiceScale: true, ...own } }];
}

/** A band that follows a series is drawn with its curve, unless it has its own: its edge then matches the line */
export function followedCurves(series: Pick<ChartCardSeriesExternalConfig, 'id' | 'type' | 'range' | 'curve'>[]): void {
  series.forEach((serie) => {
    if (serie.curve || !followsSeries(serie)) return;
    const id = [serie.range?.low, serie.range?.high].find((edge): edge is string => isChartEdge(edge) && !chartSide(edge));
    const followed = id === undefined ? -1 : edgeSeriesIndex(series, id);
    if (followed >= 0) serie.curve = series[followed].curve;
  });
}
