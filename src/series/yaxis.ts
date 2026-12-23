import { DEFAULT_FLOAT_PRECISION } from '../card/const';
import { FrontendLocaleData, HomeAssistant } from 'custom-card-helpers';
import {
  ChartCardConfig,
  ChartCardSeriesConfig,
  ChartCardYAxis,
  EntityCachePoints,
  HistoryPoint,
  minmax_type,
  YAxisBound,
} from '../types/types';
import { evalString, isCode } from '../data/eval-hass';
import { mergeDeep } from '../utils/utils';
import { modernYAxis } from '../layouts/modern';
import { autoDecimalsFormatter } from './yaxis-decimals';

// The card's `yaxis` as sent to ApexCharts: one ApexCharts y-axis per card `yaxis`, in the same order.
// `axes` is a copy of the card's `yaxis` where `series_id` lists the positions in `series_in_graph` of the series
// drawn against each axis. ApexCharts finds those series by name (`seriesName`, see `withSeriesNames`) and then hides
// an axis only once all of its series are hidden.
export function generateYAxes(
  config: ChartCardConfig,
  getLocale?: () => FrontendLocaleData | undefined,
): { axes: ChartCardYAxis[]; apexYAxes: ApexCharts.ApexYAxis[] } | undefined {
  const yaxes = config.yaxis;
  if (!yaxes) return undefined;
  const axes: ChartCardYAxis[] = JSON.parse(JSON.stringify(yaxes));
  axes.forEach((yaxis) => {
    yaxis.series_id = [];
  });
  config.series_in_graph.forEach((serie, serieIndex) => {
    const idx = yaxes.length === 1 ? 0 : yaxes.findIndex((yaxis) => yaxis.id === serie.yaxis_id);
    if (idx < 0) {
      throw new Error(`yaxis_id: ${serie.yaxis_id} doesn't exist.`);
    }
    axes[idx].series_id?.push(serieIndex);
  });
  const apexYAxes = yaxes.map((yaxis, idx) => {
    let yAxisDup: Record<string, unknown> = JSON.parse(JSON.stringify(yaxis));
    // These axes replace the layout's `yaxis`: start from it
    if (config.layout === 'modern') yAxisDup = mergeDeep(JSON.parse(JSON.stringify(modernYAxis)), yAxisDup) as Record<string, unknown>;
    delete yAxisDup.apex_config;
    delete yAxisDup.decimals;
    yAxisDup.decimalsInFloat = yaxis.decimals === undefined ? DEFAULT_FLOAT_PRECISION : yaxis.decimals;
    if ((yaxis.apex_config as ApexCharts.ApexYAxis)?.decimalsInFloat === undefined) {
      yAxisDup.labels = { ...(yAxisDup.labels as object), formatter: autoDecimalsFormatter(idx, getLocale, yaxis.decimals) };
    }
    if (yaxis.apex_config) {
      yAxisDup = mergeDeep(yAxisDup, yaxis.apex_config) as Record<string, unknown>;
      delete yAxisDup.apex_config;
    }
    if (typeof yAxisDup.min !== 'number') delete yAxisDup.min;
    if (typeof yAxisDup.max !== 'number') delete yAxisDup.max;
    // An axis no series uses (e.g. all of them have `in_chart: false`) has nothing to show
    // A modern radar's or polar area's scale writes its numbers over its points or slices: hidden, as without `yaxis`
    const overPlot = config.layout === 'modern' && (config.chart_type === 'radar' || config.chart_type === 'polarArea');
    yAxisDup.show = (yaxis.show === undefined ? !overPlot : yaxis.show) && !!axes[idx].series_id?.length;
    return yAxisDup as ApexCharts.ApexYAxis;
  });
  return { axes, apexYAxes };
}

// `seriesName` must match the names of the series, so it's set each time they are sent to ApexCharts.
// `names` are the names of the series in the chart, made unique (see `uniqueSeriesNames`).
export function withSeriesNames(
  apexYAxes: ApexCharts.ApexYAxis[],
  axes: ChartCardYAxis[],
  names: string[],
): ApexCharts.ApexYAxis[] {
  return apexYAxes.map((yaxis, idx) => ({
    ...yaxis,
    seriesName: axes[idx]?.series_id?.map((id) => names[id]) || [],
  }));
}

