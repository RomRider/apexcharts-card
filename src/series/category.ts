import {
  ChartCardChartType,
  ChartCardEntryExternalConfig,
  ChartCardExternalConfig,
  ChartCardSeriesExternalConfig,
} from '../types/types-config';
import { ChartCardConfig, ChartCardSeriesConfig, HistoryPoint } from '../types/types';
import { mergeDeepConfig, validateInterval } from '../utils/utils';
import { cycleError, cycleOf } from '../data/cycle';
import { parseOffset } from '../data/duration';

// Charts whose x axis has slots (categories) instead of time
export const CATEGORY_TYPES: ChartCardChartType[] = ['bar', 'radar', 'polarArea', 'treemap', 'funnel', 'heatmap'];

export function isCategoryChart(chartType: ChartCardChartType | undefined): boolean {
  return chartType !== undefined && CATEGORY_TYPES.includes(chartType);
}

// The charts of one row of values, like a pie: a polar area's slices, a funnel's stages
export function isOneRow(chartType: ChartCardChartType | undefined): boolean {
  return chartType !== undefined && ONE_ROW_TYPES.includes(chartType);
}

// The charts of series over the slots: a bar's axis, a radar's axes. Each series is a row of values, one per slot
export function hasSlotAxis(chartType: ChartCardChartType | undefined): boolean {
  return chartType === 'bar' || chartType === 'radar';
}

// Series options of time charts only
const TIME_SERIES_OPTIONS = ['extend_to', 'time_delta', 'min', 'max', 'range'] as const;
const TIME_SHOW_OPTIONS = ['extremas', 'chart_stats'] as const;
const BAR_TYPES = ['column', 'line', 'area', 'scatter'];
// Charts of one row of values, like a pie
const ONE_ROW_TYPES: ChartCardChartType[] = ['polarArea', 'funnel'];
const STACKED_TYPES: ChartCardChartType[] = ['bar'];
export const COMPARE_TYPES: ChartCardChartType[] = ['bar', 'radar'];

// Whether a chart draws the previous periods of `compare`: not a polar area, a funnel or a treemap
export function drawsCompare(chartType: ChartCardChartType | undefined): boolean {
  return !isCategoryChart(chartType) || COMPARE_TYPES.includes(chartType as ChartCardChartType);
}

