import { DEFAULT_FLOAT_PRECISION } from './const';
import { ChartCardConfig, ChartCardSeriesConfig, ChartCardYAxis, EntityCachePoints } from './types';
import { mergeDeep } from './utils';

// The card's `yaxis` as sent to ApexCharts: one ApexCharts y-axis per card `yaxis`, in the same order.
// `axes` is a copy of the card's `yaxis` where `series_id` lists the positions in `series_in_graph` of the series
// drawn against each axis. ApexCharts finds those series by name (`seriesName`, see `withSeriesNames`) and then hides
// an axis only once all of its series are hidden.
export function generateYAxes(
  config: ChartCardConfig,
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
    delete yAxisDup.apex_config;
    delete yAxisDup.decimals;
    yAxisDup.decimalsInFloat = yaxis.decimals === undefined ? DEFAULT_FLOAT_PRECISION : yaxis.decimals;
    if (yaxis.apex_config) {
      yAxisDup = mergeDeep(yAxisDup, yaxis.apex_config) as Record<string, unknown>;
      delete yAxisDup.apex_config;
    }
    if (typeof yAxisDup.min !== 'number') delete yAxisDup.min;
    if (typeof yAxisDup.max !== 'number') delete yAxisDup.max;
    // An axis no series uses (e.g. all of them have `in_chart: false`) has nothing to show
    yAxisDup.show = (yaxis.show === undefined ? true : yaxis.show) && !!axes[idx].series_id?.length;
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

// The positions of the series hidden in the chart. `isSeriesHidden` is ApexCharts' own: it returns
// `{ isHidden, realIndex }` in ApexCharts 8, although its typings say boolean.
export function hiddenSeries(names: string[], isSeriesHidden: (name: string) => unknown): number[] {
  return names.flatMap((name, index) => {
    const answer = isSeriesHidden(name);
    const hidden =
      typeof answer === 'object' && answer !== null ? (answer as { isHidden?: boolean }).isHidden : answer;
    return hidden ? [index] : [];
  });
}

// The points of a series as they are stacked: between `start` and `end`, at the time they are drawn at, and
// with the stack group they belong to. ApexCharts only puts a column's `stack_group` on the series.
export function stackedPoints(
  serie: ChartCardSeriesConfig,
  history: EntityCachePoints,
  start: number,
  end: number,
  offset = 0,
  timeDelta = 0,
): { group?: string; data: EntityCachePoints } {
  const data: EntityCachePoints = history
    .filter(([ts]) => ts >= start + offset && ts <= end + offset)
    .map(([ts, value]) => [ts - offset + timeDelta, serie.invert && value !== null ? -value : value]);
  return { group: serie.type === 'column' ? serie.stack_group : undefined, data };
}

// The range a stacked y-axis needs. At each timestamp, the positive values of a stack add up above zero and the
// negative ones below it. Series only stack with the series of the same `group`.
export function stackedMinMax(
  series: { group?: string; data: EntityCachePoints }[],
): { min: number; max: number } | undefined {
  const sums = new Map<string, { pos: number; neg: number }>();
  series.forEach((serie) => {
    serie.data.forEach(([ts, value]) => {
      if (value === null) return;
      const key = `${serie.group ?? ''}|${ts}`;
      const sum = sums.get(key) || { pos: 0, neg: 0 };
      if (value >= 0) sum.pos += value;
      else sum.neg += value;
      sums.set(key, sum);
    });
  });
  if (sums.size === 0) return undefined;
  let min = 0;
  let max = 0;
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
    config.series_in_graph.some((serie) => config.stacked && serie.type === 'column' && serie.stack_group)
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
