import {
  DEFAULT_DURATION,
  DEFAULT_FILL_RAW,
  DEFAULT_FUNC,
  DEFAULT_GRAPH_SPAN,
  DEFAULT_GROUP_BY_FILL,
  DEFAULT_SERIE_TYPE,
} from './const';
import { ChartCardConfig, ChartCardSeriesConfig } from '../types/types';
import { ChartCardExternalConfig, ChartCardSeriesExternalConfig, ChartCardSeriesShowConfigExt } from '../types/types-config';
import { mergeDeep, mergeDeepConfig, seriesShowWithDefaults, validateInterval } from '../utils/utils';
import { dataActionConfigError } from '../data/data-action';
import { statsConfigError } from '../header/header-stats';
import { zoomConfigError } from '../interaction/zoom';
import { candlestickConfigError } from '../series/candlestick';
import { withSeriesName } from '../series/entity-name';
import { rangeAreaConfigError } from '../series/range-area';
import { entityEdge } from '../series/band-edges';
import { timelineConfigError } from '../series/timeline';
import { fillCycle } from '../data/cycle';
import { categoryConfigError, isCategoryChart } from '../series/category';
import { fillXY, xyConfigError } from '../series/xy';

// The card's options a config leaves out. `layout: classic` (or any other name) keeps the look of the card before 3.0.0
export function withCardDefaults(config: Partial<ChartCardExternalConfig>): ChartCardConfig {
  return mergeDeep(
    {
      graph_span: DEFAULT_GRAPH_SPAN,
      cache: true,
      layout: 'modern',
      header: { show: true, show_states: true, colorize_states: true },
      show: { loading: true },
    },
    config,
  ) as ChartCardConfig;
}

/** Merges `all_series_config` into each series of `config` itself */
export function applyAllSeriesConfig(config: ChartCardExternalConfig): void {
  if (!config.all_series_config) return;
  config.series.forEach((serie, index) => {
    const all = JSON.parse(JSON.stringify(config.all_series_config));
    config.series[index] = withSeriesName(mergeDeepConfig(all, serie) as ChartCardSeriesExternalConfig, serie);
  });
}

/** The first mistake in options that don't go together, with the compared series in `series` */
export function configError(config: ChartCardExternalConfig): string | undefined {
  return (
    timelineConfigError(config) ||
    categoryConfigError(config) ||
    xyConfigError(config) ||
    rangeAreaConfigError(config) ||
    candlestickConfigError(config) ||
    statsConfigError(config) ||
    dataActionConfigError(config) ||
    zoomConfigError(config) ||
    seriesIdError(config)
  );
}

// The compared periods of a series copy its id: they are left out
function seriesIdError(config: ChartCardExternalConfig): string | undefined {
  const seen = new Map<string, number>();
  for (const [index, serie] of config.series.entries()) {
    if (serie.id === undefined || (serie as { compare_of?: number }).compare_of !== undefined) continue;
    const first = seen.get(serie.id);
    if (first !== undefined) return `series[${index}].id: '${serie.id}' is already the id of series[${first}]`;
    seen.set(serie.id, index);
  }
  return undefined;
}

/** Fills in what a series of the card's config leaves out, in the series itself */
export function fillSeries(
  serie: ChartCardSeriesConfig,
  index: number,
  chartType: ChartCardConfig['chart_type'],
  graphSpan: string,
): void {
  serie.index = index;
  fillCycle(serie);
  if (chartType === 'xy') fillXY(serie);
  serie.ignore_history =
    (['donut', 'pie', 'radialBar'].includes(chartType ?? '') || isCategoryChart(chartType)) &&
    (!serie.group_by || serie.group_by.func === 'raw') &&
    !serie.data_generator &&
    !serie.statistics &&
    !serie.offset;
  serie.fill_raw = serie.fill_raw || DEFAULT_FILL_RAW;
  serie.timeline = chartType === 'timeline';
  // A timeline shows the current state until now, like Home Assistant's history graph
  serie.extend_to = serie.extend_to !== undefined ? serie.extend_to : serie.timeline ? 'now' : 'end';
  // A bar chart mixes columns (its default), lines, areas and points, an xy chart all but columns
  serie.type = chartType === 'bar' ? serie.type || 'column' : chartType === 'xy' ? serie.type || 'scatter' : chartType ? undefined : serie.type || DEFAULT_SERIE_TYPE;
  serie.group_by = {
    ...serie.group_by,
    // Category charts: one bucket over the span, the buckets counting back from its end
    duration: serie.group_by?.duration || (isCategoryChart(chartType) ? graphSpan : DEFAULT_DURATION),
    // The close of a candle is the last value of its bucket
    func: serie.group_by?.func || (serie.type === 'candlestick' && serie.group_by?.duration ? 'last' : DEFAULT_FUNC),
    fill: serie.group_by?.fill || DEFAULT_GROUP_BY_FILL,
  };
  const low = entityEdge(serie.range?.low);
  if (!serie.entity && low?.entity) {
    // No value of its own: the low edge's entity gives its name, unit and actions
    serie.entity = low.entity;
    serie.band_only = true;
  }
  serie.show = seriesShowWithDefaults(
    serie.band_only ? { in_header: false, legend_value: false, ...(serie.show as ChartCardSeriesShowConfigExt) } : serie.show,
  );
  validateInterval(serie.group_by.duration, `series[${index}].group_by.duration`);
}
