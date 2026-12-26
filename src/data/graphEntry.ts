import { CodeScope, liveHass, variablesOf } from './eval-hass';
import { callDataAction, DataActionError } from './data-action';
import { timeWeightedAverage } from './time-weighted';
import { Cycle, CycleFormat, cycleLabels, cycleOf, cycleStarts, cycleTicks, foldCycle, foldRows, rowLabels } from './cycle';
import { firstWeekday } from './first-weekday';
import { HomeAssistant } from 'custom-card-helpers';
import {
  ChartCardSeriesConfig,
  EntityCachePoints,
  EntityEntryCache,
  HassHistory,
  HassHistoryEntry,
  HistoryBuckets,
  HistoryPoint,
  RangePoint,
  CandlePoint,
  Statistics,
  StatisticValue,
} from '../types/types';
import { errorText, isUsingServerTimezone, log, pointFromObject } from '../utils/utils';
import { addDuration, bucketStarts, Duration, historyStart, parseDuration, subtractDuration } from './duration';
import { periodStart, pointsToDate, sumToDate } from './to-date';
import { drawnAt, statisticsPeriodDuration } from './column-buckets';
import { historyCache, isStale } from './history-cache';
import { HistoryFeed } from './history-feed';
import { canReadOlder, olderPoints, olderWindow } from './older-statistics';
import { HassEntityState } from 'home-assistant-js-websocket';
import { DEFAULT_STATISTICS_PERIOD, DEFAULT_STATISTICS_TYPE, moment } from '../card/const';
import SparkMD5 from 'spark-md5';
import { ChartCardSpanExtConfig, GroupByFunc, StatisticsPeriod } from '../types/types-config';
import * as pjson from '../../package.json';
import { valueAtNow } from '../series/series-state';
import { generatedStates, resumeStateCache, StatePoint, timelineState } from '../series/timeline';
import { edgeConfig, mergeEdges, rangePoints, splitGeneratedRange } from '../series/range-area';
import { curveBetween, isChartEdge } from '../series/band-edges';
import { candlePoints, splitGeneratedCandles } from '../series/candlestick';
import { GeneratedSlot, generatedSlots } from '../series/category';
import { generatedGrid, GridRow } from '../series/heatmap';
import { generatedPairs } from '../series/xy';
import { windowPoints } from './window-points';
import { stateTable, stateValue } from '../series/state-values';

// The cached states of a timeline series
interface StateEntryCache {
  span: number;
  card_version: string;
  last_fetched: Date;
  // The last_updated of the last entry fetched, see EntityEntryCache
  last_updated?: number;
  data: StatePoint[];
}

// A series' `transform` code: the state, hass and the history entry give the value
type Transform = (x: unknown, hass: HomeAssistant | undefined, entity: HassHistoryEntry | StatisticValue | HassEntityState, variables: Record<string, unknown>) => number | null;

// How often a series writes its history to the browser cache at most
const CACHE_WRITE_EVERY = 60 * 1000;

// Lowest and highest points of a history between start and end, with the state in effect at the start (`carryIn`).
// A single state that held all along (`line`) has them at both ends of its flat line
function minMaxOf(
  history: EntityCachePoints,
  start: number,
  end: number,
  carryIn: boolean,
  line: boolean,
): { min: HistoryPoint; max: HistoryPoint } | undefined {
  if (history.length === 0) return undefined;
  if (history.length === 1) {
    const [ts, value] = history[0];
    const at = carryIn ? Math.max(ts, start) : ts;
    return { min: [at, value], max: [carryIn && line && ts <= start ? end : at, value] };
  }
  return windowPoints(history, start, end, carryIn).reduce(
    (acc: { min: HistoryPoint; max: HistoryPoint }, point) => {
      if (point[1] === null) return acc;
      if (acc.max[1] === null || acc.max[1] < point[1]) acc.max = [...point];
      if (acc.min[1] === null || (point[1] !== null && acc.min[1] > point[1])) acc.min = [...point];
      return acc;
    },
    { min: [0, null], max: [0, null] },
  );
}

// From the lowest to the highest of several ranges
function widest(ranges: ({ min: HistoryPoint; max: HistoryPoint } | undefined)[]) {
  return ranges.reduce<{ min: HistoryPoint; max: HistoryPoint } | undefined>((all, range) => {
    if (!range || range.min[1] === null || range.max[1] === null) return all;
    if (!all) return { min: range.min, max: range.max };
    return {
      min: (all.min[1] as number) <= range.min[1] ? all.min : range.min,
      max: (all.max[1] as number) >= range.max[1] ? all.max : range.max,
    };
  }, undefined);
}

// The options of a series that don't change its data, left out of its dataKey. An option missing here only costs a
// load: one that changes the data must not be added.
const LOOK: { [option in keyof ChartCardSeriesConfig]?: undefined } = {
  index: undefined,
  compare_of: undefined,
  compare_styles: undefined,
  compare_style: undefined,
  name: undefined,
  color: undefined,
  opacity: undefined,
  curve: undefined,
  stroke_width: undefined,
  stroke_dash: undefined,
  stack_group: undefined,
  z_index: undefined,
  yaxis_id: undefined,
  invert: undefined,
  unit: undefined,
  float_precision: undefined,
  min: undefined,
  max: undefined,
  show: undefined,
  color_threshold: undefined,
  state_map: undefined,
  header_actions: undefined,
};

export default class GraphEntry {
  private _computedHistory?: EntityCachePoints;

  // How many points of the history come before the start and after the end of the chart: statistics only draw their
  // line in and out of it with them (see _leadsIn). The same for the edges of a band, which a range loads on its own.
  private _leadIn = 0;

  private _leadOut = 0;

  private _bandLeadIn = 0;

  private _bandLeadOut = 0;

  // An edge of a band from `range`, loaded on its own: drawn by its parent series only
  private _edge?: 'low' | 'high';

  // rangeArea series: the low (statistics' min) and high (max) edges of the band, with the timestamps of the history
  private _computedLow?: EntityCachePoints;

  private _computedHigh?: EntityCachePoints;

  // candlestick series: the open of each candle (its high and low are the two above, its close the history)
  private _computedOpen?: EntityCachePoints;

  // rangeArea series with a `range`: the hidden series that fetch its edges that are entities
  private _edges?: GraphEntry[];

  /** A band whose `range` follows other series (see band-edges.ts): their entries, set by the card */
  public followed?: (GraphEntry | undefined)[];

  private _states?: StatePoint[];

  private _hass?: HomeAssistant;

  private _entityID: string;

  private _entityState?: HassEntityState;

  // The update of the data that runs, or the last one
  private _queue: Promise<unknown> = Promise.resolve();

  private _running = false;

  // The update that waits for the one that runs, with the window it will load
  private _waiting?: { window: [Date, Date, boolean]; update: Promise<boolean> };

  // The window being loaded is up to now: its history comes from Home Assistant's live feed
  private _live = false;

  private _feed?: HistoryFeed;

  private _onNewStates?: () => void;

  private _cache: boolean;

  // The browser cache entry last read or written, and when it was last written
  private _cached?: { data: unknown; written: number };

  // The hourly statistics last read for the part of the chart before the history, and the hours they cover
  private _older?: { from: number; to: number; rows: StatisticValue[] };

  // A group_by series: its points before bucketing and the window of its buckets, to count a bucket up to a moment
  private _ungrouped?: { points: EntityCachePoints; from: number; to: number };

  // The last count of hourly statistics up to a moment (valueToDate), by period start and 5 minutes: the request
  // itself, shared by the updates while it runs
  private _toDate?: { key: string; value: Promise<number | null> };

  // The period of the statistics loaded: hourly ones may replace the 5-minute ones (see _fetchPeriod)
  private _loadedPeriod?: StatisticsPeriod;
  // The rows starting before it are hourly, in front of the 5-minute ones (see _fetchPeriod)
  private _hourlyBefore = -Infinity;

