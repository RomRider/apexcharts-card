import { ApexLocale, ApexOptions, ApexPlotOptions } from 'apexcharts';
import { HomeAssistant } from 'custom-card-helpers';
import {
  DEFAULT_FLOAT_PRECISION,
  DEFAULT_LEGEND_MARKER_WIDTH,
  DEFAULT_SERIE_TYPE,
  HOUR_24,
  NO_VALUE,
  PLAIN_COLOR_TYPES,
  TIMESERIES_TYPES,
  moment,
} from '../card/const';
import { ChartCardConfig, ChartCardSeriesConfig, ChartCardYAxis } from '../types/types';
import { haColor } from '../series/color';
import { defaultOpacity, fadesOut } from '../series/color-threshold';
import { autoDecimalsFormatter, tickDecimals } from '../series/yaxis-decimals';
import {
  computeName,
  computeUom,
  getLang,
  is12Hour,
  mergeDeep,
  myFormatNumber,
  prettyPrintTime,
  seriesNames,
  validateInterval,
} from '../utils/utils';
import { layoutMinimal } from './minimal';
import {
  categoryTooltip,
  ComparedSeries,
  pointerTime,
  slotTooltip,
  xyTooltip,
  spansDays,
  timeTooltip,
  TooltipContext,
} from '../interaction/time-tooltip';
import { defaultLineWidth, layoutModern, MODERN_AREA_OPACITY, modernBar } from './modern';
import { cellColor } from '../series/heatmap';
import { barGroup, hasSlotAxis, hasSlots, isCategoryChart, isOneRow, oneRowName, POLAR_OPACITY, slotLane } from '../series/category';
import { RADAR_MARKER_SIZE, RADAR_OPACITY, RADAR_STROKE_WIDTH, radarFitOf } from '../series/radar';
import { ownPositions } from '../data/compare-apex';
import { getLocales, getDefaultLocale, resolveLocaleName } from '../i18n/locales';
import GraphEntry from '../data/graphEntry';
import { axisSeries, legendClusterGroupedSeries } from '../series/yaxis';
import { CodeScope, evalString, isCode, liveHass, TrackedHass } from '../data/eval-hass';
import { formatOffset, localize } from '../i18n/localize';
import { TIMELINE_AXIS_HEIGHT, TIMELINE_ROW_HEIGHT, TimelinePoint, timelineTooltip } from '../series/timeline';
import { changePct } from '../header/header-stats';
import { tooltipChange, tooltipCompareFunc } from '../header/header-compare';
import { zoomOn } from '../interaction/zoom';
import { fittingTicks } from '../data/cycle';
import { dataReducer } from '../data/downsample';
import { rawLabel, valueLabel } from '../series/state-values';

// `card` is `this` in the card's code.
// `getHass` returns the card's current `hass`: formatters run long after the chart is built,
// and must use today's names, units and number format, not those of when the chart was created.
// `getLegendState` returns the value the card computed for a series' `legend_value: raw|before_now|after_now`
// at its last update (see `legendStates`), `undefined` if it computed none.
// `outsideChart`: whether a series' point drawn at this time only draws its line in or out of the chart: it gets no label.
/**
 * Room (px) added above the plot when a series shows the time of its extremas: the time label of a
 * point at the top of the chart then fits above it, past the end of a column's bar.
 */
export const EXTREMA_TIME_PADDING = 10;

function showsExtremaTime(config: ChartCardConfig): boolean {
  return config.series_in_graph.some((serie) => {
    const extremas = serie.show?.extremas;
    return typeof extremas === 'string' && extremas.includes('time');
  });
}

export function getLayoutConfig(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  graphs: (GraphEntry | undefined)[] | undefined,
  getLegendState?: (index: number) => number | null | undefined,
  getPointerX?: () => number | undefined,
  card?: unknown,
  outsideChart?: (index: number, time: number) => boolean,
  // Category charts: the series whose value is drawn in slot `dataPointIndex` of the chart's series `seriesIndex`
  slotSerie?: SlotSerie,
  chartWidth?: () => number | undefined,
  // An xy chart: the time point `dataPointIndex` of the chart's series `seriesIndex` is of
  pointTime?: (seriesIndex: number, dataPointIndex: number) => number | undefined,
): ApexOptions {
  const hass = getHass();
  if (config.chart_type === 'timeline') {
    return withLayoutAndApexConfig(config, getTimelineLayout(config, getHass));
  }
  const def = {
    chart: {
      ...baseChart(config, hass),
      zoom: { enabled: zoomOn(config) },
      ...(config.downsample ? { dataReducer: dataReducer(config) } : {}),
      height: config.section_mode ? '100%' : undefined,
      type: chartType(config),
      // A bar chart stacks its columns by group (see barGroup), never its lines
      stacked: config.chart_type === 'bar' ? true : config?.stacked,
      // Stack line and area series too, not only columns (the ApexCharts default)
      stackOnlyBar: config.chart_type === 'bar',
    },
    grid: {
      strokeDashArray: 3,
      ...(showsExtremaTime(config) ? { padding: { top: EXTREMA_TIME_PADDING } } : {}),
      // ApexCharts draws the widest stage of a funnel, a treemap's tiles, from edge to edge: keep the header's margins
      ...(config.chart_type === 'funnel' || config.chart_type === 'treemap' ? { padding: { left: 16, right: 16 } } : {}),
    },
    fill: {
      opacity: getFillOpacity(config, false),
      type: getFillType(config, false),
      ...getFillGradient(config, false),
    },
    series: getSeries(config, hass, false),
    labels: getLabels(config, hass),
    xaxis: getXAxis(config, hass, graphs, chartWidth),
    yaxis: getYAxis(config, getHass),
    tooltip: {
      x: {
        // The column, which ApexCharts leaves out of a heatmap's own tooltip
        ...(config.chart_type === 'heatmap' ? { show: true } : {}),
        formatter: getXTooltipFormatter(config, getHass),
      },
      y: {
        formatter: getYTooltipFormatter(config, getHass, graphs, slotSerie),
      },
      custom:
        getTimeTooltip(config, getPointerX, getHass, card) ??
        getCategoryTooltip(config, getHass, card, graphs, slotSerie) ??
        getXYTooltip(config, getHass, card, pointTime),
      // The point under the mouse, one of many
      ...(config.chart_type === 'xy' ? { shared: false, intersect: true } : {}),
      // Category charts: the series of the slot under the pointer, anywhere in it
      // A radar's: on hovering a point
      ...(categoryTooltipOn(config) && config.chart_type === 'bar' ? { shared: true, intersect: false } : {}),
      // Not in the hovered slice's colour nor dark, a polar area's defaults: the card styles the light one
      ...(categoryTooltipOn(config) && config.chart_type === 'polarArea' ? { fillSeriesColor: false, theme: 'light' } : {}),
      enabledOnSeries: getTooltipEnabledOnSeries(config),
      // Next to the nearest point, as ApexCharts places it, it can cover the points its highlight shows
      ...(getPointerX && timeTooltipOn(config) ? { followCursor: true } : {}),
    },
    dataLabels: {
      enabled: getDataLabelsEnabled(config),
      enabledOnSeries: getDataLabels_enabledOnSeries(config),
      formatter: getDataLabelsFormatter(config, graphs, getHass, slotSerie),
      // White on a funnel's stages, ApexCharts' labels vanish past the end of a narrow one: a box in the stage's colour
      ...(config.chart_type === 'funnel'
        ? {
            background: { enabled: true },
            style: { colors: [({ dataPointIndex, w }: { dataPointIndex: number; w: { globals: { colors: string[] } } }) => w.globals.colors[dataPointIndex]] },
          }
        : {}),
      ...(config.chart_type === 'heatmap' ? { style: { fontSize: '11px', fontWeight: 400 } } : {}),
    },
    plotOptions: {
      radialBar: getPlotOptions_radialBar(config, getHass),
      ...(config.chart_type === 'radar' ? { radar: getPlotOptions_radar(config) } : {}),
      ...(config.chart_type === 'heatmap' ? { heatmap: getPlotOptions_heatmap(config, getHass) } : {}),
      ...(config.chart_type === 'polarArea' && config.layout === 'modern'
        ? { polarArea: { rings: { strokeColor: MODERN_LINES }, spokes: { connectorColors: MODERN_LINES } } }
        : {}),
      ...(config.layout === 'modern' || config.chart_type === 'bar' || config.chart_type === 'funnel'
        ? {
            bar: {
              // A funnel's stages are centred: rounded at one end, they would lean
              ...(config.layout === 'modern' && config.chart_type !== 'funnel' ? modernBar : {}),
              // A colour per stage
              ...(config.chart_type === 'funnel' ? { distributed: true } : {}),
              ...(config.horizontal ? { horizontal: true } : {}),
              // Read by the build patch scripts/slot-lanes.mjs
              ...(config.chart_type === 'bar' ? { slotLane: slotLane(ownPositions(config.series_in_graph)) } : {}),
            } as ApexPlotOptions['bar'],
          }
        : {}),
    },
    legend: {
      position: 'bottom',
      // In the modern layout, the header is the legend, and none shows without it: apex_config.legend.show brings it back.
      // A treemap's tiles have their names
      show:
        config.chart_type !== 'treemap' &&
        // ApexCharts would show it for a series and its trend line, not for a series alone
        (config.chart_type !== 'xy' || config.series_in_graph.filter((serie) => serie.trend_of === undefined).length > 1) &&
        config.layout !== 'modern',
      formatter: getLegendFormatter(config, getHass, graphs, getLegendState, slotSerie),
      markers: getLegendMarkers(config),
      // The groups of a bar chart's columns are the card's own (see barGroup)
      clusterGroupedSeries: config.chart_type !== 'bar' && legendClusterGroupedSeries(config),
    },
    stroke: {
      curve: getStrokeCurve(config, false),
      lineCap: config.chart_type === 'radialBar' ? 'round' : 'butt',
      colors:
        config.chart_type === 'heatmap'
          ? [CARD_BACKGROUND]
          : ['pie', 'donut', 'polarArea', 'treemap'].includes(config.chart_type ?? '')
            ? ['var(--card-background-color)']
            : undefined,
      width: getStrokeWidth(config, false),
      dashArray: getStrokeDash(config, false),
    },
    markers: {
      showNullDataPoints: false,
      // ApexCharts' hover marker sits on the point nearest the mouse, which the time tooltip's highlight replaces
      ...(getPointerX && timeTooltipOn(config) ? { hover: { size: 0 } } : {}),
      // A scatter series of a bar chart is only its points, a line or an area of one value (without entities) its point
      ...(config.chart_type === 'bar' && config.series_in_graph.some((serie) => pointed(serie)) ? { size: barPoints(config) } : {}),
      // A radar's previous periods without points, over the series' own, and the series with `show.points: false`
      ...(config.chart_type === 'radar' && !config.series_in_graph.every(radarPointed)
        ? { size: config.series_in_graph.map((serie) => (radarPointed(serie) ? RADAR_MARKER_SIZE : 0)) }
        : {}),
      ...(config.chart_type === 'xy' ? xyMarkers(config) : {}),
    },
    noData: {
      text: localize(getLang(config, hass), 'loading'),
    },
    // ApexCharts lightens the column it finds nearest, which can be another one than the highlight's, or one in a gap
    ...(getPointerX && timeTooltipOn(config) ? { states: { hover: { filter: { type: 'none' } } } } : {}),
  };

  const layout = withLayoutAndApexConfig(config, def as unknown as ApexOptions);
  const format = layout.dataLabels?.formatter;
  // Around the formatter of `apex_config` too, which replaces the card's
  if (outsideChart && typeof format === 'function') {
    layout.dataLabels = {
      ...layout.dataLabels,
      formatter: function (this: unknown, value, opts) {
        const { seriesIndex, dataPointIndex, w } = opts as unknown as FormatterOptions;
        const time = w.globals.seriesX?.[seriesIndex]?.[dataPointIndex];
        const outside = time !== undefined && outsideChart(config.series_in_graph[seriesIndex].index, time);
        return outside ? '' : format.call(this, value, opts);
      },
    };
  }
  return layout;
}

