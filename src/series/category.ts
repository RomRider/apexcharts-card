import {
  ChartCardChartType,
  ChartCardEntryExternalConfig,
  ChartCardExternalConfig,
  ChartCardSeriesExternalConfig,
} from '../types/types-config';
import { mergeDeepConfig } from '../utils/utils';

// Charts whose x axis has slots (categories) instead of time
export const CATEGORY_TYPES: ChartCardChartType[] = ['bar', 'radar', 'polarArea', 'treemap', 'funnel'];

export function isCategoryChart(chartType: ChartCardChartType | undefined): boolean {
  return chartType !== undefined && CATEGORY_TYPES.includes(chartType);
}

// Series options of time charts only
const TIME_SERIES_OPTIONS = ['extend_to', 'time_delta', 'min', 'max', 'range'] as const;
const TIME_SHOW_OPTIONS = ['extremas', 'chart_stats'] as const;
const BAR_TYPES = ['column', 'line', 'area', 'scatter'];
// Charts of one row of values, like a pie
const ONE_ROW_TYPES: ChartCardChartType[] = ['polarArea', 'funnel'];
const STACKED_TYPES: ChartCardChartType[] = ['bar'];
const COMPARE_TYPES: ChartCardChartType[] = ['bar', 'radar'];

/** Why the category options of a config can't be drawn, or undefined when they can */
export function categoryConfigError(config: ChartCardExternalConfig): string | undefined {
  const series = config.series || [];
  const type = config.chart_type;
  if (!isCategoryChart(type)) {
    const only = `is only supported with chart_type: ${CATEGORY_TYPES.join(', ')}`;
    const withEntities = series.findIndex((serie) => serie.entities !== undefined);
    if (withEntities >= 0) return `series[${withEntities}].entities ${only}`;
    if (config.categories !== undefined) return `categories ${only}`;
    if (config.horizontal !== undefined) return 'horizontal is only supported with chart_type: bar';
    const scatter = series.findIndex((serie) => serie.type === 'scatter');
    if (scatter >= 0) return `series[${scatter}].type: scatter is only supported with chart_type: bar`;
    return undefined;
  }
  const chart = type as ChartCardChartType;
  const notSupported = (name: string) => `${name} is not supported with chart_type: ${chart}`;
  if (config.horizontal !== undefined && type !== 'bar') return 'horizontal is only supported with chart_type: bar';
  if (config.now?.show) return notSupported('now');
  if (config.downsample) return notSupported('downsample');
  if (config.stacked && !STACKED_TYPES.includes(chart)) return notSupported('stacked');
  if (series.some((serie) => serie.show?.in_brush)) return notSupported('brush');
  for (const [index, serie] of series.entries()) {
    const name = `series[${index}]`;
    const option = TIME_SERIES_OPTIONS.find((key) => serie[key] !== undefined);
    if (option) return notSupported(`${name}.${option}`);
    const show = TIME_SHOW_OPTIONS.find((key) => serie.show?.[key] !== undefined && serie.show?.[key] !== false);
    if (show) return notSupported(`${name}.show.${show}`);
    if (serie.type !== undefined) {
      if (type !== 'bar') return notSupported(`${name}.type`);
      if (!BAR_TYPES.includes(serie.type)) return notSupported(`${name}.type: ${serie.type}`);
      // ApexCharts drops `horizontal` in a chart with lines, and draws no columns
      if (config.horizontal && serie.type !== 'column') {
        return `${name}.type: ${serie.type} is not supported with horizontal: true`;
      }
    }
    if (serie.stack_group !== undefined && !STACKED_TYPES.includes(chart)) return notSupported(`${name}.stack_group`);
    if (serie.compare !== undefined && !COMPARE_TYPES.includes(chart)) return notSupported(`${name}.compare`);
    if (serie.entities) {
      const error = entitiesError(serie, serie.entities, name, chart);
      if (error) return error;
    }
  }
  if (ONE_ROW_TYPES.includes(chart)) {
    const withEntities = series.filter((serie) => serie.entities).length;
    if (withEntities > 1 || (withEntities === 1 && series.length > 1)) {
      return `chart_type: ${type} draws one series with entities, or series without entities`;
    }
  }
  return undefined;
}

function entitiesError(
  serie: ChartCardSeriesExternalConfig,
  entities: ChartCardEntryExternalConfig[],
  name: string,
  type: ChartCardChartType,
): string | undefined {
  if (serie.name === undefined) return `${name}.name: a series with entities needs a name`;
  if (!entities.length) return `${name}.entities: needs at least one entry`;
  for (const option of ['data_generator', 'data_action'] as const) {
    if (serie[option] !== undefined) return `${name}.${option} is not supported with entities: give it to the entries`;
  }
  const inHeader = serie.show?.in_header;
  if (inHeader === 'before_now' || inHeader === 'after_now') {
    return `${name}.show.in_header: ${inHeader} is not supported with chart_type: ${type}`;
  }
  const labels = new Map<string, number>();
  for (const [index, entry] of entities.entries()) {
    const own = `${name}.entities[${index}]`;
    if (!entry.entity && !serie.entity && !entry.data_generator && !entry.data_action) {
      return `${own}.entity: needed, unless the series has one or the entry has a data_generator or data_action`;
    }
    if (entry.data_action && !entry.data_generator) {
      return `${own}: data_action needs a data_generator, which makes the points from its answer`;
    }
    // Name parts give their label once the entity is known
    const label = entry.name === undefined ? (entry.entity ?? serie.entity) : typeof entry.name === 'string' ? entry.name : undefined;
    if (label === undefined) continue;
    const first = labels.get(label);
    if (first !== undefined) return `${own}.name: '${label}' is already the label of entities[${first}]`;
    labels.set(label, index);
  }
  return undefined;
}

/**
 * The series, then a series for each entry of those with `entities`: the series' options with the entry's over them,
 * out of the chart (its series draws its value), in the header with `show.in_header`, of the entry or its series
 * (default: not). `entry_of` is its series' index, `slot` its index in `entities`. The series with entries have no value
 * of their own: they stay out of the header and the legend's values.
 */
export function entrySeries(config: ChartCardExternalConfig): ChartCardSeriesExternalConfig[] {
  const entries: ChartCardSeriesExternalConfig[] = [];
  const series = config.series.map((serie, index) => {
    if (!serie.entities) return serie;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { entities, id, compare, name, show, ...options } = serie;
    entities.forEach((entry, slot) => {
      const merged = mergeDeepConfig(JSON.parse(JSON.stringify(options)), { ...entry, show: undefined });
      const copy = merged as ChartCardSeriesExternalConfig & { entry_of: number; slot: number };
      // An entry's name is its own: an entry without one is named after its entity
      delete copy.name;
      if (entry.name !== undefined) copy.name = entry.name;
      delete (copy as { show?: unknown }).show;
      copy.show = {
        ...(show ? JSON.parse(JSON.stringify(show)) : {}),
        in_chart: false,
        in_brush: false,
        in_legend: false,
        in_header: entry.show?.in_header ?? (show?.in_header as boolean | 'raw' | undefined) ?? false,
      };
      copy.entry_of = index;
      copy.slot = slot;
      entries.push(copy);
    });
    return { ...serie, show: { ...show, in_header: false, legend_value: false } };
  });
  return entries.length ? [...series, ...entries] : config.series;
}