  // The last statistics asked for and the periods they cover, until Home Assistant has new ones (see newStatistics)
  private _asked?: { key: string; rows: Promise<StatisticValue[] | undefined> };

  private _graphSpan: number;

  private _config: ChartCardSeriesConfig;

  private _func: (items: EntityCachePoints, end: number) => number | null;

  private _groupByDuration: Duration;

  private _cycle?: Cycle;
  // The buckets on the calendar of a cycle, or of the points of an xy chart, in place of those counted back from the end
  private _slot?: Cycle['slot'];

  // The same for two series that load the same data: the card keeps the data loaded when only their look differs
  public readonly dataKey: string;

  // Whether the data came once
  public loaded = false;
  // Whether the series met states that aren't numbers (on, off, a state_map's), whatever a transform makes of them
  public ofStates = false;
  // `onlyNamed`, for the history or the slots it was read from
  private _named?: { points: [unknown, number | null][]; only: boolean };
  // Why the last `data_action` failed, for the card to show
  public actionError?: string;
  // How the card writes hours and days, for the names of the slots of a `cycle`
  public cycleFormat: () => Omit<CycleFormat, 'weekStart'> = () => ({ lang: 'en', hour12: false });
  // On a category chart, set by the card: the points of its data_generator named by text are slots (see `slots`)
  public namesSlots = false;
  // On a heatmap, set by the card: its data_generator may give rows and columns
  public givesRows = false;
  // On an xy chart, set by the card for a series without `x`: its data_generator gives [x, y], no times
  public givesPairs = false;
  // Why the slots its data_generator names can't be drawn, for the card to show
  public slotsError?: string;
  // The slots of a category chart its data_generator names, its values those of no time (see generatedSlots), or those of
  // its `cycle`
  public slots?: GeneratedSlot[];
  // The rows of a heatmap its `rows` splits its `cycle` into, or its data_generator gives: `slots` has the cells of all
  public grid?: GridRow[];
  // The names of the slots of its `cycle` under the axis (see cycleTicks)
  public ticks?: string[][];
  // `series[index]`, in its messages
  private _name: string;
  // The end of the window it came for
  private _loadedTo?: number;

  // The series' `transform`, compiled once: it runs for every point of the history
  private _transform?: Transform;

  private _codeHass: HomeAssistant;
  private _variables: Record<string, unknown>;

  constructor(
    index: number,
    graphSpan: number,
    cache: boolean,
    config: ChartCardSeriesConfig,
    span: ChartCardSpanExtConfig | undefined,
    scope: CodeScope = {},
  ) {
    // The card's `variables`, for transform and data_generator: their code reads the hass of the moment
    this._codeHass = liveHass(() => this._hass, scope).hass;
    this._variables = variablesOf(this._codeHass);
    const aggregateFuncMap = {
      avg: this._average,
      max: this._maximum,
      min: this._minimum,
      first: this._first,
      last: this._last,
      sum: this._sum,
      median: this._median,
      delta: this._delta,
      diff: this._diff,
      increase: this._increase,
      time_avg: timeWeightedAverage,
    };
    this._cache = config.statistics ? false : cache;
    // A compared period is its series', the one of the config
    this._name = `series[${config.compare_of ?? index}]`;
    this._entityID = config.entity;
    this._graphSpan = graphSpan;
    this._config = config;
    this._func = aggregateFuncMap[config.group_by.func];
    this._groupByDuration = parseDuration(config.group_by.duration, `series[${index}].group_by.duration`);
    this._cycle = cycleOf(config, `series[${index}]`);
    this._slot = this._cycle ? this._cycle.slot : config.point_slot;
    // The values of the `variables` too, when the code that makes the points uses them
    const variables = [config.transform, config.data_generator, JSON.stringify(config.data_action)].some((code) => /\bvariables\b/.test(code ?? '')) && scope.variables;
    // A state_map's labels and colors are its look, its values are data
    const stateMap = config.state_map && stateTable(config.state_map);
    this.dataKey = SparkMD5.hash(
      `${this._graphSpan}${JSON.stringify({ ...config, ...LOOK, state_map: stateMap })}${JSON.stringify(span)}${variables ? JSON.stringify(variables) : ''}`,
    );
    if (config.type === 'rangeArea' && config.range) {
      const sides = (['low', 'high'] as const).filter((side) => !isChartEdge(config.range?.[side]));
      this._edges = sides.map((side) => {
        const edge = new GraphEntry(index, graphSpan, cache, edgeConfig(config, side), span, scope);
        edge._edge = side;
        return edge;
      });
      if (!this._edges.length) this._edges = undefined;
    }
  }

  set hass(hass: HomeAssistant) {
    this._hass = hass;
    this._entityState = this._hass.states[this._entityID];
    // Not with a data_generator: its points tell, a calendar that is on may have numbers
    const state = this._entityState && this._rawState(this._entityState);
    if (stateValue(state, this._config.state_map) !== undefined && !this._config.data_generator) this.ofStates = true;
    // Home Assistant's feed leaves out the first state of an entity that comes back: opened again then
    if (!this._entityState) this._closeFeed();
    this._edges?.forEach((edge) => (edge.hass = hass));
  }

  /** Whether its values show as these states: not with a transform, which returns numbers (not run on a data_generator) */
  get hasStates(): boolean {
    return this.ofStates && (!this._config.transform || !!this._config.data_generator);
  }

  /** Whether all its values are numbers the state_map names, of two or more: its y-axis shows the names, like states */
  get onlyNamed(): boolean {
    const points: [unknown, number | null][] = this.slots ?? this.history;
    if (this._named?.points !== points) {
      const names = stateTable(this._config.state_map, false).map(([, value]) => value);
      const values = names.length > 1 ? points.flatMap(([, value]) => (value === null ? [] : [value])) : [];
      this._named = { points, only: values.length > 0 && values.every((value) => names.includes(value)) };
    }
    return this._named.only;
  }

  /** Called when the history has new states, for the next update */
  set onNewStates(callback: () => void) {
    this._onNewStates = callback;
    this._edges?.forEach((edge) => (edge.onNewStates = callback));
  }

  /** Stops following the history: the next update of a live window follows it again */
  public close(): void {
    this._closeFeed();
    this._edges?.forEach((edge) => edge.close());
  }

  private _closeFeed(): void {
    this._feed?.close();
    this._feed = undefined;
  }

  // The time zone calendar group_by durations (days, months...) follow: the one the chart is shown in.
  private get _timezone(): string | undefined {
    return isUsingServerTimezone(this._hass) ? this._hass?.config.time_zone : undefined;
  }

  get history(): EntityCachePoints {
    return this._computedHistory || [];
  }

  // The raw states of a timeline series, as text (null for a gap)
  get states(): StatePoint[] {
    return this._states || [];
  }

  set cache(cache: boolean) {
    this._cache = this._config.statistics ? false : cache;
    this._edges?.forEach((edge) => (edge.cache = cache));
  }

  // The ranges of what a band that follows other series spans: its entity edges and those series, as drawn
  private _followedRanges(range: (graph: GraphEntry) => { min: HistoryPoint; max: HistoryPoint } | undefined) {
    const drawn = (graph: GraphEntry | undefined) => {
      const own = graph && range(graph);
      if (!own || !graph?._config.invert) return own;
      // An inverted series is drawn upside down
      const negate = ([ts, value]: HistoryPoint): HistoryPoint => [ts, value === null ? null : -value];
      return { min: negate(own.max), max: negate(own.min) };
    };
    return [...(this._edges ?? []).map(range), ...(this.followed ?? []).map(drawn)];
  }