// The chart options every chart of the card starts from: the locale it is shown in, its colors, no toolbar
function baseChart(config: ChartCardConfig, hass: HomeAssistant | undefined) {
  const localeName = resolveLocaleName(config.locale) || resolveLocaleName(hass?.language) || 'en';
  return {
    locales: [getLocales()[localeName] || getDefaultLocale()],
    defaultLocale: localeName,
    foreColor: 'var(--primary-text-color)',
    width: '100%',
    zoom: { enabled: false },
    toolbar: { show: false },
  };
}

// Category charts: the series whose value is drawn in slot `dataPointIndex` of the chart's series `seriesIndex`
export type SlotSerie = (seriesIndex: number, dataPointIndex: number) => ChartCardSeriesConfig | undefined;

// What Home Assistant's ha-card paints
export const CARD_BACKGROUND = 'var(--ha-card-background, var(--card-background-color))';

// In every layout: an empty cell of a heatmap shows the card, not grid lines, and its scale of colours is under it
const HEATMAP_LAYOUT = {
  grid: { xaxis: { lines: { show: false } }, yaxis: { lines: { show: false } } },
  legend: { position: 'bottom', onItemHover: { highlightDataSeries: false } },
};

// The card's options, then the `layout`'s, then the user's `apex_config`.
const NO_X_AXIS = ['pie', 'donut', 'radar', 'polarArea', 'treemap'];

function withLayoutAndApexConfig(config: ChartCardConfig, def: ApexOptions): ApexOptions {
  const defaultLocales = def.chart?.locales || [];
  const layout = { minimal: layoutMinimal, modern: layoutModern }[config.layout ?? ''] ?? {};
  let merged = mergeDeep(def, layout) as ApexOptions;
  // The minimal layout takes back the room of the x-axis labels, which the charts without an x axis don't have.
  // ApexCharts' pies (a pie, a donut, a polar area) reach 2px under their plot in a section's tightest rows
  if (config.layout === 'minimal' && NO_X_AXIS.includes(config.chart_type ?? 'line')) {
    const pie = ['pie', 'donut', 'polarArea'].includes(config.chart_type ?? 'line');
    merged = mergeDeep(merged, { grid: { padding: { bottom: pie ? 2 : 0 } } }) as ApexOptions;
  }
  // The points of an xy chart read along both axes
  if (config.chart_type === 'xy') {
    // Room for half a point where the minimal layout's plot ends at the card's edges, else for half the last number
    const padding = config.layout === 'minimal' ? { left: 5, right: 5, bottom: -10 } : { right: 20 };
    merged = mergeDeep(merged, { grid: { xaxis: { lines: { show: true } }, padding } }) as ApexOptions;
  }
  if (config.chart_type === 'heatmap') {
    // Without its strip, only the ranges of apex_config make a legend: the card has too many
    const own = config.apex_config?.plotOptions?.heatmap?.colorScale as { ranges?: unknown; gradientLegend?: { enabled?: boolean } } | undefined;
    const show = config.layout !== 'minimal' && (own?.gradientLegend?.enabled !== false || !!own.ranges);
    merged = mergeDeep(merged, { ...HEATMAP_LAYOUT, legend: { ...HEATMAP_LAYOUT.legend, show } }) as ApexOptions;
  }
  return config.apex_config
    ? keepDefaultLocale(mergeDeep(merged, config.apex_config) as ApexOptions, defaultLocales)
    : merged;
}

interface TimelineTooltipOptions {
  seriesIndex: number;
  dataPointIndex: number;
  w: { config: { series: { data?: TimelinePoint[] }[] } };
}

// chart_type: timeline: one row of horizontal bars per series, one bar per state.
function getTimelineLayout(config: ChartCardConfig, getHass: () => HomeAssistant | undefined): ApexOptions {
  const hass = getHass();
  const series = config.series_in_graph;
  const names = seriesNames(series, hass);
  const formatTime = getXTooltipFormatter({ ...config, apex_config: undefined }, getHass) as (val: number) => string;
  return {
    chart: {
      ...baseChart(config, hass),
      height: config.section_mode ? '100%' : Math.max(names.length, 1) * TIMELINE_ROW_HEIGHT + TIMELINE_AXIS_HEIGHT,
      type: 'rangeBar',
    },
    grid: { strokeDashArray: 3 },
    plotOptions: {
      bar: { horizontal: true, rangeBarGroupRows: true, barHeight: '70%', dataLabels: { hideOverflowingLabels: true } },
    },
    fill: { type: 'solid', opacity: 1 },
    series: names.map((name) => ({ name, data: [] })),
    xaxis: {
      type: 'datetime',
      labels: { datetimeUTC: false, datetimeFormatter: getDateTimeFormatter(is12Hour(config, hass)) },
    },
    // show.datalabels: the state written on its bars, hidden when it doesn't fit
    dataLabels: {
      enabled: series.some((serie) => serie.show.datalabels),
      enabledOnSeries: series.flatMap((serie, index) => (serie.show.datalabels ? [index] : [])),
      formatter: (_value: unknown, { seriesIndex, dataPointIndex, w }: TimelineTooltipOptions) =>
        w.config.series[seriesIndex]?.data?.[dataPointIndex]?.label ?? '',
      style: {
        colors: [
          ({ seriesIndex, dataPointIndex, w }: TimelineTooltipOptions) =>
            w.config.series[seriesIndex]?.data?.[dataPointIndex]?.textColor ?? '#000',
        ],
      },
      dropShadow: { enabled: false },
    },
    legend: { show: false },
    tooltip: {
      custom: ({ seriesIndex, dataPointIndex, w }: TimelineTooltipOptions) => {
        const point = w.config.series[seriesIndex]?.data?.[dataPointIndex];
        return point ? timelineTooltip(point, formatTime) : '';
      },
    },
    noData: { text: localize(getLang(config, hass), 'loading') },
  } as ApexOptions;
}

