import { ApexLocale, ApexOptions } from 'apexcharts';
import { HomeAssistant } from 'custom-card-helpers';
import {
  DEFAULT_AREA_OPACITY,
  DEFAULT_FLOAT_PRECISION,
  DEFAULT_LEGEND_MARKER_WIDTH,
  DEFAULT_SERIE_TYPE,
  HOUR_24,
  NO_VALUE,
  PLAIN_COLOR_TYPES,
  TIMESERIES_TYPES,
} from './const';
import { ChartCardConfig } from './types';
import {
  computeName,
  uniqueSeriesNames,
  computeUom,
  is12Hour,
  mergeDeep,
  myFormatNumber,
  prettyPrintTime,
  validateInterval,
} from './utils';
import { layoutMinimal } from './layouts/minimal';
import { getLocales, getDefaultLocale, resolveLocaleName } from './locales';
import GraphEntry from './graphEntry';
import { legendClusterGroupedSeries } from './yaxis';
import { evalString, liveHass } from './eval-hass';
import { TIMELINE_AXIS_HEIGHT, TIMELINE_ROW_HEIGHT, TimelinePoint, timelineTooltip } from './timeline';

// `getHass` returns the card's current `hass`: formatters run long after the chart is built,
// and must use today's names, units and number format, not those of when the chart was created.
export function getLayoutConfig(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  graphs: (GraphEntry | undefined)[] | undefined,
): ApexOptions {
  const hass = getHass();
  const locales = getLocales();
  const localeName = resolveLocaleName(config.locale) || resolveLocaleName(hass?.language) || 'en';
  if (config.chart_type === 'timeline') {
    return withLayoutAndApexConfig(config, getTimelineLayout(config, getHass, [locales[localeName] || getDefaultLocale()], localeName));
  }
  const def = {
    chart: {
      height: config.section_mode ? '100%' : undefined,
      locales: [locales[localeName] || getDefaultLocale()],
      defaultLocale: localeName,
      type: config.chart_type || DEFAULT_SERIE_TYPE,
      stacked: config?.stacked,
      // Stack line and area series too, not only columns (the ApexCharts default)
      stackOnlyBar: false,
      foreColor: 'var(--primary-text-color)',
      width: '100%',
      zoom: {
        enabled: false,
      },
      toolbar: {
        show: false,
      },
    },
    grid: {
      strokeDashArray: 3,
    },
    fill: {
      opacity: getFillOpacity(config, false),
      type: getFillType(config, false),
    },
    series: getSeries(config, hass, false),
    labels: getLabels(config, hass),
    xaxis: getXAxis(config, hass),
    yaxis: getYAxis(config),
    tooltip: {
      x: {
        formatter: getXTooltipFormatter(config, getHass),
      },
      y: {
        formatter: getYTooltipFormatter(config, getHass),
      },
    },
    dataLabels: {
      enabled: getDataLabelsEnabled(config),
      enabledOnSeries: getDataLabels_enabledOnSeries(config),
      formatter: getDataLabelsFormatter(config, graphs, getHass),
    },
    plotOptions: {
      radialBar: getPlotOptions_radialBar(config, getHass),
    },
    legend: {
      position: 'bottom',
      show: true,
      formatter: getLegendFormatter(config, getHass),
      markers: getLegendMarkers(config),
      clusterGroupedSeries: legendClusterGroupedSeries(config),
    },
    stroke: {
      curve: getStrokeCurve(config, false),
      lineCap: config.chart_type === 'radialBar' ? 'round' : 'butt',
      colors:
        config.chart_type === 'pie' || config.chart_type === 'donut' ? ['var(--card-background-color)'] : undefined,
      width: getStrokeWidth(config, false),
      dashArray: getStrokeDash(config, false),
    },
    markers: {
      showNullDataPoints: false,
    },
    noData: {
      text: 'Loading...',
    },
  };

  return withLayoutAndApexConfig(config, def as unknown as ApexOptions);
}