  /** The edges of a band's `range` that are entities: on the same times when both are (see mergeEdges) */
  get edges(): { low?: EntityCachePoints; high?: EntityCachePoints } {
    if (this._edges?.length === 2) return { low: this._computedLow, high: this._computedHigh };
    return Object.fromEntries((this._edges ?? []).map((edge) => [edge._edge, edge.history]));
  }

  /** The band of a rangeArea series, empty for other series */
  get range(): RangePoint[] {
    return this._computedLow && this._computedHigh ? rangePoints(this._computedLow, this._computedHigh) : [];
  }

  /** The candles of a candlestick series, empty for other series */
  get candles(): CandlePoint[] {
    return this._computedOpen && this._computedHigh && this._computedLow
      ? candlePoints(this._computedOpen, this._computedHigh, this._computedLow, this.history)
      : [];
  }

  /** The period of its statistics, as loaded */
  get statisticsPeriod(): StatisticsPeriod | undefined {
    return this._loadedPeriod ?? this._config.statistics?.period;
  }

  /** The history in the chart: without the points before its start and after its end that only draw the line */
  get historyInside(): EntityCachePoints {
    return this.history.slice(this._leadIn, this.history.length - this._leadOut);
  }

  /** The times of the points left out of historyInside, or of a band's edges */
  get outsideTimes(): number[] {
    const [points = []] = this._points(false);
    const [before, after] = this._computedLow ? [this._bandLeadIn, this._bandLeadOut] : [this._leadIn, this._leadOut];
    return [...points.slice(0, before), ...points.slice(points.length - after)].map(([ts]) => ts);
  }

  get lastState(): number | null {
    const history = this.historyInside;
    return history.length > 0 ? history[history.length - 1][1] : null;
  }

  public nowValue(now: number, before: boolean): number | null {
    return valueAtNow(this.historyInside, now, before);
  }

  /**
   * The value of the bucket holding `at` counted from its start up to `at` only (see to-date.ts): from the points of a
   * group_by, or from hourly statistics. undefined when it can't be counted
   */
  public async valueToDate(at: number, kind: 'group_by' | 'statistics'): Promise<number | null | undefined> {
    if (kind === 'group_by') {
      if (!this._ungrouped) return undefined;
      const { points, from, to } = this._ungrouped;
      const start = bucketStarts(from, to, this._groupByDuration, this._timezone)
        .filter((ts) => ts < at)
        .pop();
      if (start === undefined) return null;
      return this._func(pointsToDate(points, start, at, !!this._config.group_by.start_with_last), at);
    }
    const period = this.statisticsPeriod;
    // shortcut: the rows aren't transformed, so a series with a transform keeps its whole bucket
    if (!period || this._config.transform) return undefined;
    const start = periodStart(at, period, this._hass?.config.time_zone);
    const key = `${start}:${Math.floor(at / (5 * 60 * 1000))}`;
    if (this._toDate?.key !== key) {
      const value = this._fetchStatistics(new Date(start), new Date(at), 'hour').then((rows) =>
        rows ? sumToDate(rows, at) : null,
      );
      this._toDate = { key, value };
      // A failed request is asked again next time
      value.catch(() => {
        if (this._toDate?.value === value) this._toDate = undefined;
      });
    }
    return this._toDate.value;
  }

  /** Lowest and highest points from start to end, of the points in the chart only (see historyInside) */
  public minMaxWithTimestamp(
    start: number,
    end: number,
    offset: number,
  ): { min: HistoryPoint; max: HistoryPoint } | undefined {
    return this._minMax(start, end, offset, true);
  }

  // The history, or a band's low and high edges, with (`inside`) or without the points that only draw the line
  private _points(inside: boolean): EntityCachePoints[] {
    const cut = (points: EntityCachePoints, before: number, after: number) =>
      inside ? points.slice(before, points.length - after) : points;
    if (this._computedLow && this._computedHigh) {
      return [this._computedLow, this._computedHigh].map((edge) => cut(edge, this._bandLeadIn, this._bandLeadOut));
    }
    return this._computedHistory ? [cut(this._computedHistory, this._leadIn, this._leadOut)] : [];
  }

  private _minMax(
    start: number,
    end: number,
    offset: number,
    inside: boolean,
  ): { min: HistoryPoint; max: HistoryPoint } | undefined {
    if (!this._computedHistory) return undefined;
    // A band that follows other series: from the lowest to the highest of them and of its entity edges, not its states.
    // shortcut: in the window of the band, not of a followed series with its own offset; fine while none has one
    if (this.followed) return widest(this._followedRanges((graph) => graph._minMax(start, end, offset, inside)));
    let minMax: { min: HistoryPoint; max: HistoryPoint } | undefined;
    const carryIn = this.carriesIn;
    const line = this._config.type !== 'column';
    const points = this._points(inside);
    if (points.length === 2) {
      // A band goes from its low to its high edge
      const low = minMaxOf(points[0], start, end, carryIn, line);
      const high = minMaxOf(points[1], start, end, carryIn, line);
      minMax = low && high ? { min: low.min, max: high.max } : undefined;
    } else {
      minMax = minMaxOf(points[0], start, end, carryIn, line);
    }
    if (!minMax) return undefined;
    if (offset) {
      if (minMax.min[0]) minMax.min[0] -= offset;
      if (minMax.max[0]) minMax.max[0] -= offset;
    }
    return minMax;
  }

  /**
   * Whether the state in effect at the start counts in the extremas and header stats (see windowPoints): a raw
   * series enters the chart with it. Not a group_by bucket, which is on the start, nor statistics, whose point before
   * the start only leads the line in.
   */
  public get carriesIn(): boolean {
    return this._config.group_by.func === 'raw' && !this._config.statistics;
  }

  // Statistics led in by their last periods before the start and out by the first ones after the end, so that the line
  // goes from edge to edge. Not a column or a candle, which would be drawn cut in half, nor the edges of a band from
  // `range`, whose parent couldn't tell their points outside the chart
  private get _leadsIn(): boolean {
    const { statistics, group_by: groupBy, type } = this._config;
    return !!statistics && groupBy.func === 'raw' && type !== 'column' && type !== 'candlestick' && !this._edge;
  }

  /**
   * Lowest and highest points of what the chart draws from start to end: with the last point before the start and the
   * first one after the end, where the line goes from the edges of the chart, like in HA's charts.
   */
  public minMaxWithTimestampForYAxis(start: number, end: number): { min: HistoryPoint; max: HistoryPoint } | undefined {
    if (!this._computedHistory || this._computedHistory.length === 0) return undefined;
    // Each followed series has its own points before and after the window
    if (this.followed) return widest(this._followedRanges((graph) => graph.minMaxWithTimestampForYAxis(start, end)));
    const points = this._points(false);
    const before = Math.min(...points.map((p) => p.filter(([ts]) => ts < start).pop()?.[0] ?? start));
    const after = Math.max(...points.map((p) => p.find(([ts]) => ts > end)?.[0] ?? end));
    return this._minMax(before, after, 0, false);
  }

  // The browser cache is read on the first load only: later updates start from the copy kept here
  private async _getCache<T extends EntityEntryCache | StateEntryCache = EntityEntryCache>(key: string): Promise<T | undefined> {
    if (this._cached) return { ...(this._cached.data as T) };
    // A browser storage that can't be read must not stop the load: Home Assistant has the whole history
    const data = await historyCache.getItem<T>(`${key}_${this.dataKey}-raw`).catch((err) => log(err));
    if (data && isStale(data, pjson.version, Date.now())) return undefined;
    // Not written yet: the next update writes it, so a series reloaded often still keeps the cache up to date
    if (data) this._cached = { data, written: -Infinity };
    return data ?? undefined;
  }