// `apex_config` arrays replace the card's defaults. For `chart.locales`, keep the locale the card selected
// (`chart.defaultLocale`) available, so adding a custom locale doesn't break the chart.
function keepDefaultLocale(merged: ApexOptions, defaultLocales: ApexLocale[]): ApexOptions {
  const locales = merged?.chart?.locales;
  if (!Array.isArray(locales) || locales === defaultLocales) return merged;
  const missing = defaultLocales.filter((def) => !locales.some((locale) => locale?.name === def?.name));
  if (merged.chart) merged.chart.locales = [...locales, ...missing];
  return merged;
}

export function getBrushLayoutConfig(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  id: string,
): ApexOptions {
  const hass = getHass();
  const def = {
    chart: {
      ...baseChart(config, hass),
      type: config.chart_type || DEFAULT_SERIE_TYPE,
      stacked: config?.stacked,
      // Stack line and area series too, not only columns (the ApexCharts default)
      stackOnlyBar: false,
      height: '120px',
      id: Math.random().toString(36).substring(7),
      brush: {
        target: id,
        enabled: true,
      },
    },
    grid: {
      strokeDashArray: 3,
    },
    fill: {
      opacity: getFillOpacity(config, true),
      type: getFillType(config, true),
      ...getFillGradient(config, true),
    },
    series: getSeries(config, hass, true),
    xaxis: getXAxis(config, hass),
    yaxis: {
      tickAmount: 2,
      decimalsInFloat: DEFAULT_FLOAT_PRECISION,
      ...((config.brush?.apex_config?.yaxis as ApexCharts.ApexYAxis | undefined)?.decimalsInFloat === undefined
        ? { labels: { formatter: autoDecimalsFormatter(0, () => getHass()?.locale) } }
        : {}),
    },
    tooltip: {
      enabled: false,
    },
    dataLabels: {
      enabled: false,
    },
    legend: {
      show: false,
    },
    stroke: {
      curve: getStrokeCurve(config, true),
      lineCap: config.chart_type === 'radialBar' ? 'round' : 'butt',
      colors:
        config.chart_type === 'pie' || config.chart_type === 'donut' ? ['var(--card-background-color)'] : undefined,
      width: getStrokeWidth(config, true),
      dashArray: getStrokeDash(config, true),
    },
    markers: {
      showNullDataPoints: false,
    },
    noData: {
      text: localize(getLang(config, hass), 'loading'),
    },
  };
  const defaultLocales = def.chart.locales;
  return config.brush?.apex_config
    ? keepDefaultLocale(mergeDeep(def, config.brush.apex_config) as ApexOptions, defaultLocales)
    : (def as ApexOptions);
}

function getFillOpacity(config: ChartCardConfig, brush: boolean): number[] | number {
  // Its slices', once they are known
  if (config.chart_type === 'polarArea') return POLAR_OPACITY;
  // ApexCharts shades a treemap's tiles from it, one for all; a heatmap's cells have the colours of its scale
  if (config.chart_type === 'treemap' || config.chart_type === 'heatmap') return 1;
  const series = brush ? config.series_in_brush : config.series_in_graph;
  return series.map((serie) =>
    serie.opacity !== undefined ? serie.opacity : config.chart_type === 'radar' ? RADAR_OPACITY : defaultOpacity(serie.type),
  );
}

// The type of the chart: a bar chart with lines, areas or points mixes types in a line chart, as time charts do
function chartType(config: ChartCardConfig): string {
  if (config.chart_type === 'xy') return 'line';
  if (config.chart_type !== 'bar') return config.chart_type || DEFAULT_SERIE_TYPE;
  return config.horizontal || config.series_in_graph.every((serie) => serie.type === 'column') ? 'bar' : 'line';
}

function getSeries(config: ChartCardConfig, hass: HomeAssistant | undefined, brush: boolean) {
  // ApexCharts can't place the names of no rows
  if (config.chart_type === 'heatmap') return [NO_ROW];
  const series = brush ? config.series_in_brush : config.series_in_graph;
  if (hasSlotAxis(config.chart_type)) {
    const names = seriesNames(series, hass);
    return series.map((serie, index) => ({
      name: names[index],
      group: config.chart_type === 'bar' ? barGroup(config, serie) : undefined,
      type: serie.type,
      hidden: !brush && !!serie.show.hidden_by_default,
      data: [],
    }));
  }
  // One series of a value per stage
  if (config.chart_type === 'funnel') {
    return [{ name: oneRowName(series, seriesNames(series, hass)), data: [] }];
  }
  if (TIMESERIES_TYPES.includes(config.chart_type) || config.chart_type === 'xy') {
    const names = seriesNames(series, hass);
    return series.map((serie, index) => {
      return {
        name: names[index],
        group: config.stacked && serie.type === 'column' ? serie.stack_group : undefined,
        type: serie.type,
        // Hidden from the first render, not once the data is drawn
        hidden: !brush && !!serie.show.hidden_by_default,
        data: [],
      };
    });
  } else {
    return [];
  }
}

function getLabels(config: ChartCardConfig, hass: HomeAssistant | undefined) {
  if (TIMESERIES_TYPES.includes(config.chart_type) || isCategoryChart(config.chart_type) || config.chart_type === 'xy') return [];
  return config.series_in_graph.map((serie, index) =>
    computeName(index, config.series_in_graph, hass, hass?.states[serie.entity]),
  );
}

// A heatmap without data
export const NO_ROW = { name: '', data: [] };

// The y-axis' labels beside the plot, and the margin on its other side
const BESIDE_PLOT = 50;

/** The same with the names of a heatmap's rows as labels. shortcut: estimated, as the names under the axis (see fittingTicks) */
export function besidePlot(rows: string[] | undefined): number {
  // ApexCharts cuts them at 160px
  return rows?.length ? Math.min(160, Math.max(...rows.map((name) => name.length)) * 6) + 30 : BESIDE_PLOT;
}

/**
 * The axis of a bar chart of a cycle, which names the slots that fit under it: known once its data came, for the width of
 * each draw. undefined without a cycle, or when apex_config names them. In each update too: in a chart of lines only,
 * ApexCharts takes the names from there, and some of them only unless told
 */
export function cycleAxis(
  config: ChartCardConfig,
  getGraphs: () => (GraphEntry | undefined)[] | undefined,
  chartWidth: (() => number | undefined) | undefined,
  // Of the names beside the plot: a heatmap's rows
  beside: () => number = () => BESIDE_PLOT,
) {
  const own = config.apex_config?.xaxis;
  if (!['bar', 'heatmap'].includes(config.chart_type ?? '') || config.horizontal || own?.labels?.formatter || !config.series.some((serie) => serie.cycle)) return undefined;
  let last: { ticks?: string[][]; width?: number; names: Map<string, string> } = { names: new Map() };
  const formatter = (name: string) => {
    // ApexCharts leaves out names itself then
    if (own?.tickAmount !== undefined) return name;
    const graph = getGraphs()?.find((entry) => entry?.ticks);
    if (!graph && config.chart_type === 'heatmap') return '';
    const width = chartWidth?.() ?? 0;
    if (graph?.ticks && graph.slots && (last.ticks !== graph.ticks || last.width !== width)) {
      const shown = fittingTicks(graph.ticks, Math.max(0, width - beside()));
      last = { ticks: graph.ticks, width, names: new Map(shown.map((text, index) => [graph.slots?.[index]?.[0] ?? '', text])) };
    }
    return last.names.get(name) ?? name;
  };
  return { ...(own?.tickAmount === undefined ? { tickAmount: 'dataPoints' as const } : {}), labels: { rotate: 0, trim: false, formatter } };
}

