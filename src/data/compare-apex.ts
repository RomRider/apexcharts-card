import { computeColor, haColor } from '../series/color';
import { ChartCardSeriesConfig } from '../types/types';

// The copies `compare` draws come after all the series of the card's config, which so keep their position in the chart:
// the positions and lists of `apex_config` fit them as written. Here, the copies get what is set for their series, and
// their columns are drawn beside its own.

type Series = Pick<ChartCardSeriesConfig, 'index' | 'compare_of' | 'compare_style' | 'trend_of' | 'opacity' | 'stroke_width' | 'stroke_dash'>;
type Options = Record<string, unknown>;
type ApexYAxis = ApexCharts.ApexYAxis;

// The options that take a list with a value per series
const PER_SERIES = [
  'colors',
  'chart.dropShadow.color',
  'dataLabels.style.colors',
  'fill.colors',
  'fill.opacity',
  'fill.type',
  'fill.gradient.colorStops',
  'fill.gradient.gradientToColors',
  'fill.gradient.opacityFrom',
  'fill.gradient.opacityTo',
  'fill.image.src',
  'fill.pattern.strokeWidth',
  'fill.pattern.style',
  'legend.labels.colors',
  'legend.markers.customHTML',
  'legend.markers.fillColors',
  'legend.markers.offsetX',
  'legend.markers.offsetY',
  'legend.markers.shape',
  'legend.markers.size',
  'legend.markers.strokeWidth',
  'markers.colors',
  'markers.fillOpacity',
  'markers.shape',
  'markers.size',
  'markers.strokeColors',
  'markers.strokeDashArray',
  'markers.strokeOpacity',
  'markers.strokeWidth',
  'stroke.colors',
  'stroke.curve',
  'stroke.dashArray',
  'stroke.width',
  'tooltip.custom',
  'tooltip.marker.fillColors',
  'tooltip.y',
];
// Those of them where the first value stands for the missing ones of a list too short: ApexCharts' rule, or a width it
// needs as a number
const FIRST_REPEATED = ['fill.image.src', 'markers.size', 'stroke.width'];
// Those where one number stands for every series: made a list, for the copies to fade from it
const FADED = ['fill.opacity', 'fill.gradient.opacityFrom', 'fill.gradient.opacityTo'];
// Those where one number stands for every series too: made a list only for the copies whose compare_styles set theirs
const STYLED: Record<string, 'stroke_width' | 'stroke_dash'> = { 'stroke.width': 'stroke_width', 'stroke.dashArray': 'stroke_dash' };
// Those that draw the series in a color of its own: a copy's compare_styles have theirs
const OWN_COLORS = [
  'colors',
  'fill.colors',
  'fill.gradient.gradientToColors',
  'legend.markers.fillColors',
  'markers.colors',
  'stroke.colors',
  'tooltip.marker.fillColors',
];
// Those that list positions of series
const POSITIONS = ['chart.dropShadow.enabledOnSeries', 'dataLabels.enabledOnSeries', 'tooltip.enabledOnSeries'];

/** The position of each series of the chart among those of the card's config: a copy has its series' */
export function ownPositions(series: Series[]): number[] {
  const own = series.filter((serie) => serie.compare_of === undefined).map((serie) => serie.index);
  return series.map((serie) => own.indexOf(serie.compare_of ?? serie.index));
}

// A copy of the options with the list at `path` changed, if there is one. `repeat`: a number there is a list of as many
function mapList(
  options: Options,
  [key, ...rest]: string[],
  change: (list: unknown[], single: boolean) => unknown[],
  repeat = 0,
): Options {
  const single = !!repeat && typeof options[key] === 'number';
  const value = single ? Array(repeat).fill(options[key]) : options[key];
  if (!rest.length) return Array.isArray(value) ? { ...options, [key]: change(value, single) } : options;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return options;
  return { ...options, [key]: mapList(value as Options, rest, change, repeat) };
}