  // Written at most once a minute: reading and writing a long history each update is slow. A reload from an
  // older entry fetches what it misses, from the entry's last_updated on.
  // A cache that can't be written is emptied, and the series carries on without it
  private async _setCache<T = EntityEntryCache>(key: string, data: T): Promise<void> {
    const now = Date.now();
    const write = !this._cached || now - this._cached.written >= CACHE_WRITE_EVERY;
    this._cached = { data, written: write ? now : (this._cached?.written ?? now) };
    if (!write) return;
    await historyCache.setItem(`${key}_${this.dataKey}-raw`, data).catch((err) => {
      log(err);
      return historyCache.clear().catch(log);
    });
  }

  // The state, or the attribute when the series has one, of a history entry or of the entity
  private _rawState(item: HassHistoryEntry | HassEntityState): unknown {
    return this._config.attribute ? item.attributes?.[this._config.attribute] : item.state;
  }

  // When a history entry's state changed, or its attributes: a transform may read them
  private _changeTime(item: HassHistoryEntry): number {
    return new Date(this._config.attribute || this._config.transform ? item.last_updated : item.last_changed).getTime();
  }

  // Loads the data when it isn't there yet: several calls meanwhile are one load. Buckets are counted from the end of
  // the window: grouped again for another one, else they don't line up with those of the series that load now
  public async loadOnce(start: Date, end: Date, live = false): Promise<void> {
    if (this._running) await this.settled();
    const regroup = this._config.group_by.func !== 'raw' && this._loadedTo !== end.getTime();
    if (!this.loaded || regroup) await this._updateHistory(start, end, live);
  }

  /** Home Assistant has new statistics, the `hourly` ones too or only those of 5 minutes: the next update asks for them */
  public newStatistics(hourly: boolean): void {
    if (hourly || this._config.statistics?.period === '5minute') this._asked = undefined;
    this._edges?.forEach((edge) => edge.newStatistics(hourly));
  }

  // Once no update runs or waits any more
  public async settled(): Promise<void> {
    await this._queue.catch(() => undefined);
  }

  // `live`: the window is up to now, see HistoryFeed
  public async _updateHistory(start: Date, end: Date, live = false): Promise<boolean> {
    if (!this._entityState) return false;
    // An update asked for while another one runs (the card rebuilt while loading) waits for it, then loads its own
    // data: two at once would mix their results, and one turned away would leave its chart without data.
    // Only one waits, for the last window asked for: they would pile up when they are asked for faster than they load.
    // A failed update (network drop, HA restart...) doesn't stop the next ones.
    if (this._waiting) {
      this._waiting.window = [start, end, live];
      return this._waiting.update;
    }
    const waiting = { window: [start, end, live] as [Date, Date, boolean], update: Promise.resolve(false) };
    if (this._running) this._waiting = waiting;
    this._running = true;
    waiting.update = this._queue
      .catch(() => undefined)
      .then(() => {
        if (this._waiting === waiting) this._waiting = undefined;
        this._running = true;
        const [from, to, isLive] = waiting.window;
        this._live = isLive;
        if (this._config.timeline) return this._fetchStates(from, to);
        return this._edges ? this._fetchBand(this._edges, from, to) : this._fetchAndComputeHistory(from, to);
      })
      .then((hasData) => {
        this.loaded = true;
        this._loadedTo = waiting.window[1].getTime();
        return hasData;
      })
      .finally(() => (this._running = false));
    this._queue = waiting.update;
    return waiting.update;
  }

  // A rangeArea series with a `range`: its value (unless band_only) and the band between the histories of its edges
  private async _fetchBand(edges: GraphEntry[], start: Date, end: Date): Promise<boolean> {
    const [hasValue] = await Promise.all([
      this._config.band_only ? false : this._fetchAndComputeHistory(start, end),
      ...edges.map((edge) => edge._updateHistory(start, end, this._live)),
    ]);
    // An edge that follows another series: the card makes the band (see band-edges.ts)
    if (edges.length < 2) return hasValue || edges.some((edge) => edge.history.length > 0);
    const band = mergeEdges(edges[0].history, edges[1].history, curveBetween(this._config.curve));
    this._computedLow = band.low;
    this._computedHigh = band.high;
    // The edges have no point outside the chart (see _leadsIn)
    [this._bandLeadIn, this._bandLeadOut] = [0, 0];
    // No value of its own: null points on the band's timestamps, so that the band sizes the chart like a history
    if (this._config.band_only) {
      this._computedHistory = band.low.map(([x]): HistoryPoint => [x, null]);
      [this._leadIn, this._leadOut] = [0, 0];
    }
    return hasValue || band.low.length > 0;
  }