function getXAxis(
  config: ChartCardConfig,
  hass: HomeAssistant | undefined,
  graphs?: (GraphEntry | undefined)[],
  chartWidth?: () => number | undefined,
) {
  // The slots, set on each update of the data. Horizontal bars have their values along the bottom, which ApexCharts
  // formats with the x axis' formatter: the y axis' one there, the card's numbers and states
  if (hasSlotAxis(config.chart_type)) {
    if (!config.horizontal) return { type: 'category', categories: [], ...cycleAxis(config, () => graphs, chartWidth) };
    const formatter = (value: number, index: number, w?: { config?: { yaxis?: ApexCharts.ApexYAxis[] } }) => {
      const own = w?.config?.yaxis?.[0]?.labels?.formatter as ((...args: unknown[]) => string) | undefined;
      return own ? own(value, index, w) : value;
    };
    return { type: 'category', categories: [], labels: { formatter } };
  }
  if (config.chart_type === 'heatmap') {
    // Not the numbers ApexCharts gives an axis without columns, before the data
    const formatter = (name: string, _time?: number, opts?: { w: { config: { xaxis: { categories?: string[] } } } }) =>
      opts?.w.config.xaxis.categories?.length ? name : '';
    return { type: 'category', categories: [], crosshairs: { show: false }, labels: { formatter }, ...cycleAxis(config, () => graphs, chartWidth) };
  }
  // Its crosshair stays at the edge of the plot, it marks no stage
  if (config.chart_type === 'funnel') return { type: 'category', categories: [], crosshairs: { show: false } };
  if (config.chart_type === 'xy') {
    const formatter = (value: string | number, _time?: number, opts?: { w?: { config: { xaxis: ApexCharts.ApexXAxis } } }) => {
      const { min, max, tickAmount } = opts?.w?.config.xaxis ?? {};
      // The card gives them with the data: before, ApexCharts makes numbers up
      if (typeof min !== 'number' || typeof max !== 'number' || typeof tickAmount !== 'number') return '';
      const step = (max - min) / tickAmount;
      // No decimals only where every number is whole: the bounds of apex_config may make others
      return myFormatNumber(Number(value), hass?.locale, tickDecimals([min, min + step], Number.isInteger(min) && Number.isInteger(step) ? 0 : 1));
    };
    return { type: 'numeric', labels: { formatter }, title: axisTitle(xyTitles(config, hass)[0]) };
  }
  if (!TIMESERIES_TYPES.includes(config.chart_type)) return {};
  return {
    type: 'datetime',
    labels: {
      datetimeUTC: false,
      datetimeFormatter: getDateTimeFormatter(is12Hour(config, hass)),
    },
  };
}

function getYAxis(config: ChartCardConfig, getHass: () => HomeAssistant | undefined) {
  if (Array.isArray(config.apex_config?.yaxis) || config.yaxis) return undefined;
  // The names of its rows, the first at the top
  if (config.chart_type === 'heatmap') return { reversed: true };
  // A radar's or a polar area's scale writes its numbers over its points or slices, in the modern layout's small labels
  const overPlot = config.chart_type === 'radar' || config.chart_type === 'polarArea';
  const show = overPlot && config.layout === 'modern' ? { show: false } : {};
  if (config.apex_config?.yaxis?.decimalsInFloat !== undefined) return { ...show, decimalsInFloat: DEFAULT_FLOAT_PRECISION };
  // ApexCharts keeps a polar area's ticks, 0 to a whole number, to itself: no step to read the decimals from
  const polar = (value: number) => myFormatNumber(value, getHass()?.locale, Number.isInteger(value) ? 0 : 1);
  return {
    ...show,
    ...(config.chart_type === 'xy' ? { title: axisTitle(xyTitles(config, getHass())[1]) } : {}),
    decimalsInFloat: DEFAULT_FLOAT_PRECISION,
    labels: {
      ...(titled(config) ? BESIDE_TITLE : {}),
      formatter: config.chart_type === 'polarArea' ? polar : autoDecimalsFormatter(0, () => getHass()?.locale),
    },
  };
}

function getDateTimeFormatter(hours12: boolean | undefined): unknown {
  return {
    year: 'yyyy',
    month: "MMM 'yy",
    day: 'dd MMM',
    hour: hours12 ? 'hh:mm tt' : 'HH:mm',
    minute: hours12 ? 'hh:mm:ss tt' : 'HH:mm:ss',
  };
}

function getXTooltipFormatter(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  withDate = validateInterval(config.graph_span, 'graph_span') >= HOUR_24 || !!config.span?.offset,
): ((val: number, opts?: { w: unknown; dataPointIndex: number; seriesIndex?: number }) => string) | undefined {
  if (config.apex_config?.tooltip?.x?.format) return undefined;
  if (config.chart_type === 'xy') {
    return (value, opts) => {
      const { name, text } = xValue(value, config, config.series_in_graph[opts?.seriesIndex ?? 0], getHass());
      return `${name}: ${text.replace(/<\/?strong>/g, '')}`;
    };
  }
  if (isCategoryChart(config.chart_type)) {
    // ApexCharts' own tooltip has the names of the axis, which some slots of a cycle don't have (see cycleAxis)
    const cycle = (hasSlotAxis(config.chart_type) || config.chart_type === 'heatmap') && config.series.some((serie) => serie.cycle);
    return cycle ? (val, opts) => (opts && slotName(opts.w, opts.dataPointIndex)) || String(val) : undefined;
  }
  const dateOptions = withDate ? DATE_OPTIONS : {};
  return function (val) {
    const hass = getHass();
    const hours12: Intl.DateTimeFormatOptions = is12Hour(config, hass) ? { hour12: true } : { hourCycle: 'h23' };
    return new Intl.DateTimeFormat(getLang(config, hass), {
      ...dateOptions,
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      ...hours12,
    }).format(val);
  };
}

// The name of a slot on the axis of a chart, from ApexCharts' `w`. With a line, it is not in the axis' categories: with the
// formatter of its labels, and in globals.categoryLabels, but as the axis shows it, where a cycle leaves names out
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function slotName(w: any, index: number): string {
  const { labels, categories } = w.config.xaxis ?? {};
  const names = [labels?.formatter?.categoryNames, w.globals.categoryLabels, categories, w.globals.labels];
  return String(names.find((list) => list?.[index] !== undefined)?.[index] ?? '');
}

// Time charts: a tooltip with every series at the hovered time (see time-tooltip.ts), formatted by the tooltip's
// formatters, apex_config's included. Not when apex_config sets its own tooltip, or the format of its time.
// `getPointerX`: the x of the pointer on the page, undefined when it's not known (then the hovered point's time)
// `modern_tooltip.enabled: true` shows it even when apex_config sets the format of its time, which it then doesn't follow
export function timeTooltipOn(config: ChartCardConfig): boolean {
  return (
    TIMESERIES_TYPES.includes(config.chart_type) &&
    !config.apex_config?.tooltip?.custom &&
    (config.modern_tooltip?.enabled ?? !config.apex_config?.tooltip?.x?.format)
  );
}

// Bar charts: the modern tooltip lists the series of the hovered slot, the way the time tooltip does (see
// categoryTooltip). Not when apex_config sets its own tooltip
export function categoryTooltipOn(config: ChartCardConfig): boolean {
  return isCategoryChart(config.chart_type) && !config.apex_config?.tooltip?.custom && (config.modern_tooltip?.enabled ?? true);
}

// An xy chart: the modern tooltip has both values of the point under the mouse, and its time
export function xyTooltipOn(config: ChartCardConfig): boolean {
  return config.chart_type === 'xy' && !config.apex_config?.tooltip?.custom && (config.modern_tooltip?.enabled ?? true);
}

// The card's own tooltip, of time, category or xy charts: the card styles it (see `time-tooltip` in styles.ts)
export function modernTooltipOn(config: ChartCardConfig): boolean {
  return timeTooltipOn(config) || categoryTooltipOn(config) || xyTooltipOn(config);
}

// `show.in_tooltip: false` leaves a series out of the tooltip, ApexCharts' and the time tooltip. Time and bar charts
// only: the other charts' tooltips list their series differently. undefined when every series is shown
function getTooltipEnabledOnSeries(config: ChartCardConfig): number[] | undefined {
  if (!TIMESERIES_TYPES.includes(config.chart_type) && !hasSlotAxis(config.chart_type) && config.chart_type !== 'xy') return undefined;
  const shown = config.series_in_graph.flatMap((serie, index) => (serie.show.in_tooltip === false ? [] : [index]));
  return shown.length === config.series_in_graph.length ? undefined : shown;
}

// `modern_tooltip.time_format`: the time in the tooltip's title, a moment format, or code (`[[[ ]]]` or `EVAL:`) giving a function of
// the time (a Date) and hass. undefined without it. The chart's times are already in the time zone it shows
export function tooltipTimeFormatter(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  card?: unknown,
): ((time: number) => string) | undefined {
  const format = config.modern_tooltip?.time_format;
  if (!format) return undefined;
  if (!isCode(format)) return (time) => moment(time).format(format);
  const hass = liveHass(getHass, { card, variables: config.variables }).hass;
  const fn = evalString(format, hass, 'time') as (time: Date, hass: HomeAssistant) => unknown;
  return (time) => String(fn(new Date(time), hass));
}