// The series drawn against `axis`, leaving out those `hidden` in the chart (from the legend or with
// `hidden_by_default`). Their `index` is their position in `series`, which the card's per-series arrays (graphs,
// offsets...) use; `series_id` and `hidden` count the series in the chart only.
export function axisSeries(
  config: ChartCardConfig,
  axis: ChartCardYAxis,
  hidden: number[] = [],
): ChartCardSeriesConfig[] {
  return (axis.series_id || []).flatMap((id) => (hidden.includes(id) ? [] : config.series_in_graph[id] || []));
}

// The positions of the series hidden in the chart, out of `count`
export function hiddenSeries(count: number, isHiddenAt: (index: number) => boolean): number[] {
  return Array.from({ length: count }, (_, index) => index).filter(isHiddenAt);
}

// The points of a series as they are stacked: between `start` and `end`, at the time they are drawn at, and
// with the stack group they belong to. ApexCharts only puts a column's `stack_group` on the series, and stacks areas
// and lines as `running` totals, the areas and the lines apart.
export function stackedPoints(
  serie: ChartCardSeriesConfig,
  history: EntityCachePoints,
  start: number,
  end: number,
  offset = 0,
  // Where a point is drawn, undefined for one the chart has no date for (see offsetPointTime)
  drawnAt: (ts: number) => number | undefined = (ts) => ts - offset,
): { group?: string; running?: 'area' | 'line'; data: EntityCachePoints } {
  const data: EntityCachePoints = history
    .filter(([ts]) => ts >= start + offset && ts <= end + offset)
    .flatMap(([ts, value]) => {
      const x = drawnAt(ts);
      return x === undefined ? [] : [[x, serie.invert && value !== null ? -value : value] as EntityCachePoints[number]];
    });
  const column = serie.type === 'column';
  return { group: column ? serie.stack_group : undefined, running: column ? undefined : serie.type === 'area' ? 'area' : 'line', data };
}

// The range a stacked y-axis needs. At each timestamp, the positive values of columns add up above zero and the
// negative ones below it; columns only stack with the columns of the same `group`. Areas make a stack of their own,
// and lines another one: each series is drawn on the top of the ones before it whatever the sign (`running`), so
// every top counts (#1377).
export function stackedMinMax(
  series: { group?: string; running?: 'area' | 'line'; data: EntityCachePoints }[],
): { min: number; max: number } | undefined {
  const sums = new Map<string, { pos: number; neg: number }>();
  const tops = new Map<string, number>();
  let min = 0;
  let max = 0;
  series.forEach((serie) => {
    serie.data.forEach(([ts, value]) => {
      if (value === null) return;
      if (serie.running) {
        const key = `${serie.running}|${ts}`;
        const top = (tops.get(key) ?? 0) + value;
        tops.set(key, top);
        min = Math.min(min, top);
        max = Math.max(max, top);
        return;
      }
      const key = `${serie.group ?? ''}|${ts}`;
      const sum = sums.get(key) || { pos: 0, neg: 0 };
      if (value >= 0) sum.pos += value;
      else sum.neg += value;
      sums.set(key, sum);
    });
  });
  if (sums.size === 0 && tops.size === 0) return undefined;
  sums.forEach(({ pos, neg }) => {
    min = Math.min(min, neg);
    max = Math.max(max, pos);
  });
  return { min, max };
}

// ApexCharts puts the series of a group together in the legend, and a series with no `stack_group` is grouped
// with the other series of its y-axis. Keep the legend in the order of the config unless stack groups are used.
export function legendClusterGroupedSeries(config: ChartCardConfig): boolean {
  return (
    !config.yaxis ||
    config.series_in_graph.some(
      // Those of the compared periods are the card's own
      (serie) => config.stacked && serie.type === 'column' && serie.stack_group && serie.compare_of === undefined,
    )
  );
}

// ApexCharts' `forceNiceScale` only rounds the ends of an axis it computes itself, and the card always gives it
// the automatic `min`/`max`. So with `forceNiceScale`, the card rounds them out to a multiple of a nice step (1, 2, 5
// or 10 times a power of 10) for about `ticks` ticks, the way ApexCharts does. An end that must not move (`keepMin`,
// `keepMax`: a fixed `min`/`max`) stays, and the other one is rounded with the same step.
// `ticks` in the result is the number of steps between `min` and `max`.
// With several axes, ApexCharts draws them all with the ticks of the first one: `exactTicks` then fits exactly
// `ticks` nice steps (2.5 is allowed too), starting from zero when it can, or else centred on the data.
const NICE_MSD = [1, 1, 2, 5, 5, 5, 10, 10, 10, 10, 10];
const EXACT_STEPS = [1, 2, 2.5, 5, 10];