  private async _fetchAndComputeHistory(start: Date, end: Date): Promise<boolean> {
    // Already checked in _updateHistory(), but TS doesn't carry the narrowing
    // across methods, so _entityState needs to be checked again here.
    if (!this._entityState) return false;
    // The days and months of statistics are Home Assistant's: the same dates there, wherever the browser is
    if (this._slot && this._cycleTimezone !== this._timezone) {
      [start, end] = [start, end].map((date) => moment(date).tz(this._cycleTimezone as string, true).toDate());
    }
    let startHistory = new Date(start);
    const starts = this._slot && cycleStarts(start.getTime(), end.getTime(), this._slot, this._cycleTimezone);
    if (starts) {
      if (starts.length < 3) return this._keepSlots([], start, end, []);
      startHistory = new Date(starts[0]);
    } else if (this._config.group_by.func !== 'raw') {
      startHistory = new Date(historyStart(start.getTime(), end.getTime(), this._groupByDuration, this._timezone));
    }

    if (this._config.ignore_history) {
      const value = this._value(this._rawState(this._entityState), this._entityState);
      this._computedHistory = [[new Date(this._entityState.last_updated).getTime(), value]];
      return true;
    }

    let history: EntityEntryCache | undefined = undefined;
    let leadIn = 0;
    let leadOut = 0;
    let lowData: EntityCachePoints | undefined;
    let highData: EntityCachePoints | undefined;
    let openData: EntityCachePoints | undefined;
    const candle = this._config.type === 'candlestick';

    if (this._config.data_generator) {
      history = await this._generateData(start, end);
      if (this.givesPairs) {
        this._computedHistory = generatedPairs(history.data, (raw) => (typeof raw === 'number' ? raw : this._value(String(raw))));
        return this._computedHistory.length > 0;
      }
      if (this._config.type === 'rangeArea') {
        const band = splitGeneratedRange(history.data);
        [history.data, lowData, highData] = [band.history, band.low, band.high];
      } else if (candle) {
        const candles = splitGeneratedCandles(history.data);
        [history.data, openData, highData, lowData] = [candles.history, candles.open, candles.high, candles.low];
      }
      const timed = this._cycle ? 'cycle' : this._config.group_by.func !== 'raw' ? 'group_by.func' : undefined;
      let grid = this.givesRows ? generatedGrid(history.data, this._name, timed, (raw) => (typeof raw === 'number' ? raw : this._value(String(raw)))) : undefined;
      if (!grid && this._config.type !== 'rangeArea' && !candle) {
        // Text values are states, numbers in text are numbers. What comes after the value stays (see pointFromObject)
        history.data = history.data.map((point) =>
          Array.isArray(point) && typeof point[1] === 'string'
            ? ([point[0], this._value(point[1]), ...point.slice(2)] as unknown as HistoryPoint)
            : point,
        );
      }
      let named: ReturnType<typeof generatedSlots> = grid
        ? { slots: grid.rows.flatMap(({ slots }) => slots), error: grid.error }
        : this.namesSlots
          ? generatedSlots(history.data, this._name, timed)
          : undefined;
      // Nothing after names: no slots, rather than one of its own
      if (this.slots && !this._cycle && !history.data.length) {
        named = { slots: [] };
        if (this.grid) grid = { rows: [] };
      }
      if (this.givesRows && !named && !this._cycle && history.data.length) {
        named = { slots: [], error: `${this._name}.data_generator: on a heatmap, gives [column, value] or [row, column, value] with names as text, or the times of a cycle` };
      }
      // Only now: a run that failed leaves the slots it had
      this.slots = named?.slots;
      this.grid = grid?.rows;
      this.slotsError = named?.error;
      if (named) {
        this._computedHistory = undefined;
        return named.slots.length > 0;
      }
    } else {
      let skipInitialState = false;

      history = this._cache ? await this._getCache(this._entityID) : undefined;

      if (history && history.span === this._graphSpan) {
        const currDataIndex = history.data.findIndex(
          (item) => item && new Date(item[0]).getTime() > startHistory.getTime(),
        );
        if (currDataIndex !== -1) {
          // skip initial state when fetching recent/not-cached data
          skipInitialState = true;
        }
        if (currDataIndex > 4) {
          // >4 so that the graph has some more history
          history.data = history.data.slice(currDataIndex === 0 ? 0 : currDataIndex - 4);
        } else if (currDataIndex === -1) {
          // there was no state which could be used in current graph so clearing
          history.data = [];
        }
      } else {
        history = undefined;
      }
      const lastCachedPoint = history?.data?.[history.data.length - 1];

      // if data in cache, get data from the last entry fetched + 1ms. HA stamps the state in effect at the start with the start.
      const fetchStart = lastCachedPoint ? new Date((history?.last_updated ?? lastCachedPoint[0]) + 1) : startHistory;
      const fetchEnd = end;

      let newStateHistory: EntityCachePoints = [];
      let updateGraphHistory = false;
      let lastUpdated = history?.last_updated;
      // rangeArea and candlestick from statistics: their min and max. Statistics are never cached, so they are always fetched whole.
      const minMax = this._config.type === 'rangeArea' || (candle && !!this._config.statistics);
      lowData = minMax ? [] : undefined;
      highData = minMax ? [] : undefined;
      let lastLow: number | null = null;
      let lastHigh: number | null = null;
      let lastNonNull: number | null = lastCachedPoint?.[1] ?? null;

      if (this._config.statistics) {
        const leadsIn = this._leadsIn;
        const newHistory = await this._fetchPeriodOnce(fetchStart, fetchEnd, leadsIn);
        if (newHistory && newHistory.length > 0) {
          updateGraphHistory = true;
          // In the bucket on the calendar they start in
          const align = this._slot ? 'start' : this._config.statistics.align;
          const period = this.statisticsPeriod;
          // HA writes no row for a period without a valid state: an empty row for each marks the gap, as unavailable
          // does in the history. Periods follow HA's calendar (months, DST), in its time zone.
          const rowPeriod = (row: StatisticValue) => (row.start < this._hourlyBefore ? 'hour' : period);
          const rows = newHistory.flatMap((item, i) => {
            if (i === 0) return [item];
            const empties: StatisticValue[] = [];
            let start = newHistory[i - 1].end;
            // Where hours meet 5 minutes, the two don't leave a gap
            const step = statisticsPeriodDuration(rowPeriod(item));
            while (rowPeriod(newHistory[i - 1]) === rowPeriod(item) && start < item.start) {
              const end = Math.min(addDuration(start, step, this._hass?.config.time_zone), item.start);
              empties.push({
                ...item,
                start,
                end,
                mean: null,
                min: null,
                max: null,
                sum: null,
                state: null,
                change: null,
              });
              start = end;
            }
            return [...empties, item];
          });
          newStateHistory = rows.map((item) => {
            let stateParsed: number | null = null;
            [lastNonNull, stateParsed] = this._transformAndFill(
              item[this._config.statistics?.type || DEFAULT_STATISTICS_TYPE],
              item,
              lastNonNull,
            );
            const displayDate = drawnAt(item, rowPeriod(item), align);
            if (lowData && highData) {
              let low: number | null = null;
              let high: number | null = null;
              [lastLow, low] = this._transformAndFill(item.min, item, lastLow);
              [lastHigh, high] = this._transformAndFill(item.max, item, lastHigh);
              lowData.push([displayDate, low]);
              highData.push([displayDate, high]);
            }
            return [displayDate, !Number.isNaN(stateParsed) ? stateParsed : null];
          });
          if (leadsIn) {
            // In the chart: the periods HA gives for it, from its start to before its end. Around them, only the periods
            // the line needs to reach its edges.
            const [from, to] = [startHistory.getTime(), end.getTime()];
            const first = rows.findIndex((row) => row.start >= from);
            let last = rows.length - 1;
            while (last >= 0 && rows[last].start >= to) last--;
            let keep = first;
            while (keep > 0 && newStateHistory[keep][0] > from) keep--;
            let stop = last;
            // With `extend_to: false`, the line ends at its last point in the chart (#1412)
            while (this._config.extend_to !== false && stop >= 0 && stop < rows.length - 1 && newStateHistory[stop][0] < to) stop++;
            const empty = first === -1 || first > last;
            [leadIn, leadOut] = empty ? [0, 0] : [first - keep, stop - last];
            const cut = (points: EntityCachePoints) => (empty ? [] : points.slice(keep, stop + 1));
            newStateHistory = cut(newStateHistory);
            lowData = lowData && cut(lowData);
            highData = highData && cut(highData);
          }
        }
      } else {
        const newHistory = await this._fetchRecent(
          fetchStart,
          fetchEnd,
          this._config.attribute || this._config.transform ? false : skipInitialState,
        );
        if (newHistory && newHistory[0] && newHistory[0].length > 0) {
          updateGraphHistory = true;
          /*
          hack because HA doesn't return anything if skipInitialState is false
          when retrieving for attributes so we retrieve it and we remove it.
          */
          if ((this._config.attribute || this._config.transform) && skipInitialState) {
            newHistory[0].shift();
          }
          const lastEntry = newHistory[0][newHistory[0].length - 1];
          if (lastEntry) lastUpdated = new Date(lastEntry.last_updated).getTime();
          newStateHistory = newHistory[0].map((item) => {
            let stateParsed: number | null = null;
            [lastNonNull, stateParsed] = this._transformAndFill(this._rawState(item) ?? null, item, lastNonNull);
            return [this._changeTime(item), !Number.isNaN(stateParsed) ? stateParsed : null];
          });
        }
      }

      if (updateGraphHistory) {
        if (history?.data.length) {
          history.span = this._graphSpan;
          history.last_fetched = new Date();
          history.card_version = pjson.version;
          // A new array: the one kept in memory may be the history drawn now
          history.data = history.data.concat(newStateHistory);
          history.last_updated = lastUpdated;
        } else {
          history = {
            span: this._graphSpan,
            card_version: pjson.version,
            last_fetched: new Date(),
            last_updated: lastUpdated,
            data: newStateHistory,
          };
        }

        if (this._cache) await this._setCache(this._entityID, history);
      }

      // After the cache, which only keeps the history
      const first = history?.data[0]?.[0] ?? Infinity;
      if (first > startHistory.getTime() && canReadOlder(this._config, this._entityState.attributes)) {
        const { func } = this._config.group_by;
        const older = await this._fetchOlder(startHistory.getTime(), end.getTime(), first, candle ? ['raw', 'min', 'max'] : [func]);
        if (older?.[0].length) {
          const recent = history?.data ?? [];
          if (candle) [lowData, highData] = [older[1].concat(recent), older[2].concat(recent)];
          history = {
            ...(history ?? { span: this._graphSpan, card_version: pjson.version, last_fetched: new Date() }),
            data: older[0].concat(recent),
          };
        }
      }
    }

    this._computedLow = undefined;
    this._computedHigh = undefined;
    this._computedOpen = undefined;
    this._ungrouped = undefined;
    // Only raw statistics lead in and out, which aren't bucketed below
    [this._leadIn, this._leadOut] = [leadIn, leadOut];
    [this._bandLeadIn, this._bandLeadOut] = [leadIn, leadOut];
    if (!history || history.data.length === 0) {
      this._computedHistory = undefined;
      return this._slot ? this._keepSlots([], start, end, starts || []) : false;
    }
    if (candle) {
      // A candle opens and closes on the value of the series; from a history, its high and low are its states too
      openData ??= history.data;
      lowData ??= history.data;
      highData ??= history.data;
    }
    if (this._config.group_by.func !== 'raw') {
      const cache = history;
      // A bucket ends where the next starts, the last one at the end of the graph, and none after now
      const limit = this._config.data_generator ? Infinity : Date.now();
      const bucketed = (data: EntityCachePoints, func: (items: EntityCachePoints, end: number) => number | null) =>
        this._dataBucketer({ ...cache, data }, startHistory, end, starts || undefined).map(
          (bucket, i, all): HistoryPoint => [
            bucket.timestamp,
            func(bucket.data, Math.min(all[i + 1]?.timestamp ?? end.getTime(), limit)),
          ],
        );
      if (starts) {
        // A bucket of nulls has no value, where a sum of them is 0
        const values = bucketed(history.data, (items, bucketEnd) =>
          items.every(([, value]) => value === null) ? null : this._func(items, bucketEnd),
        );
        return this._keepSlots(values.map(([ts, value], i) => ({ start: ts, end: starts[i + 2], value })), start, end, starts);
      }
      const res = bucketed(history.data, (items, bucketEnd) => this._func(items, bucketEnd));
      this._ungrouped = { points: history.data, from: startHistory.getTime(), to: end.getTime() };
      // A bucket of a band spans from its lowest low to its highest high
      let low = lowData && bucketed(lowData, (items) => this._minimum(items));
      let high = highData && bucketed(highData, (items) => this._maximum(items));
      let open = openData && bucketed(openData, (items) => this._first(items));
      if ([undefined, 'line', 'area', 'rangeArea', 'candlestick'].includes(this._config.type)) {
        let skip = 0;
        while (skip < res.length && res[skip][1] === null) skip++;
        res.splice(0, skip);
        low = low?.slice(skip);
        high = high?.slice(skip);
        open = open?.slice(skip);
      }
      this._computedHistory = res;
      this._computedLow = low;
      this._computedHigh = high;
      this._computedOpen = open;
    } else {
      this._computedHistory = history.data;
      this._computedLow = lowData;
      this._computedHigh = highData;
      this._computedOpen = openData;
    }
    return true;
  }