function getTimeTooltip(
  config: ChartCardConfig,
  getPointerX: (() => number | undefined) | undefined,
  getHass: () => HomeAssistant | undefined,
  card: unknown,
) {
  if (!getPointerX || !timeTooltipOn(config)) return undefined;
  const timeFormatter = tooltipTimeFormatter(config, getHass, card);
  const custom = tooltipCustom(config, getHass, card);
  const compared = comparedSeries(config, getHass);
  // ApexCharts' `w`, not typed by it
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ({ w, seriesIndex, dataPointIndex }: { w: any; seriesIndex: number; dataPointIndex: number }) => {
    const pointerX = getPointerX();
    const time =
      (pointerX !== undefined ? pointerTime(w, pointerX) : undefined) ??
      w.seriesData.seriesX[seriesIndex]?.[dataPointIndex];
    const tooltip = w.config.tooltip;
    // The card's own time format shows the day when the chart covers more than one day
    const ownFormatter =
      !config.apex_config?.tooltip?.x?.formatter &&
      getXTooltipFormatter(config, getHass, spansDays(w.globals.minX, w.globals.maxX));
    const formatX =
      timeFormatter ||
      ownFormatter ||
      tooltip.x?.formatter ||
      ((value: number) => new Date(value).toLocaleString());
    return timeTooltip(w, time, formatX, tooltipFormatY(w), custom, compared);
  };
}

// The parts of a value of the series `i` at point `j` the tooltip shows, from the tooltip's formatters
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tooltipFormatY(w: any): (value: number, i: number, j: number) => string[] {
  const tooltip = w.config.tooltip;
  return (value, i, j) => {
    const formatter = Array.isArray(tooltip.y) ? tooltip.y[i]?.formatter : tooltip.y?.formatter;
    const text = formatter ? formatter(value, { seriesIndex: i, dataPointIndex: j, w }) : value;
    return Array.isArray(text) ? text : [String(text)];
  };
}

// Series `compare`: the copies under their series, by their index in the chart. `slotSerie`: in a category chart, the
// series of each slot, whose entity's unit the change is in
function comparedSeries(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  slotSerie?: SlotSerie,
): (ComparedSeries | undefined)[] {
  return config.series_in_graph.map((serie) => {
    if (serie.compare_of === undefined) return undefined;
    const of = config.series_in_graph.findIndex((s) => s.index === serie.compare_of);
    if (of < 0 || !serie.offset) return undefined;
    // The change of its series' value against it (show.tooltip_compare), coloured like the header's
    const base = config.series_in_graph[of];
    const colored = base.show.header_stats_color;
    const func = tooltipCompareFunc(base.show.tooltip_compare);
    // Of a line, or the one around an area or a band, if it has one
    const lined = [undefined, 'line', 'area', 'rangeArea'].includes(serie.type) && serie.stroke_width;
    const dash = lined ? serie.stroke_dash : undefined;
    return {
      of,
      label: formatOffset(serie.offset, getLang(config, getHass())),
      color: haColor(serie.color ?? ''),
      dash,
      width: serie.stroke_width,
      // The line around an area or a band isn't faded: the opacity is their fill's
      opacity: serie.type !== 'line' && dash !== undefined ? undefined : serie.opacity,
      change: (own: number, compared: number, dataPointIndex?: number) => {
        const hass = getHass();
        const slot = (dataPointIndex !== undefined && slotSerie?.(of, dataPointIndex)) || base;
        return tooltipChange(func, own, compared, {
          invert: !!slot.invert,
          format: (value) => String(myFormatNumber(value, hass?.locale, slot.float_precision)),
          unit: computeUom(0, [slot], undefined, hass?.states[slot.entity]),
          colored,
        });
      },
    };
  });
}

// Bar charts: the series of the hovered slot (see categoryTooltip), under its label
function getCategoryTooltip(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  card: unknown,
  graphs: (GraphEntry | undefined)[] | undefined,
  slotSerie?: SlotSerie,
) {
  if (!categoryTooltipOn(config)) return undefined;
  const custom = tooltipCustom(config, getHass, card);
  if (isOneRow(config.chart_type)) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ({ w, seriesIndex, dataPointIndex }: { w: any; seriesIndex: number; dataPointIndex: number }) => {
      // Once its series loaded: the slots a data_generator names are only known then
      const drawn = config.series_in_graph;
      const name = oneRowName(drawn, seriesNames(drawn, getHass()), graphs);
      // A polar area's slice is ApexCharts' series, a funnel's stage the point of its one series
      const polar = config.chart_type === 'polarArea';
      const j = polar ? seriesIndex : dataPointIndex;
      const value = polar ? w.seriesData.series[j] : w.seriesData.series[0]?.[j];
      const label = String(w.globals.labels?.[j] ?? w.config.xaxis?.categories?.[j] ?? '');
      const formatY = tooltipFormatY(w);
      return slotTooltip({ value, color: String(w.globals.colors[j]), name }, j, label, (y) => formatY(y, 0, j), custom);
    };
  }
  if (config.chart_type === 'treemap') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ({ w, seriesIndex, dataPointIndex }: { w: any; seriesIndex: number; dataPointIndex: number }) => {
      // A tile: a point of its group's series, in its own colour or its group's
      const tile = w.config.series[seriesIndex]?.data?.[dataPointIndex];
      const color = String(tile?.fillColor ?? w.globals.colors[seriesIndex]);
      const slot = { value: w.seriesData.series[seriesIndex]?.[dataPointIndex], color, name: w.globals.seriesNames[seriesIndex] ?? '' };
      const formatY = tooltipFormatY(w);
      return slotTooltip(slot, dataPointIndex, String(tile?.x ?? ''), (y) => formatY(y, seriesIndex, dataPointIndex), custom);
    };
  }
  if (config.chart_type === 'heatmap') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ({ w, seriesIndex, dataPointIndex }: { w: any; seriesIndex: number; dataPointIndex: number }) => {
      const value = w.seriesData.series[seriesIndex]?.[dataPointIndex];
      const color = cellColor(w.config.plotOptions?.heatmap?.colorScale?.ranges ?? [], value) ?? '';
      const row = String(w.globals.seriesNames[seriesIndex] ?? '');
      const column = slotName(w, dataPointIndex);
      const serie = slotSerie?.(seriesIndex, dataPointIndex);
      // A series is a row, named beside the value; one of several rows is named there, and its row with the column
      const split = !!serie && (!!serie.rows || !!graphs?.[serie.index]?.grid);
      const name = split ? seriesNames([serie], getHass())[0] : row;
      const formatY = tooltipFormatY(w);
      return slotTooltip({ value, color, name }, dataPointIndex, split ? `${row} · ${column}` : column, (y) => formatY(y, seriesIndex, dataPointIndex), custom);
    };
  }
  const compared = comparedSeries(config, getHass, slotSerie);
  // ApexCharts' `w`, not typed by it
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ({ w, dataPointIndex }: { w: any; dataPointIndex: number }) => {
    return categoryTooltip(w, dataPointIndex, slotName(w, dataPointIndex), tooltipFormatY(w), custom, compared);
  };
}

// The series an xy chart draws the points of `serie` against, undefined for the pairs of a data_generator
const xSerieOf = (config: ChartCardConfig, serie: ChartCardSeriesConfig | undefined) => config.series.find((x) => serie && x.x_of === serie.index);

const axisTitle = (text: string | undefined) => ({ text, style: { color: 'var(--secondary-text-color)', fontSize: '11px', fontWeight: 400 } });

// Beside labels shorter than that (On, Off), ApexCharts draws the title over the card's edge
const BESIDE_TITLE = { minWidth: 24 };

const titled = (config: ChartCardConfig) => config.chart_type === 'xy' && config.layout !== 'minimal';

// The series of the card's config that an xy chart draws
const ownXYSeries = (config: ChartCardConfig) => config.series_in_graph.filter((serie) => serie.compare_of === undefined && serie.trend_of === undefined);

// The title of an axis of an xy chart, along which the values of `series` are: the name and the unit of its only one, or
// the unit that several share
function titleOf(series: ChartCardSeriesConfig[], hass: HomeAssistant | undefined): string | undefined {
  const texts = series.map((serie) => {
    const entity = hass?.states[serie.entity];
    return { name: computeName(0, [serie], hass, entity), unit: serie.show.unit === false ? '' : computeUom(0, [serie], undefined, entity).trim() };
  });
  const [units, names] = [new Set(texts.map(({ unit }) => unit)), new Set(texts.map(({ name }) => name))];
  if (!texts.length || units.size > 1) return undefined;
  const [{ name, unit }] = texts;
  if (names.size > 1) return unit || undefined;
  return unit ? `${name} (${unit})` : name;
}

function xyTitles(config: ChartCardConfig, hass: HomeAssistant | undefined): (string | undefined)[] {
  if (!titled(config)) return [undefined, undefined];
  const own = ownXYSeries(config);
  return [own.flatMap((serie) => xSerieOf(config, serie) ?? []), own].map((series) => titleOf(series, hass));
}