// The card's options, then the `layout`'s, then the user's `apex_config`.
function withLayoutAndApexConfig(config: ChartCardConfig, def: ApexOptions): ApexOptions {
  let conf = {};
  switch (config.layout) {
    case 'minimal':
      conf = layoutMinimal;
      break;

    default:
      break;
  }

  const defaultLocales = def.chart?.locales || [];
  const merged = mergeDeep(def, conf) as ApexOptions;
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
function getTimelineLayout(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
  locales: ApexLocale[],
  localeName: string,
): ApexOptions {
  const hass = getHass();
  const series = config.series_in_graph;
  const names = uniqueSeriesNames(
    series.map((serie, index) => computeName(index, series, undefined, hass?.states[serie.entity])),
  );
  const formatTime = getXTooltipFormatter({ ...config, apex_config: undefined }, getHass) as (val: number) => string;
  return {
    chart: {
      height: config.section_mode ? '100%' : Math.max(names.length, 1) * TIMELINE_ROW_HEIGHT + TIMELINE_AXIS_HEIGHT,
      locales,
      defaultLocale: localeName,
      type: 'rangeBar',
      foreColor: 'var(--primary-text-color)',
      width: '100%',
      zoom: { enabled: false },
      toolbar: { show: false },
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
    noData: { text: 'Loading...' },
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
  hass: HomeAssistant | undefined = undefined,
  id: string,
): ApexOptions {
  const locales = getLocales();
  const localeName = resolveLocaleName(config.locale) || resolveLocaleName(hass?.language) || 'en';
  const def = {
    chart: {
      locales: [locales[localeName] || getDefaultLocale()],
      defaultLocale: localeName,
      type: config.chart_type || DEFAULT_SERIE_TYPE,
      stacked: config?.stacked,
      // Stack line and area series too, not only columns (the ApexCharts default)
      stackOnlyBar: false,
      foreColor: 'var(--primary-text-color)',
      width: '100%',
      height: '120px',
      zoom: {
        enabled: false,
      },
      toolbar: {
        show: false,
      },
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
    },
    series: getSeries(config, hass, true),
    xaxis: getXAxis(config, hass),
    yaxis: {
      tickAmount: 2,
      decimalsInFloat: DEFAULT_FLOAT_PRECISION,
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
      dashArray: getStrokeDash(config, false),
    },
    markers: {
      showNullDataPoints: false,
    },
    noData: {
      text: 'Loading...',
    },
  };
  const defaultLocales = def.chart.locales;
  return config.brush?.apex_config
    ? keepDefaultLocale(mergeDeep(def, config.brush.apex_config) as ApexOptions, defaultLocales)
    : (def as ApexOptions);
}

function getFillOpacity(config: ChartCardConfig, brush: boolean): number[] {
  const series = brush ? config.series_in_brush : config.series_in_graph;
  return series.map((serie) => {
    return serie.opacity !== undefined ? serie.opacity : serie.type === 'area' ? DEFAULT_AREA_OPACITY : 1;
  });
}

function getSeries(config: ChartCardConfig, hass: HomeAssistant | undefined, brush: boolean) {
  const series = brush ? config.series_in_brush : config.series_in_graph;
  if (TIMESERIES_TYPES.includes(config.chart_type)) {
    const names = uniqueSeriesNames(
      series.map((serie, index) => computeName(index, series, undefined, hass?.states[serie.entity])),
    );
    return series.map((serie, index) => {
      return {
        name: names[index],
        group: config.stacked && serie.type === 'column' ? serie.stack_group : undefined,
        type: serie.type,
        // Hidden from the first render, not once the data is drawn
        hidden: !brush && !!config.experimental?.hidden_by_default && !!serie.show.hidden_by_default,
        data: [],
      };
    });
  } else {
    return [];
  }
}

function getLabels(config: ChartCardConfig, hass: HomeAssistant | undefined) {
  if (TIMESERIES_TYPES.includes(config.chart_type)) {
    return [];
  } else {
    return config.series_in_graph.map((serie, index) => {
      return computeName(index, config.series_in_graph, undefined, hass?.states[serie.entity]);
    });
  }
}

function getXAxis(config: ChartCardConfig, hass: HomeAssistant | undefined) {
  if (TIMESERIES_TYPES.includes(config.chart_type)) {
    const hours12 = is12Hour(config, hass);
    return {
      type: 'datetime',
      // range: getMilli(config.hours_to_show),
      labels: {
        datetimeUTC: false,
        datetimeFormatter: getDateTimeFormatter(hours12),
      },
    };
  } else {
    return {};
  }
}

function getYAxis(config: ChartCardConfig) {
  return Array.isArray(config.apex_config?.yaxis) || config.yaxis
    ? undefined
    : {
        decimalsInFloat: DEFAULT_FLOAT_PRECISION,
      };
}

function getDateTimeFormatter(hours12: boolean | undefined): unknown {
  if (!hours12) {
    return {
      year: 'yyyy',
      month: "MMM 'yy",
      day: 'dd MMM',
      hour: 'HH:mm',
      minute: 'HH:mm:ss',
    };
  } else {
    return {
      year: 'yyyy',
      month: "MMM 'yy",
      day: 'dd MMM',
      hour: 'hh:mm tt',
      minute: 'hh:mm:ss tt',
    };
  }
}

function getXTooltipFormatter(
  config: ChartCardConfig,
  getHass: () => HomeAssistant | undefined,
): ((val: number) => string) | undefined {
  if (config.apex_config?.tooltip?.x?.format) return undefined;
  const dateOptions =
    validateInterval(config.graph_span, 'graph_span') < HOUR_24 && !config.span?.offset ? {} : DATE_OPTIONS;
  return function (val) {
    const hass = getHass();
    const lang = config.locale || hass?.language || 'en';
    const hours12: Intl.DateTimeFormatOptions = is12Hour(config, hass) ? { hour12: true } : { hourCycle: 'h23' };
    return new Intl.DateTimeFormat(lang, {
      ...dateOptions,
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      ...hours12,
    }).format(val);
  };
}

const DATE_OPTIONS: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' };

function getYTooltipFormatter(config: ChartCardConfig, getHass: () => HomeAssistant | undefined) {
  return function (value, opts, conf = config) {
    // An empty bucket, such as the ones that fill the rest of a column chart (#1130): no value to show
    if (value === null || value === undefined) return [''];
    const hass = getHass();
    let lValue = value;
    if (conf.series_in_graph[opts.seriesIndex]?.invert && lValue) {
      lValue = -lValue;
    }
    if (!conf.series_in_graph[opts.seriesIndex]?.show.as_duration) {
      lValue = myFormatNumber(lValue, hass?.locale, conf.series_in_graph[opts.seriesIndex].float_precision);
    }
    const uom = computeUom(
      opts.seriesIndex,
      conf.series_in_graph,
      undefined,
      hass?.states[conf.series_in_graph[opts.seriesIndex].entity],
    );
    let tooltipValue = '';
    const asDuration = conf.series_in_graph[opts.seriesIndex]?.show.as_duration;
    if (asDuration) {
      tooltipValue = `<strong>${prettyPrintTime(lValue, asDuration)}</strong>`;
    } else if (conf.series_in_graph[opts.seriesIndex]?.show.unit === 'before_value') {
      tooltipValue = `<strong>${uom} ${lValue}</strong>`;
    } else if (conf.series_in_graph[opts.seriesIndex]?.show.unit === true) {
      tooltipValue = `<strong>${lValue} ${uom}</strong>`;
    } else {
      tooltipValue = `<strong>${lValue}</strong>`;
    }
    return [tooltipValue];
  };
}

function getDataLabelsEnabled(config: ChartCardConfig): boolean {
  return (
    !TIMESERIES_TYPES.includes(config.chart_type) ||
    config.series_in_graph.some((serie) => {
      return serie.show.datalabels;
    })
  );
}

function getDataLabelsFormatter(
  config: ChartCardConfig,
  graphs: (GraphEntry | undefined)[] | undefined,
  getHass: () => HomeAssistant | undefined,
) {
  if (config.chart_type === 'pie' || config.chart_type === 'donut') {
    return function (value, opts, lgraphs = graphs, conf = config) {
      const lHass = getHass();
      if (conf.series_in_graph[opts.seriesIndex].show.datalabels !== false) {
        if (conf.series_in_graph[opts.seriesIndex].show.datalabels === 'percent') {
          return myFormatNumber(value, lHass?.locale, conf.series_in_graph[opts.seriesIndex].float_precision);
        }
        return myFormatNumber(
          lgraphs?.[conf.series_in_graph[opts.seriesIndex].index]?.lastState,
          lHass?.locale,
          conf.series_in_graph[opts.seriesIndex].float_precision,
        );
      }
      return '';
    };
  }
  return function (value, opts, conf = config) {
    const lHass = getHass();
    if (conf.series_in_graph[opts.seriesIndex].show.datalabels === 'total') {
      return myFormatNumber(
        opts.w.globals.stackedSeriesTotals[opts.dataPointIndex],
        lHass?.locale,
        conf.series_in_graph[opts.seriesIndex].float_precision,
      );
    }
    if (value === null) return;
    let lValue = value;
    if (conf.series_in_graph[opts.seriesIndex]?.invert && lValue) {
      lValue = -lValue;
    }
    return myFormatNumber(lValue, lHass?.locale, conf.series_in_graph[opts.seriesIndex].float_precision);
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
          formatter: function (value, opts, conf = config) {
            const lHass = getHass();
            const index = opts?.config?.series?.findIndex((x) => {
              return parseFloat(value) === x;
            });
            if (index != -1) {
              return myFormatNumber(value, lHass?.locale, conf.series_in_graph[index].float_precision) + '%';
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

function getLegendFormatter(config: ChartCardConfig, getHass: () => HomeAssistant | undefined) {
  return function (_, opts, conf = config) {
    const hass2 = getHass();
    const name = computeName(
      opts.seriesIndex,
      conf.series_in_graph,
      undefined,
      hass2?.states[conf.series_in_graph[opts.seriesIndex].entity],
    );
    if (!conf.series_in_graph[opts.seriesIndex].show.in_legend) {
      return [];
    }
    if (!conf.series_in_graph[opts.seriesIndex].show.legend_value) {
      return [name];
    } else {
      let value = TIMESERIES_TYPES.includes(config.chart_type)
        ? opts.w.globals.series[opts.seriesIndex].slice(-1)[0]
        : opts.w.globals.series[opts.seriesIndex];
      if (conf.series_in_graph[opts.seriesIndex]?.invert && value) {
        value = -value;
      }
      if (!conf.series_in_graph[opts.seriesIndex]?.show.as_duration) {
        value = myFormatNumber(value, hass2?.locale, conf.series_in_graph[opts.seriesIndex].float_precision);
      }
      const uom =
        config.chart_type === 'radialBar'
          ? '%'
          : computeUom(
              opts.seriesIndex,
              conf.series_in_graph,
              undefined,
              hass2?.states[conf.series_in_graph[opts.seriesIndex].entity],
            );
      let valueString = '';
      if (value === undefined || value === null) {
        if (conf.series_in_graph[opts.seriesIndex]?.show.unit === 'before_value') {
          valueString = `<strong>${uom} ${NO_VALUE}</strong>`;
        } else if (conf.series_in_graph[opts.seriesIndex]?.show.unit === true) {
          valueString = `<strong>${NO_VALUE} ${uom}</strong>`;
        } else {
          valueString = `<strong>${NO_VALUE}</strong>`;
        }
      } else {
        const asDuration = conf.series_in_graph[opts.seriesIndex]?.show.as_duration;
        if (asDuration) {
          valueString = `<strong>${prettyPrintTime(value, asDuration)}</strong>`;
        } else {
          if (conf.series_in_graph[opts.seriesIndex]?.show.unit === 'before_value') {
            valueString = `<strong>${uom} ${value}</strong>`;
          } else if (conf.series_in_graph[opts.seriesIndex]?.show.unit === true) {
            valueString = `<strong>${value} ${uom}</strong>`;
          } else {
            valueString = `<strong>${value}</strong>`;
          }
        }
      }
      return [name + ':', valueString];
    }
  };
}

function getLegendMarkers(config: ChartCardConfig) {
  return { size: config.series_in_graph.map((serie) => (serie.show.in_legend ? DEFAULT_LEGEND_MARKER_WIDTH : 0)) };
}

function getStrokeCurve(config: ChartCardConfig, brush: boolean) {
  const series = brush ? config.series_in_brush : config.series_in_graph;
  return series.map((serie) => {
    return serie.curve || 'smooth';
  });
}

function getDataLabels_enabledOnSeries(config: ChartCardConfig) {
  return config.series_in_graph.flatMap((serie, index) => {
    return serie.show.datalabels ? [index] : [];
  });
}

function getStrokeWidth(config: ChartCardConfig, brush: boolean) {
  if (config.chart_type !== undefined && config.chart_type !== 'line')
    return config.apex_config?.stroke?.width === undefined ? 3 : config.apex_config?.stroke?.width;
  const series = brush ? config.series_in_brush : config.series_in_graph;
  return series.map((serie) => {
    if (serie.stroke_width !== undefined) {
      return serie.stroke_width;
    }
    return [undefined, 'line', 'area'].includes(serie.type) ? 5 : 0;
  });
}

function getStrokeDash(config: ChartCardConfig, brush: boolean) {
  const series = brush ? config.series_in_brush : config.series_in_graph;
  return series.map((serie) => {
    return serie.stroke_dash;
  });
}

function getFillType(config: ChartCardConfig, brush: boolean) {
  if (!config.experimental?.color_threshold) {
    return brush ? config.brush?.apex_config?.fill?.type || 'solid' : config.apex_config?.fill?.type || 'solid';
  } else {
    const series = brush ? config.series_in_brush : config.series_in_graph;
    return series.map((serie) => {
      if (
        !(config.chart_type && PLAIN_COLOR_TYPES.includes(config.chart_type)) &&
        serie.type !== 'column' &&
        serie.color_threshold &&
        serie.color_threshold.length > 0
      ) {
        return 'gradient';
      }
      return 'solid';
    });
  }
}

// Returns a copy of an `apex_config` with its `EVAL:` strings replaced by their result. The card calls it
// once per config, in `setConfig`: the results of `EVAL:` (functions, or any object the code returns) are
// taken as they are and never walked into.
// The code of `EVAL:` can use `hass`: the one given, see `liveHass`.
// A `null` value (in YAML, a key with nothing under it) counts as not set: it would otherwise replace the
// card's or ApexCharts' defaults and break the chart. `EVAL:null` still sets `null`. In arrays, `null` is
// kept, so that the other values keep their position.
// The copy is typed like the original: `EVAL:` is how functions get into the options that ApexCharts types as such.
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