  // The time zone of the slots of a cycle: the chart's, but the days and months of statistics are Home Assistant's. So
  // are those of an xy chart, whatever they come from: its two sides pair by the start of the day
  private get _cycleTimezone(): string | undefined {
    const days = typeof this._config.point_slot === 'string' || ['day', 'month'].includes(this._config.statistics?.period ?? '');
    return days ? this._hass?.config.time_zone : this._timezone;
  }

  // What the buckets on the calendar are for: the slots of a cycle, or the points of an xy chart, those that are over
  private _keepSlots(buckets: Parameters<typeof foldCycle>[0], start: Date, end: Date, starts: number[]): boolean {
    if (this._cycle) return this._foldCycle(buckets, start, end, starts);
    const until = this._until(end);
    const over = buckets.filter((bucket) => bucket.end <= until).map(({ start: ts, value }): HistoryPoint => [ts, value]);
    this._computedHistory = over.length ? over : undefined;
    return over.some(([, value]) => value !== null);
  }

  // Up to when a bucket is over: now, or the end of a window in the past. The points of a data_generator all are, those to come too
  private _until(end: Date): number {
    return this._config.data_generator ? end.getTime() : Math.min(Date.now(), end.getTime());
  }

  // The slots of a `cycle`, all of them, from its buckets in the window from `start` to `end`, in the rows of its `rows`. Whether one
  // has a value. `starts`: see cycleStarts
  private _foldCycle(buckets: Parameters<typeof foldCycle>[0], start: Date, end: Date, starts: number[]): boolean {
    const cycle = this._cycle as Cycle;
    const weekStart = firstWeekday(this._hass?.locale);
    const until = this._until(end);
    const format = { ...this.cycleFormat(), weekStart };
    const labels = cycleLabels(cycle, format);
    const slotsOf = (cells: (number | null)[]) => labels.map((label, i): GeneratedSlot => [label, cells[i]]);
    const { rows } = this._config;
    if (rows) {
      const folded = foldRows(buckets, starts.slice(1, -1), cycle, rows, start.getTime(), until, this._cycleTimezone, weekStart);
      const names = rowLabels(rows, folded.map(({ start }) => start), format, this._cycleTimezone);
      this.grid = folded.map(({ values }, i) => ({ name: names[i], slots: slotsOf(values) }));
      this.slots = this.grid.flatMap(({ slots }) => slots);
    } else {
      this.slots = slotsOf(foldCycle(buckets, cycle, until, this._cycleTimezone, weekStart));
    }
    this.ticks = cycleTicks(cycle, format);
    this._computedHistory = undefined;
    return this.slots.some(([, value]) => value !== null);
  }

  // Timeline series: the raw states as text, cached like the numeric history.
  private async _fetchStates(start: Date, end: Date): Promise<boolean> {
    if (this._config.data_generator) {
      this._states = generatedStates((await this._generateData(start, end)).data);
      return this._states.length > 0;
    }
    const cached = this._cache ? await this._getCache<StateEntryCache>(this._entityID) : undefined;
    const usable = cached?.span === this._graphSpan ? cached : undefined;
    const resumed = resumeStateCache(usable?.data, start.getTime(), usable?.last_updated);
    const readsMore = !!(this._config.attribute || this._config.transform);
    const fetched = await this._fetchRecent(
      new Date(resumed.fetchStart),
      end,
      readsMore ? false : resumed.skipInitialState,
    );
    const entries = fetched?.[0] ? [...fetched[0]] : [];
    // HA returns nothing for attributes with skip_initial_state, so it is fetched and removed here.
    if (readsMore && resumed.skipInitialState) entries.shift();
    const newPoints: StatePoint[] = entries.map((item) => {
      let value = this._rawState(item);
      if (this._config.transform) value = this._applyTransform(value, item);
      return [this._changeTime(item), timelineState(value)];
    });
    const points = [...resumed.points, ...newPoints];
    const lastEntry = entries[entries.length - 1];
    if (this._cache && newPoints.length > 0) {
      const toCache: StateEntryCache = {
        span: this._graphSpan,
        card_version: pjson.version,
        last_fetched: new Date(),
        last_updated: lastEntry && new Date(lastEntry.last_updated).getTime(),
        data: points,
      };
      await this._setCache(this._entityID, toCache);
    }
    this._states = points.length > 0 ? points : undefined;
    return points.length > 0;
  }

  private _transformAndFill(
    currentState: unknown,
    item: HassHistoryEntry | StatisticValue,
    lastNonNull: number | null,
  ): [number | null, number | null] {
    let stateParsed = this._value(currentState, item);
    if (stateParsed === null) {
      if (this._config.fill_raw === 'zero') {
        stateParsed = 0;
      } else if (this._config.fill_raw === 'last') {
        stateParsed = lastNonNull;
      }
    } else {
      lastNonNull = stateParsed;
    }
    return [lastNonNull, stateParsed];
  }

  // The number drawn for a state: what the transform returns, else the number of a state that isn't one (stateValue)
  private _value(state: unknown, item?: HassHistoryEntry | StatisticValue | HassEntityState): number | null {
    const mapped = stateValue(state, this._config.state_map);
    if (mapped !== undefined) this.ofStates = true;
    if (this._config.transform && item) return parseState(this._applyTransform(state, item));
    return mapped ?? parseState(state);
  }