// The value of a copy, from its series': as thin, dashed or faint as compareSeries made the copy. `single`: from one
// number for every series, which only the copy's compare_styles change the width and the dash of
function copyValue(path: string, value: unknown, copy: Series, of: Series | undefined, single: boolean): unknown {
  const style = copy.compare_style;
  if (STYLED[path]) return (single ? style : copy)?.[STYLED[path]] ?? value;
  const own = style?.color && haColor(style.color);
  // ApexCharts fades hex colors, not CSS names
  const color = own && !own.startsWith('var(') ? computeColor(own) : own;
  if (color && OWN_COLORS.includes(path)) return color;
  if (path === 'fill.opacity' && style?.opacity !== undefined) return style.opacity;
  if (copy.opacity === undefined && !color) return value;
  const fade = style?.opacity ?? (copy.opacity === undefined ? 1 : copy.opacity / (of?.opacity || 1));
  if (FADED.includes(path)) {
    return typeof value === 'number' ? value * fade : value;
  }
  if (path === 'fill.gradient.colorStops' && Array.isArray(value)) {
    return value.map((stop) => ({ ...stop, ...(color ? { color } : {}), opacity: (stop.opacity ?? 1) * fade }));
  }
  return value;
}

/** An `apex_config`, with what it sets for each series set for its copies too */
export function apexForCompared<T extends object | undefined>(apexConfig: T, series: Series[]): T {
  if (!apexConfig || !series.some((serie) => serie.compare_of !== undefined)) return apexConfig;
  const positions = ownPositions(series);
  let result = apexConfig as Options;
  PER_SERIES.forEach((path) => {
    const repeated = FADED.includes(path) || series.some((serie) => serie.compare_style?.[STYLED[path]] !== undefined);
    result = mapList(result, path.split('.'), (list, single) => {
      // Color stops can also be one list for every series
      if (!list.length || (path === 'fill.gradient.colorStops' && !Array.isArray(list[0]))) return list;
      return series.map((serie, index) => {
        // A list too short for the series: as ApexCharts fills it, now that it goes up to the copies
        const missing = path.endsWith('colors')
          ? list[positions[index] % list.length]
          : FIRST_REPEATED.includes(path)
            ? list[0]
            : undefined;
        const value = positions[index] < list.length ? list[positions[index]] : missing;
        if (serie.compare_of === undefined) return value;
        return copyValue(path, value, serie, series[positions[index]], single);
      });
    }, repeated ? series.length : 0);
  });
  POSITIONS.forEach((path) => {
    result = mapList(result, path.split('.'), (list) =>
      positions.flatMap((own, index) => (list.includes(own) ? [index] : [])),
    );
  });
  return result as T;
}

/**
 * Several `apex_config.yaxis`, one per series of the card's config: ApexCharts gives each series the axis at its
 * position, unless the axes name their series. `names` are those of the series in the chart. The trend line of an xy chart
 * goes with its series.
 */
export function comparedYAxes(yaxes: ApexYAxis[], series: Series[], names: string[]): ApexYAxis[] {
  if (yaxes.length < 2 || !series.some((serie) => serie.compare_of !== undefined || serie.trend_of !== undefined)) return yaxes;
  const all = ownPositions(series);
  const positions = series.map(({ trend_of: of }, i) => all[of === undefined ? i : series.findIndex(({ index }) => index === of)]);
  return yaxes.map((yaxis, axis) => {
    const own = yaxis.seriesName ? [yaxis.seriesName].flat().map((name) => positions[names.indexOf(name)]) : [axis];
    const seriesName = names.filter((_, index) => own.includes(positions[index]));
    return seriesName.length ? { ...yaxis, seriesName } : yaxis;
  });
}

/**
 * Draws the columns at the same time in this `order` (one number per series) rather than in the series' own: those of
 * a series' previous periods beside its own. The series keep their index. ApexCharts sets what draws the columns as the
 * chart's `bar` before each draw, and gives it the columns' data with the index of their series: both are sorted here.
 * shortcut: not for stacked columns or candles, which it draws without it. Without `bar` in a later version of
 * ApexCharts, the columns are in the series' order.
 */
export function drawColumnsInOrder(chart: object, order: number[]): void {
  type Bar = { draw: (data: unknown[], indexes?: number[]) => unknown } | null | undefined;
  let bar: Bar;
  Object.defineProperty(chart, 'bar', {
    configurable: true,
    enumerable: true,
    get: () => bar,
    set: (value: Bar) => {
      bar = value;
      const draw = value?.draw;
      if (!value || !draw) return;
      value.draw = (data, indexes) => {
        if (!Array.isArray(indexes)) return draw.call(value, data, indexes);
        const sorted = indexes.map((_, at) => at).sort((a, b) => order[indexes[a]] - order[indexes[b]] || a - b);
        return draw.call(value, sorted.map((at) => data[at]), sorted.map((at) => indexes[at]));
      };
    },
  });
}