// toPrecision drops the float noise of the multiplications (0.1 * 3 = 0.30000000000000004)
const clean = (value: number) => Number(value.toPrecision(12));

export function niceMinMax(
  min: number,
  max: number,
  {
    keepMin = false,
    keepMax = false,
    ticks = 6,
    exactTicks = false,
  }: { keepMin?: boolean; keepMax?: boolean; ticks?: number; exactTicks?: boolean } = {},
): { min: number; max: number; ticks?: number } {
  if (!(max > min) || (keepMin && keepMax)) return { min, max, ticks: exactTicks ? ticks : undefined };
  // Like ApexCharts, start from zero when the range almost reaches it
  if (!keepMin && min > 0 && min / (max - min) < 0.15) min = 0;
  if (!keepMax && max < 0 && -max / (max - min) < 0.15) max = 0;
  const rough = (max - min) / ticks;
  const magPow = Math.pow(10, Math.floor(Math.log10(rough)));
  if (!exactTicks) {
    const step = NICE_MSD[Math.ceil(clean(rough / magPow))] * magPow;
    const nice = {
      min: keepMin ? min : clean(step * Math.floor(clean(min / step))),
      max: keepMax ? max : clean(step * Math.ceil(clean(max / step))),
    };
    return { ...nice, ticks: Math.round((nice.max - nice.min) / step) };
  }
  for (let pow = magPow; ; pow *= 10) {
    for (const msd of EXACT_STEPS) {
      const step = clean(msd * pow);
      const span = step * ticks;
      if (span < max - min) continue;
      if (keepMin) return { min, max: clean(min + span), ticks };
      if (keepMax) return { min: clean(max - span), max, ticks };
      // The multiples of `step` the axis can start from and still reach `max`
      const lowest = Math.ceil(clean((max - span) / step));
      const highest = Math.floor(clean(min / step));
      if (lowest > highest) continue;
      let start = Math.round(((min + max) / 2 - span / 2) / step);
      if (lowest <= 0 && highest >= 0) start = 0;
      start = Math.min(Math.max(start, lowest), highest);
      return { min: clean(start * step), max: clean(start * step + span), ticks };
    }
  }
}

// A y-axis `min` or `max` as the card's config gives it:
// - not set or `auto`: the bound of the data,
// - a number: that number,
// - `~90`: at least down to (`min`) or up to (`max`) 90, further if the data goes further,
// - `|+10|`: the bound of the data, plus 10,
// - an entity id: the state of the entity, read from `hass` each time. `~` and `| |` take one too, with or
//   without a sign: `~input_number.min`, `|-input_number.margin|`.
// - `[[[ ... ]]]` or `EVAL:function (value) {...}`: what the code returns for the bound of the data (`value`).
//   It can use `hass` (see `liveHass`). An `EVAL:` that gives a number is a fixed bound.
const ENTITY = '[a-z_][a-z0-9_]*\\.[a-z0-9_]+';
const NUMBER = '([+-]?)\\s*(\\d+\\.?\\d*|\\.\\d+)';

export function parseYAxisBound(value: 'auto' | number | string | undefined, hass: HomeAssistant): YAxisBound {
  if (typeof value === 'number') return { value, type: minmax_type.FIXED };
  if (value === undefined || value === 'auto') return { type: minmax_type.AUTO };
  if (typeof value === 'string') {
    const text = value.trim();
    if (isCode(text)) {
      const result = evalString(value, hass, 'value');
      if (typeof result === 'function') return { type: minmax_type.FUNCTION, function: result as YAxisBound['function'] };
      if (typeof result === 'number' && Number.isFinite(result)) return { value: result, type: minmax_type.FIXED };
      throw new Error(`Bad yaxis min/max format: ${value}`);
    }
    const read = (sign: string, entity: string) => () => {
      const state = toNumber(hass.states?.[entity]?.state);
      return state === undefined ? undefined : sign === '-' ? -state : state;
    };
    if (new RegExp(`^${ENTITY}$`).test(text)) return { type: minmax_type.ENTITY, read: read('', text) };
    const soft = text.match(new RegExp(`^~([+-]?)(${ENTITY})$`));
    if (soft) return { type: minmax_type.SOFT, read: read(soft[1], soft[2]) };
    const relative = text.match(new RegExp(`^\\|([+-]?)(${ENTITY})\\|$`));
    if (relative) return { type: minmax_type.ABSOLUTE, read: read(relative[1], relative[2]) };
    const number = ([, sign, digits]: RegExpMatchArray) => Number(sign + digits);
    const softNumber = text.match(new RegExp(`^~\\s*${NUMBER}$`));
    if (softNumber) return { type: minmax_type.SOFT, value: number(softNumber) };
    const relativeNumber = text.match(new RegExp(`^\\|\\s*${NUMBER}\\s*\\|$`));
    if (relativeNumber) return { type: minmax_type.ABSOLUTE, value: number(relativeNumber) };
  }
  throw new Error(`Bad yaxis min/max format: ${value}`);
}