/** Why the category options of a config can't be drawn, or undefined when they can */
export function categoryConfigError(config: ChartCardExternalConfig): string | undefined {
  const series = config.series || [];
  const type = config.chart_type;
  const withRows = series.findIndex((serie) => serie.rows !== undefined);
  if (withRows >= 0 && type !== 'heatmap') return `series[${withRows}].rows is only supported with chart_type: heatmap`;
  if (!isCategoryChart(type)) {
    const only = `is only supported with chart_type: ${CATEGORY_TYPES.join(', ')}`;
    const withEntities = series.findIndex((serie) => serie.entities !== undefined);
    if (withEntities >= 0) return `series[${withEntities}].entities ${only}`;
    const withCycle = series.findIndex((serie) => serie.cycle !== undefined);
    if (withCycle >= 0) return `series[${withCycle}].cycle ${only}`;
    if (config.categories !== undefined) return `categories ${only}`;
    if (config.horizontal) return 'horizontal is only supported with chart_type: bar';
    const scatter = type === 'xy' ? -1 : series.findIndex((serie) => serie.type === 'scatter');
    if (scatter >= 0) return `series[${scatter}].type: scatter is only supported with chart_type: bar or xy`;
    return undefined;
  }
  const chart = type as ChartCardChartType;
  const notSupported = (name: string) => `${name} is not supported with chart_type: ${chart}`;
  if (config.horizontal && type !== 'bar') return 'horizontal is only supported with chart_type: bar';
  if (config.now?.show) return notSupported('now');
  if (config.downsample) return notSupported('downsample');
  if (config.zoom === true) return notSupported('zoom');
  // ApexCharts draws one value axis on horizontal bars, and sizes every bar with it
  if (config.horizontal && (config.yaxis?.length ?? 0) > 1) return 'a second yaxis is not supported with horizontal: true';
  if (config.stacked && !STACKED_TYPES.includes(chart)) return notSupported('stacked');
  if (series.some((serie) => serie.show?.in_brush)) return notSupported('brush');
  if (config.range_selector?.compare && !COMPARE_TYPES.includes(chart)) return notSupported('range_selector.compare');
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
    // A color per value: a column's. A line, an area or a radar's shape would get an empty gradient, and vanish
    if (serie.color_threshold !== undefined) {
      if (type !== 'bar' && type !== 'heatmap') return notSupported(`${name}.color_threshold`);
      if (type === 'bar' && (serie.type ?? 'column') !== 'column') return `${name}.color_threshold is only supported on the columns of chart_type: bar`;
    }
    if (serie.compare !== undefined && !COMPARE_TYPES.includes(chart)) return notSupported(`${name}.compare`);
    if (serie.entities) {
      const error = entitiesError(serie, serie.entities, name, chart);
      if (error) return error;
    }
    const error = cycleError(serie, name);
    if (error) return error;
  }
  // One axis: hours among days, or quarters of an hour after the hours, would be out of order
  const cycles = series.flatMap((serie, index) => (serie.cycle ? [{ index, cycle: cycleOf(serie) }] : []));
  const [first] = cycles;
  const other = cycles.find(({ cycle }) => cycle?.length !== first.cycle?.length || cycle?.slot !== first.cycle?.slot);
  if (other) {
    return `series[${other.index}].cycle: its slots are not those of series[${first.index}]: the series of a card share the same length and group_by.duration`;
  }
  if (chart === 'heatmap') return heatmapError(config);
  if (ONE_ROW_TYPES.includes(chart)) {
    // A series in the header only adds no row
    const drawn = series.filter((serie) => serie.show?.in_chart !== false);
    const withSlots = drawn.filter((serie) => hasSlots(serie)).length;
    if (withSlots > 1 || (withSlots === 1 && drawn.length > 1)) {
      return `chart_type: ${type} draws one series with entities or a cycle, or series of one value`;
    }
  }
  return undefined;
}