  private _applyTransform(
    value: unknown,
    historyItem: HassHistoryEntry | StatisticValue | HassEntityState,
  ): number | null {
    // Compiled on first use, not in the constructor: a mistake in the code shows when the data loads, as it always did
    this._transform ??= new Function(
      'x',
      'hass',
      'entity',
      'variables',
      `'use strict'; ${this._config.transform}`,
    ) as Transform;
    return this._transform.call(this, value, this._hass, historyItem, this._variables);
  }

  private async _fetchRecent(
    start: Date | undefined,
    end: Date | undefined,
    skipInitialState: boolean,
  ): Promise<HassHistory | undefined> {
    const attributes = !!(this._config.attribute || this._config.transform);
    if (this._live && this._hass && start) {
      this._feed ??= new HistoryFeed(this._hass.connection, this._entityID, attributes, () => this._onNewStates?.());
      const states = await this._feed.since(start.getTime(), {
        initial: !skipInitialState,
        // The cache has what came before: the next updates only ask for what comes after it
        keep: !this._cache,
        current: new Date(this._entityState?.last_updated ?? 0).getTime(),
      });
      return states.length ? [states as [HassHistoryEntry]] : [];
    }
    let url = 'history/period';
    if (start) url += `/${start.toISOString()}`;
    url += `?filter_entity_id=${this._entityID}`;
    if (end) url += `&end_time=${end.toISOString()}`;
    if (skipInitialState) url += '&skip_initial_state';
    url += '&significant_changes_only=0';
    // The attributes are only read for an attribute or by the transform (which gets the whole entry): they can be
    // large (lists of prices, forecasts) and come with every state. Not `minimal_response`: it drops the entries
    // that repeat the same state, which the lines and `group_by` count.
    if (!attributes) url += '&no_attributes';
    return this._hass?.callApi('GET', url);
  }

  // The answer of the `data_action`, if any
  private async _actionResponse(start: Date, end: Date): Promise<unknown> {
    if (!this._config.data_action) return undefined;
    try {
      const response = await callDataAction(this._config.data_action, this._entityID, this._codeHass, start, end);
      this.actionError = undefined;
      return response;
    } catch (e) {
      if (e instanceof DataActionError) this.actionError = e.message;
      throw e;
    }
  }

  private async _generateData(start: Date, end: Date): Promise<EntityEntryCache> {
    const response = await this._actionResponse(start, end);
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    let data;
    try {
      const datafn = new AsyncFunction(
        'entity',
        'start',
        'end',
        'hass',
        'moment',
        'variables',
        // Only with a data_action: a generator may have its own `const response`, which would be a syntax error
        ...(this._config.data_action ? ['response'] : []),
        `'use strict'; ${this._config.data_generator}`,
      );
      // Nothing, like an attribute that isn't there yet: no points
      data = (await datafn(this._entityState, start, end, this._hass, moment, this._variables, response)) ?? [];
    } catch (e) {
      const generator = this._config.data_generator || '';
      const funcTrimmed = generator.length <= 100 ? generator.trim() : `${generator.trim().substring(0, 98)}...`;
      if (!(e instanceof Error)) throw new Error(`${errorText(e)} in '${funcTrimmed}'`);
      e.message = `${e.name}: ${e.message} in '${funcTrimmed}'`;
      e.name = 'Error';
      throw e;
    }
    // A Date or date string timestamp becomes a number, which time_delta and offsets can add to (#1225)
    if (Array.isArray(data) && !this.givesPairs) {
      // rangeArea and candlestick points are arrays only, their checks reject anything else
      const objects = this._config.type !== 'rangeArea' && this._config.type !== 'candlestick';
      data = data
        .map((point) => (objects ? pointFromObject(point) : point))
        // A name of a slot stays text (see namesSlots)
        .map((point) =>
          Array.isArray(point) && !(this.namesSlots && typeof point[0] === 'string') ? [new Date(point[0]).getTime(), ...point.slice(1)] : point,
        );
    }
    return {
      span: 0,
      card_version: pjson.version,
      last_fetched: new Date(),
      data,
    };
  }

  // The part of the chart before `first`, the first state of the history, from the hourly statistics: Home Assistant
  // gives the state in effect at the start of the chart unless its history is purged. One list of points per func.
  private async _fetchOlder(
    start: number,
    end: number,
    first: number,
    funcs: GroupByFunc[],
  ): Promise<EntityCachePoints[] | undefined> {
    const [from, to] = olderWindow(start, Math.min(first, end));
    try {
      if (!this._older || this._older.to !== to || this._older.from > from) {
        const rows = (await this._fetchStatistics(new Date(from), new Date(to), 'hour')) ?? [];
        this._older = { from, to, rows };
      }
      const increasing = this._entityState?.attributes.state_class === 'total_increasing';
      const { rows } = this._older;
      return funcs.map((func) => {
        let lastNonNull: number | null = null;
        return olderPoints(rows, func, first, increasing).map(([ts, value]): HistoryPoint => {
          const at = new Date(ts).toISOString();
          const state = value === null ? 'unavailable' : String(value);
          let parsed: number | null = null;
          [lastNonNull, parsed] = this._transformAndFill(
            state,
            { state, attributes: {}, last_changed: at, last_updated: at },
            lastNonNull,
          );
          return [ts, parsed];
        });
      });
    } catch (err) {
      // The history is still there to draw
      log(err);
      return undefined;
    }
  }

  // _fetchPeriod, asked only once while the window holds the same periods and Home Assistant has no new ones
  private _fetchPeriodOnce(start: Date, end: Date, leadIn: boolean): Promise<StatisticValue[] | undefined> {
    const period = this._config.statistics?.period ?? DEFAULT_STATISTICS_PERIOD;
    const key = [start, end].map((date) => periodStart(date.getTime(), period, this._hass?.config.time_zone)).join();
    if (this._asked?.key === key) return this._asked.rows;
    const asked = { key, rows: this._fetchPeriod(start, end, leadIn) };
    this._asked = asked;
    asked.rows.catch(() => {
      if (this._asked === asked) this._asked = undefined;
    });
    return asked.rows;
  }

  // The statistics of the series. Home Assistant purges the 5-minute ones along with the history: where the hourly ones go
  // further back, a line shows them before the 5-minute ones. Columns and changes of both can't mix: when the range
  // selector picked 5 minutes, their whole window is hourly
  // `leadIn`: two periods earlier and later too, which always hold the last one drawn before the start and the first
  // one after the end, whatever the align
  private async _fetchPeriod(start: Date, end: Date, leadIn = false): Promise<StatisticValue[] | undefined> {
    const moved = (date: Date, period: StatisticsPeriod | undefined, times: number) =>
      leadIn ? new Date(subtractDuration(date.getTime(), statisticsPeriodDuration(period), times, this._timezone)) : date;
    const from = (period: StatisticsPeriod | undefined) => moved(start, period, 2);
    const to = (period: StatisticsPeriod | undefined) => moved(end, period, -2);
    const { period, type, align } = this._config.statistics || {};
    const rows = await this._fetchStatistics(from(period), to(period), period);
    const first = rows?.find((row) => row.end > start.getTime())?.start ?? Infinity;
    // Not on the calendar: the hours would only count in the first of their buckets
    const line = !this._slot && ['line', 'area', 'rangeArea'].includes(this._config.type || 'line') && type !== 'change';
    this._hourlyBefore = -Infinity;
    this._loadedPeriod = period;
    if (period === '5minute' && (line || this._config.period_picked) && first - start.getTime() >= 5 * 60 * 1000) {
      const hourly = await this._fetchStatistics(from('hour'), to('hour'), 'hour');
      // The hourly ones in the window go further back: those before it only lead the line in
      const firstHourly = hourly?.find((row) => row.start >= start.getTime());
      if (hourly && firstHourly && firstHourly.end <= first) {
        if (!line || !rows?.length) {
          this._loadedPeriod = 'hour';
          return hourly;
        }
        // Like the history filled from them (see olderPoints): the hours drawn before the first 5 minutes
        const seam = drawnAt(rows[0], period, align);
        this._hourlyBefore = rows[0].start;
        return [...hourly.filter((row) => drawnAt(row, 'hour', align) < seam), ...rows];
      }
    }
    return rows;
  }

