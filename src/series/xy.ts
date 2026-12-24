// `chart_type: xy`: the values of a series against those of another entity, its `x`, a point for each hour, day... of
// its group_by; or the pairs its data_generator returns. Its `x` and its trend line are series of their own, so that they
// load, move with an offset and are drawn like any other (see xySeries).
import { ChartCardExternalConfig, ChartCardSeriesExternalConfig, ChartCardXConfig } from '../types/types-config';
import { EntityCachePoints } from '../types/types';
import { DEFAULT_COLORS, DEFAULT_DURATION } from '../card/const';
import { LINE_OPACITY } from '../data/compare';
import { calendarSlot, Cycle, fillSlots, tooLong } from '../data/cycle';

const TYPES = ['scatter', 'line', 'area'];
const COUNTED = ['increase', 'delta', 'diff'];
// Series options of time charts only
const TIME_OPTIONS = ['extend_to', 'time_delta', 'min', 'max', 'range', 'color_threshold', 'stack_group'] as const;
const TIME_SHOW_OPTIONS = ['extremas', 'chart_stats'] as const;

type Drawn = ChartCardSeriesExternalConfig & { compare_of?: number; x_of?: number; trend_of?: number; pairs?: true; only_name?: true; point_slot?: Cycle['slot'] };

const xOf = ({ x }: ChartCardSeriesExternalConfig): ChartCardXConfig | undefined => (typeof x === 'string' ? { entity: x } : x);

/** Whether the data_generator of a series returns `[x, y]`: without `x`, or with one that only names them */
export function givesPairs(serie: ChartCardSeriesExternalConfig): boolean {
  const x = xOf(serie);
  return !!serie.data_generator && !x?.entity && !x?.attribute;
}

/** Why the options of an xy chart, or its options on another chart, can't be drawn. undefined when they can */
export function xyConfigError(config: ChartCardExternalConfig): string | undefined {
  const series = config.series || [];
  if (config.chart_type !== 'xy') {
    for (const option of ['x', 'trend'] as const) {
      const index = series.findIndex((serie) => serie[option] !== undefined);
      if (index >= 0) return `series[${index}].${option} is only supported with chart_type: xy`;
    }
    return undefined;
  }
  const notSupported = (name: string) => `${name} is not supported with chart_type: xy`;
  if (config.now?.show) return notSupported('now');
  if (config.downsample) return notSupported('downsample');
  if (config.zoom === true) return notSupported('zoom');
  if (config.stacked) return notSupported('stacked');
  if (series.some((serie) => serie.show?.in_brush)) return notSupported('brush');
  for (const [index, serie] of series.entries()) {
    const name = `series[${index}]`;
    if (serie.show?.in_chart === false) continue;
    const option = TIME_OPTIONS.find((key) => serie[key] !== undefined);
    if (option) return notSupported(`${name}.${option}`);
    const show = TIME_SHOW_OPTIONS.find((key) => serie.show?.[key] !== undefined && serie.show?.[key] !== false);
    if (show) return notSupported(`${name}.show.${show}`);
    if (serie.type !== undefined && !TYPES.includes(serie.type)) return notSupported(`${name}.type: ${serie.type}`);
    const x = xOf(serie);
    if (!x || givesPairs(serie)) {
      if (!serie.data_generator) return `${name}: an xy chart needs its x, or a data_generator that returns [x, y]`;
      if (serie.show?.header_stats?.length) return `${name}.show.header_stats needs times: without x, its data_generator returns [x, y]`;
      if (serie.group_by?.func && serie.group_by.func !== 'raw') return `${name}.group_by needs times: without x, its data_generator returns [x, y]`;
      continue;
    }
    if (!x.entity && !x.attribute) return `${name}.x: needs an entity or an attribute`;
    const duration = serie.group_by?.duration ?? DEFAULT_DURATION;
    let slot: Cycle['slot'];
    try {
      slot = calendarSlot(duration, name);
    } catch (e) {
      return (e as Error).message;
    }
    if (!slot) return `${name}.group_by.duration: ${duration} doesn't fit an xy chart, which takes 1month, 1d or a part of a day (1h, 15min...)`;
    for (const [own, period] of [[name, serie.statistics?.period], [`${name}.x`, x.statistics?.period]] as const) {
      if (tooLong(period, slot)) return `${own}.statistics.period: ${period} doesn't fit in points of ${duration}`;
    }
  }
  return undefined;
}

/**
 * The series of an xy chart, then for each drawn one, previous periods of `compare` included, the series of its `x`
 * (`x_of` its index, out of the chart) and with `trend` that of its line (`trend_of`). Both follow its offset. The pairs
 * of a data_generator have no last value: named without one in the header, unless asked, and in the legend.
 */