/** The card's `yaxis` of an xy chart, each with the title of its series, unless its apex_config has another */
export function withXYTitles(yaxes: ApexCharts.ApexYAxis[], axes: ChartCardYAxis[], config: ChartCardConfig, hass: HomeAssistant | undefined): ApexCharts.ApexYAxis[] {
  if (!titled(config)) return yaxes;
  const own = ownXYSeries(config);
  return yaxes.map((yaxis, index) => {
    const title = axisTitle(titleOf(axisSeries(config, axes[index]).filter((serie) => own.includes(serie)), hass));
    return { ...yaxis, title: mergeDeep(title, yaxis.title ?? {}), labels: { ...BESIDE_TITLE, ...yaxis.labels } } as ApexCharts.ApexYAxis;
  });
}

// The x of a point as the tooltip shows it: named after its entity, with its unit. For pairs without one, that of the
// series next to them if they share it, else the title of the axis in apex_config
function xValue(value: number, config: ChartCardConfig, serie: ChartCardSeriesConfig | undefined, hass: HomeAssistant | undefined): { name: string; text: string } {
  const xs = ownXYSeries(config).flatMap((other) => xSerieOf(config, other) ?? []);
  const shared = new Set(xs.map((x) => titleOf([x], hass))).size === 1 ? xs[0] : undefined;
  const x = xSerieOf(config, serie) ?? shared;
  if (x) return { name: computeName(0, [x], hass, hass?.states[x.entity]), text: formatValue(value, x, hass) };
  return { name: String(config.apex_config?.xaxis?.title?.text ?? 'x'), text: `<strong>${myFormatNumber(value, hass?.locale, serie?.float_precision)}</strong>` };
}

// The points of an xy chart. Those of its lines don't show: ApexCharts only shows its tooltip on a point. The opacity of
// the series is its fill's, which ApexCharts multiplies this one by
function xyMarkers(config: ChartCardConfig): ApexCharts.ApexMarkers {
  const series = config.series_in_graph;
  const own = <T>(of: (serie: ChartCardSeriesConfig) => T) => series.map(of);
  return {
    size: own((serie) => (serie.trend_of !== undefined ? 0 : 4)),
    fillOpacity: own((serie) => (serie.type === 'scatter' ? 1 : 0)),
    strokeWidth: 0,
  } as ApexCharts.ApexMarkers;
}

function getXYTooltip(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  card: unknown,
  pointTime?: (seriesIndex: number, dataPointIndex: number) => number | undefined,
) {
  if (!xyTooltipOn(config)) return undefined;
  const custom = tooltipCustom(config, getHass, card);
  // ApexCharts' `w`, not typed by it
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ({ w, seriesIndex, dataPointIndex }: { w: any; seriesIndex: number; dataPointIndex: number }) => {
    const hass = getHass();
    const serie = config.series_in_graph[seriesIndex];
    const value = w.seriesData.seriesX[seriesIndex]?.[dataPointIndex];
    const x = xValue(value, config, serie, hass);
    const time = pointTime?.(seriesIndex, dataPointIndex);
    const when = time === undefined ? undefined : new Date(time);
    return xyTooltip(w, seriesIndex, dataPointIndex, { ...x, value }, tooltipFormatY(w), when, when && pointDate(when, serie, config, hass), custom);
  };
}

// The hour, the day or the month a point of an xy chart is of
function pointDate(time: Date, serie: ChartCardSeriesConfig, config: ChartCardConfig, hass: HomeAssistant | undefined): string {
  const slot = serie.point_slot;
  const hours: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: 'numeric', ...(is12Hour(config, hass) ? { hour12: true } : { hourCycle: 'h23' }) };
  const { year, month, day } = DATE_OPTIONS;
  const options = slot === 'month' ? { year, month } : slot === 'day' ? { year, month, day } : { year, month, day, ...hours };
  return new Intl.DateTimeFormat(getLang(config, hass), options).format(time);
}

// `modern_tooltip.custom`: code (`[[[ ]]]` or `EVAL:`) giving a function of the series at the hovered time and hass, which returns
// the tooltip's HTML. undefined without it
function tooltipCustom(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  card: unknown,
): ((context: TooltipContext) => unknown) | undefined {
  const code = config.modern_tooltip?.custom;
  if (!code) return undefined;
  const hass = liveHass(getHass, { card, variables: config.variables }).hass;
  // Named only on the charts that have them: code can have variables of its own with these names on the others
  const more = isCategoryChart(config.chart_type) ? 'category, ' : config.chart_type === 'xy' ? 'x, ' : '';
  const fn = evalString(code, hass, `{ time, ${more}title, rows, points, w }`) as (
    context: TooltipContext & { hass: HomeAssistant },
  ) => unknown;
  return (context) => fn({ ...context, hass });
}

const DATE_OPTIONS: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' };

// A value in the tooltip or the legend, with the unit where the series shows it
function valueHtml(value: unknown, uom: string, unit: ChartCardSeriesConfig['show']['unit']): string {
  if (unit === 'before_value') return `<strong>${uom} ${value}</strong>`;
  if (unit === true) return `<strong>${value} ${uom}</strong>`;
  return `<strong>${value}</strong>`;
}

// A series' value as the tooltip and the legend show it, in bold
function formatValue(
  value: number,
  serie: ChartCardSeriesConfig,
  hass: HomeAssistant | undefined,
  uom = computeUom(0, [serie], undefined, hass?.states[serie.entity]),
  graphs?: (GraphEntry | undefined)[],
): string {
  const own = serie.invert && value ? -value : value;
  return formatState(own, serie, hass, uom, valueLabel(own, serie, graphs?.[serie.index]?.hasStates, hass));
}

// Same as `formatValue`, for a value that doesn't come from the chart, so was never inverted
function formatState(
  value: number,
  serie: ChartCardSeriesConfig,
  hass: HomeAssistant | undefined,
  uom: string,
  label: string | undefined,
): string {
  // A state, without the unit (#1386)
  if (label !== undefined) return `<strong>${label}</strong>`;
  if (serie.show.as_duration) return `<strong>${prettyPrintTime(value, serie.show.as_duration)}</strong>`;
  return valueHtml(myFormatNumber(value, hass?.locale, serie.float_precision), uom, serie.show.unit);
}

// A radialBar draws a percentage, which isn't one of the numbers a state_map names
function drawnSerie(config: ChartCardConfig, index: number, graphs: (GraphEntry | undefined)[] | undefined): ChartCardSeriesConfig {
  const serie = config.series_in_graph[index];
  return config.chart_type === 'radialBar' && !graphs?.[serie.index]?.hasStates ? { ...serie, state_map: undefined } : serie;
}

function getYTooltipFormatter(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  graphs: (GraphEntry | undefined)[] | undefined,
  slotSerie?: SlotSerie,
) {
  return function (value: number | null | undefined, opts: CandleTooltipOptions) {
    // An empty bucket, such as the ones that fill the rest of a column chart (#1130): no value to show
    if (value === null || value === undefined) return [''];
    // An entry has its own unit, invert and states. A chart of one row has one row of slots: ApexCharts' own tooltip
    // gives a polar area's slice as its series too
    const row = isOneRow(config.chart_type) ? 0 : opts.seriesIndex;
    const serie = slotSerie?.(row, opts.dataPointIndex) ?? drawnSerie(config, opts.seriesIndex, graphs);
    if (serie.type === 'candlestick') return [candleTooltip(serie, getHass(), getLang(config, getHass()), opts)];
    return [formatValue(value, serie, getHass(), undefined, graphs)];
  };
}

// What ApexCharts gives the tooltip formatter of a candlestick series: the drawn values of every candle
interface CandleTooltipOptions {
  seriesIndex: number;
  dataPointIndex: number;
  w?: { candleData: Record<'seriesCandleO' | 'seriesCandleH' | 'seriesCandleL' | 'seriesCandleC', number[][]> };
}

// The open, high, low and close of a candle. The card draws candles in a line chart, where ApexCharts' own
// candlestick tooltip doesn't run: its formatter only gets the close.
function candleTooltip(
  serie: ChartCardSeriesConfig,
  hass: HomeAssistant | undefined,
  lang: string,
  opts: CandleTooltipOptions,
): string {
  const data = opts.w?.candleData;
  const at = (values?: number[][]) => values?.[opts.seriesIndex]?.[opts.dataPointIndex];
  // An inverted candle is drawn [-o, -l, -h, -c]: its drawn low is its high
  const [high, low] = serie.invert ? [data?.seriesCandleL, data?.seriesCandleH] : [data?.seriesCandleH, data?.seriesCandleL];
  const values: [string, number | undefined][] = [
    [localize(lang, 'candle.open'), at(data?.seriesCandleO)],
    [localize(lang, 'candle.high'), at(high)],
    [localize(lang, 'candle.low'), at(low)],
    [localize(lang, 'candle.close'), at(data?.seriesCandleC)],
  ];
  // One row per value (see .candle-tooltip in styles.ts): on one line, the tooltip overflows the chart
  const rows = values
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([label, value]) => `<span>${label}</span>${formatValue(value as number, serie, hass)}`);
  // The change from the open to the close, like header_stats' diff_pct, of the real values (not the drawn ones)
  const [open, close] = [values[0][1], values[3][1]];
  const sign = serie.invert ? -1 : 1;
  const change = typeof open === 'number' && typeof close === 'number' ? changePct(sign * open, sign * close) : null;
  if (change !== null) {
    rows.push(`<span>${localize(lang, 'candle.change')}</span><strong>${change > 0 ? '+' : ''}${myFormatNumber(change, hass?.locale, serie.float_precision)}%</strong>`);
  }
  return `<span class="candle-tooltip">${rows.join('')}</span>`;
}