// A number, from a number or a string of one. `Number()` alone would make 0 of `null` and `''`.
function toNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

// The bound of the axis, from `value`, the bound of the data. Not called for a fixed bound.
// An entity whose state isn't a number, or a function that throws or gives no number, leaves the bound of the data.
export function applyYAxisBound(isMin: boolean, value: number, bound: YAxisBound): number {
  if (bound.type === minmax_type.FUNCTION) {
    try {
      return toNumber(bound.function?.(value)) ?? value;
    } catch (e) {
      console.error(`apexcharts-card: yaxis ${isMin ? 'min' : 'max'}:`, e);
      return value;
    }
  }
  const config = bound.read ? bound.read() : bound.value;
  if (config === undefined) return value;
  switch (bound.type) {
    case minmax_type.SOFT:
      return (isMin && value > config) || (!isMin && value < config) ? config : value;
    case minmax_type.ABSOLUTE:
      return value + config;
    case minmax_type.ENTITY:
      return config;
    default:
      return value;
  }
}

// The `min` (`isMin`) or `max` of a card y-axis, as `parseYAxisBound` gave it
export function yAxisBound(yaxis: ChartCardYAxis, isMin: boolean): YAxisBound {
  return (isMin ? yaxis.min_bound : yaxis.max_bound) ?? { type: minmax_type.AUTO };
}

/**
 * Index of the ApexCharts y axis the series at `index` (in the chart) is drawn on: the axis listing it with
 * the `yaxis` option, the one of the same index with several `apex_config.yaxis`, the first one otherwise.
 */
export function seriesYAxisIndex(
  axes: ChartCardYAxis[] | undefined,
  apexYAxis: ApexCharts.ApexYAxis | ApexCharts.ApexYAxis[] | undefined,
  index: number,
): number {
  if (axes) return Math.max(0, axes.findIndex((yaxis) => yaxis.series_id?.includes(index)));
  return Array.isArray(apexYAxis) && apexYAxis.length > 1 ? index : 0;
}

/**
 * Sets the `min`, `max` and `tickAmount` of the ApexCharts axes from what their series show, leaving out those
 * `hidden` in the chart. `apexYAxes` and `axes` come from generateYAxes; `data` gives the extremes of a series (by its
 * position in `series`) and its points as they are stacked, undefined without data.
 */