// What a heatmap can't draw of a category chart's config
function heatmapError({ series, yaxis }: ChartCardExternalConfig): string | undefined {
  if (yaxis) return 'yaxis is not supported with chart_type: heatmap';
  const drawn = series.flatMap((serie, index) => (serie.show?.in_chart === false ? [] : [{ serie, name: `series[${index}]` }]));
  for (const { serie, name } of drawn) {
    if (!serie.cycle && !serie.entities && !serie.data_generator) return `${name}: a heatmap needs columns, from a cycle, entities or a data_generator`;
    const inverted = [serie, ...(serie.entities ?? [])].findIndex(({ invert }) => invert);
    if (inverted >= 0) return `${name}${inverted ? `.entities[${inverted - 1}]` : ''}.invert is not supported with chart_type: heatmap`;
  }
  const split = drawn.find(({ serie }) => serie.rows);
  if (split && drawn.length > 1) return `${split.name}.rows: a heatmap draws one series with rows, or several without`;
  const scaleOf = ({ color_threshold }: ChartCardSeriesExternalConfig) => JSON.stringify(color_threshold);
  const other = drawn.find(({ serie }) => scaleOf(serie) !== scaleOf(drawn[0].serie));
  return other && `${other.name}.color_threshold is not that of ${drawn[0].name}: a heatmap has one scale of colors, set it in all_series_config`;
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
    if (!entry.entity && !serie.entity) return `${own}.entity: needed, unless the series has one`;
    if (entry.data_action && !entry.data_generator) {
      return `${own}: data_action needs a data_generator, which makes the points from its answer`;
    }
    // Checked here, under the entry's name: once a series of its own, its errors would name that one
    try {
      if (entry.offset) parseOffset(entry.offset, `${own}.offset`);
      if (entry.group_by?.duration) validateInterval(entry.group_by.duration, `${own}.group_by.duration`);
    } catch (e) {
      return (e as Error).message;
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
 * (default: not, but the slices of a polar area and the stages of a funnel in the modern layout, whose legend it is). `entry_of` is its series' index, `slot` its index in `entities`. The series with entries have no value
 * of their own: the header shows at most their name (see namedInHeader), the legend no value. The entries of a compared copy (see compareSeries)
 * are copies of its series' entries, their `compare_of`, out of the header; those with an offset of their own aren't.
 * A heatmap's series have cells, no value of their own: they are out of the header.
 */
export function entrySeries(config: ChartCardExternalConfig): ChartCardSeriesExternalConfig[] {
  const entries: ChartCardSeriesExternalConfig[] = [];
  // The index of each entry, by its series' index and its slot: a copy's entries are copies of its series' (compare_of)
  const entryIndex = new Map<string, number>();
  const cells = config.chart_type === 'heatmap';
  const listed = isOneRow(config.chart_type) && (config.layout ?? 'modern') === 'modern';
  const series = config.series.map((serie, index) => {
    if (!serie.entities) return cells && serie.show?.in_chart !== false ? { ...serie, show: { ...serie.show, in_header: false } } : serie;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { entities, id, compare, name, show, ...options } = serie;
    const compareOf = (serie as { compare_of?: number }).compare_of;
    entities.forEach((entry, slot) => {
      // An entry with an offset of its own isn't compared
      if (compareOf !== undefined && entry.offset) return;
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
        // A slot's label is the entry's name: the header shows the series' offset in its name
        offset_in_name: false,
        in_header: compareOf !== undefined ? false : (entry.show?.in_header ?? (show?.in_header as boolean | 'raw' | undefined) ?? (listed && show?.in_chart !== false)),
      };
      copy.entry_of = index;
      copy.slot = slot;
      const original = compareOf === undefined ? undefined : entryIndex.get(`${compareOf} ${slot}`);
      if (original !== undefined) (copy as { compare_of?: number }).compare_of = original;
      else delete (copy as { compare_of?: number }).compare_of;
      entryIndex.set(`${index} ${slot}`, config.series.length + entries.length);
      entries.push(copy);
    });
    return { ...serie, show: { ...show, in_header: show?.in_header !== false, legend_value: false } };
  });
  return entries.length || cells ? [...series, ...entries] : config.series;
}

// The name of a series' state in the header: an entry's names its series too, its own name being only its slot's. Not
// the only series of a chart (`alone`)
export function headerName(serie: ChartCardSeriesConfig, name: (index: number) => string, alone = false): string {
  return serie.entry_of === undefined || alone ? name(serie.index) : `${name(serie.entry_of)} · ${name(serie.index)}`;
}

// The series in the header's order, the config's: the entries of a series where it is
export function headerOrder(series: ChartCardSeriesConfig[]): ChartCardSeriesConfig[] {
  return [...series].sort((a, b) => (a.entry_of ?? a.index) - (b.entry_of ?? b.index));
}

// The labels and values of a series drawn in a category chart, slot by slot, and the index of the series (an entry,
// or itself) of each
export interface CategoryRow {
  labels: string[];
  values: (number | null)[];
  indexes: number[];
}

// A slot a data_generator names, or of a cycle, and its value
export type GeneratedSlot = [string, number | null];

/**
 * The slots a data_generator names on a category chart: its points whose first item is text, in the order of their
 * names, the last value of a name. undefined when it gives times (numbers, Dates read as numbers). None and an `error`
 * when it gives both, or when an option of the series needs times (`timed`: `group_by.func`, `cycle`). `name` names the
 * series in it.
 */
export function generatedSlots(points: unknown[], name: string, timed?: string): { slots: GeneratedSlot[]; error?: string } | undefined {
  const named = points.filter((point): point is [string, number | null] => Array.isArray(point) && typeof point[0] === 'string');
  if (!named.length) return undefined;
  if (named.length < points.filter((point) => point != null).length) {
    return { slots: [], error: `${name}.data_generator: gives both slot names and times. On a category chart, a time is a number or a Date, not text` };
  }
  if (timed) return { slots: [], error: `${name}.${timed}: needs times, and the data_generator gives slot names` };
  return { slots: [...new Map(named.map(([slot, value]) => [slot, value ?? null]))] };
}

/**
 * The rows of the series drawn in a category chart, in order: the values of a series' entries, in their order, the
 * slots its data_generator names (`named`, see generatedSlots), or its own value in a slot named after it. `value`
 * gives the value of a series by its index, `label` the label of a slot from its series. An inverted value is drawn as
 * its opposite.
 */
export function categoryRows(
  series: ChartCardSeriesConfig[],
  value: (index: number) => number | null,
  label: (serie: ChartCardSeriesConfig) => string,
  named: (index: number) => GeneratedSlot[] | undefined = () => undefined,
): CategoryRow[] {
  const inverted = (serie: ChartCardSeriesConfig, own: number | null) => (serie.invert && own !== null ? -own : own);
  const drawn = (serie: ChartCardSeriesConfig) => inverted(serie, value(serie.index));
  // Two entries of a series, or two series of their own (one group of columns), never share a slot: a label that
  // only repeats once named, as two friendly names, is made unique. A previous period keeps its series' slot
  const own = new Set<string>();
  const unique = new Map<number, string>();
  const slotLabel = (serie: ChartCardSeriesConfig, taken: Set<string>) => {
    const original = serie.compare_of === undefined ? undefined : unique.get(serie.compare_of);
    if (original !== undefined) return original;
    let name = label(serie);
    while (taken.has(name)) name += '\u200B';
    taken.add(name);
    unique.set(serie.index, name);
    return name;
  };
  return series
    .filter((serie) => serie.show.in_chart && serie.entry_of === undefined)
    .map((serie) => {
      const slots = named(serie.index);
      if (slots) {
        return { labels: slots.map(([name]) => name), values: slots.map(([, slot]) => inverted(serie, slot)), indexes: slots.map(() => serie.index) };
      }
      if (!serie.entities) return { labels: [slotLabel(serie, own)], values: [drawn(serie)], indexes: [serie.index] };
      const entries = series.filter((entry) => entry.entry_of === serie.index);
      const taken = new Set<string>();
      return {
        labels: entries.map((entry) => slotLabel(entry, taken)),
        values: entries.map(drawn),
        indexes: entries.map((entry) => entry.index),
      };
    });
}

/**
 * The slots of a category chart: `categories` in their order, then the other labels of the rows in order of
 * appearance; and the values of each row in these slots, null where a row has none, with the index of their series.
 * `optional`: a slot left out without any value.
 */
export function categorySlots(
  categories: string[] | undefined,
  rows: CategoryRow[],
  optional?: string,
): { labels: string[]; data: (number | null)[][]; sources: (number | undefined)[][] } {
  const empty = (label: string) => label === optional && rows.every((row) => (row.values[row.labels.indexOf(label)] ?? null) === null);
  const labels = [...new Set([...(categories ?? []), ...rows.flatMap((row) => row.labels)])].filter((label) => !empty(label));
  const slotsOf = (row: CategoryRow) => new Map(row.labels.map((label, index) => [label, index]));
  const slots = rows.map(slotsOf);
  const cell = <T>(row: number, values: T[], label: string) => {
    const index = slots[row].get(label);
    return index === undefined ? undefined : values[index];
  };
  return {
    labels,
    // NaN or Infinity (0 / 0, parseFloat of nothing) is no value: a heatmap has no scale with it
    data: rows.map((row, r) =>
      labels.map((label) => {
        const value = cell(r, row.values, label);
        return Number.isFinite(value) ? (value as number) : null;
      }),
    ),
    sources: rows.map((row, r) => labels.map((label) => cell(r, row.indexes, label))),
  };
}

// The fill of a polar area's slices without an `opacity`: ApexCharts' own
export const POLAR_OPACITY = 0.7;

// Whether a series has several slots, so no value of its own: with entities, a cycle, or whose data_generator names them,
// known once it has run (`graphs`). The pairs of an xy chart have none either
export function hasSlots(
  serie: Pick<ChartCardSeriesExternalConfig, 'entities' | 'cycle'> & { index?: number; only_name?: true },
  graphs?: ({ slots?: GeneratedSlot[] } | undefined)[],
): boolean {
  return !!serie.entities || !!serie.cycle || !!serie.only_name || (serie.index !== undefined && !!graphs?.[serie.index]?.slots);
}

// Whether only a legend can name the slices of a polar area or the stages of a funnel: those of a cycle, or that a
// data_generator names, are no entries for the header to list
export function slicesNeedLegend(config: ChartCardConfig, graphs?: Parameters<typeof hasSlots>[1]): boolean {
  return isOneRow(config.chart_type) && config.series_in_graph.some((serie) => serie.show.in_legend && !serie.entities && hasSlots(serie, graphs));
}

// The name of a chart of one row of values: its series of several slots', none for series of their own, each a slot
export function oneRowName(series: ChartCardSeriesConfig[], names: string[], graphs?: Parameters<typeof hasSlots>[1]): string {
  return series.length === 1 && hasSlots(series[0], graphs) ? names[0] : '';
}

/** The slots of a chart of one row of values: the value of each slot, from whichever row has one, and its series */
export function oneRow(slots: ReturnType<typeof categorySlots>): ReturnType<typeof categorySlots> {
  const first = <T>(rows: (T | null | undefined)[][], slot: number) => rows.map((row) => row[slot]).find((value) => value != null);
  return {
    labels: slots.labels,
    data: [slots.labels.map((_, slot) => first(slots.data, slot) ?? null)],
    sources: [slots.labels.map((_, slot) => first(slots.sources, slot) ?? undefined)],
  };
}

// A treemap's group of tiles: an ApexCharts series. Each tile is a slot with a value, of the series `sources`
export interface TreemapGroup {
  name: string;
  labels: string[];
  values: number[];
  sources: number[];
}

/**
 * The groups of a treemap from the rows of its series, named in `names`: a series with entities (`withEntities`) is a
 * group named after it, the series of their own share one without a name, at the first one's place. ApexCharts lays
 * out the tiles in their order: the order of `categories`, then the others in theirs. A slot without a value has none.
 */
export function treemapGroups(
  categories: string[] | undefined,
  rows: CategoryRow[],
  names: string[],
  withEntities: boolean[],
): TreemapGroup[] {
  const groups: { name: string; rows: CategoryRow[] }[] = [];
  let own: { name: string; rows: CategoryRow[] } | undefined;
  rows.forEach((row, r) => {
    if (withEntities[r]) groups.push({ name: names[r], rows: [row] });
    else if (own) own.rows.push(row);
    else groups.push((own = { name: '', rows: [row] }));
  });
  const order = categories ?? [];
  const rank = (label: string) => (order.includes(label) ? order.indexOf(label) : order.length);
  return groups.map(({ name, rows }) => {
    const tiles = rows
      .flatMap((row) => row.labels.map((label, k) => ({ label, value: row.values[k], source: row.indexes[k] })))
      .filter((tile): tile is { label: string; value: number; source: number } => tile.value !== null)
      .sort((a, b) => rank(a.label) - rank(b.label));
    return { name, labels: tiles.map((tile) => tile.label), values: tiles.map((tile) => tile.value), sources: tiles.map((tile) => tile.source) };
  });
}

// ApexCharts' series of a treemap's groups: a tile in the colour `fill` gives its series, else shaded from its group's
export function treemapSeries(groups: TreemapGroup[], fill: (source: number) => string | undefined) {
  return groups.map((group) => ({
    name: group.name,
    data: group.labels.map((x, k) => ({ x, y: group.values[k], fillColor: fill(group.sources[k]) })),
  }));
}

/**
 * The stack of a column series in a bar chart. ApexCharts stacks the columns of a group and sets the groups side by
 * side in each slot, where a group without a value leaves its place empty: each series has its own, those of one slot
 * share one (each fills its slot alone, as wide as it). With `stacked`, as in time charts: all in one, or by
 * `stack_group`.
 * Lines, areas and points have none: they aren't stacked.
 */
export function barGroup(
  config: Pick<ChartCardConfig, 'stacked'>,
  serie: Pick<ChartCardSeriesConfig, 'index' | 'type' | 'stack_group' | 'entities' | 'compare_of' | 'offset'>,
  // A series of several slots: with entities, or the names of its data_generator once it runs
  grouped = !!serie.entities,
): string | undefined {
  if (serie.type !== 'column') return undefined;
  if (config.stacked) return serie.stack_group ?? 'stacked';
  if (grouped) return `series ${serie.index}`;
  // A previous period's beside its series', in the same slot
  return serie.compare_of === undefined ? 'slots' : `slots ${serie.offset}`;
}

/** What slotLane reads of ApexCharts' chart */
export interface LaneChart {
  seriesData: { series: (number | null)[][] };
  labelData: { seriesGroupIndex: number[] };
  globals: { barGroups: number[]; collapsedSeriesIndices: number[] };
}

/**
 * The place of a column in its slot, in column widths, for the build patch of ApexCharts' stacked columns
 * (scripts/slot-lanes.mjs), which gives `lane`, the group's place in every slot. Here the groups with a value in the
 * slot close up in the middle of it: in the order of `order` (ownPositions: a previous period beside its series),
 * hidden series and lines left out. A series without a value keeps `lane`.
 */
export function slotLane(order: number[]) {
  return (w: LaneChart, realIndex: number, j: number, lane: number): number => {
    const groupOf = w.labelData.seriesGroupIndex;
    const { barGroups, collapsedSeriesIndices } = w.globals;
    const shown = (r: number) =>
      w.seriesData.series[r]?.[j] != null && !collapsedSeriesIndices.includes(r) && barGroups.includes(groupOf[r]);
    if (!shown(realIndex)) return lane;
    // Each group by its first series in the slot
    const first = new Map<number, number>();
    w.seriesData.series.forEach((_, r) => {
      const at = first.get(groupOf[r]);
      if (shown(r) && (at === undefined || order[r] < order[at])) first.set(groupOf[r], r);
    });
    const groups = [...first].sort(([, a], [, b]) => order[a] - order[b] || a - b).map(([group]) => group);
    return (barGroups.length - groups.length) / 2 + groups.indexOf(groupOf[realIndex]);
  };
}

/**
 * The range of the values drawn in the slots of a series, for its y-axis: with their slots, from 0 with columns (as
 * ApexCharts starts them), and of the values before `invert`, which the y-axis turns over again (see updateYAxisRanges)
 */
export function categoryRange(
  drawn: (number | null)[],
  invert: boolean | undefined,
  column: boolean,
): { min: HistoryPoint; max: HistoryPoint } | undefined {
  const points = drawn.flatMap((value, slot): [number, number][] => (value === null ? [] : [[slot, invert ? -value : value]]));
  if (!points.length) return undefined;
  if (column) points.push([0, 0]);
  const sorted = points.sort((a, b) => a[1] - b[1]);
  return { min: sorted[0], max: sorted[sorted.length - 1] };
}