export function xySeries(config: ChartCardExternalConfig): ChartCardSeriesExternalConfig[] {
  if (config.chart_type !== 'xy') return config.series;
  const colors = config.color_list || DEFAULT_COLORS;
  const more = (config.series as Drawn[]).flatMap((serie, index): Drawn[] => {
    if (serie.show?.in_chart === false) return [];
    const { offset, group_by: groupBy } = serie;
    const hidden = { in_header: false, in_legend: false, in_brush: false } as const;
    const x = xOf(serie);
    const added: Drawn[] = [];
    if (x) {
      const { entity = serie.entity, func, ...options } = x;
      added.push({
        ...options,
        entity,
        ...(offset === undefined ? {} : { offset }),
        // What a meter counts is from its value before the hour or the day
        group_by: { ...(groupBy?.duration ? { duration: groupBy.duration } : {}), ...(func ? { func } : {}), ...(COUNTED.includes(func ?? '') ? { start_with_last: true } : {}) },
        // Its offset is that of the series, whose name has it. Without a unit, not that of the entity, which is y's
        show: { ...hidden, in_chart: false, offset_in_name: false, ...(givesPairs(serie) ? { unit: !!x.unit } : {}) },
        x_of: index,
        ...(givesPairs(serie) ? { pairs: true as const } : {}),
      });
    }
    if (serie.trend) {
      added.push({
        entity: serie.entity,
        ...(offset === undefined ? {} : { offset }),
        type: 'line',
        // As the lines of chart_stats
        stroke_width: 1,
        stroke_dash: 4,
        color: serie.color || colors[index % colors.length],
        ...(serie.yaxis_id === undefined ? {} : { yaxis_id: serie.yaxis_id }),
        ...(serie.compare_of === undefined ? {} : { opacity: LINE_OPACITY }),
        show: { ...hidden, in_chart: true, in_tooltip: false },
        trend_of: index,
      });
    }
    return added;
  });
  const series = config.series.map((serie): Drawn => {
    if (!givesPairs(serie) || serie.show?.in_chart === false) return serie;
    return { ...serie, ...(serie.show?.in_header === undefined ? { only_name: true } : {}), show: { legend_value: false, ...serie.show } };
  });
  return [...series, ...more];
}

/** Fills in the buckets of a series against an `x`, or of that x, in the series itself: a point for each */
export function fillXY(serie: Drawn): void {
  if (serie.trend_of !== undefined || (serie.show?.in_chart === false && serie.x_of === undefined)) return;
  // Pairs have no time
  if (serie.pairs || givesPairs(serie)) return;
  const slot = calendarSlot(serie.group_by?.duration ?? DEFAULT_DURATION, 'series');
  if (!slot) return;
  fillSlots(serie, slot, DEFAULT_DURATION, 'time_avg');
  serie.point_slot = slot;
}

/** A point: its x, its y (null: a gap in a line), and the start of the hour, the day... it is of */
export type XYPoint = [number, number | null, number?];

/**
 * The points of two series of the same buckets, `y` against `x`: one without either has none. With `gaps`, for a line,
 * those missing between two points break it, as on a chart over time: a planet that sets, then rises elsewhere
 */
export function xyPoints(y: EntityCachePoints, x: EntityCachePoints | undefined, gaps = false): XYPoint[] {
  const against = new Map(x);
  const points: XYPoint[] = [];
  let gap: XYPoint | undefined;
  for (const [ts, value] of y) {
    const own = against.get(ts);
    if (value === null || own === null || own === undefined) {
      // At the point before: inside the axis
      if (gaps && points.length) gap ??= [points[points.length - 1][0], null, ts];
      continue;
    }
    if (gap) points.push(gap);
    gap = undefined;
    points.push([own, value, ts]);
  }
  return points;
}

/** The pairs a data_generator gives: `[x, y]`, or objects. Those without two numbers are left out. `value` reads a y */
export function generatedPairs(points: unknown[], value: (raw: unknown) => number | null): [number, number][] {
  return points.flatMap((point): [number, number][] => {
    const [x, y] = Array.isArray(point) ? point : point && typeof point === 'object' ? [(point as { x: unknown }).x, (point as { y: unknown }).y] : [];
    if (x === null || x === undefined || x === '' || y === null || y === undefined) return [];
    const pair = [Number(x), value(y)];
    return pair.every((own) => Number.isFinite(own)) ? [pair as [number, number]] : [];
  });
}

/** The line that fits points best (least squares), from their lowest x to their highest; none without two different x */
export function trendLine(drawn: readonly XYPoint[]): [number, number][] {
  const points = drawn.filter((point): point is [number, number, number?] => point[1] !== null);
  const count = points.length;
  const mean = (of: 0 | 1) => points.reduce((total, point) => total + point[of], 0) / count;
  const [mx, my] = [mean(0), mean(1)];
  const spread = points.reduce((total, [x]) => total + (x - mx) ** 2, 0);
  if (!(spread > 0)) return [];
  const slope = points.reduce((total, [x, y]) => total + (x - mx) * (y - my), 0) / spread;
  const xs = points.map(([x]) => x);
  const at = (x: number): [number, number] => [x, my + slope * (x - mx)];
  return [at(xs.reduce((a, b) => Math.min(a, b))), at(xs.reduce((a, b) => Math.max(a, b)))];
}

/** An axis from `min` to `max` with round numbers, about `count` steps or fewer. undefined without values */
export function niceAxis(min: number, max: number, count: number): { min: number; max: number; step: number } | undefined {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return undefined;
  if (max <= min) {
    const around = Math.abs(min) / 10 || 1;
    return niceAxis(min - around, min + around, count);
  }
  const rough = ((max - min) / count) * 0.9;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((factor) => factor * power >= rough) ?? 10) * power;
  // 0.1 + 0.2: as many decimals as the step has, and the ends no step further for it
  const round = (steps: number) => Number((steps * step).toPrecision(12));
  return { min: round(Math.floor(min / step + 1e-9)), max: round(Math.ceil(max / step - 1e-9)), step: Number(step.toPrecision(12)) };
}