function getDataLabelsEnabled(config: ChartCardConfig): boolean {
  const ownLabels = TIMESERIES_TYPES.includes(config.chart_type) || hasSlotAxis(config.chart_type) || ['heatmap', 'xy'].includes(config.chart_type ?? '');
  return !ownLabels || config.series_in_graph.some((serie) => serie.show.datalabels);
}

// The options ApexCharts gives the formatters, the parts the card reads
interface FormatterOptions {
  seriesIndex: number;
  dataPointIndex: number;
  w: { globals: { series: (number | number[])[]; seriesX?: number[][]; stackedSeriesTotals: number[] } };
}

function getDataLabelsFormatter(
  config: ChartCardConfig,
  graphs: (GraphEntry | undefined)[] | undefined,
  getHass: () => HomeAssistant | undefined,
  slotSerie?: SlotSerie,
) {
  if (isOneRow(config.chart_type)) {
    return function (value: number, opts: FormatterOptions & { w: { globals: { labels?: string[] } } }) {
      // A polar area's slice is ApexCharts' series, given its share; a funnel's stage the point of its one series
      const polar = config.chart_type === 'polarArea';
      const slot = polar ? opts.seriesIndex : opts.dataPointIndex;
      const serie = slotSerie?.(0, slot);
      if (!serie || serie.show.datalabels === false) return '';
      const drawn = polar && serie.show.datalabels !== 'percent' ? (opts.w.globals.series[slot] as number) : value;
      const shown = serie.invert && drawn ? -drawn : drawn;
      // Without a value, a slice is drawn as 0
      const graph = graphs?.[serie.index];
      const own = graph?.slots ? graph.slots.find(([name]) => name === opts.w.globals.labels?.[slot])?.[1] : graph?.lastState;
      const text = graph && own == null ? NO_VALUE : myFormatNumber(shown, getHass()?.locale, serie.float_precision);
      return polar ? text : `${opts.w.globals.labels?.[slot] ?? ''}: ${text}`;
    };
  }
  if (config.chart_type === 'treemap') {
    // ApexCharts gives a tile's name, and its value in the options
    return function (label: string, opts: { value: number; seriesIndex: number; dataPointIndex: number }) {
      const serie = slotSerie?.(opts.seriesIndex, opts.dataPointIndex);
      if (!serie || serie.show.datalabels === false) return label;
      const shown = serie.invert && opts.value ? -opts.value : opts.value;
      return [label, myFormatNumber(shown, getHass()?.locale, serie.float_precision)];
    };
  }
  if (config.chart_type === 'pie' || config.chart_type === 'donut') {
    return function (value: number, opts: FormatterOptions) {
      const serie = config.series_in_graph[opts.seriesIndex];
      if (serie.show.datalabels === false) return '';
      // The percentage ApexCharts computed, or the series' value
      const shown = serie.show.datalabels === 'percent' ? value : graphs?.[serie.index]?.lastState;
      return myFormatNumber(shown, getHass()?.locale, serie.float_precision);
    };
  }
  return function (value: number | null, opts: FormatterOptions) {
    // A heatmap's rows aren't the card's series: an empty cell has none
    const cell = config.chart_type === 'heatmap' ? slotSerie?.(opts.seriesIndex, opts.dataPointIndex) : undefined;
    if (config.chart_type === 'heatmap' && (value === null || !cell?.show.datalabels)) return '';
    const drawn = cell ?? config.series_in_graph[opts.seriesIndex];
    // An entry has its own invert and states; the series' labels show or not
    const serie = { ...(slotSerie?.(opts.seriesIndex, opts.dataPointIndex) ?? drawn), show: drawn.show };
    const locale = getHass()?.locale;
    if (serie.show.datalabels === 'total') {
      return myFormatNumber(opts.w.globals.stackedSeriesTotals[opts.dataPointIndex], locale, serie.float_precision);
    }
    if (value === null) return;
    const shown = serie.invert && value ? -value : value;
    return valueLabel(shown, serie, graphs?.[serie.index]?.hasStates, getHass()) ?? myFormatNumber(shown, locale, serie.float_precision);
  };
}

function getPlotOptions_radialBar(config: ChartCardConfig, getHass: () => HomeAssistant | undefined) {
  if (config.chart_type === 'radialBar') {
    return {
      track: {
        background: 'rgba(128, 128, 128, 0.2)',
      },
      dataLabels: {
        value: {
          formatter: function (value: string, opts?: { config?: { series?: number[] } }) {
            const index = opts?.config?.series?.findIndex((x) => parseFloat(value) === x);
            if (index !== undefined && index !== -1) {
              return myFormatNumber(value, getHass()?.locale, config.series_in_graph[index].float_precision) + '%';
            }
            return value;
          },
        },
      },
    };
  } else {
    return {};
  }
}

// A radar's series drawn with points: not its previous periods, nor one with `show.points: false`
const radarPointed = (serie: ChartCardSeriesConfig) => serie.compare_of === undefined && serie.show.points !== false;
// A series of a bar chart drawn as points: a scatter, a line or an area of a single value, which has no line to draw
const pointed = (serie: ChartCardSeriesConfig, graphs?: (GraphEntry | undefined)[]) => {
  if (serie.type === 'scatter' || serie.type === 'column' || serie.entities) return serie.type === 'scatter';
  const slots = graphs?.[serie.index]?.slots;
  return slots ? slots.filter(([, value]) => value !== null).length < 2 : !serie.cycle;
};

// The size of the points of each series of a bar chart, once its generators have run (`graphs`) by the slots they name
export function barPoints(config: ChartCardConfig, graphs?: (GraphEntry | undefined)[]): number[] {
  return config.series_in_graph.map((serie) => (pointed(serie, graphs) && serie.show.points !== false ? 6 : 0));
}

// A radar's or a polar area's lines, as the modern layout's grid
const MODERN_LINES = 'var(--divider-color)';

// A radar filling its plot (see radarFitOf), unless apex_config sets its size: ApexCharts' own is NaN with several
// series, one stroke width each. Its rings and spokes in the modern layout's grid colour
function getPlotOptions_radar(config: ChartCardConfig) {
  const own = config.apex_config?.plotOptions?.radar;
  return {
    ...(own?.size !== undefined ? {} : { fit: radarFitOf }),
    ...(config.layout === 'modern' ? { polygons: { strokeColors: MODERN_LINES, connectorColors: MODERN_LINES } } : {}),
  };
}

/** A value at the end of a heatmap's scale, with the unit of its first series, or its first entry */
export function scaleLabel(value: number, config: ChartCardConfig, hass: HomeAssistant | undefined): string {
  const [first] = config.series_in_graph;
  const serie = config.series.find((entry) => first && entry.entry_of === first.index) ?? first;
  if (serie?.show.as_duration) return prettyPrintTime(value, serie.show.as_duration);
  const text = myFormatNumber(value, hass?.locale, serie?.float_precision);
  const uom = serie?.show.unit === false ? '' : computeUom(0, [serie], undefined, hass?.states[serie?.entity]);
  return (serie?.show.unit === 'before_value' ? `${uom} ${text}` : `${text} ${uom}`).trim();
}

// A heatmap's cells have the colours of the ranges the card gives on each update, and its scale shows them, with the unit
// of its series
function getPlotOptions_heatmap(config: ChartCardConfig, getHass: () => HomeAssistant | undefined) {
  const formatter = (value: number) => scaleLabel(value, config, getHass());
  return {
    enableShades: false,
    colorScale: { gradientLegend: { enabled: true, width: 120, thickness: 8, align: 'end', showLabels: true, showHoverValue: false, formatter } },
  };
}