  private async _fetchStatistics(
    start: Date | undefined,
    end: Date | undefined,
    period: StatisticsPeriod = DEFAULT_STATISTICS_PERIOD,
  ): Promise<StatisticValue[] | undefined> {
    const statistics = await this._hass?.callWS<Statistics>({
      type: 'recorder/statistics_during_period',
      start_time: start?.toISOString(),
      end_time: end?.toISOString(),
      statistic_ids: [this._entityID],
      period,
    });
    if (statistics && this._entityID in statistics) {
      // By day, week or month, HA also returns the period starting right on end_time: it is after the chart
      return statistics[this._entityID].filter((row) => !end || row.start < end.getTime());
    }
    return undefined;
  }

  // `starts`: of the buckets of a cycle, else counted back from the end
  private _dataBucketer(
    history: EntityEntryCache,
    from: Date,
    to: Date,
    starts = bucketStarts(from.getTime(), to.getTime(), this._groupByDuration, this._timezone),
  ): HistoryBuckets {
    const buckets: HistoryBuckets = starts.map((timestamp) => ({ timestamp, data: [] }));
    // Each entry goes into the last bucket starting at or before it. Entries before the first
    // bucket or at/after the start of the last one are dropped. Bucket timestamps are sorted,
    // so a binary search keeps this fast with many points and small group_by durations.
    // `before[i]`: the state strictly before bucket i starts: the last real one for start_with_last, the last one with
    // time_avg, which leaves the unavailable time out
    const before: (EntityCachePoints[number] | undefined)[] = [];
    const { func } = this._config.group_by;
    // On the calendar, the highest and the lowest count the state a bucket starts with, as the average does
    const extreme = !!this._slot && !this._config.statistics && (func === 'min' || func === 'max');
    const held = func === 'time_avg' || extreme;
    // The last point before the first bucket: a cached history has it there, where a fresh one has the state in
    // effect at the start of the first bucket. fill: last carries it either way.
    let beforeFirst: EntityCachePoints[number] | undefined;
    history?.data.forEach((entry) => {
      let lo = 0;
      let hi = buckets.length;
      // first index whose timestamp is > entry[0]
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (buckets[mid].timestamp > entry[0]) hi = mid;
        else lo = mid + 1;
      }
      if (lo > 0 && lo < buckets.length) buckets[lo - 1].data.push(entry);
      if (lo === 0 && (beforeFirst?.[0] ?? -Infinity) <= entry[0]) beforeFirst = entry;
      if ((entry[1] !== null || held) && lo < buckets.length && (before[lo]?.[0] ?? -Infinity) <= entry[0]) before[lo] = entry;
    });
    for (let i = 1; i < buckets.length; i++) before[i] ??= before[i - 1];
    let lastNonNullBucketValue: number | null = beforeFirst?.[1] ?? null;
    const now = new Date().getTime();
    const fill = this._config.group_by.fill;
    buckets.forEach((bucket, index) => {
      // `last` and `zero` don't fill the future, unless the data is generated
      const past = bucket.timestamp <= now || !!this._config.data_generator;
      // An empty bucket keeps its fill value: starting it too would turn `fill: zero` into a drop.
      // `held`: a past bucket always starts with the state it holds, its true average when empty. Unless it has its own
      // there, as the hourly statistics before the history do
      const start = before[index];
      const holds = held && past && bucket.data[0]?.[0] !== bucket.timestamp;
      if (start && ((this._config.group_by.start_with_last && bucket.data.length > 0) || holds)) {
        bucket.data.unshift([bucket.timestamp, start[1]]);
      }
      // `zero` fills a bucket without a value, whether it has no data or only unavailable states
      if (fill === 'zero' && past && bucket.data.length > 0 && bucket.data.every((entry) => entry[1] === null)) {
        bucket.data = bucket.data.map(([ts]) => [ts, 0]);
      }
      if (bucket.data.length === 0) {
        if (fill === 'last' && past) {
          bucket.data[0] = [bucket.timestamp, lastNonNullBucketValue];
        } else if (fill === 'zero' && past) {
          bucket.data[0] = [bucket.timestamp, 0];
        }
      } else {
        lastNonNullBucketValue = bucket.data[bucket.data.length - 1][1];
      }
    });
    buckets.shift();
    buckets.pop();
    // Empty buckets at the end aren't drawn, so extend_to carries the last value. A bucket holding an unavailable
    // state, or the one carried by `fill: last`, stays: the series ends on a gap, as without group_by (#1395).
    while (buckets.length > 0 && buckets[buckets.length - 1].data.length === 0) buckets.pop();
    if (fill === 'null') buckets.forEach((bucket) => bucket.data.length === 0 && bucket.data.push([bucket.timestamp, null]));
    return buckets;
  }

  private _sum(items: EntityCachePoints): number {
    return items.reduce((sum, [, value]) => sum + (value ?? 0), 0);
  }

  private _average(items: EntityCachePoints): number | null {
    const nonNull = this._filterNulls(items);
    if (nonNull.length === 0) return null;
    return this._sum(nonNull) / nonNull.length;
  }

  private _minimum(items: EntityCachePoints): number | null {
    let min: number | null = null;
    for (const [, value] of items) if (value !== null && (min === null || value < min)) min = value;
    return min;
  }

  private _maximum(items: EntityCachePoints): number | null {
    let max: number | null = null;
    for (const [, value] of items) if (value !== null && (max === null || value > max)) max = value;
    return max;
  }

  private _last(items: EntityCachePoints): number | null {
    return items.length === 0 ? null : items[items.length - 1][1];
  }

  private _first(items: EntityCachePoints): number | null {
    return items.length === 0 ? null : items[0][1];
  }

  private _median(items: EntityCachePoints) {
    const itemsDup = this._filterNulls([...items]).sort((a, b) => a[1] - b[1]);
    if (itemsDup.length === 0) return null;
    if (itemsDup.length === 1) return itemsDup[0][1];
    const mid = Math.floor((itemsDup.length - 1) / 2);
    if (itemsDup.length % 2 === 1) return itemsDup[mid][1];
    return (itemsDup[mid][1] + itemsDup[mid + 1][1]) / 2;
  }

  private _delta(items: EntityCachePoints): number | null {
    const max = this._maximum(items);
    const min = this._minimum(items);
    return max === null || min === null ? null : max - min;
  }

  private _diff(items: EntityCachePoints): number | null {
    const noNulls = this._filterNulls(items);
    const first = this._first(noNulls);
    const last = this._last(noNulls);
    return first === null || last === null ? null : last - first;
  }

  // Like Home Assistant's `total_increasing` sensors: a drop of more than 10% is a reset, counted from 0
  private _increase(items: EntityCachePoints): number | null {
    const values = this._filterNulls(items).map(([, value]) => value);
    if (values.length === 0) return null;
    let increase = 0;
    for (let i = 1; i < values.length; i++) {
      increase += values[i] < 0.9 * values[i - 1] ? values[i] : values[i] - values[i - 1];
    }
    return increase;
  }

  private _filterNulls(items: EntityCachePoints): [number, number][] {
    return items.filter((item): item is [number, number] => item[1] !== null);
  }
}

// A state as a number: null when it isn't one
function parseState(state: unknown): number | null {
  const parsed = parseFloat(state as string);
  return Number.isNaN(parsed) ? null : parsed;
}