export function updateYAxisRanges(
  config: ChartCardConfig,
  apexYAxes: ApexCharts.ApexYAxis[],
  axes: ChartCardYAxis[],
  hidden: number[],
  data: {
    minMax: (index: number) => { min: HistoryPoint; max: HistoryPoint } | undefined;
    stacked: (serie: ChartCardSeriesConfig) => ReturnType<typeof stackedPoints> | undefined;
  },
): void {
  // With several axes, ApexCharts draws all of them with the ticks of the first one that has visible series.
  // `undefined`: that axis wasn't reached yet, `null`: its ticks are left to ApexCharts.
  const multiple = apexYAxes.length > 1;
  let sharedTicks: number | null | undefined;
  axes.forEach((yaxis, yaxisIndex) => {
    const series = axisSeries(config, yaxis, hidden);
    const userTicks = (yaxis.apex_config as { tickAmount?: unknown } | undefined)?.tickAmount;
    const ownTicks = typeof userTicks === 'number' ? userTicks : undefined;
    const first = multiple && sharedTicks === undefined && series.length > 0;
    // An earlier update may have set the ticks of this axis
    if (multiple) apexYAxes[yaxisIndex].tickAmount = userTicks as number | undefined;
    if (first) sharedTicks = ownTicks ?? null;
    if (yaxis.min_type !== minmax_type.FIXED || yaxis.max_type !== minmax_type.FIXED) {
      let min: number | null = null;
      let max: number | null = null;
      // Stacked series are not drawn at their own values: only the stack counts
      if (!config.stacked) series.forEach(({ index: id }) => {
        const range = data.minMax(id);
        if (!range) return;
        // Inverted series are drawn upside down
        const negate = (value: number | null) => (value === null ? null : -value);
        const invert = config.series[id].invert;
        const low = invert ? negate(range.max[1]) : range.min[1];
        const high = invert ? negate(range.min[1]) : range.max[1];
        if (low !== null && (min === null || low < min)) min = low;
        if (high !== null && (max === null || high > max)) max = high;
      });
      if (config.stacked) {
        const stacked = stackedMinMax(series.flatMap((serie) => data.stacked(serie) ?? []));
        if (stacked) {
          min = min === null ? stacked.min : Math.min(min, stacked.min);
          max = max === null ? stacked.max : Math.max(max, stacked.max);
        }
      }
      if (yaxis.align_to !== undefined) {
        if (min !== null && yaxis.min_type !== minmax_type.FIXED) {
          if (min % yaxis.align_to !== 0) {
            min = min >= 0 ? min - (min % yaxis.align_to) : -(yaxis.align_to + (min % yaxis.align_to) - min);
          }
        }
        if (max !== null && yaxis.max_type !== minmax_type.FIXED) {
          if (max % yaxis.align_to !== 0) {
            max = max >= 0 ? yaxis.align_to - (max % yaxis.align_to) + max : max - (max % yaxis.align_to);
          }
        }
      }
      let autoMin = false;
      let autoMax = false;
      if (min !== null && yaxis.min_type !== minmax_type.FIXED) {
        apexYAxes[yaxisIndex].min = applyYAxisBound(true, min, yAxisBound(yaxis, true));
        // The state of an entity is kept as it is, like a number
        autoMin = yaxis.min_type !== minmax_type.ENTITY;
      }
      if (max !== null && yaxis.max_type !== minmax_type.FIXED) {
        apexYAxes[yaxisIndex].max = applyYAxisBound(false, max, yAxisBound(yaxis, false));
        autoMax = yaxis.max_type !== minmax_type.ENTITY;
      }
      // `forceNiceScale` can't round the `min`/`max` the card gives ApexCharts: round the automatic ones here
      const axisMin = apexYAxes[yaxisIndex].min;
      const axisMax = apexYAxes[yaxisIndex].max;
      if (apexYAxes[yaxisIndex].forceNiceScale && typeof axisMin === 'number' && typeof axisMax === 'number') {
        const ticks = ownTicks ?? (first ? undefined : sharedTicks ?? undefined);
        const nice = niceMinMax(axisMin, axisMax, {
          keepMin: !autoMin,
          keepMax: !autoMax,
          ticks,
          exactTicks: ticks !== undefined,
        });
        apexYAxes[yaxisIndex].min = nice.min;
        apexYAxes[yaxisIndex].max = nice.max;
        if (multiple && nice.ticks !== undefined) {
          apexYAxes[yaxisIndex].tickAmount = nice.ticks;
          if (first) sharedTicks = nice.ticks;
        }
      }
    }
  });
}

/** The card's `yaxis` (see generateYAxes), checked and with its bounds read (see parseYAxisBound) */
export function parseYAxes(
  config: ChartCardConfig,
  hass: HomeAssistant,
): { axes: ChartCardYAxis[]; apexYAxes: ApexCharts.ApexYAxis[] } {
  if (config.yaxis && config.yaxis.length > 1) {
    if (config.series_in_graph.some((serie) => !serie.yaxis_id)) {
      throw new Error(`Multiple yaxis detected: Some series are missing the 'yaxis_id' configuration.`);
    }
    if (config.yaxis.some((yaxis) => !yaxis.id)) {
      throw new Error(`Multiple yaxis detected: Some yaxis are missing an 'id'.`);
    }
  }
  const { axes, apexYAxes } = generateYAxes(config, () => hass.locale) ?? { axes: [], apexYAxes: [] };
  axes.forEach((yaxis, index) => {
    const min = parseYAxisBound(yaxis.min, hass);
    const max = parseYAxisBound(yaxis.max, hass);
    [yaxis.min, yaxis.min_type, yaxis.min_bound] = [min.value, min.type, min];
    [yaxis.max, yaxis.max_type, yaxis.max_bound] = [max.value, max.type, max];
    // A fixed bound from `EVAL:` was a string for `generateYAxes`
    if (min.type === minmax_type.FIXED) apexYAxes[index].min = min.value;
    if (max.type === minmax_type.FIXED) apexYAxes[index].max = max.value;
  });
  return { axes, apexYAxes };
}
