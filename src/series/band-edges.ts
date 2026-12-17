import { EntityCachePoints, RangePoint } from '../types/types';
import { ChartCardExternalConfig, ChartCardRangeEdgeConfig, ChartCardSeriesExternalConfig } from '../types/types-config';

// The bands of rangeArea series whose `range` edges are other series of the chart, by their id: the band follows
// their lines as drawn. A band of a series of states (on/off…) is only drawn while its state isn't 0.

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

/** An edge given as the id of another series, not an entity */
export function isSeriesEdge(edge: ChartCardRangeEdgeConfig | string | undefined): edge is string {
  return typeof edge === 'string';
}

/** The entity edge of a `range`, undefined for a series edge */
export function entityEdge(edge: ChartCardRangeEdgeConfig | string | undefined): ChartCardRangeEdgeConfig | undefined {
  return isSeriesEdge(edge) ? undefined : edge;
}

/** Whether a series is a band that follows other series */
export function followsSeries(serie: Pick<ChartCardSeriesExternalConfig, 'type' | 'range'>): boolean {
  return serie.type === 'rangeArea' && [serie.range?.low, serie.range?.high].some(isSeriesEdge);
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
  for (const [index, serie] of series.entries()) {
    if (!followsSeries(serie)) continue;
    // The card makes the copies of `compare` before it checks the config: they would follow today's lines
    const compareOf = (serie as { compare_of?: number }).compare_of;
    if (compareOf !== undefined) return `series[${compareOf}]: compare ${OWN_ERROR}`;
    for (const edge of ['low', 'high'] as const) {
      const id = serie.range?.[edge];
      if (!isSeriesEdge(id)) continue;
      const at = `series[${index}]: range.${edge}`;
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
export function chartBand(low: BandEdge, high: BandEdge, value?: EntityCachePoints): BandPoint[] {
  const times = sortedTimes([low.points, high.points, stepTimes(low), stepTimes(high), value ?? []]);
  const lows = edgeAt(low, times);
  const highs = edgeAt(high, times);
  if (!value) return times.map((t, i) => bandPoint(t, lows[i], highs[i]));
  let next = 0;
  let before: number | null = null;
  return times.map((t, i) => {
    let state = before;
    while (next < value.length && value[next][0] <= t) state = value[next++][1];
    // Where it turns off, the band still ends on the change
    const drawn = isOn(state) || (isOn(before) && value[next - 1]?.[0] === t);
    before = state;
    const point = drawn ? bandPoint(t, lows[i], highs[i]) : ([t, [null, null]] as RangePoint);
    return [point[0], point[1], state];
  });
}

const isOn = (state: number | null) => state !== null && state !== 0;

const bandPoint = (t: number, lo: number | null, hi: number | null): RangePoint =>
  lo === null || hi === null ? [t, [null, null]] : [t, [lo, hi]];

// A step edge changes 1 ms before its next point (stepline) or after the one before (linestep): the band then steps
// there too, and not across to the next time of its other edge
function stepTimes({ points, between }: BandEdge): EntityCachePoints {
  if (between !== 'previous' && between !== 'next') return [];
  return points.flatMap(([x, y], index): EntityCachePoints => {
    if (index === 0 || y === points[index - 1][1]) return [];
    return [[between === 'previous' ? x - 1 : points[index - 1][0] + 1, null]];
  });
}

function sortedTimes(lists: EntityCachePoints[]): number[] {
  const times = new Set<number>();
  lists.forEach((points) => points.forEach(([x]) => times.add(x)));
  return [...times].sort((a, b) => a - b);
}

// The values of an edge at sorted times
function edgeAt({ points, between = 'linear', outside = 'gap' }: BandEdge, times: number[]): (number | null)[] {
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

/** A band that follows a series is drawn with its curve, unless it has its own: its edge then matches the line */
export function followedCurves(series: Pick<ChartCardSeriesExternalConfig, 'id' | 'type' | 'range' | 'curve'>[]): void {
  series.forEach((serie) => {
    if (serie.curve || !followsSeries(serie)) return;
    const id = [serie.range?.low, serie.range?.high].find(isSeriesEdge);
    const followed = id === undefined ? -1 : edgeSeriesIndex(series, id);
    if (followed >= 0) serie.curve = series[followed].curve;
  });
}