function getLegendFormatter(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  graphs: (GraphEntry | undefined)[] | undefined,
  getLegendState?: (index: number) => number | null | undefined,
  slotSerie?: SlotSerie,
) {
  // ApexCharts' own legend of a heatmap lists ranges of colours, not the card's series
  if (config.chart_type === 'heatmap') return (label: string) => label;
  // A chart of one row of values lists its slots: a polar area's slices (ApexCharts' series), a funnel's stages
  if (isOneRow(config.chart_type)) {
    return function (label: string, opts: FormatterOptions) {
      const slot = opts.seriesIndex;
      const serie = slotSerie?.(0, slot);
      if (!serie) return [label];
      if (!config.series[serie.entry_of ?? serie.index].show.in_legend) return [];
      if (!serie.show.legend_value) return [label];
      const series = opts.w.globals.series;
      const value = config.chart_type === 'polarArea' ? series[slot] : (series[0] as number[] | undefined)?.[slot];
      const hass = getHass();
      const entity = hass?.states[serie.entity];
      const uom = computeUom(0, [serie], undefined, entity);
      return [
        label + ':',
        typeof value === 'number' ? formatValue(value, serie, hass, uom, graphs) : valueHtml(NO_VALUE, uom, serie.show.unit),
      ];
    };
  }
  return function (_: string, opts: FormatterOptions) {
    const hass = getHass();
    const serie = config.series_in_graph[opts.seriesIndex];
    if (!serie.show.in_legend) return [];
    const entity = hass?.states[serie.entity];
    const name = computeName(opts.seriesIndex, config.series_in_graph, hass, entity);
    const source = serie.show.legend_value;
    // A series of several slots has no value of its own
    if (!source || hasSlots(serie, graphs)) return [name];
    // `raw`, `before_now` and `after_now` show the series' own value, the way `in_header` does. So does `true`
    // for a rangeArea series, whose chart data is only its band, or a column series (see `legendStates`).
    const state = getLegendState?.(serie.index);
    if (state !== undefined) {
      const uom = computeUom(0, [serie], undefined, entity);
      const label =
        source === 'raw' ? rawLabel(entity, serie, hass) : valueLabel(state, serie, graphs?.[serie.index]?.hasStates, hass);
      return [name + ':', state === null ? valueHtml(NO_VALUE, uom, serie.show.unit) : formatState(state, serie, hass, uom, label)];
    }
    const series = opts.w.globals.series[opts.seriesIndex];
    const value = Array.isArray(series) ? series[series.length - 1] : series;
    const uom = config.chart_type === 'radialBar' ? '%' : computeUom(0, [serie], undefined, entity);
    return [
      name + ':',
      value === undefined || value === null
        ? valueHtml(NO_VALUE, uom, serie.show.unit)
        : formatValue(value, drawnSerie(config, opts.seriesIndex, graphs), hass, uom, graphs),
    ];
  };
}

function getLegendMarkers(config: ChartCardConfig) {
  // One per slot
  if (isOneRow(config.chart_type) || config.chart_type === 'heatmap') return { size: DEFAULT_LEGEND_MARKER_WIDTH };
  return { size: config.series_in_graph.map((serie) => (serie.show.in_legend ? DEFAULT_LEGEND_MARKER_WIDTH : 0)) };
}

function getStrokeCurve(config: ChartCardConfig, brush: boolean) {
  const series = brush ? config.series_in_brush : config.series_in_graph;
  // The slots of a bar chart have nothing between them to curve through
  return series.map((serie) => serie.curve || (config.chart_type === 'bar' ? 'straight' : 'monotoneCubic'));
}

function getDataLabels_enabledOnSeries(config: ChartCardConfig) {
  // One row's slots are the points of one series, a treemap's series its groups: every one is labelled, the formatter
  // leaves out the slots without
  if (isOneRow(config.chart_type) || config.chart_type === 'treemap' || config.chart_type === 'heatmap') return undefined;
  return config.series_in_graph.flatMap((serie, index) => (serie.show.datalabels ? [index] : []));
}

function getStrokeWidth(config: ChartCardConfig, brush: boolean) {
  if (config.chart_type === 'radar') return config.series_in_graph.map((serie) => serie.stroke_width ?? RADAR_STROKE_WIDTH);
  // A funnel's stages, like columns
  if (config.chart_type === 'funnel') return config.apex_config?.stroke?.width ?? 0;
  // The gaps between a heatmap's cells
  if (config.chart_type === 'heatmap') return config.apex_config?.stroke?.width ?? 2;
  if (config.chart_type !== undefined && !['line', 'bar', 'xy'].includes(config.chart_type))
    return config.apex_config?.stroke?.width === undefined ? 3 : config.apex_config?.stroke?.width;
  const series = brush ? config.series_in_brush : config.series_in_graph;
  return series.map((serie) =>
    serie.stroke_width !== undefined
      ? serie.stroke_width
      : [undefined, 'line', 'area'].includes(serie.type)
        ? defaultLineWidth(config.layout)
        : serie.type === 'candlestick'
          ? 1 // the wick of the candles
          : 0,
  );
}

function getStrokeDash(config: ChartCardConfig, brush: boolean) {
  const series = brush ? config.series_in_brush : config.series_in_graph;
  return series.map((serie) => serie.stroke_dash);
}

function getFillType(config: ChartCardConfig, brush: boolean) {
  const modern = config.layout === 'modern';
  // An array of fill types replaces apex_config's: only when a series needs its own
  if (!modern && !config.series.some((serie) => serie.color_threshold?.length)) {
    return brush ? config.brush?.apex_config?.fill?.type || 'solid' : config.apex_config?.fill?.type || 'solid';
  } else {
    const series = brush ? config.series_in_brush : config.series_in_graph;
    return series.map((serie) => {
      // The modern layout fades areas out, see `getFillGradient`
      if (modern && fadesOut(serie)) return 'gradient';
      if (
        !(config.chart_type && PLAIN_COLOR_TYPES.includes(config.chart_type)) &&
        serie.type !== 'column' &&
        serie.type !== 'candlestick' &&
        serie.color_threshold &&
        serie.color_threshold.length > 0
      ) {
        return 'gradient';
      }
      return 'solid';
    });
  }
}

// With `layout: modern`, areas fade out from their opacity at the top to nothing at the bottom, in their own color.
// Once there is data, the card makes them end at zero instead: see `seriesGradientStops`.
function getFillGradient(config: ChartCardConfig, brush: boolean): { gradient?: ApexCharts.ApexFill['gradient'] } {
  const series = brush ? config.series_in_brush : config.series_in_graph;
  if (config.layout !== 'modern') {
    if (!series.some((serie) => serie.compare_of !== undefined)) return {};
    // `fill.type: gradient` in apex_config: ApexCharts' gradients don't follow the opacity, the compared periods would not fade
    const opacity = series.map((serie) => (serie.compare_of === undefined ? 1 : (serie.opacity ?? 1)));
    return { gradient: { opacityFrom: opacity, opacityTo: opacity } };
  }
  return {
    gradient: {
      type: 'vertical',
      shadeIntensity: 0,
      opacityFrom: series.map((serie) =>
        serie.opacity !== undefined ? serie.opacity : serie.type === 'area' ? MODERN_AREA_OPACITY : 1,
      ),
      opacityTo: 0,
      stops: [0, 100],
    },
  };
}

// Returns a copy of an `apex_config` with its code (`[[[ ]]]` or `EVAL:`) replaced by its result. The card calls it
// each time it builds the chart (see runApexConfig): the results of the code (functions, or any object the code returns) are
// taken as they are and never walked into.
// The code can use `hass`: the one given, see `liveHass`.
// A `null` value (in YAML, a key with nothing under it) counts as not set: it would otherwise replace the
// card's or ApexCharts' defaults and break the chart. `EVAL:null` still sets `null`. In arrays, `null` is
// kept, so that the other values keep their position.
// The copy is typed like the original: code is how functions get into the options that ApexCharts types as such.
export function evalApexConfig<T>(apexConfig: T, hass: HomeAssistant = liveHass(() => undefined).hass): T {
  return evalApexValue(apexConfig, hass) as T;
}

function evalApexValue(apexConfig: unknown, hass: HomeAssistant): unknown {
  if (typeof apexConfig === 'string') return evalString(apexConfig, hass);
  if (Array.isArray(apexConfig)) return apexConfig.map((value) => evalApexValue(value, hass));
  if (apexConfig === null || typeof apexConfig !== 'object') return apexConfig;
  const result: Record<string, unknown> = {};
  Object.entries(apexConfig).forEach(([key, value]) => {
    if (value !== null) result[key] = evalApexValue(value, hass);
  });
  return result;
}

// Runs the code of an `apex_config` with the card's hass of the moment (see evalApexConfig). `read`: the entities
// the code read while it ran, whose change needs it to run again; `tracked` also gets those its functions read
// later, whose change only needs the chart drawn again.
export function runApexConfig<T>(
  apexConfig: T,
  getHass: () => HomeAssistant | undefined,
  scope?: CodeScope,
): { value: T; read: Set<string>; tracked: TrackedHass } {
  const tracked = liveHass(getHass, scope);
  const value = evalApexConfig(apexConfig, tracked.hass);
  return { value, read: new Set(tracked.entities), tracked };
}
