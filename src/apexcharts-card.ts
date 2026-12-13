import { LitElement, html, noChange, TemplateResult, PropertyValues, CSSResultGroup } from 'lit';
import { property, customElement } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { ClassInfo, classMap } from 'lit/directives/class-map.js';
import {
  ChartCardConfig,
  ChartCardSeriesConfig,
  ChartCardYAxis,
  EntityCachePoints,
  HistoryPoint,
  minmax_type,
  RangePoint,
  CandlePoint,
  YAxisBound,
  ActionHandlerDetail,
} from './types/types';
import { forwardHaptic, HomeAssistant } from 'custom-card-helpers';
import { historyCache } from './data/history-cache';
import * as pjson from '../package.json';
import { computeColor, computeColors } from './series/color';
import {
  computeName,
  seriesNames,
  seriesUpdates,
  computeTextColor,
  computeUom,
  formatApexDate,
  getLang,
  getPercentFromValue,
  is12Hour,
  log,
  mergeConfigTemplates,
  mergeDeepConfig,
  myFormatNumber,
  offsetData,
  objectPoints,
  invertData,
  prettyPrintTime,
  validateInterval,
  validateOffset,
  getLovelace,
  isUsingServerTimezone,
  serverTimeToChartTime,
  seriesShowWithDefaults,
} from './utils/utils';
import ApexCharts from 'apexcharts';
import { stylesApex } from './card/styles';
import { HassEntityState } from 'home-assistant-js-websocket';
import { runApexConfig, getBrushLayoutConfig, getLayoutConfig, timeTooltipOn } from './layouts/apex-layouts';
import { historyState, legendStates, rawState } from './series/series-state';
import { deepEqual } from './utils/deep-equal';
import { missedUpdates, sameWindow } from './data/kept-data';
import { nextUpdate } from './data/next-update';
import { CardKey, formatOffset, localize } from './i18n/localize';
import { evalString, evalText, isCode, liveHass, TrackedHass, trackedEntityChanged, usesEval } from './data/eval-hass';
import { hasCode, resolveCode } from './data/code-config';
import GraphEntry from './data/graphEntry';
import {
  headerActions,
  lookUpStatistics,
  refreshInterval,
  StatisticEntities,
  statisticIdsToLookUp,
  withStatisticEntities,
} from './data/statistic-entity';
import {
  ApexSeriesInternals,
  gestureAction,
  highlightSeriesAt,
  seriesHiddenAt,
  TOGGLE_SERIES,
  ISOLATE_SERIES,
  isolateSeriesAt,
  toggleSeriesAt,
} from './series/series-toggle';
import { CHANGE_STATS, headerStats, statColor, statLines, statName, statsConfigError, statSymbol } from './header/header-stats';
import { stateOnRight, statesAlignClass, statesPosition, tableStatColumns } from './header/header-states';
import { applyZIndex } from './card/z-index';
import { clearHighlight, highlightPoints, HighlightW, overPlot, placeTooltip, pointerTime, timeClientX, tooltipGap } from './interaction/time-tooltip';
import { joinSync, syncSend, SyncMember, SyncWindow } from './interaction/sync';
import { headerIsLegend } from './layouts/modern';
import { withCardDefaults } from './card/card-defaults';
import { onlyHeaderChanged } from './card/header-change';
import { holdHeight } from './card/hold-height';
import {
  axisSeries,
  generateYAxes,
  seriesYAxisIndex,
  applyYAxisBound,
  hiddenSeries,
  niceMinMax,
  parseYAxisBound,
  stackedMinMax,
  stackedPoints,
  withSeriesNames,
  yAxisBound,
} from './series/yaxis';
import { chartBuckets, columnBucketDuration, padColumnBuckets } from './data/column-buckets';
import { alignBuckets, groupedChartEnd } from './data/bucket-align';
import { addDuration, Duration, offsetPointTime, offsetWindow, parseDuration, parseOffset } from './data/duration';
import { spanDates } from './data/span';
import { sectionGridOptions, sectionMode } from './card/section-mode';
import { checkRangeBar, isRangeBar } from './series/range-bar';
import { compareChange, compareConfigError, compareSeries } from './data/compare';
import { apexForCompared, comparedYAxes, drawColumnsInOrder, ownPositions } from './data/compare-apex';
import { checkEnergyDate, energyCollectionKey, energyConfig, EnergyState, EnergyWindow, energyWindow } from './data/energy-date';
import './editor/editor';
import { stubConfig } from './card/stub-config';
import {
  findPreset,
  followedPreset,
  parseRangeSelector,
  rangeControls,
  presetConfig,
  compareChoices,
  RangePreset,
  rangeLabel,
  rangeNow,
  RangeSelector,
  rangeStep,
} from './interaction/range-selector';
import {
  autoSampling,
  CalendarFields,
  calendarFields,
  CalendarPeriod,
  calendarPeriod,
  calendarPreset,
  presetWindow,
  samplingOptions,
  syncedPeriod,
} from './interaction/range-calendar';
import { createCheckers } from 'ts-interface-checker';
import {
  ActionConfig,
  ActionsConfig,
  ChartCardExternalConfig,
  ChartCardSeriesExternalConfig,
  ChartCardSeriesShowConfigExt,
  HeaderStat,
  StatisticsPeriod,
} from './types/types-config';
import exportedTypeSuite from './types/types-config-ti';
import { entityNameFormatterChanged, withSeriesName } from './series/entity-name';
import { invertRange, rangeAreaConfigError } from './series/range-area';
import { candlestickConfigError, invertCandles } from './series/candlestick';
import {
  stateLabel,
  StateColors,
  timelineAxisRange,
  timelineConfigError,
  timelineRowEnd,
  timelineSeries,
  TimelineRow,
  toSegments,
} from './series/timeline';
import {
  DEFAULT_COLORS,
  DEFAULT_DURATION,
  DEFAULT_FILL_RAW,
  DEFAULT_FUNC,
  DEFAULT_GROUP_BY_FILL,
  DEFAULT_GRAPH_SPAN,
  DEFAULT_SERIE_TYPE,
  DEFAULT_UPDATE_DELAY,
  HOUR_24,
  NO_VALUE,
  TIMESERIES_TYPES,
} from './card/const';
import { TinyColor } from '@ctrl/tinycolor';
import { actionHandler, hideHoldIndicator, showHoldIndicator } from './card/action-handler-directive';
import { getEntitySuggestion } from './editor/entity-suggestion';
import { fireEvent } from './card/fire-event';
import { extremaLabelOffsets, extremaOnLowSide, extremaPlot, ExtremaPlot } from './series/extremas';
import {
  DrawnAxis,
  drawnAxes,
  headerThresholdColor,
  ParsedThreshold,
  parseThresholds,
  resolveThresholds,
  seriesGradientStops,
  thresholdStepColor,
  thresholdStrokeColors,
  usesStepColors,
} from './series/color-threshold';
import { touchGesture } from './interaction/touch-gesture';
import { zoomConfigError, zoomOn } from './interaction/zoom';

/* eslint no-console: 0 */
console.info(
  `%c APEXCHARTS-CARD %c v${pjson.version} `,
  'color: orange; font-weight: bold; background: black',
  'color: white; font-weight: bold; background: dimgray',
);

declare global {
  // Home Assistant performs the actions of the cards that fire it
  interface HASSDomEvents {
    'hass-action': { config: ActionsConfig; action: 'tap' | 'hold' | 'double_tap' };
  }
  interface Window {
    // Cards listed in the dashboard's card picker
    customCards?: {
      type: string;
      name: string;
      preview?: boolean;
      description?: string;
      getEntitySuggestion?: typeof getEntitySuggestion;
    }[];
  }
}

Object.assign(globalThis, { ApexCharts });

// A series as the card sends it to the chart
// The points of a time series: a value per timestamp, or a band for a rangeArea series
type ChartPoints = [number, number | null | RangePoint[1] | CandlePoint[1]][];

type SeriesUpdate = { data: ChartPoints; name?: string };

type TimelineSeries = ReturnType<typeof timelineSeries>;

// What the card sends to ApexCharts on each update
interface ChartUpdate extends Omit<ApexCharts.ApexOptions, 'series'> {
  // number[]: one value per series, for pie, donut and radialBar charts; rows of bars for a timeline
  series: SeriesUpdate[] | number[] | TimelineSeries;
}

// The points of a series: pie, donut and radialBar series have a single value instead, timeline rows have bars
function seriesData(serie: SeriesUpdate | TimelineSeries[number] | number | undefined): ChartPoints | undefined {
  if (typeof serie !== 'object') return undefined;
  const data: unknown[] = serie.data;
  return data.every((point) => Array.isArray(point)) ? (data as ChartPoints) : undefined;
}

function hasAction(action: ActionConfig | undefined): boolean {
  return !!action?.action && action.action !== 'none';
}

// A tap that does nothing and no hold or double tap: the element isn't clickable
function noActions(actions: ActionsConfig | undefined): boolean {
  return (
    actions?.tap_action?.action === 'none' && !hasAction(actions.hold_action) && !hasAction(actions.double_tap_action)
  );
}

function actionHandlerOptions(actions: ActionsConfig | undefined) {
  return { hasDoubleClick: hasAction(actions?.double_tap_action), hasHold: hasAction(actions?.hold_action) };
}

// Draws the chart again from its current options. `updateOptions` skips an update whose options are the same as
// the last one's, and keeps the axes when only the data changed: neither calls the formatters again.
function redrawChart(chart: ApexCharts): Promise<unknown> {
  return (chart as unknown as { update(): Promise<unknown> }).update();
}

// Purges the history cache as the card loads; the series wait for it before reading the cache
historyCache();

// `EVAL:` is deprecated: said once per page, not on each edit of the config
let evalWarned = false;

@customElement('apexcharts-card')
// eslint-disable-next-line @typescript-eslint/no-unused-vars
class ChartsCard extends LitElement {
  private _hass?: HomeAssistant;

  private _apexChart?: ApexCharts;

  private _apexBrush?: ApexCharts;

  private _loaded = false;

  @property({ type: Boolean }) private _updating = false;

  // The `hass` of the `EVAL:` code, and the entities it read
  private _evalHass?: TrackedHass;
  // The `apex_config`s as written: their code runs each time the chart is built (see _runApexConfig)
  private _apexSource: {
    main?: ChartCardConfig['apex_config'];
    brush?: NonNullable<ChartCardConfig['brush']>['apex_config'];
    // Each y-axis' own, which the card also reads (its tickAmount)
    axes?: unknown[];
  } = {};
  // The entities the `apex_config` code read when it ran, and the hass of the functions it gave
  private _apexRead = new Set<string>();
  private _apexTracked: TrackedHass[] = [];

  // What one of those entities changing during an update left to do after it: draw the chart again, or update
  // it first when a y-axis `min` or `max` depends on the states (the update computes the range of the y-axes)
  private _evalPending?: 'redraw' | 'update';

  // The `color_threshold` of each series, by series index, as `parseThresholds` read it
  private _thresholds: (ParsedThreshold[] | undefined)[] = [];

  private _graphs: (GraphEntry | undefined)[] | undefined;

  @property({ attribute: false }) private _config?: ChartCardConfig;

  private _entities: HassEntityState[] = [];

  // The hass Home Assistant gave the card. `_hass` is the same, with the statistic entities added.
  private _sourceHass?: HomeAssistant;

  // Statistics read without an entity (see statistic-entity.ts), and those being looked up
  private _statisticEntities: StatisticEntities = {};

  private _statisticLookups = new Set<string>();

  private _interval?: number;

  private _intervalTimeout?: ReturnType<typeof setTimeout>;
  private _intervalLength?: number;

  // The update waiting for update_delay: it goes on when the chart is built again
  private _delayTimeout?: ReturnType<typeof setTimeout>;

  // The chart was replaced while its data loaded: the new one takes that data once it is there
  private _loadRuns = false;

  // The states when the data was last loaded
  private _loadedStates?: HomeAssistant['states'];

  private _colors: string[] = [];

  private _brushColors: string[] = [];

  private _headerColors: string[] = [];

  private _graphSpan: number = HOUR_24;

  // graph_span, which can follow the calendar (`1month`); _graphSpan is its fixed length
  private _graphSpanDuration: Duration = { ms: HOUR_24 };

  private _offset: Duration | undefined = undefined;

  @property({ attribute: false }) private _headerState: (number | null)[] = [];

  // The value of each series just before or after now, for `legend_value: before_now|after_now`
  private _legendNow: (number | null | undefined)[] = [];

  // The values the legend shows, computed at each update (see `legendStates`)
  private _legendState: (number | null | undefined)[] = [];

  // chart_type: timeline: the current state of each series shown in the header, with its color
  @property({ attribute: false }) private _headerText: ({ label: string; color: string } | null)[] = [];

  private _dataLoaded = false;

  // The chart being built is first drawn with the data the series already have
  private _drawLoaded = false;

  // Whether the chart was drawn with data
  private _drawn = false;

  // Set while the data of a new config loads: the card stays as it was until then (see _swapOnceLoaded)
  // `config`: the one the card still shows. `picked`: something picked in the range_selector, which shows it at once
  private _swap?: { config?: ChartCardConfig; picked: boolean; ownSpinner?: Element };

  // The last look-up of the statistics without an entity
  private _statisticLookup?: Promise<void>;

  // Takes the listeners of the chart being replaced off its element, which stays
  // shortcut: Chrome < 90 ignores the `signal` of a listener, they pile up there as they did before
  private _chartListeners?: AbortController;

  // Series `offset`s from the config, and how far each one moves the current span, in ms (set by _getSpanDates)
  private _seriesOffsetDuration: (Duration | undefined)[] = [];

  private _seriesOffset: number[] = [];

  // Where each series with a calendar `offset` stops fetching (set by _getSpanDates), see offsetWindow
  private _seriesOffsetEnd: (number | undefined)[] = [];

  private _seriesTimeDelta: number[] = [];

  private _updateDelay: number = DEFAULT_UPDATE_DELAY;

  private _brushInit = false;

  private _brushSelectionSpan = 0;

  private _yAxisConfig?: ChartCardYAxis[];

  // The series that were hidden in the chart when the y-axes' automatic range was last computed
  private _rangeHiddenSeries: number[] = [];

  // The x of the pointer on the page, last seen over the chart: see the time tooltip
  private _pointerX?: number;

  // `show.header_stats` of each series, in the order it asks for them, computed at each update
  private _headerStats: (number | null)[][] = [];
  // `compare`: the change of each series' header value, see _compareChangesAt
  private _compareChanges: (number | null)[] = [];
  // `show.chart_stats` of each series in the chart, in the order it asks for them, computed at each update
  private _chartStats: (number | null)[][] = [];
  // The series hidden in the chart when the lines of chart_stats were last computed: theirs are left out
  private _statLinesHidden: number[] = [];

  // Places the tooltip by time, `gap` px from the pointer and inside the card (see placeTooltip). ApexCharts puts it on the
  // right of the pointer in the left half of the chart, however wide it is, and the card cut off what ran past it.
  // Its own position stays on the element but doesn't apply: the card's, in CSS variables, comes first (styles.ts)
  private _placeTooltip(graph: Element, pointer: { x: number; y: number }, gap: number): void {
    const tooltip = graph.querySelector<HTMLElement>('.apexcharts-tooltip.apexcharts-active');
    const card = this.shadowRoot?.querySelector('ha-card')?.getBoundingClientRect();
    const parent = tooltip?.offsetParent?.getBoundingClientRect();
    if (!tooltip || !card || !parent) return;
    const size = { width: tooltip.offsetWidth, height: tooltip.offsetHeight };
    const place = placeTooltip(size, card, pointer, gap);
    tooltip.style.setProperty('--card-tooltip-left', `${place.left - parent.left}px`);
    tooltip.style.setProperty('--card-tooltip-top', `${place.top - parent.top}px`);
    tooltip.dataset.cardPlaced = '';
  }

  // The window the user zoomed or panned to. ApexCharts drops it whenever the series are updated: put back after each
  private _zoom?: { min: number; max: number };

  // `sync`: what the other cards of the group tell this one (see sync.ts)
  private _leaveSync?: () => void;
  // `sync.follow`: what the group gave last, applied again to a new config
  private _followed?: { group: string; value: Parameters<SyncMember['range']>[0] };

  // energy_date_selection: the collection followed, and the period it shows
  private _energyKey?: string;
  private _energyUnsub?: () => void;
  private _energyWindow?: EnergyWindow;
  private _syncMember: SyncMember = {
    hover: (time) => this._syncHover(time),
    range: (value) => {
      if (this._config?.sync?.follow) {
        this._followRange(value);
        return;
      }
      const { preset, shift, window } = value;
      if (preset !== undefined && this._rangeChanged(preset, window)) {
        const shown = this._shownData();
        if (!this._showRange(preset, syncedPeriod(window), window?.sampling)) return;
        this._showPicked(shown);
      }
      if (this._rangeSelector?.navigation && shift !== this._rangeShift) this._moveRange(shift - this._rangeShift);
    },
    zoom: (window) => this._apexChart?.zoomX(window?.min as number, window?.max as number),
  };

  private _syncSend<K extends keyof SyncMember>(kind: K, value: Parameters<SyncMember[K]>[0]) {
    const group = this._config?.sync?.group;
    if (group) syncSend(group, this._syncMember, kind, value);
  }

  // The time hovered on another card of the group: a move of the pointer over it, made up, so this card shows it the
  // way it shows its own (tooltip and highlight). With `tooltip: false`, the highlight only
  private _syncHover(time: number | undefined) {
    const graph = this.shadowRoot?.querySelector('#graph');
    const w = (this._apexChart as unknown as { w?: HighlightW } | undefined)?.w;
    const svg = w?.dom?.Paper?.node;
    const box = svg?.getBoundingClientRect();
    const x =
      w?.layout && box && time !== undefined
        ? timeClientX(time, box.left + w.layout.translateX, w.layout.gridWidth, w.globals.minX, w.globals.maxX)
        : undefined;
    if (!graph || !w || !svg || !box || x === undefined) {
      if (svg) svg.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: null }));
      if (graph) clearHighlight(graph.querySelector('.apexcharts-graphical'));
      return;
    }
    if (this._config?.sync?.tooltip === false) {
      highlightPoints(w, time as number);
      return;
    }
    const y = box.top + (w.layout?.translateY ?? 0) + (w.layout?.gridHeight ?? 0) / 2;
    svg.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y }));
    svg.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y }));
  }

  // The positions in `series_in_graph` of the series hidden in the chart, from the legend or the header
  @property({ attribute: false }) private _hiddenInChart: number[] = [];

  // Set when the user shows times in the server's time zone: see serverTimeToChartTime.
  private _toChartTime?: (ts: number) => number;

  @property({ attribute: false }) _lastUpdated: Date = new Date();

  @property({ type: Boolean }) private _warning = false;
  // `[[[ ]]]` code in the config (see code-config.ts): a config waiting for hass to run it, the entities it read,
  // and its mistake, shown in the card
  private _waitingConfig?: ChartCardExternalConfig;
  private _codeRead = new Set<string>();
  @property() private _codeError?: string;

  // The config last applied, its code run but before the card filled it in, as JSON
  private _appliedConfig?: string;

  // The config as setConfig got it, templates merged: a `range_selector` preset is applied to it
  private _rawConfig?: ChartCardExternalConfig;

  // The config as Home Assistant gave it, to apply again when the layout changes
  private _givenConfig?: ChartCardExternalConfig;

  private _layout?: string;

  private _rangeSelector?: RangeSelector;

  // The language the labels of _rangeSelector are in: it is parsed again in another one
  private _rangeSelectorLang?: string;

  // The name of the preset shown, and how many steps the arrows moved the chart from now (back when negative)
  @property({ attribute: false }) private _rangePreset?: string;

  @property({ attribute: false }) private _rangeShift = 0;

  // How far one step of the arrows moves the chart
  private _rangeStep?: Duration;
  // The preset's `skip`: its code, and the function it gives
  private _rangeSkipCode?: string;
  private _rangeSkip?: (start: Date, end: Date, hass: HomeAssistant) => unknown;
  // The period picked in the calendar's pop-up (not for presets nor ranges), and the sampling picked there
  private _rangePeriod?: CalendarPeriod;
  private _rangeSampling?: StatisticsPeriod;
  // How many previous periods the range_selector's compare control compares the series with
  @property({ attribute: false }) private _rangeCompare?: number;
  // The calendar's pop-up while it is open: its fields, the range picked in its list, and the sampling picked
  @property({ attribute: false }) private _calendarDraft?: {
    fields: CalendarFields;
    range?: string;
    sampling?: StatisticsPeriod;
  };

  // The chart must load its data again after the update that runs: the arrows moved it meanwhile
  private _rerunUpdate = false;

  // An entity changed state while an update ran: update again once it is over
  private _stateChanged = false;

  public connectedCallback() {
    super.connectedCallback();
    const ready = !!this._config && !!this._hass;
    if (ready && !this._loaded) this._initialLoad();
    if (this._sourceHass) this._followEnergy(this._sourceHass);
    if (this._config?.update_interval || (ready && this._loaded && this._apexChart)) {
      window.requestAnimationFrame(() => this._updateOnInterval());
    }
    this._restartInterval();
  }

  disconnectedCallback() {
    this._stopInterval();
    this._energyUnsub?.();
    this._energyUnsub = undefined;
    this._energyKey = undefined;
    this._updating = false;
    // ApexCharts adds a window resize listener that only destroy() removes, so a chart left
    // alive here keeps the whole card in memory after HA discards it (dashboard save or
    // navigation). connectedCallback rebuilds it through _initialLoad().
    this._destroyCharts();
    super.disconnectedCallback();
  }

  private _stopInterval(): void {
    if (this._intervalTimeout) {
      clearInterval(this._intervalTimeout);
      this._intervalTimeout = undefined;
    }
  }

  // `keep`: leaves the timer running when it is still the right one
  private _restartInterval(keep = false): void {
    const hasStatisticEntity = !!this._config?.series.some((serie) => this._statisticEntities[serie.entity]);
    const interval = refreshInterval(this._config?.update_interval ? this._interval : undefined, hasStatisticEntity);
    if (keep && this._intervalTimeout && interval === this._intervalLength) return;
    this._stopInterval();
    this._intervalLength = interval;
    if (interval) {
      this._intervalTimeout = setInterval(() => this._updateOnInterval(), interval);
    }
  }

  private _updateOnInterval(): void {
    if (this._swap || this._drawLoaded) {
      // Once the chart being built is drawn
      this._stateChanged = true;
    } else if (!this._updating && this._hass && !this._rangeEnded()) {
      this._updating = true;
      this._updateData();
    }
  }

  // During a swap, the header and the chart stay those of the previous config. Not while the calendar's pop-up is open:
  // it would be empty
  protected shouldUpdate(): boolean {
    return !this._swap || this._swap.picked || !!this._calendarDraft;
  }

  protected updated(changedProperties: PropertyValues) {
    super.updated(changedProperties);
    if (this._config && this._hass && this.isConnected && !this._loaded) {
      this._initialLoad();
    }
  }

  private _firstDataLoad() {
    if (this._updating || this._dataLoaded || !this._apexChart || !this._config || !this._hass) return;
    const data = this._drawLoaded ? 'loaded' : 'load';
    // A state may have changed while the chart was built
    if (this._drawLoaded && this._missed().changed) this._stateChanged = true;
    this._updating = true;
    // `hidden_by_default` series are already hidden: the layout sets their `hidden`
    this._updateData(data);
  }

  public set hass(hass: HomeAssistant) {
    const previousStates = this._hass?.states;
    // A rename of an entity, device or area changes the names, not the states
    const namesChanged = entityNameFormatterChanged(this._sourceHass, hass);
    this._sourceHass = hass;
    this._hass = hass;
    // A config whose `[[[ ]]]` code waited for the states, or read an entity that changed and now gives another
    // config: read it again. Its _rebuild sets this hass again.
    if (this._waitingConfig) {
      this._setConfigWithCode(this._waitingConfig);
      return;
    }
    if (this._givenConfig && trackedEntityChanged(this._codeRead, previousStates, hass.states)) {
      let changed = true;
      try {
        const resolved = resolveCode(this._prepareConfig(this._givenConfig), () => this._hass);
        this._codeRead = resolved.read;
        changed = JSON.stringify(resolved.config) !== this._appliedConfig;
      } catch {
        // setConfig shows the mistake
      }
      if (changed) {
        const graphs = this._graphs;
        this._setConfigWithCode(this._givenConfig);
        // Only the header changed when the series are still the same ones: the chart takes this hass as usual
        if (this._waitingConfig || this._graphs !== graphs) return;
      }
    }
    // The presets' labels follow the language, known once hass is (it isn't yet at setConfig)
    const rangeLang = getLang(this._config ?? (this._rawConfig as ChartCardConfig | undefined), hass);
    if (this._rawConfig?.range_selector && this._rangeSelector && rangeLang !== this._rangeSelectorLang) {
      this._rangeSelector = parseRangeSelector(this._rawConfig.range_selector, rangeLang);
      this._rangeSelectorLang = rangeLang;
    }
    if (hass) this._followEnergy(hass);
    if (!this._config || !this._graphs || !hass) return;
    this._lookUpStatistics(hass);
    hass = withStatisticEntities(hass, this._statisticEntities);
    this._hass = hass;

    this._graphs.forEach((graph) => {
      if (graph) graph.hass = hass;
    });

    let updated = namesChanged;
    let rawHeaderStatesUpdated = false;
    this._config.series.forEach((serie, index) => {
      const entityState = hass.states[serie.entity];
      if (!entityState) {
        this._entities[index] = entityState;
      } else if (
        this._entities[index] !== entityState ||
        // The band of a range follows the states of its edges
        [serie.range?.low?.entity, serie.range?.high?.entity].some(
          (edge) => edge && previousStates?.[edge] !== hass.states[edge],
        )
      ) {
        this._entities[index] = entityState;
        updated = true;
        if (serie.show.in_header === 'raw') {
          this._headerState[index] = rawState(entityState, serie.attribute, serie.float_precision);
          rawHeaderStatesUpdated = true;
        }
      }
    });
    if (rawHeaderStatesUpdated) {
      this._headerState = [...this._headerState];
    }
    if (this._config.series.some((_, index) => this._entities[index] === undefined)) {
      this._warning = true;
      return;
    } else if (this._warning) {
      this._warning = false;
      // The swap builds the chart
      if (!this._swap) this._reset();
    }
    if (updated) {
      this._entities = [...this._entities];
      if (this._config.update_interval) {
        // The interval updates the data
      } else if (this._updating) {
        // The update that runs may have fetched the history before this change
        this._stateChanged = true;
      } else if (!this._dataLoaded) {
        this._firstDataLoad();
      } else if (!this._rangeEnded()) {
        this._updateAfterDelay();
      }
    }
    const changed = (tracked?: TrackedHass) => !!tracked && trackedEntityChanged(tracked.entities, previousStates, hass.states);
    if (this._swap) return;
    if (this._apexChart && trackedEntityChanged(this._apexRead, previousStates, hass.states)) {
      // The `apex_config` code read an entity that changed: it runs again, in a new chart
      this._rebuild(this._allLoaded() ? { zoom: this._zoom, ...this._missed() } : undefined);
    } else if (changed(this._evalHass) || this._apexTracked.some(changed)) {
      // A bound that is a function or reads an entity changes with the states
      const dynamic = (bound?: YAxisBound) => bound?.type === minmax_type.FUNCTION || !!bound?.read;
      const bounds = this._yAxisConfig?.some((yaxis) => dynamic(yaxis.min_bound) || dynamic(yaxis.max_bound));
      // So does a color_threshold value that reads an entity or is a function
      const thresholds = this._thresholds.some((parsed) => parsed?.some((thres) => thres.dynamic));
      // And the now marker, an annotation set by the update
      const now = [this._config.now?.label, this._config.now?.color].some(isCode);
      this._refreshForEval(bounds || thresholds || now || this._evalPending === 'update' ? 'update' : 'redraw');
    }
  }

  // The `EVAL:` code read an entity that changed: draw the chart again, so that its formatters run again, after
  // an update of the data when a y-axis `min` or `max` depends on the states. Not during an update: after it.
  private _refreshForEval(refresh: 'redraw' | 'update') {
    if (!this._apexChart) return;
    if (this._updating) {
      this._evalPending = refresh;
      return;
    }
    if (refresh === 'update') {
      this._evalPending = 'redraw';
      this._updating = true;
      this._updateData();
      return;
    }
    this._evalPending = undefined;
    redrawChart(this._apexChart).catch(log);
    if (this._apexBrush) redrawChart(this._apexBrush).catch(log);
  }

  private _destroyCharts() {
    this._endSwap();
    this._drawn = false;
    this._leaveSync?.();
    this._leaveSync = undefined;
    this._zoom = undefined;
    this._evalPending = undefined;
    this._rerunUpdate = false;
    this._stateChanged = false;
    // Also without a chart: a range bar loads again to join its sync group again
    this._loaded = false;
    this._drawLoaded = false;
    this._chartListeners?.abort();
    this._chartListeners = undefined;
    if (this._apexChart) {
      this._apexChart.destroy();
      this._apexChart = undefined;
      this._dataLoaded = false;
      if (this._apexBrush) {
        this._apexBrush.destroy();
        this._apexBrush = undefined;
        this._brushInit = false;
      }
    }
  }

  // Looks up the statistics that series read without an entity, then shows them like entities
  private _lookUpStatistics(hass: HomeAssistant): void {
    if (!this._config) return;
    const ids = statisticIdsToLookUp(this._config.series, hass.states, this._statisticEntities).filter(
      (id) => !this._statisticLookups.has(id),
    );
    if (ids.length === 0) return;
    ids.forEach((id) => this._statisticLookups.add(id));
    this._statisticLookup = lookUpStatistics(hass, ids).then((found) => {
      ids.forEach((id) => this._statisticLookups.delete(id));
      this._statisticEntities = { ...this._statisticEntities, ...found };
      if (this.isConnected) this._restartInterval();
      if (this._sourceHass) this.hass = this._sourceHass;
      this.requestUpdate();
    });
  }

  private _reset() {
    this._updating = false;
    this._destroyCharts();
    if (this._config && this._hass && !this._loaded) {
      this._initialLoad();
    }
  }

  // setConfig, outside of Home Assistant's call: a mistake shows in the card. Tried again on the next states.
  private _setConfigWithCode(config: ChartCardExternalConfig) {
    try {
      this.setConfig(config);
      this._codeError = undefined;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (message !== this._codeError) log(e);
      this._codeError = message;
      this._waitingConfig = config;
    }
  }

  // A copy of the config with its templates merged
  private _prepareConfig(config: ChartCardExternalConfig): ChartCardExternalConfig {
    // `entities` is the old name of `series`
    let configDup: ChartCardExternalConfig & { entities?: ChartCardSeriesExternalConfig[] } = JSON.parse(
      JSON.stringify(config),
    );
    if (configDup.entities) {
      configDup.series = configDup.entities;
      delete configDup.entities;
    }
    if (configDup.config_templates) {
      if (!Array.isArray(configDup.config_templates)) configDup.config_templates = [configDup.config_templates];
      configDup = mergeConfigTemplates(getLovelace(), configDup);
    }
    return configDup;
  }

  public setConfig(config: ChartCardExternalConfig) {
    let configDup = this._prepareConfig(config);
    if (!evalWarned && usesEval(configDup)) {
      evalWarned = true;
      console.warn('apexcharts-card: `EVAL:` is deprecated, use `[[[ ]]]` like button-card instead');
    }
    this._waitingConfig = undefined;
    this._codeError = undefined;
    this._codeRead = new Set();
    const before = this._appliedConfig;
    this._appliedConfig = undefined;
    const code = hasCode(configDup);
    const shown = this._shownData();
    let keepData = false;
    // Its `[[[ ]]]` code may read the states: the config waits for them
    if (code && !this._hass) {
      this._waitingConfig = config;
      return;
    }
    try {
      if (code) {
        const resolved = resolveCode(configDup, () => this._hass);
        configDup = resolved.config;
        this._codeRead = resolved.read;
      }
      const resolvedConfig = JSON.stringify(configDup);
      // Copies: the card fills in configDup
      const resolved: ChartCardExternalConfig = JSON.parse(resolvedConfig);
      const previous: ChartCardExternalConfig | undefined = before && JSON.parse(before);
      // A range bar may leave `series` out: it has none
      if (configDup.series === undefined && configDup.range_selector) configDup.series = [];
      const { ChartCardExternalConfig } = createCheckers(exportedTypeSuite);
      if (!configDup.experimental?.disable_config_validation) {
        ChartCardExternalConfig.strictCheck(configDup);
      }
      if (previous && this._config && onlyHeaderChanged(previous, resolved)) {
        this._rawConfig = { ...(this._rawConfig as ChartCardExternalConfig), header: configDup.header };
        this._config = { ...this._config, header: withCardDefaults(configDup).header };
        this._givenConfig = config;
        this._appliedConfig = resolvedConfig;
        return;
      }
      checkRangeBar(configDup);
      checkEnergyDate(configDup);
      this._rawConfig = configDup;
      this._rangeSelectorLang = getLang(configDup as ChartCardConfig, this._hass);
      this._rangeSelector = configDup.range_selector
        ? parseRangeSelector(configDup.range_selector, this._rangeSelectorLang)
        : undefined;
      this._rangeShift = 0;
      const selector = this._rangeSelector;
      // The compare picked stays when the config comes again, if it still can be picked
      const compare = selector?.compare;
      this._rangeCompare = !compare
        ? 0
        : this._rangeCompare !== undefined && this._rangeCompare <= compare.max
        ? this._rangeCompare
        : compare.default;
      if (selector) {
        // Every preset is applied once, so that a mistake in any of them shows now, not on a click
        selector.presets.forEach((preset) => {
          this._applyPreset(preset);
          preset.calendar?.ranges.forEach((range) => this._applyPreset(range));
        });
        // Keep what is shown when the config comes again (dashboard editor, card wrappers), if it still exists
        const current = findPreset(selector, this._rangePreset);
        const kept = current && (!current.calendar || this._rangePeriod) ? current : undefined;
        if (!kept) {
          this._rangePeriod = undefined;
          this._rangeSampling = undefined;
        }
        const shown = kept ?? findPreset(selector, selector.default);
        this._rangePreset = shown?.name;
        if (shown) {
          this._applyPreset(
            shown.calendar && this._rangePeriod ? calendarPreset(shown, this._rangePeriod) : shown,
            this._rangeSampling,
          );
        }
      } else {
        this._rangePreset = undefined;
        const energy = configDup.energy_date_selection ? this._energyWindow : undefined;
        // _applyConfig fills in the defaults: the raw config keeps the buckets left to the energy picker unset
        if (configDup.energy_date_selection) this._applyConfig(energyConfig(configDup, energy, this._timezone()));
        else this._applyConfig(configDup);
        this._rangePeriod = energy?.period;
      }
      this._givenConfig = config;
      this._appliedConfig = resolvedConfig;
      // What the main card of the group shows, which joinSync would give again only once the chart is built
      const followed = this._followed;
      if (followed && configDup.sync?.follow && configDup.sync.group === followed.group) this._applyFollowed(followed.value);
      // Stays where the arrows moved it, unless their steps changed
      const next = { period: this._rangePeriod, preset: this._rangePreset, shift: shown.shift };
      if (
        sameWindow(
          { ...shown, range_selector: previous?.range_selector },
          { ...next, range_selector: resolved.range_selector },
        )
      ) {
        this._rangeShift = shown.shift;
        keepData = this._keepLoaded(shown);
      }
    } catch (e) {
      // Shows the mistake, not the card as it was
      if (this._swap) this._updating = false;
      this._endSwap();
      throw new Error(`apexcharts-card v${pjson.version}: ${e instanceof Error ? e.message : e}`);
    }
    // Statistics without an entity are looked up again: one may have been imported since. Not when they have data: the
    // card is empty during the look-up
    if (!keepData) {
      this._statisticEntities = {};
      this._statisticLookups.clear();
    }
    this._showNew(shown, keepData, false);
  }

  // Another preset, period or comparison, picked here or in the sync group, or the energy dates
  private _showPicked(shown: ReturnType<ChartsCard['_shownData']>) {
    const next = { period: this._rangePeriod, preset: this._rangePreset, shift: this._rangeShift };
    this._showNew(shown, sameWindow(shown, next) && this._keepLoaded(shown), true);
  }

  // Shows the new config: at once when the data is there, else the old chart stays until it is
  private _showNew(shown: ReturnType<ChartsCard['_shownData']>, keepData: boolean, picked: boolean) {
    // The chart left the page when a mistake or a warning is shown instead
    const inPage = this.isConnected && !!this.shadowRoot?.querySelector('#graph .apexcharts-svg');
    if (keepData) this._rebuild({ zoom: this._zoom, ...this._missed() });
    else if (this._drawn && !this._warning && inPage) this._swapOnceLoaded(shown.config, picked);
    else this._rebuild();
  }

  // A new config that needs other data, on a card that shows a chart: that chart and its header stay until the data
  // is there, then everything changes at once. _updating holds back the updates of the chart meanwhile.
  private async _swapOnceLoaded(config: ChartCardConfig | undefined, picked: boolean) {
    this._endSwap();
    const swap: NonNullable<typeof this._swap> = { config, picked };
    this._swap = swap;
    const spinner = this.shadowRoot?.querySelector('#spinner');
    // After a pick, the card renders it
    if (!picked && this._config?.show?.loading && spinner && !spinner.classList.contains('lds-ring')) {
      spinner.classList.add('lds-ring');
      swap.ownSpinner = spinner;
    }
    // For the series that already have their data
    const missed = this._graphs?.some((graph) => graph?.loaded) ? this._missed() : undefined;
    this._updating = true;
    // Read the entities of the new config now instead of waiting for the next state change
    if (this._sourceHass) this.hass = this._sourceHass;
    this._stateChanged = !!missed?.changed;
    this._rerunUpdate = !!missed?.moved;
    try {
      if (this._statisticLookups.size > 0) await this._statisticLookup;
      // The sync group may move the arrows right after the preset: one load for both
      await Promise.resolve();
      let moved: boolean;
      do {
        // Moved by the arrows, the series that have their data need the one of the new window too
        moved = this._rerunUpdate;
        this._rerunUpdate = false;
        const { start, end } = this._getSpanDates();
        await this._loadSeries(start, end, Date.now(), !moved);
      } while (this._swap === swap && this._rerunUpdate);
    } catch {
      // Loaded again below, in the new chart
      this._rerunUpdate = true;
    }
    if (this._swap !== swap) return;
    const loaded = { moved: this._rerunUpdate, loadRuns: !!missed?.loadRuns, changed: this._stateChanged };
    this._rebuild(this._allLoaded() ? loaded : undefined);
  }

  // What the data already loaded misses, see missedUpdates
  private _missed(): ReturnType<typeof missedUpdates> {
    const entities = new Set(
      (this._config?.series ?? []).flatMap((serie) =>
        [serie.entity, serie.range?.low?.entity, serie.range?.high?.entity].filter((id): id is string => !!id),
      ),
    );
    return missedUpdates({
      moved: this._rerunUpdate,
      loadRuns: this._loadRuns,
      updating: this._updating,
      updateDue: !!this._delayTimeout,
      stateChanged: this._stateChanged,
      onInterval: !!this._config?.update_interval,
      entityChanged: trackedEntityChanged(entities, this._loadedStates, this._sourceHass?.states),
    });
  }

  private _endSwap() {
    if (!this._swap) return;
    this._swap.ownSpinner?.classList.remove('lds-ring');
    this._swap = undefined;
    this.requestUpdate();
  }

  // `once`: only the series that have no data yet
  private _loadSeries(start: Date, end: Date, now: number, once = false) {
    this._loadedStates = this._sourceHass?.states;
    // The cache only keeps the history up to now: not for a window the arrows moved
    const caching = getLovelace()?.editMode === true || this._viewNow(now) !== now ? false : !!this._config?.cache;
    return Promise.all(
      (this._graphs ?? []).map((graph, index) => {
        if (!graph) return undefined;
        graph.cache = caching;
        const [from, to] = this._seriesWindow(index, start, end).map((ts) => new Date(ts));
        return once ? graph.loadOnce(from, to) : graph._updateHistory(from, to);
      }),
    );
  }

  // What setConfig resets and puts back when the new config shows the same data
  private _shownData() {
    return {
      // During a swap, the one before
      config: this._swap ? this._swap.config : this._config,
      graphs: this._graphs,
      preset: this._rangePreset,
      period: this._rangePeriod,
      shift: this._rangeShift,
      headerState: this._headerState,
      headerText: this._headerText,
      legendNow: this._legendNow,
      legendState: this._legendState,
    };
  }

  // After a new config that shows the same window: the series whose data options are the same as before keep their
  // data. Whether they all have it: the chart can be drawn at once.
  private _keepLoaded(shown: ReturnType<ChartsCard['_shownData']>): boolean {
    this._graphs = this._graphs?.map((graph, index) => {
      const previous = shown.graphs?.[index];
      return graph && previous?.dataKey === graph.dataKey ? previous : graph;
    });
    if (!this._allLoaded()) return false;
    this._headerState = shown.headerState;
    this._headerText = shown.headerText;
    this._legendNow = shown.legendNow;
    this._legendState = shown.legendState;
    return true;
  }

  private _allLoaded(): boolean {
    return !!this._graphs?.length && this._graphs.every((graph) => !graph || graph.loaded);
  }

  // Applies a preset of the range_selector to the config
  private _applyPreset(preset: RangePreset, sampling?: StatisticsPeriod) {
    if (!this._rawConfig || !this._rangeSelector) return;
    const config = presetConfig(this._rawConfig, preset, this._rangeSelector.adapt_period, sampling, this._rangeCompare);
    try {
      this._applyConfig(config);
    } catch (e) {
      throw new Error(`range_selector preset '${preset.name}': ${e instanceof Error ? e.message : e}`);
    }
    this._rangeStep = preset.step ?? rangeStep(this._graphSpanDuration, this._config?.span);
    this._setRangeSkip(preset.skip);
  }

  private _setRangeSkip(code: string | undefined) {
    this._rangeSkipCode = code;
    this._rangeSkip = undefined;
    if (!code || !this._evalHass) return;
    try {
      this._rangeSkip = evalString(code, this._evalHass.hass, 'start, end') as typeof this._rangeSkip;
    } catch (e) {
      log(e);
    }
  }

  // Reads a config whose templates are merged: throws on a mistake
  private _applyConfig(configDup: ChartCardExternalConfig) {
    if (configDup.all_series_config) {
      configDup.series.forEach((serie, index) => {
        const allDup = JSON.parse(JSON.stringify(configDup.all_series_config));
        configDup.series[index] = withSeriesName(
          mergeDeepConfig(allDup, serie) as ChartCardSeriesExternalConfig,
          serie,
        );
      });
    }
    const compareError = compareConfigError(configDup);
    if (compareError) throw new Error(compareError);
    // A new object: the series of the card's own config stay without the copies
    configDup = { ...configDup, series: compareSeries(configDup) };
    const timelineError = timelineConfigError(configDup);
    if (timelineError) throw new Error(timelineError);
    const rangeAreaError = rangeAreaConfigError(configDup);
    if (rangeAreaError) throw new Error(rangeAreaError);
    const candlestickError = candlestickConfigError(configDup);
    if (candlestickError) throw new Error(candlestickError);
    const statsError = statsConfigError(configDup);
    if (statsError) throw new Error(statsError);
    const zoomError = zoomConfigError(configDup);
    if (zoomError) throw new Error(zoomError);
    // setConfig can be called again on a card that is already displayed (dashboard editor,
    // card wrappers updating a template): start from the defaults so that nothing set by the
    // previous config survives in the new one.
    this._interval = configDup.update_interval
      ? validateInterval(configDup.update_interval, 'update_interval')
      : undefined;
    this._graphSpanDuration = parseDuration(configDup.graph_span || DEFAULT_GRAPH_SPAN, 'graph_span');
    this._graphSpan = this._graphSpanDuration.ms;
    this._offset = configDup.span?.offset ? parseOffset(configDup.span.offset, 'span.offset') : undefined;
    if (configDup.span?.end && configDup.span?.start) {
      throw new Error(`span: Only one of 'start' or 'end' is allowed.`);
    }
    this._brushSelectionSpan = configDup.brush?.selection_span
      ? validateInterval(configDup.brush.selection_span, 'brush.selection_span')
      : 0;
    this._seriesOffsetDuration = [];
    this._seriesOffset = [];
    this._seriesOffsetEnd = [];
    this._seriesTimeDelta = [];
    this._headerColors = [];
    this._headerState = [];
    this._legendNow = [];
    this._legendState = [];
    this._headerText = [];
    this._entities = [];
    configDup.series.forEach((serie, index) => {
      if (serie.offset) {
        this._seriesOffsetDuration[index] = parseOffset(serie.offset, `series[${index}].offset`);
        this._seriesOffset[index] = this._seriesOffsetDuration[index]?.ms || 0;
      }
      if (serie.time_delta) {
        this._seriesTimeDelta[index] = validateOffset(serie.time_delta, `series[${index}].time_delta`);
      }
    });
    this._updateDelay = configDup.update_delay
      ? validateInterval(configDup.update_delay, `update_delay`)
      : DEFAULT_UPDATE_DELAY;

    const config = withCardDefaults(configDup);
    config.section_mode = sectionMode(configDup.section_mode, this._layout);
    this._config = config;

    const defColors = config.color_list || DEFAULT_COLORS;
    const pieLike = ['donut', 'pie', 'radialBar'].includes(config.chart_type ?? '');
    // disable caching for editor
    const caching = getLovelace()?.editMode === true ? false : config.cache;
    this._graphs = config.series.map((serie, index) => {
      serie.index = index;
      serie.ignore_history =
        pieLike &&
        (!serie.group_by || serie.group_by.func === 'raw') &&
        !serie.data_generator &&
        !serie.statistics &&
        !serie.offset;
      this._headerColors[index] = serie.color || defColors[index % defColors.length];
      serie.fill_raw = serie.fill_raw || DEFAULT_FILL_RAW;
      serie.timeline = config.chart_type === 'timeline';
      // A timeline shows the current state until now, like Home Assistant's history graph
      serie.extend_to = serie.extend_to !== undefined ? serie.extend_to : serie.timeline ? 'now' : 'end';
      serie.type = config.chart_type ? undefined : serie.type || DEFAULT_SERIE_TYPE;
      serie.group_by = {
        ...serie.group_by,
        duration: serie.group_by?.duration || DEFAULT_DURATION,
        // The close of a candle is the last value of its bucket
        func: serie.group_by?.func || (serie.type === 'candlestick' && serie.group_by?.duration ? 'last' : DEFAULT_FUNC),
        fill: serie.group_by?.fill || DEFAULT_GROUP_BY_FILL,
      };
      if (!serie.entity && serie.range?.low?.entity) {
        // No value of its own: the low edge's entity gives its name, unit and actions
        serie.entity = serie.range.low.entity;
        serie.band_only = true;
      }
      serie.show = seriesShowWithDefaults(
        serie.band_only ? { in_header: false, legend_value: false, ...(serie.show as ChartCardSeriesShowConfigExt) } : serie.show,
      );
      validateInterval(serie.group_by.duration, `series[${index}].group_by.duration`);
      if (!serie.entity) return undefined;
      const graphEntry = new GraphEntry(index, this._graphSpan, caching, serie, config.span);
      if (this._hass) graphEntry.hass = this._hass;
      return graphEntry;
    });
    config.series_in_graph = config.series.filter((serie) => serie.show.in_chart);
    config.series_in_brush = config.series.filter((serie) => serie.show.in_brush);
    this._colors = config.series_in_graph.map((serie) => this._headerColors[serie.index]);
    this._brushColors = config.series_in_brush.map((serie) => this._headerColors[serie.index]);
    if (config.yaxis && config.yaxis.length > 1) {
      if (config.series_in_graph.some((serie) => !serie.yaxis_id)) {
        throw new Error(`Multiple yaxis detected: Some series are missing the 'yaxis_id' configuration.`);
      }
      if (config.yaxis.some((yaxis) => !yaxis.id)) {
        throw new Error(`Multiple yaxis detected: Some yaxis are missing an 'id'.`);
      }
    }
    // The code of `EVAL:` reads the card's hass of the moment it runs, even if the card has none yet.
    const evalHass = liveHass(() => this._hass);
    this._evalHass = evalHass;
    this._yAxisConfig = undefined;
    if (config.yaxis) {
      const yAxes = generateYAxes(config);
      this._yAxisConfig = yAxes?.axes;
      const yAxisConfig = yAxes?.apexYAxes;
      config.apex_config = { ...config.apex_config, yaxis: yAxisConfig };
      this._yAxisConfig?.forEach((yaxis, index) => {
        const min = parseYAxisBound(yaxis.min, evalHass.hass);
        const max = parseYAxisBound(yaxis.max, evalHass.hass);
        [yaxis.min, yaxis.min_type, yaxis.min_bound] = [min.value, min.type, min];
        [yaxis.max, yaxis.max_type, yaxis.max_bound] = [max.value, max.type, max];
        // A fixed bound from `EVAL:` was a string for `generateYAxes`
        if (yAxisConfig?.[index] && min.type === minmax_type.FIXED) yAxisConfig[index].min = min.value;
        if (yAxisConfig?.[index] && max.type === minmax_type.FIXED) yAxisConfig[index].max = max.value;
      });
    }
    // Thresholds get their values on each update of the data (see _resolveThresholds)
    this._thresholds = config.series.map((serie, index) =>
      serie.color_threshold?.length ? parseThresholds(serie.color_threshold, evalHass.hass, `series[${index}]`) : undefined,
    );
    this._apexSource = {
      main: config.apex_config,
      brush: config.brush?.apex_config,
      axes: this._yAxisConfig?.map((yaxis) => yaxis.apex_config),
    };
    this._apexRead = new Set();
    this._apexTracked = [];
    // Its mistakes show as the card's error. Without hass, the code waits for the chart: it may read the states.
    if (this._hass) this._runApexConfig(config, true);
  }

  // Runs the code of `apex_config` with the states of now. The chart reuses `apex_config.yaxis` on every update.
  private _runApexConfig(config: ChartCardConfig, strict: boolean) {
    try {
      const main = runApexConfig(this._apexSource.main, () => this._hass);
      const brush = runApexConfig(this._apexSource.brush, () => this._hass);
      if (main.value) config.apex_config = apexForCompared(main.value, config.series_in_graph);
      if (brush.value && config.brush) {
        config.brush.apex_config = apexForCompared(brush.value, config.series_in_brush);
      }
      const axes = (this._apexSource.axes ?? []).map((axis) => runApexConfig(axis, () => this._hass));
      axes.forEach((axis, index) => {
        const yaxis = this._yAxisConfig?.[index];
        if (yaxis && axis.value) yaxis.apex_config = axis.value as typeof yaxis.apex_config;
      });
      const runs = [main, brush, ...axes];
      this._apexRead = new Set(runs.flatMap((run) => [...run.read]));
      this._apexTracked = runs.map((run) => run.tracked);
    } catch (e) {
      if (strict) throw e;
      log(e);
    }
  }

  // Builds the chart again after a new config, and loads its data. With `loaded`, the series already have it: the new
  // chart is drawn with it at once, at that zoom, then updated with what it misses (see _missed).
  private _rebuild(
    loaded?: { zoom?: { min: number; max: number } } & ReturnType<ChartsCard['_missed']>,
  ) {
    // Keeps the card's height meanwhile, else the cards below jump, and a scrolled pop-up or page goes back to the top
    const card = this.shadowRoot?.querySelector<HTMLElement>('ha-card');
    if (card) card.style.minHeight = getComputedStyle(card).height;
    this._reset();
    this._drawLoaded = !!loaded;
    this._loadRuns = !!loaded?.loadRuns;
    if (loaded) {
      if (this._config && zoomOn(this._config)) this._zoom = loaded.zoom;
      this._rerunUpdate = loaded.moved;
      this._stateChanged = loaded.changed;
    }
    if (this.isConnected) this._restartInterval(!!loaded);
    // Read the entities of the new config now instead of waiting for the next state change
    if (this._sourceHass) this.hass = this._sourceHass;
  }

  // A preset of the range_selector was picked. Picking the one shown brings the chart back to now.
  private _selectRangePreset(name: string) {
    const preset = findPreset(this._rangeSelector, name);
    if (!preset) return;
    if (preset.calendar) {
      this._openCalendar();
      return;
    }
    if (name === this._rangePreset && !this._rangeSampling) {
      if (this._rangeShift !== 0) this._moveRange(-this._rangeShift);
      return;
    }
    this._pickRange(name);
  }

  // Shows a preset or range, or the calendar with a `period`: for this card and the others of its sync group
  private _pickRange(name: string, period?: CalendarPeriod, sampling?: StatisticsPeriod) {
    const shown = this._shownData();
    if (!this._showRange(name, period, sampling)) return;
    const range = this._syncRange();
    if (range) this._syncSend('range', range);
    this._showPicked(shown);
  }

  // Applies a preset or range, or the calendar preset with the `period` picked in its pop-up, with the sampling
  // picked there. False when there's nothing to show
  private _showRange(name: string, period?: CalendarPeriod, sampling?: StatisticsPeriod): boolean {
    const preset = findPreset(this._rangeSelector, name);
    if (!preset || (preset.calendar && !period)) return false;
    try {
      this._applyPreset(preset.calendar && period ? calendarPreset(preset, period) : preset, sampling);
    } catch (e) {
      log(e);
      return false;
    }
    this._rangePreset = name;
    this._rangePeriod = preset.calendar ? period : undefined;
    this._rangeSampling = sampling;
    this._rangeShift = 0;
    return true;
  }

  // The compare control picked a number of previous periods: for this card and the others of its sync group. The
  // window shown stays, arrows included
  private _pickCompare(count: number) {
    const preset = findPreset(this._rangeSelector, this._rangePreset);
    if (!preset || count === this._rangeCompare) return;
    const previous = this._rangeCompare;
    const shown = this._shownData();
    this._rangeCompare = count;
    try {
      this._applyPreset(preset.calendar && this._rangePeriod ? calendarPreset(preset, this._rangePeriod) : preset, this._rangeSampling);
    } catch (e) {
      log(e);
      this._rangeCompare = previous;
      return;
    }
    const range = this._syncRange();
    if (range) this._syncSend('range', range);
    this._showPicked(shown);
  }

  // energy_date_selection: follows the collection of Home Assistant's energy date picker, once it exists
  private _followEnergy(hass: HomeAssistant) {
    const option = this._rawConfig?.energy_date_selection;
    const key = option && this.isConnected ? energyCollectionKey(option, (hass as { panelUrl?: string }).panelUrl) : undefined;
    if (key === this._energyKey && (this._energyUnsub || !key)) return;
    this._energyUnsub?.();
    this._energyUnsub = undefined;
    this._energyKey = key;
    const collection = key
      ? (hass.connection as unknown as Record<string, { subscribe?: (cb: (state: EnergyState) => void) => () => void }>)[key]
      : undefined;
    // No picker on the dashboard yet: tried again with the next hass
    if (collection?.subscribe) this._energyUnsub = collection.subscribe((state) => this._energyChanged(state));
  }

  private _energyChanged(state: EnergyState) {
    const window = energyWindow(state);
    const shown = this._energyWindow;
    if (shown && shown.period.start === window.period.start && shown.period.end === window.period.end && shown.compare === window.compare) {
      return;
    }
    this._energyWindow = window;
    if (!this._rawConfig) return;
    const shownData = this._shownData();
    try {
      this._applyConfig(energyConfig(this._rawConfig, window, this._timezone()));
    } catch (e) {
      log(e);
      return;
    }
    this._rangePeriod = window.period;
    this._rangeShift = 0;
    this._showPicked(shownData);
  }

  // The language of the card's texts (see localize)
  private _lang(): string {
    return getLang(this._config, this._hass);
  }

  private _t(key: CardKey, vars?: Record<string, string | number>): string {
    return localize(this._lang(), key, vars);
  }

  private _timezone(): string | undefined {
    return isUsingServerTimezone(this._hass) ? this._hass?.config.time_zone : undefined;
  }

  // The calendar's pop-up, on what the chart shows: the range shown if it's one of its list, else its dates
  private async _openCalendar() {
    const calendar = this._rangeSelector?.presets.find((p) => p.calendar)?.calendar;
    if (!calendar) return;
    const { start, end } = this._getSpanDates();
    const inList = calendar.ranges.some((r) => r.name === this._rangePreset);
    this._calendarDraft = {
      fields: calendarFields({ start: start.getTime(), end: end.getTime() }, this._timezone()),
      range: inList && this._rangeShift === 0 ? this._rangePreset : undefined,
      sampling: inList || this._rangePeriod ? this._rangeSampling : undefined,
    };
    await this.updateComplete;
    this.shadowRoot?.querySelector<HTMLDialogElement>('#calendar')?.showModal();
  }

  // Whether the group's range differs from the one shown
  private _rangeChanged(preset: string, window?: SyncWindow): boolean {
    return (
      preset !== this._rangePreset ||
      window?.end !== this._rangePeriod?.end ||
      window?.sampling !== this._rangeSampling ||
      (window?.compare ?? 0) !== (this._rangeCompare ?? 0)
    );
  }

  // The range_selector preset shown and its arrows, for the `sync` group, with the window a follower needs
  private _syncRange(): Parameters<SyncMember['range']>[0] | undefined {
    const preset = findPreset(this._rangeSelector, this._rangePreset);
    if (!this._config || !this._rangeSelector || !preset) return undefined;
    return {
      preset: preset.name,
      shift: this._rangeShift,
      window: {
        graph_span: this._config.graph_span,
        span: this._config.span,
        step: this._rangeStep,
        skip: this._rangeSkipCode,
        adapt: (!!preset.builtIn || !!this._rangePeriod) && this._rangeSelector.adapt_period,
        end: this._rangePeriod?.end,
        sampling: this._rangeSampling,
        compare: this._rangeCompare,
      },
    };
  }

  // `sync.follow`: the main card's preset and arrows. Its own preset of that name, else the main card's window
  private _followRange(value: Parameters<SyncMember['range']>[0]) {
    const group = this._config?.sync?.group;
    if (group) this._followed = { group, value };
    const shown = this._shownData();
    const changed = this._applyFollowed(value);
    if (changed) this._showPicked(shown);
    else if (shown.shift !== this._rangeShift) this._reloadWindow();
  }

  // Whether it changed the config: another preset or period
  private _applyFollowed({ preset, shift, window }: Parameters<SyncMember['range']>[0]): boolean {
    if (!this._rawConfig || preset === undefined) return false;
    const own = findPreset(this._rangeSelector, preset);
    const period = syncedPeriod(window);
    const changed = this._rangeChanged(preset, window);
    if (changed) {
      const previousCompare = this._rangeCompare;
      // The main card's compare, read by _applyPreset
      this._rangeCompare = window?.compare ?? 0;
      try {
        if (own && (!own.calendar || period)) {
          this._applyPreset(own.calendar && period ? calendarPreset(own, period) : own, window?.sampling);
        } else if (window) {
          this._applyConfig(
            presetConfig(this._rawConfig, followedPreset(preset, window), window.adapt, window.sampling, window.compare),
          );
        } else {
          this._rangeCompare = previousCompare;
          return false;
        }
      } catch (e) {
        log(e);
        this._rangeCompare = previousCompare;
        return false;
      }
      this._rangePreset = preset;
      this._rangePeriod = period;
      this._rangeSampling = window?.sampling;
    }
    // The arrows move it by the main card's steps
    if (window?.step) this._rangeStep = window.step;
    if (window) this._setRangeSkip(window.skip);
    this._rangeShift = shift;
    return changed;
  }

  // How many steps the arrows of the preset shown can go past now
  private _rangeMax(): number {
    // A period picked in the calendar has no limit, future included
    if (this._rangePeriod) return Infinity;
    return findPreset(this._rangeSelector, this._rangePreset)?.max ?? 0;
  }

  // The arrows of the range_selector: moves the chart by `steps` steps (back when negative)
  private _moveRange(steps: number) {
    const shift = this._rangeShift + steps;
    if (!this._rangeSelector?.navigation || shift > this._rangeMax()) return;
    this._rangeShift = shift;
    const range = this._syncRange();
    if (range) this._syncSend('range', range);
    this._reloadWindow();
  }

  // The window moved: its data again
  private _reloadWindow() {
    // A zoom into the old window would stay there, without data: reset, on the other cards of the group too
    if (this._zoom) this._syncSend('zoom', undefined);
    this._zoom = undefined;
    // The brush selection starts again at the end of the new window
    this._brushInit = false;
    if (this._updating) {
      this._rerunUpdate = true;
    } else if (this._apexChart) {
      this._updating = true;
      this._updateData();
    }
  }

  // The "now" of the chart: the real now, moved by the arrows of the range_selector
  private _viewNow(now: number = Date.now()): number {
    const timezone = isUsingServerTimezone(this._hass) ? this._hass?.config.time_zone : undefined;
    const skipFn = this._rangeSkip;
    const skip =
      skipFn &&
      ((ts: number) => {
        const { start, end } = spanDates(ts, this._graphSpanDuration, this._config?.span, this._offset, timezone);
        try {
          return !!skipFn(start, new Date(end.getTime() - 1), this._evalHass?.hass as HomeAssistant);
        } catch (e) {
          // A mistake in the `skip` code: nothing is skipped
          log(e);
          return false;
        }
      });
    // A period picked in the calendar moves from its own end, not from now
    const from = this._rangePeriod?.end ?? now;
    return rangeNow(from, this._rangeStep ?? this._graphSpanDuration, this._rangeShift, timezone, skip);
  }

  // The arrows moved the chart to a window that has ended: its data won't change any more
  private _rangeEnded(): boolean {
    return (this._rangeShift < 0 || !!this._rangePeriod) && this._getSpanDates().end.getTime() <= Date.now();
  }

  // The names ApexCharts knows the series in the chart by. They come from the entities' friendly names,
  // which may change after the chart is built.
  private _seriesNames(): string[] {
    return seriesNames(this._config?.series_in_graph || [], this._hass);
  }

  static get styles(): CSSResultGroup {
    return stylesApex;
  }

  protected render(): TemplateResult {
    if (this._codeError) {
      // setConfig's message names the card and its version: the title does
      const message = this._codeError.replace(/^apexcharts-card v\S+: /, '');
      return html`<ha-card>
        <ha-alert alert-type="warning" .title=${`apexcharts-card v${pjson.version}`}>${message}</ha-alert>
      </ha-card>`;
    }
    if (!this._config || !this._hass) return html``;
    // After a pick, until its data is loaded: only the range_selector shows the new config, `noChange` leaves the rest
    // as it is
    const frozen = !!this._swap?.picked;
    const config = this._swap?.config ?? this._config;
    if (!this._swap) {
      // Until the recorder says whether the statistics without an entity exist
      if (this._statisticLookups.size > 0) return html``;
      if (this._warning || this._config.series.some((_, index) => this._entities[index] === undefined)) {
        return this._renderWarnings();
      }
    }

    const spinnerClass: ClassInfo = { 'lds-ring': !!config.show?.loading && this._updating };
    const haCardClasses: ClassInfo = {
      section: !!config.section_mode,
      modern: config.layout === 'modern',
      'time-tooltip': timeTooltipOn(config),
      'no-background': config.show?.background === false,
      'range-bar': !!this._rawConfig && isRangeBar(this._rawConfig),
    };

    const standardHeaderTitle = config.header?.standard_format ? config.header?.title : undefined;
    const headerShown = !!config.header?.show && (!!config.header.show_states || !config.header.standard_format);
    // In the header, next to the title: above the chart when there is no header
    const range = rangeControls(this._rangeSelector, !!config.sync?.follow) && this._rangeSelector;
    // A range bar: its title (if any) and its range_selector, no states nor chart
    const rangeBar = !!this._rawConfig && isRangeBar(this._rawConfig);
    const rangeInHeader = range && range.position === 'header' && headerShown;
    // header.position: the states leave the header for their own place around the chart
    const statesAt = config.header?.show && config.header.show_states ? statesPosition(config.header) : 'top';
    const wrapperClasses: ClassInfo = {
      wrapper: true,
      'with-header': true,
      'range-bottom': !!range && range.position === 'bottom',
      [`states-${statesAt}`]: statesAt !== 'top',
      [`header-${config.header?.size}`]: !!config.header?.size,
      'header-table': config.header?.mode === 'table',
    };

    return html`
      <ha-card header=${ifDefined(standardHeaderTitle)} class=${classMap(haCardClasses)}>
        <div id="spinner-wrapper">
          <div id="spinner" class=${classMap(spinnerClass)}>
            <div></div>
            <div></div>
            <div></div>
            <div></div>
          </div>
        </div>
        <div class=${classMap(wrapperClasses)}>
          ${headerShown ? this._renderHeader(!!rangeInHeader, statesAt === 'top' && !rangeBar) : html``}
          ${range && !rangeInHeader ? this._renderRangeSelector() : html``}
          ${rangeBar
            ? html``
            : html`<div id="graph-wrapper">
                  <div id="graph-box"><div id="graph"></div></div>
                  ${config.series_in_brush.length ? html`<div id="brush"></div>` : ``}
                </div>
                ${statesAt !== 'top' ? html`<div id="states-box">${frozen ? noChange : this._renderStates()}</div>` : html``}`}
        </div>
        ${this._renderLastUpdated()} ${this._renderVersion()} ${this._renderCalendar()}
      </ha-card>
    `;
  }

  private _renderWarnings(): TemplateResult {
    return html`
      <ha-card class="warning">
        <hui-warning>
          <div style="font-weight: bold;">apexcharts-card</div>
          ${this._config?.series.map((_, index) =>
            !this._entities[index]
              ? html` <div>Entity not available: ${this._config?.series[index].entity}</div> `
              : html``,
          )}
        </hui-warning>
      </ha-card>
    `;
  }

  private _renderHeader(withRange = false, withStates = true): TemplateResult {
    const frozen = !!this._swap?.picked;
    const header = (this._swap?.config ?? this._config)?.header;
    const classes: ClassInfo = {
      floating: header?.floating || false,
    };
    const hasTitle = !header?.standard_format && !!(header?.title || header?.icon);
    // The states went elsewhere (header.position): no empty header left above the chart
    if (!withStates && !hasTitle && !withRange) return html``;
    const title = !hasTitle ? html`` : frozen ? noChange : this._renderTitle();
    return html`
      <div id="header" class=${classMap(classes)}>
        ${withRange ? html`<div id="header__top">${title}${this._renderRangeSelector()}</div>` : title}
        ${!withStates || !header?.show_states ? html`` : frozen ? noChange : this._renderStates()}
      </div>
    `;
  }

  // The presets of the range_selector, as buttons or a dropdown, and its arrows
  private _renderRangeSelector(): TemplateResult {
    const selector = this._rangeSelector;
    const controls = rangeControls(selector, !!this._config?.sync?.follow);
    if (!selector || !controls) return html``;
    const navigation = selector.navigation;
    // A period picked in the calendar goes back to the default preset, the others to now
    const backToNow = () =>
      this._rangePeriod ? this._selectRangePreset(selector.default) : this._moveRange(-this._rangeShift);
    // The calendar is the one shown for its periods and its ranges
    const shown = (preset: RangePreset) =>
      preset.name === this._rangePreset || !!preset.calendar?.ranges.some((r) => r.name === this._rangePreset);
    const shownName = selector.presets.find(shown)?.name;
    const classes: ClassInfo = { [`align-${selector.align}`]: true, 'nav-end': navigation?.position === 'end' };
    return html`
      <div id="range" class=${classMap(classes)}>
        ${navigation
          ? html`<div class="range-nav">
              <button class="range-arrow" aria-label=${this._t('range.previous')} title=${this._t('range.previous')} @click=${() =>
                this._moveRange(-1)}>
                <ha-icon icon="mdi:chevron-left"></ha-icon>
              </button>
              ${navigation.show_range
                ? html`<button
                    class="range-label"
                    title=${this._t('range.back_to_now')}
                    ?disabled=${this._rangeShift === 0 && !this._rangePeriod}
                    @click=${backToNow}
                  >
                    ${this._rangeLabel()}
                  </button>`
                : html``}
              <button
                class="range-arrow"
                aria-label=${this._t('range.next')}
                title=${this._t('range.next')}
                ?disabled=${this._rangeShift >= this._rangeMax()}
                @click=${() => this._moveRange(1)}
              >
                <ha-icon icon="mdi:chevron-right"></ha-icon>
              </button>
            </div>`
          : html``}
        ${!controls.presets
          ? html``
          : selector.type === 'dropdown'
          ? html`<select
              class="range-select"
              aria-label=${this._t('range.chart_period')}
              @change=${(ev: Event) => {
                const select = ev.target as HTMLSelectElement;
                const name = select.value;
                // The calendar only opens its pop-up: what is shown stays selected until Apply
                if (shownName) select.value = shownName;
                this._selectRangePreset(name);
              }}
            >
              ${selector.presets.map(
                (preset) =>
                  html`<option value=${preset.name} .selected=${shown(preset)}>
                    ${preset.calendar ? `${preset.label}…` : preset.label}
                  </option>`,
              )}
            </select>`
          : html`<div class="range-presets" role="group" aria-label=${this._t('range.chart_period')}>
              ${selector.presets.map((preset) => {
                const active = shown(preset);
                return html`<button
                  class=${classMap({ 'range-preset': true, active })}
                  aria-pressed=${active ? 'true' : 'false'}
                  aria-label=${preset.label}
                  title=${preset.label}
                  @click=${() => this._selectRangePreset(preset.name)}
                >
                  ${preset.icon ? html`<ha-icon .icon=${preset.icon}></ha-icon>` : preset.label}
                </button>`;
              })}
            </div>`}
        ${controls.compare ? this._renderCompare() : html``}
      </div>
    `;
  }

  // range_selector.compare: a toggle for one previous period, a dropdown for more
  private _renderCompare(): TemplateResult {
    const compare = this._rangeSelector?.compare;
    if (!compare || !this._config) return html``;
    const choices = compareChoices(compare.max, this._config.graph_span, this._lang());
    const count = this._rangeCompare ?? 0;
    if (compare.max === 1) {
      const active = count === 1;
      const title = `${this._t('range.compare')}: ${choices[1].label}`;
      return html`<div class="range-presets range-compare">
        <button
          class=${classMap({ 'range-preset': true, active })}
          aria-pressed=${active ? 'true' : 'false'}
          aria-label=${title}
          title=${title}
          @click=${() => this._pickCompare(active ? 0 : 1)}
        >
          <ha-icon icon="mdi:compare-horizontal"></ha-icon>
        </button>
      </div>`;
    }
    // Looks like the toggle (icon and count); a transparent native select over it opens the full choices. Chrome
    // keeps a select :focus-visible after a mouse pick: its ring only shows once a key was pressed
    const pointerFocus = (pointer: boolean) => (ev: Event) =>
      (ev.currentTarget as HTMLElement).parentElement?.classList.toggle('pointer', pointer);
    const label = `${this._t('range.compare')}: ${choices[count].label}`;
    return html`<div class="range-presets range-compare">
      <select
        aria-label=${label}
        title=${label}
        @change=${(ev: Event) => this._pickCompare(Number((ev.target as HTMLSelectElement).value))}
        @pointerdown=${pointerFocus(true)}
        @keydown=${pointerFocus(false)}
      >
        ${choices.map((choice) => html`<option value=${choice.count} .selected=${choice.count === count}>${choice.label}</option>`)}
      </select>
      <span class=${classMap({ 'range-preset': true, active: count > 0 })} aria-hidden="true">
        <ha-icon icon="mdi:compare-horizontal"></ha-icon>${count ? html`<span class="range-compare-count">${count}</span>` : ''}
      </span>
    </div>`;
  }

  // The calendar's pop-up: a period, or a range of its list, with the sampling. Apply shows what it holds
  private _renderCalendar(): TemplateResult {
    const calendar = this._rangeSelector?.presets.find((p) => p.calendar);
    if (!calendar?.calendar || !this._rawConfig || !this._rangeSelector) return html``;
    const draft = this._calendarDraft;
    const close = () => this.shadowRoot?.querySelector<HTMLDialogElement>('#calendar')?.close();
    return html`<dialog id="calendar" aria-labelledby="calendar-title" @close=${() => (this._calendarDraft = undefined)}>
      ${draft ? this._renderCalendarForm(calendar, draft, close) : ''}
    </dialog>`;
  }

  private _renderCalendarForm(
    calendar: RangePreset,
    draft: NonNullable<typeof this._calendarDraft>,
    close: () => void,
  ): TemplateResult {
    const raw = this._rawConfig as ChartCardExternalConfig;
    const adapt = !!this._rangeSelector?.adapt_period;
    const timezone = this._timezone();
    const ranges = calendar.calendar?.ranges ?? [];
    const range = ranges.find((r) => r.name === draft.range);
    const period = range ? undefined : calendarPeriod(draft.fields, timezone);
    const picked = range ?? (period ? calendarPreset(calendar, period) : undefined);
    let config: ChartCardExternalConfig | undefined;
    try {
      config = picked && presetConfig(raw, picked, adapt);
    } catch (e) {
      log(e);
    }
    const window = range && config ? presetWindow(config, Date.now(), timezone) : period;
    // Sampling only shows when a series groups its data, it would change nothing else; on a range bar, always: it
    // is for the series of the cards it drives
    const auto = config && autoSampling(config);
    const rangeBar = isRangeBar(raw);
    const options = window ? samplingOptions(window.end - window.start) : [];
    const sampling = options.some((o) => o.id === draft.sampling && !o.tooMany) ? draft.sampling : undefined;
    // Editing a field leaves the range picked in the list: Apply then shows those dates
    const edit = (key: keyof CalendarFields) => (ev: Event) =>
      (this._calendarDraft = {
        ...draft,
        range: undefined,
        fields: { ...draft.fields, [key]: (ev.target as HTMLInputElement).value },
      });
    const pickRange = (r: RangePreset) => {
      try {
        const window = presetWindow(presetConfig(raw, r, adapt), Date.now(), timezone);
        this._calendarDraft = { ...draft, range: r.name, fields: calendarFields(window, timezone) };
      } catch (e) {
        log(e);
      }
    };
    const apply = () => {
      if (!picked) return;
      close();
      this._pickRange(range ? range.name : calendar.name, period, sampling);
    };
    const f = draft.fields;
    return html`
      <div id="calendar-title" class="calendar-title">${this._t('calendar.title')}</div>
      <div class="calendar-body">
        ${ranges.length
          ? html`<div class="calendar-ranges" role="group" aria-label=${this._t('calendar.ranges')}>
              ${ranges.map(
                (r) =>
                  html`<button
                    type="button"
                    class="calendar-range"
                    aria-pressed=${r.name === draft.range ? 'true' : 'false'}
                    @click=${() => pickRange(r)}
                  >
                    ${r.label}
                  </button>`,
              )}
            </div>`
          : ''}
        <div class="calendar-fields">
          <div>
            <span class="calendar-label">${this._t('calendar.from')}</span>
            <div class="calendar-inputs">
              <input type="date" aria-label=${this._t('calendar.from_date')} .value=${f.from} @change=${edit('from')} />
              <input type="time" aria-label=${this._t('calendar.from_time')} .value=${f.fromTime ?? ''} @change=${edit('fromTime')} />
            </div>
          </div>
          <div>
            <span class="calendar-label">${this._t('calendar.to')}</span>
            <div class="calendar-inputs">
              <input type="date" aria-label=${this._t('calendar.to_date')} .value=${f.to} @change=${edit('to')} />
              <input type="time" aria-label=${this._t('calendar.to_time')} .value=${f.toTime ?? ''} @change=${edit('toTime')} />
            </div>
          </div>
          <p class="calendar-hint">${this._t('calendar.hint')}</p>
          ${calendar.calendar?.sampling && (auto || rangeBar)
            ? html`<label>
                <span class="calendar-label">${this._t('calendar.sampling')}</span>
                <select
                  @change=${(ev: Event) =>
                    (this._calendarDraft = {
                      ...draft,
                      sampling: ((ev.target as HTMLSelectElement).value || undefined) as StatisticsPeriod | undefined,
                    })}
                >
                  <option value="" ?selected=${!sampling}>${auto
                      ? this._t('calendar.auto_with', { sampling: auto })
                      : this._t('calendar.auto')}</option>
                  ${options.map(
                    (o) =>
                      html`<option value=${o.id} ?disabled=${o.tooMany} ?selected=${o.id === sampling}>
                        ${this._t(`sampling.${o.id}` as CardKey)}
                      </option>`,
                  )}
                </select>
              </label>`
            : ''}
          ${!picked && f.from && f.to ? html`<p class="calendar-error" role="alert">${this._t('calendar.error')}</p>` : ''}
        </div>
      </div>
      <div class="calendar-actions">
        <button type="button" @click=${close}>${this._t('calendar.cancel')}</button>
        <button type="button" class="apply" ?disabled=${!picked} @click=${apply}>${this._t('calendar.apply')}</button>
      </div>
    `;
  }

  // The text between the arrows: the window the chart shows
  private _rangeLabel(): string {
    if (!this._config) return '';
    const { start, end } = this._getSpanDates();
    const preset = findPreset(this._rangeSelector, this._rangePreset);
    const options = {
      start: start.getTime(),
      end: end.getTime(),
      now: Date.now(),
      shift: this._rangeShift,
      graphSpan: this._graphSpanDuration,
      span: this._config.span,
      lang: getLang(this._config, this._hass),
      timezone: isUsingServerTimezone(this._hass) ? this._hass?.config.time_zone : undefined,
      hour12: is12Hour(this._config, this._hass),
      rangeLabel: preset?.range_label,
      pinned: !!this._rangePeriod,
      hass: this._hass as HomeAssistant,
    };
    try {
      return rangeLabel(options);
    } catch (e) {
      // A mistake in the `range_label` code: show the default text
      log(e);
      return rangeLabel({ ...options, rangeLabel: undefined });
    }
  }

  // A sideways sweep shows the tooltip, without the page scrolling under it. With zoom, ApexCharts would start its
  // selection on any touch: its zoom stays off for a touch until it is held still. The selection then starts where
  // the finger went down, as ApexCharts noted it.
  private _touchGestures(graph: Element, zoom: boolean, signal: AbortSignal) {
    // ApexCharts' `w`, not typed by it
    const setZoom = (enabled: boolean) => {
      const interact = (this._apexChart as unknown as { w?: { interact: { zoomEnabled: boolean } } })?.w?.interact;
      if (zoom && interact) interact.zoomEnabled = enabled;
    };
    // No tooltip, crosshair or highlight, here and on the cards of the `sync` group. On the next frame: after the
    // tooltip's own, which a last move asked for
    const hideHover = () =>
      requestAnimationFrame(() => {
        this._syncHover(undefined);
        this._syncSend('hover', undefined);
      });
    const gesture = touchGesture((x, y) => {
      if (!zoom) return;
      setZoom(true);
      showHoldIndicator(x, y);
      // The companion apps vibrate on HA's haptic event, Android browsers on vibrate (Safari has neither)
      forwardHaptic('selection');
      navigator.vibrate?.(50);
    });
    // Capture: before ApexCharts' own listeners, on the chart's svg
    graph.addEventListener('mousedown', () => setZoom(true), { capture: true, signal });
    graph.addEventListener(
      'touchstart',
      (ev) => {
        setZoom(false);
        const { touches } = ev as TouchEvent;
        if (touches.length === 1) gesture.start(touches[0].clientX, touches[0].clientY);
        else gesture.end();
      },
      { capture: true, passive: true, signal },
    );
    graph.addEventListener(
      'touchmove',
      (ev) => {
        const touch = (ev as TouchEvent).touches[0];
        gesture.move(touch.clientX, touch.clientY);
        // The selection is drawn from here, the circle would hide it
        if (gesture.held) hideHoldIndicator();
        if (gesture.locked && ev.cancelable) ev.preventDefault();
        if (gesture.scrolling) {
          ev.stopImmediatePropagation();
          hideHover();
        }
      },
      { capture: true, passive: false, signal },
    );
    ['touchend', 'touchcancel'].forEach((type) =>
      graph.addEventListener(
        type,
        () => {
          if (gesture.held) {
            hideHoldIndicator();
            // ApexCharts focuses the zoomed chart for its Escape key, which a phone has no use for, and which a browser
            // can ring like a keyboard focus (right after a page load): let it go once the zoom is done
            requestAnimationFrame(() => (graph.querySelector('.apexcharts-svg') as SVGElement | null)?.blur());
          }
          gesture.end();
          hideHover();
        },
        { capture: true, signal },
      ),
    );
    // Android's long-press menu
    if (zoom) {
      graph.addEventListener(
        'contextmenu',
        (ev) => {
          if ((ev as PointerEvent).pointerType === 'touch') ev.preventDefault();
        },
        { signal },
      );
    }
  }

  private _renderTitle(): TemplateResult {
    const header = this._config?.header;
    const actions = header?.title_actions;
    const disabled = header?.disable_actions || !actions || noActions(actions);
    return html`<div
      id="header__title"
      class="${disabled ? 'disabled' : 'actions'}"
      @action=${(ev: CustomEvent<ActionHandlerDetail | undefined>) => this._handleAction(ev, actions)}
      .actionHandler=${actionHandler(actionHandlerOptions(actions))}
    >
      ${header?.icon ? html`<ha-icon .icon=${header.icon}></ha-icon>` : ''}<span>${header?.title ?? ''}</span>
      ${disabled ? '' : html`<ha-ripple></ha-ripple>`}
    </div>`;
  }

  private _renderStates(): TemplateResult {
    const header = this._config?.header;
    const series = (this._config?.series || []).filter((serie) => this._stateShown(serie));
    if (header?.mode === 'table') return this._renderStatesTable(series);
    return html`
      <div id="header__states" class="${statesAlignClass(header)} mode-${header?.mode || 'stacked'}">
        ${series.map((serie) => {
          const entry = this._stateEntry(serie);
          return html`
            <div
              id="states__state"
              class="${entry.classes}"
              @action=${entry.onAction}
              @mousemove=${entry.onMove}
              @mouseleave=${() => this._highlightSeries(undefined)}
              .actionHandler=${entry.handler}
            >
              ${this._renderStateValue(serie)} ${this._renderStateName(serie)} ${this._renderHeaderStats(serie, serie.index)}
              ${entry.disabled ? '' : html`<ha-ripple></ha-ripple>`}
            </div>
          `;
        })}
      </div>
    `;
  }

  // header.mode: table: a row per series, a column per stat
  private _renderStatesTable(series: ChartCardSeriesConfig[]): TemplateResult {
    const columns = tableStatColumns(series.map((serie) => serie.show.header_stats));
    // Compared periods: a last column with the change against the previous period, which all the series share
    const copyOf = (serie: ChartCardSeriesConfig) => this._config?.series.find((s) => s.compare_of === serie.index);
    const compared = series.map(copyOf).find((copy) => copy)?.offset;
    return html`
      <table id="header__states" class="mode-table">
        ${columns.length || compared
          ? html`<thead>
              <tr>
                <th></th>
                <th></th>
                ${columns.map((stat) => html`<th title="${statName(stat, this._lang())}">${statSymbol(stat)}</th>`)}
                ${compared ? html`<th title="${statName('diff_pct', this._lang())}">${this._t('compare.vs', { offset: formatOffset(compared, this._lang()) })}</th>` : ''}
              </tr>
            </thead>`
          : ''}
        <tbody>
          ${series.map((serie) => {
            const entry = this._stateEntry(serie);
            const stats = serie.show.header_stats || [];
            return html`<tr
              id="states__state"
              class="${entry.classes}"
              @action=${entry.onAction}
              @mousemove=${entry.onMove}
              @mouseleave=${() => this._highlightSeries(undefined)}
              .actionHandler=${entry.handler}
            >
              <td>${this._renderStateName(serie)}</td>
              <td>${this._renderStateValue(serie)}</td>
              ${columns.map((stat) => {
                const i = stats.indexOf(stat);
                return html`<td>${i < 0 ? '' : this._renderStatValue(serie, stat, this._headerStats[serie.index]?.[i])}</td>`;
              })}
              ${compared
                ? html`<td>${copyOf(serie) ? this._renderStatValue(serie, 'diff_pct', this._compareChanges[serie.index]) : ''}</td>`
                : ''}
            </tr>`;
          })}
        </tbody>
      </table>
    `;
  }

  // Whether the header shows the state of this series now
  private _stateShown(serie: ChartCardSeriesConfig): boolean {
    if (!serie.show.in_header) return false;
    if (this._config?.chart_type === 'timeline') return !!serie.show.null_in_header || !!this._headerText[serie.index];
    const state = this._headerState?.[serie.index];
    return (!!serie.show.null_in_header || state !== null) && (!!serie.show.zero_in_header || state !== 0);
  }

  // What tapping and hovering the state of a series does, and its classes
  private _stateEntry(serie: ChartCardSeriesConfig) {
    const actions = headerActions(
      serie.header_actions,
      !!this._statisticEntities[serie.entity],
      this._config?.layout === 'modern',
    );
    const inChart = this._config?.series_in_graph.findIndex((graphSerie) => graphSerie.index === serie.index) ?? -1;
    const hidden = inChart >= 0 && this._hiddenInChart.includes(inChart);
    const disabled = !!this._config?.header?.disable_actions || noActions(actions);
    const right = stateOnRight(this._config?.header, this._config?.yaxis, serie);
    return {
      disabled,
      classes: `${disabled ? 'disabled' : 'actions'}${hidden ? ' hidden' : ''}${right ? ' right' : ''}`,
      onAction: (ev: CustomEvent<ActionHandlerDetail | undefined>) =>
        this._handleAction(ev, actions, serie.entity, inChart, serie.index),
      onMove: () => inChart >= 0 && !hidden && serie.show.highlight_on_hover && this._highlightSeries(inChart, serie.index),
      handler: actionHandler(actionHandlerOptions(actions)),
    };
  }

  private _renderStateValue(serie: ChartCardSeriesConfig): TemplateResult {
    const index = serie.index;
    if (this._config?.chart_type === 'timeline') {
      const text = this._headerText[index];
      return html`<div id="state__value">
        <span id="state" style="${text && this._config?.header?.colorize_states ? `color: ${text.color};` : ''}"
          >${text?.label ?? NO_VALUE}</span
        >
      </div>`;
    }
    return html`<div id="state__value">
      ${!serie.show.as_duration && serie.show.unit === 'before_value'
        ? html`<span id="uom">${computeUom(index, this._config?.series, this._entities)}</span>`
        : ''}
      <span id="state" style="${this._computeHeaderStateColor(serie, this._headerState?.[index])}"
        >${this._headerState?.[index] === 0
          ? 0
          : serie.show.as_duration
          ? prettyPrintTime(this._headerState?.[index], serie.show.as_duration)
          : this._computeLastState(this._headerState?.[index], index) || NO_VALUE}</span
      >
      ${!serie.show.as_duration && serie.show.unit === true
        ? html`<span id="uom">${computeUom(index, this._config?.series, this._entities)}</span>`
        : ''}${this._renderCompareChange(serie)}
    </div>`;
  }

  private _renderStateName(serie: ChartCardSeriesConfig): TemplateResult | string {
    if (!serie.show.name_in_header) return '';
    return html`<div id="state__name">
      ${this._config && headerIsLegend(this._config)
        ? html`<span class="legend-dot" style="background: ${this._headerColors[serie.index]}"></span>`
        : ''}${computeName(serie.index, this._config?.series, this._hass, this._entities[serie.index])}
    </div>`;
  }

  private _renderLastUpdated(): TemplateResult {
    if (this._config?.show?.last_updated) {
      return html` <div id="last_updated">${formatApexDate(this._config, this._hass, this._lastUpdated, true)}</div> `;
    }
    return html``;
  }

  private _renderVersion(): TemplateResult {
    if (this._config?.show?.version) {
      return html` <div id="version_info">apexcharts-card v${pjson.version}</div> `;
    }
    return html``;
  }

  private async _initialLoad() {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await this.updateComplete;
    // Disconnected while waiting: building the chart now would leak it.
    if (!this.isConnected) return;
    // A range bar has no chart: its range_selector only drives its sync group
    if (this._rawConfig && isRangeBar(this._rawConfig)) {
      this._loaded = true;
      this.shadowRoot?.querySelector<HTMLElement>('ha-card')?.style.removeProperty('min-height');
      const sync = this._config?.sync;
      if (sync && !this._leaveSync) this._leaveSync = joinSync(sync.group, this._syncMember, false, this._syncRange());
      return;
    }
    const graph = this.shadowRoot?.querySelector('#graph');
    const brush = this.shadowRoot?.querySelector('#brush');
    if (!this._apexChart && graph && this._config) {
      this._loaded = true;
      this._runApexConfig(this._config, false);
      const layout = getLayoutConfig(
        this._config,
        () => this._hass,
        this._graphs,
        (index) => this._legendState[index],
        () => this._pointerX,
      );
      // The tooltip shows the series at the time under the pointer: before ApexCharts handles the move.
      // The highlight of those points is drawn after it, on the next frame, so ApexCharts' crosshair doesn't undo it
      let frame = 0;
      const pointer = (ev: Event) => {
        const { clientX: x, clientY: y } = (ev as TouchEvent).touches?.[0] ?? (ev as PointerEvent);
        this._pointerX = x;
        // Made up by _syncHover: the time came from another card of the group, which told the others already
        const fromUser = ev.isTrusted;
        const gap = tooltipGap(ev);
        if (!this._config || (!timeTooltipOn(this._config) && !this._config.sync)) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          // ApexCharts' `w`, not typed by it
          const w = (this._apexChart as unknown as { w?: HighlightW } | undefined)?.w;
          // Over the legend or an axis, ApexCharts shows no tooltip: no highlight either
          const time = w && overPlot(w, x, y) ? pointerTime(w, x) : undefined;
          if (fromUser) this._syncSend('hover', time);
          if (!this._config || !timeTooltipOn(this._config)) return;
          if (w && time !== undefined) highlightPoints(w, time);
          else clearHighlight(graph.querySelector('.apexcharts-graphical'));
          this._placeTooltip(graph, { x, y }, gap);
        });
      };
      // First: a scroll's moves don't reach the tooltip
      this._chartListeners?.abort();
      const { signal } = (this._chartListeners = new AbortController());
      this._touchGestures(graph, zoomOn(this._config), signal);
      graph.addEventListener('pointermove', pointer, { capture: true, signal });
      graph.addEventListener('pointerdown', pointer, { capture: true, signal });
      // On a phone, pointer events stop once the page scrolls with the finger; touch events go on, like ApexCharts' tooltip
      graph.addEventListener('touchmove', pointer, { capture: true, passive: true, signal });
      // ApexCharts hides its tooltip at any mouseout, even from a column to the plot under it: at each column's edge
      // the tooltip went and came back at the next move. Only a mouseout out of the chart reaches it then
      graph.addEventListener(
        'mouseout',
        (ev) => {
          const svg = graph.querySelector('.apexcharts-svg');
          const to = (ev as MouseEvent).relatedTarget as Node | null;
          if (this._config && timeTooltipOn(this._config) && svg && to && svg.contains(to)) ev.stopPropagation();
        },
        { capture: true, signal },
      );
      graph.addEventListener(
        'pointerleave',
        (ev) => {
          cancelAnimationFrame(frame);
          clearHighlight(graph.querySelector('.apexcharts-graphical'));
          if (ev.isTrusted) this._syncSend('hover', undefined);
        },
        { signal },
      );
      if (this._yAxisConfig && Array.isArray(layout.yaxis)) {
        layout.yaxis = withSeriesNames(layout.yaxis, this._yAxisConfig, this._seriesNames());
      } else if (Array.isArray(layout.yaxis)) {
        layout.yaxis = comparedYAxes(layout.yaxis, this._config.series_in_graph, this._seriesNames());
      }
      // The brush finds the chart it controls by this id
      const chartId = Math.random().toString(36).substring(7);
      if (this._config.series_in_brush.length && layout.chart) {
        layout.chart.id = chartId;
      }
      // The zoom, kept through the updates and shared with the `sync` group.
      // shortcut: not with a brush, which follows the chart's zoom only when no `zoomed` handler is set
      if (!this._config.series_in_brush.length && layout.chart) {
        let resetting = false;
        const zoomed = (_chart: unknown, { xaxis }: { xaxis: { min: number; max: number } }) => {
          if (resetting) {
            resetting = false;
            return;
          }
          this._zoom = { min: xaxis.min, max: xaxis.max };
          this._syncSend('zoom', this._zoom);
        };
        // The user's own handlers from apex_config come first
        layout.chart.events = {
          zoomed,
          scrolled: zoomed,
          // A reset fires `zoomed` too, with the whole window: the others reset instead
          beforeResetZoom: () => {
            resetting = true;
            this._zoom = undefined;
            this._syncSend('zoom', undefined);
            return undefined;
          },
          ...layout.chart.events,
        };
      }
      const apexChart = new ApexCharts(graph as HTMLElement, layout);
      drawColumnsInOrder(apexChart, ownPositions(this._config.series_in_graph));
      const card = this.shadowRoot?.querySelector<HTMLElement>('ha-card');
      if (card) holdHeight(apexChart, card);
      this._apexChart = apexChart;
      // Hiding or showing a series from the legend changes the automatic range of its y-axis
      apexChart.addEventListener('updated', () => {
        this._applyZIndex(graph, this._config?.series_in_graph);
        this._onChartUpdated(apexChart);
      });
      const promises: Promise<unknown>[] = [];
      promises.push(this._apexChart.render());
      if (this._config.series_in_brush.length && brush) {
        this._apexBrush = new ApexCharts(brush as HTMLElement, getBrushLayoutConfig(this._config, this._hass, chartId));
        drawColumnsInOrder(this._apexBrush, ownPositions(this._config.series_in_brush));
        if (card) holdHeight(this._apexBrush, card);
        this._apexBrush.addEventListener('updated', () => this._applyZIndex(brush, this._config?.series_in_brush));
        promises.push(this._apexBrush.render());
      }
      await Promise.all(promises);
      card?.style.removeProperty('min-height');
      // Once drawn: the group may give it another range at once, which rebuilds it
      const sync = this._config?.sync;
      if (sync && this._apexChart === apexChart) {
        this._leaveSync = joinSync(sync.group, this._syncMember, !!sync.follow, this._syncRange());
      }
      if (this._apexChart === apexChart) this._firstDataLoad();
    }
  }

  // `z_index`: after each draw, the series in its order. Only when a series sets one: the chart is left as drawn
  private _applyZIndex(host: Element, series: ChartCardSeriesConfig[] | undefined) {
    if (!series?.some((serie) => serie.z_index !== undefined)) return;
    applyZIndex(host.querySelector('.apexcharts-graphical'), (index) => series[index]?.z_index ?? 0);
  }

  // ApexCharts fires `updated` after every redraw, also when a series is hidden or shown from the legend.
  // The y-axes' automatic range only counts the visible series: compute it again when they changed.
  // The update this sends fires `updated` too, with nothing changed this time.
  private _onChartUpdated(chart: ApexCharts) {
    if (chart !== this._apexChart || !this._config || this._swap) return;
    const names = this._seriesNames();
    const hidden = this._chartHiddenSeries(names);
    // The header dims the hidden series
    if (hidden.join() !== this._hiddenInChart.join()) this._hiddenInChart = hidden;
    const rangeChanged = !!this._yAxisConfig && hidden.join() !== this._rangeHiddenSeries.join();
    const linesChanged =
      this._config.series_in_graph.some((serie) => serie.show.chart_stats?.length) &&
      hidden.join() !== this._statLinesHidden.join();
    if (!rangeChanged && !linesChanged) return;
    const { start, end } = this._getSpanDates();
    const options: ApexCharts.ApexOptions = {};
    if (rangeChanged) options.yaxis = this._computeYAxisAutoMinMax(start, end, names, hidden);
    if (linesChanged) options.annotations = this._computeStatLines(start, end, hidden);
    // Not from within ApexCharts' own event: let it finish its redraw first
    setTimeout(() => {
      if (chart === this._apexChart) chart.updateOptions(options, false, false).catch(log);
    });
  }

  // Loads the data then draws it; `running`: once the load that runs is over; `loaded`: the data the series already have
  private async _updateData(data: 'load' | 'running' | 'loaded' = 'load') {
    // Callers set _updating before calling: it must be cleared on every exit path,
    // otherwise no later update (update_interval, state change) will ever run again.
    if (!this._config || !this._apexChart || !this._graphs) {
      this._updating = false;
      return;
    }
    // The chart shown isn't the one of this config any more
    if (this._swap) return;
    // Any update of a new chart is its first one: the arrows or the sync group may ask for one before _firstDataLoad
    this._dataLoaded = true;
    this._drawLoaded = false;
    // If the chart is destroyed or replaced while this update runs, whoever did it has
    // already reset _updating, and a new load may own it now: leave it alone then.
    const chart = this._apexChart;
    const current = () => this._apexChart === chart && !this._swap;
    // Set on every update, so that a change of the user's time zone setting is picked up.
    this._toChartTime = isUsingServerTimezone(this._hass)
      ? serverTimeToChartTime(this._hass?.config.time_zone)
      : undefined;

    try {
      const { start, end } = this._getSpanDates();
      const now = new Date();
      // Moved by the arrows of the range_selector, like the window: for the values "at now" of the header and legend
      const viewNow = this._viewNow(now.getTime());
      this._lastUpdated = now;
      if (data === 'load') await this._loadSeries(start, end, now.getTime());
      else if (data === 'running') await Promise.all(this._graphs.map((graph) => graph?.settled()));
      // The chart was destroyed (card disconnected) while history loaded, and maybe already
      // rebuilt by a reconnect: don't draw this stale data into it.
      if (!current()) return;
      const graphData: ChartUpdate = { series: [] };
      const brushData: ChartUpdate = { series: [] };
      // Names come from the entities' friendly names, which may have changed since the chart was built.
      const names = this._seriesNames();
      let annotationsNow: Date | undefined;
      this._resolveThresholds(start, end);
      if (this._config.chart_type === 'timeline') {
        graphData.series = this._timelineSeries(start, end, now, names);
        graphData.xaxis = timelineAxisRange(this._chartTime(start.getTime()), this._chartTime(end.getTime()));
        annotationsNow = new Date(this._chartTime(now.getTime()));
        graphData.annotations = this._computeAnnotations(start, end, annotationsNow);
      } else if (TIMESERIES_TYPES.includes(this._config.chart_type)) {
        const graphSeries: SeriesUpdate[] = [];
        const brushSeries: SeriesUpdate[] = [];
        const chartStart = this._chartTime(start.getTime());
        const chartEnd = this._chartTime(end.getTime());
        const chartNow = this._chartTime(now.getTime());
        this._graphs.forEach((graph, index) => {
          const serie = this._config?.series[index];
          if (!graph || !serie) return;
          const seriesNow = viewNow + (this._seriesOffset[index] || 0);
          const headerState = historyState(serie.show.in_header, graph, seriesNow);
          if (headerState !== undefined) this._headerState[index] = headerState;
          this._legendNow[index] = historyState(serie.show.legend_value, graph, seriesNow);
          if (!serie.show.in_chart && !serie.show.in_brush) return;
          const range = serie.type === 'rangeArea';
          const candle = serie.type === 'candlestick';
          // rangeArea and candlestick series draw their band or candles, their history is the value shown in the header and legend
          const points: ChartPoints = range ? graph.range : candle ? graph.candles : graph.history;
          let data: ChartPoints = [];
          if (points.length > 0) {
            data = offsetData<ChartPoints[number][1]>(points, this._drawnAt(index));
            const lastPoint = data[data.length - 1];
            if (serie.type === 'column') {
              const bucket = columnBucketDuration(serie);
              if (bucket) {
                // Statistics are cut in Home Assistant's calendar, which isn't the browser's unless the card moved them there
                const timezone = serie.statistics && !isUsingServerTimezone(this._hass) ? this._hass?.config.time_zone : undefined;
                data = padColumnBuckets(
                  data as EntityCachePoints,
                  bucket,
                  chartStart,
                  this._findEndOfChart(new Date(chartEnd), false, false),
                  timezone,
                );
              }
            } else if (!candle) {
              // Not for candles: a copy of the last candle would be a candle that never was
              const extendTo = serie.extend_to === 'end' ? chartEnd : serie.extend_to === 'now' ? chartNow : undefined;
              if (extendTo !== undefined && lastPoint[0] < extendTo) data.push([extendTo, lastPoint[1]]);
            }
            const groupBy = serie.group_by;
            if (groupBy.func !== 'raw' && groupBy.align && groupBy.align !== 'start') {
              const bucket = parseDuration(groupBy.duration, `series[${index}].group_by.duration`);
              data = alignBuckets(data, bucket, groupBy.align);
            }
            if (serie.invert) {
              if (range) data = invertRange(data as RangePoint[]);
              else if (candle) data = invertCandles(data as CandlePoint[]);
              else data = invertData(data as EntityCachePoints);
            }
            if (serie.data_generator) data = objectPoints(data) as ChartPoints;
          }
          if (serie.show.in_chart) graphSeries.push({ data });
          if (serie.show.in_brush) brushSeries.push({ data });
        });
        graphData.series = seriesUpdates(graphSeries, names, this._chartHiddenSeries(names));
        brushData.series = brushSeries;
        annotationsNow = new Date(chartNow);
        graphData.annotations = this._computeAnnotations(start, end, annotationsNow);
        if (this._yAxisConfig) {
          graphData.yaxis = this._computeYAxisAutoMinMax(start, end, names);
        }
        if (!this._apexBrush) {
          graphData.xaxis = { min: chartStart, max: this._findEndOfChart(new Date(chartEnd), false) };
        }
      } else {
        // No timeline charts
        graphData.series = this._graphs.flatMap((graph, index) => {
          const serie = this._config?.series[index];
          if (!graph || !serie) return [];
          // null when there is no history
          const lastState = graph.lastState;
          if (serie.show.in_header !== 'raw') this._headerState[index] = lastState;
          if (!serie.show.in_chart) return [];
          const data = lastState || 0;
          return [this._config?.chart_type === 'radialBar' ? getPercentFromValue(data, serie.min, serie.max) : data];
        });
        graphData.labels = names;
      }
      graphData.colors = this._computeChartColors(false);
      if (this._apexBrush) {
        brushData.colors = this._computeChartColors(true);
      }
      if (this._config.series.some((serie) => serie.color_threshold)) {
        graphData.markers = {
          colors: computeColors(
            this._config.series_in_graph.flatMap((serie, index) => {
              if (serie.type === 'column') return [];
              return [this._colors[index]];
            }),
            this,
          ),
        };
        const markerColors = computeColors(this._colors, this);
        graphData.legend = { markers: { fillColors: markerColors } };
        graphData.tooltip = { marker: { fillColors: markerColors } };
        graphData.fill = this._computeThresholdFill(false, graphData.series);
        if (this._apexBrush) brushData.fill = this._computeThresholdFill(true, brushData.series);
        graphData.stroke = this._computeThresholdStroke(false, graphData.colors);
        if (this._apexBrush) brushData.stroke = this._computeThresholdStroke(true, brushData.colors);
      }
      // `getState()`: the chart's current axes, from ApexCharts' public API
      const chartState = this._apexChart?.getState();
      const brushIsAtEnd = this._apexBrush && this._brushInit && chartState?.maxX === this._apexBrush.getState().maxX;
      const currentMin = chartState?.minX;
      const currentMax = chartState?.maxX;
      this._headerStats = this._config.series.map((serie) => this._seriesStats(serie, serie.show.header_stats, start, end));
      this._compareChanges = this._compareChangesAt(Math.min(viewNow, now.getTime()));
      this._headerState = [...this._headerState];
      if (this._apexBrush) {
        const newMin = this._chartTime(start.getTime());
        const newMax = this._findEndOfChart(new Date(this._chartTime(end.getTime())), true);
        brushData.xaxis = { min: newMin, max: newMax };
        // Keep the selection where the user left it, unless it was at the end of the brush: then follow the end.
        const selectionXAxis =
          brushIsAtEnd || !this._brushInit || currentMin === undefined || currentMax === undefined
            ? {
                min: newMax - (this._brushSelectionSpan || this._graphSpan / 4),
                max: newMax,
              }
            : {
                min: currentMin < newMin ? newMin : currentMin,
                max: currentMin < newMin ? newMin + (currentMax - currentMin) : currentMax,
              };
        const selectionColor = computeColor('var(--primary-text-color)', this);
        brushData.chart = {
          selection: {
            enabled: true,
            xaxis: selectionXAxis,
            stroke: { color: selectionColor },
            fill: { color: selectionColor, opacity: 0.1 },
          },
        };
        // The brush only zooms the main chart (its `selection` event) when it draws the selection for the
        // first time; later updates just redraw the rectangle. Updating the main chart's series meanwhile
        // puts its x-axis back to the full span, so set it to the selection on every update (#1113).
        graphData.xaxis = { ...selectionXAxis };
        this._brushInit = true;
      }
      const legendState = legendStates(this._config.series, this._legendNow, this._hass?.states || {});
      const legendChanged = legendState.some((v) => v !== undefined) && !deepEqual(legendState, this._legendState);
      this._legendState = legendState;
      const animate = data !== 'loaded' && !TIMESERIES_TYPES.includes(this._config.chart_type) && this._config.chart_type !== 'timeline';
      await Promise.all([
        chart.updateOptions(graphData, false, animate),
        this._apexBrush?.updateOptions(brushData, false, false),
      ]);
      if (!current()) return;
      this._drawn = true;
      // The legend only changes with the chart's options: draw it again when its values don't come from them (#828)
      if (legendChanged) await redrawChart(chart);
      if (this._zoom && current()) chart.zoomX(this._zoom.min, this._zoom.max);
      if (current()) await this._redrawThresholdFills(graphData, brushData);
      if (current() && annotationsNow) await this._redrawExtremaLabels(graphData, start, end, annotationsNow);
    } catch (err) {
      log(err);
    } finally {
      if (current()) {
        this._updating = false;
        const next = nextUpdate({
          moved: this._rerunUpdate,
          loadRuns: this._loadRuns,
          stateChanged: this._stateChanged,
          rangeEnded: this._stateChanged && this._rangeEnded(),
          evalPending: this._evalPending,
        });
        if (next === 'now') {
          this._rerunUpdate = false;
          this._loadRuns = false;
          this._updating = true;
          this._updateData();
        } else if (next === 'running') {
          this._loadRuns = false;
          this._updating = true;
          this._updateData('running');
        } else if (next === 'delayed') {
          this._stateChanged = false;
          // That update refreshes the data for the `EVAL:` code too: only the redraw is left
          if (this._evalPending) this._evalPending = 'redraw';
          this._updateAfterDelay();
        } else {
          this._stateChanged = false;
          if (next) this._refreshForEval(next);
        }
      }
    }
  }

  // An entity changed state: update the data once Home Assistant's recorder has written it in the history
  private _updateAfterDelay() {
    this._updating = true;
    if (this._delayTimeout) {
      // Too soon for this change: another update after that one
      this._stateChanged = true;
      return;
    }
    this._delayTimeout = setTimeout(() => {
      this._delayTimeout = undefined;
      if (this._swap || this._drawLoaded) {
        // Once the chart being built is drawn
        this._stateChanged = true;
        return;
      }
      this._updating = true;
      this._updateData();
    }, this._updateDelay);
  }

  private _chartTime(ts: number): number {
    return this._toChartTime ? this._toChartTime(ts) : ts;
  }

  // The time range series `index` shows over the chart's `start`..`end`: moved by its offset (see offsetWindow)
  // The stats of a series over the points the chart shows (see headerStats)
  private _seriesStats(serie: ChartCardSeriesConfig, stats: string[] | undefined, start: Date, end: Date) {
    const graph = this._graphs?.[serie.index];
    if (!graph || !stats?.length || this._config?.chart_type === 'timeline') return [];
    const [from, to] = this._seriesWindow(serie.index, start, end);
    return headerStats(graph.history, from, to, stats, serie.group_by.func === 'raw', graph.candles);
  }

  private _seriesWindow(index: number, start: Date, end: Date): [number, number] {
    const shift = this._seriesOffset[index] || 0;
    return [start.getTime() + shift, this._seriesOffsetEnd[index] ?? end.getTime() + shift];
  }

  // Where a point of series `index` is drawn: moved by its time_delta (when `timeDelta`), its offset (see
  // offsetPointTime) and to the chart's time zone (when `chartTime`). undefined for a point the chart has no date for.
  private _drawnAt(index: number, chartTime = true, timeDelta = true): (ts: number) => number | undefined {
    const offset = this._seriesOffsetDuration[index];
    const delta = timeDelta ? this._seriesTimeDelta[index] || 0 : 0;
    const timezone = isUsingServerTimezone(this._hass) ? this._hass?.config.time_zone : undefined;
    return (ts) => {
      const moved = offset ? offsetPointTime(ts + delta, offset, timezone) : ts + delta;
      return moved === undefined || !chartTime ? moved : this._chartTime(moved);
    };
  }

  private _computeAnnotations(start: Date, end: Date, now: Date) {
    // Once the arrows of the range_selector moved the chart, now shows only when it is in the window
    const real = Date.now();
    const atNow = this._rangeShift === 0 && !this._rangePeriod;
    const nowShown = atNow || (real >= start.getTime() && real <= end.getTime());
    return {
      ...this._computeMinMaxPointsAnnotations(start, end),
      ...(nowShown ? this._computeNowAnnotation(now) : {}),
      ...this._computeStatLines(start, end),
    };
  }

  // The y axis of the series at `index` in the chart
  private _yAxisIndex(index: number): number {
    const own = ownPositions(this._config?.series_in_graph || [])[index];
    return seriesYAxisIndex(this._yAxisConfig, this._config?.apex_config?.yaxis, this._yAxisConfig ? index : own);
  }

  // `show.chart_stats`: a line at each stat of a series, except the series hidden in the chart
  private _computeStatLines(start: Date, end: Date, hidden = this._chartHiddenSeries(this._seriesNames())) {
    const series = this._config?.series_in_graph || [];
    if (!series.some((serie) => serie.show.chart_stats?.length)) return {};
    this._statLinesHidden = hidden;
    this._chartStats = series.map((serie) => this._seriesStats(serie, serie.show.chart_stats, start, end));
    const lines = series.flatMap((serie, index) => {
      if (!serie.show.chart_stats || hidden.includes(index)) return [];
      const color = computeColor(this._colors[index], this);
      return statLines(serie.show.chart_stats, this._chartStats[index], {
        color,
        textColor: computeTextColor(color),
        yAxisIndex: this._yAxisIndex(index),
        format: (value) => this._formatStat(serie, value, serie.index),
        invert: serie.invert,
      });
    });
    return { yaxis: [...lines, ...(this._config?.apex_config?.annotations?.yaxis || [])] };
  }

  private _computeMinMaxPointsAnnotations(start: Date, end: Date) {
    const sameDay =
      start.getFullYear() === end.getFullYear() &&
      start.getMonth() === end.getMonth() &&
      start.getDate() === end.getDate();
    // The y axes and plot height as last drawn, to keep the labels clear of the x axis
    const axes = this._drawnAxes(this._apexChart);
    const plotHeight = this._apexChart?.getState().gridHeight;
    // Free space between the top of the chart and its plot area: the plot area's offset in the SVG
    const inner = this.shadowRoot?.querySelector<SVGGraphicsElement>('#graph .apexcharts-inner');
    const spaceAbove = inner?.transform.baseVal.consolidate()?.matrix.f;
    const minMaxPoints = this._config?.series_in_graph.flatMap((serie, index) => {
      const extremas = serie.show.extremas;
      if (!extremas) return [];
      const plot = extremaPlot(axes, index, plotHeight, spaceAbove);
      const { min, max } = this._graphs?.[serie.index]?.minMaxWithTimestamp(
        ...this._seriesWindow(serie.index, start, end),
        -(this._seriesTimeDelta[serie.index] || 0),
      ) || { min: [0, null], max: [0, null] };
      const bgColor = computeColor(this._colors[index], this);
      const txtColor = computeTextColor(bgColor);
      return (
        [
          ['min', min],
          ['max', max],
        ] as const
      ).flatMap(([which, point]) =>
        point[0] && [which, `${which}+time`, true, 'time'].includes(extremas)
          ? this._getPointAnnotationStyle(
              point,
              this._drawnAt(serie.index, true, false),
              bgColor,
              txtColor,
              serie,
              index,
              sameDay,
              extremas === 'time' || extremas === `${which}+time`,
              which,
              plot,
            )
          : [],
      );
    });
    return { points: [...(minMaxPoints || []), ...(this._config?.apex_config?.annotations?.points || [])] };
  }

  private _getPointAnnotationStyle(
    value: HistoryPoint,
    drawnAt: (ts: number) => number | undefined,
    bgColor: string,
    txtColor: string,
    serie: ChartCardSeriesConfig,
    index: number,
    sameDay: boolean,
    withTime: boolean,
    which: 'min' | 'max',
    plot?: ExtremaPlot,
  ): ApexCharts.PointAnnotations[] {
    const x = drawnAt(value[0]);
    // A 29 February the chart doesn't show (see offsetPointTime)
    if (x === undefined) return [];
    const position = {
      x,
      y: serie.invert && value[1] ? -value[1] : value[1],
      seriesIndex: index,
      yAxisIndex: this._yAxisIndex(index),
    };
    const onLowSide = extremaOnLowSide(which, serie, position.y);
    const labelOffsets = extremaLabelOffsets(position.y, onLowSide, withTime, plot);
    const points: ApexCharts.PointAnnotations[] = [
      {
        ...position,
        marker: {
          strokeColor: bgColor,
          fillColor: 'var(--card-background-color)',
        },
        label: {
          text: myFormatNumber(value[1], this._hass?.locale, serie.float_precision) ?? undefined,
          borderColor: 'var(--card-background-color)',
          offsetY: labelOffsets.value,
          borderWidth: 2,
          style: {
            background: bgColor,
            color: txtColor,
          },
        },
      },
    ];
    if (withTime) {
      let bgColorTime = new TinyColor(computeColor('var(--card-background-color)', this));
      bgColorTime =
        bgColorTime.isValid && bgColorTime.getLuminance() > 0.5 ? bgColorTime.darken(20) : bgColorTime.lighten(20);
      const options: Intl.DateTimeFormatOptions = {
        timeStyle: 'medium',
        ...(sameDay ? {} : { dateStyle: 'medium' }),
        ...(is12Hour(this._config, this._hass) ? { hour12: true } : { hourCycle: 'h23' }),
      };
      points.push({
        ...position,
        marker: {
          size: 0,
        },
        label: {
          text: Intl.DateTimeFormat(getLang(this._config, this._hass), options).format(this._chartTime(value[0])),
          borderColor: 'var(--card-background-color)',
          offsetY: labelOffsets.time,
          borderWidth: 0,
          style: {
            background: bgColorTime.toHexString(),
            color: computeTextColor(bgColorTime.toHexString()),
            fontSize: '8px',
            fontWeight: 200,
          },
        },
      });
    }
    return points;
  }

  private _computeNowAnnotation(now: Date) {
    if (this._config?.now?.show && this._evalHass) {
      const { label, color: nowColor } = this._config.now;
      // The functions get the real time: `now` is in the chart's time zone
      const real = new Date();
      const color = computeColor(evalText(nowColor, this._evalHass.hass, 'now', real) || 'var(--primary-color)', this);
      const textColor = computeTextColor(color);
      return {
        xaxis: [
          {
            x: now.getTime(),
            strokeDashArray: 3,
            label: {
              text: evalText(label, this._evalHass.hass, 'now', real),
              borderColor: 'var(--card-background-color)',
              borderWidth: 2,
              style: {
                color: textColor,
                background: color,
              },
            },
            borderColor: color,
          },
          ...(this._config?.apex_config?.annotations?.xaxis || []),
        ],
      };
    }
    return {};
  }

  // `hidden`: the positions of the series hidden in the chart, left out of the automatic range
  private _computeYAxisAutoMinMax(start: Date, end: Date, names: string[], hidden = this._chartHiddenSeries(names)) {
    if (!this._config) return;
    this._rangeHiddenSeries = hidden;
    // One per card `yaxis`, generated in setConfig when `yaxis` is set, which is when this runs
    const apexYAxes = this._config.apex_config?.yaxis;
    if (!Array.isArray(apexYAxes)) return apexYAxes;
    // With several axes, ApexCharts draws all of them with the ticks of the first one that has visible series.
    // `undefined`: that axis wasn't reached yet, `null`: its ticks are left to ApexCharts.
    const multiple = apexYAxes.length > 1;
    let sharedTicks: number | null | undefined;
    this._yAxisConfig?.forEach((yaxis, yaxisIndex) => {
      const series = this._config ? axisSeries(this._config, yaxis, hidden) : [];
      const userTicks = (yaxis.apex_config as { tickAmount?: unknown } | undefined)?.tickAmount;
      const ownTicks = typeof userTicks === 'number' ? userTicks : undefined;
      const first = multiple && sharedTicks === undefined && series.length > 0;
      // An earlier update may have set the ticks of this axis
      if (multiple) apexYAxes[yaxisIndex].tickAmount = userTicks as number | undefined;
      if (first) sharedTicks = ownTicks ?? null;
      if (yaxis.min_type !== minmax_type.FIXED || yaxis.max_type !== minmax_type.FIXED) {
        let min: number | null = null;
        let max: number | null = null;
        series.forEach(({ index: id }) => {
          const range = this._graphs?.[id]?.minMaxWithTimestampForYAxis(...this._seriesWindow(id, start, end));
          if (!range) return;
          // Inverted series are drawn upside down
          const negate = (value: number | null) => (value === null ? null : -value);
          const invert = this._config?.series[id].invert;
          const low = invert ? negate(range.max[1]) : range.min[1];
          const high = invert ? negate(range.min[1]) : range.max[1];
          if (low !== null && (min === null || low < min)) min = low;
          if (high !== null && (max === null || high > max)) max = high;
        });
        if (this._config?.stacked) {
          // Stacked series are drawn on top of each other: make room for the whole stack
          const stacked = stackedMinMax(
            series.flatMap((serie) => {
              const history = this._graphs?.[serie.index]?.history;
              if (!history) return [];
              const [from, to] = this._seriesWindow(serie.index, start, end);
              return stackedPoints(serie, history, from, to, 0, this._drawnAt(serie.index, false));
            }),
          );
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
    return withSeriesNames(apexYAxes, this._yAxisConfig || [], names);
  }

  private _computeChartColors(brush: boolean): (string | (({ value }) => string))[] {
    const colors = brush ? this._brushColors : this._colors;
    const chartColors: (string | (({ value }) => string))[] = computeColors(colors, this);
    const series = (brush ? this._config?.series_in_brush : this._config?.series_in_graph) || [];
    series.forEach((serie, index) => {
      const thresholds = serie.thresholds;
      if (usesStepColors(this._config?.chart_type, serie.type) && thresholds && thresholds.length > 0) {
        chartColors[index] = ({ value }) => thresholdStepColor(thresholds, value, colors[index], this);
      }
    });
    return chartColors.slice(0, series.length);
  }

  // The values of each series' color_threshold for this update: `80%` follows the series' range over the span,
  // entities and `EVAL:` functions the states of the moment
  private _resolveThresholds(start: Date, end: Date) {
    this._config?.series.forEach((serie, index) => {
      const parsed = this._thresholds[index];
      if (!parsed) return;
      const range = this._graphs?.[index]?.minMaxWithTimestampForYAxis(...this._seriesWindow(index, start, end));
      const [min, max] = [range?.min[1], range?.max[1]];
      serie.thresholds = resolveThresholds(parsed, typeof min === 'number' && typeof max === 'number' ? { min, max } : undefined);
    });
  }

  // Border colours of the columns with color_threshold (#729), see thresholdStrokeColors
  private _computeThresholdStroke(brush: boolean, colors: ChartUpdate['colors']): ChartUpdate['stroke'] {
    const apexConfig = brush ? this._config?.brush?.apex_config : this._config?.apex_config;
    const strokeColors = thresholdStrokeColors(this._config?.chart_type, colors, apexConfig?.stroke?.colors);
    // ApexCharts types `stroke.colors` as strings, but its bars take a function there too, like in `colors`
    return strokeColors ? { colors: strokeColors as string[] } : undefined;
  }

  // Gradients of line/area series with color_threshold: undefined when there are none.
  // `series` is the series data as sent to the chart.
  private _computeThresholdFill(brush: boolean, series: ChartUpdate['series']): ApexCharts.ApexFill | undefined {
    if (!this._config?.series.some((serie) => serie.color_threshold))
      return undefined;
    const configs = brush ? this._config.series_in_brush : this._config.series_in_graph;
    const colors = brush ? this._brushColors : this._colors;
    const axes = this._drawnAxes(brush ? this._apexBrush : this._apexChart);
    const fillToEnd = this._config.apex_config?.plotOptions?.area?.fillTo === 'end';
    return {
      gradient: {
        type: 'vertical',
        colorStops: configs.map((serie, index) =>
          seriesGradientStops(serie, seriesData(series[index]), computeColor(colors[index], this), axes?.[index], fillToEnd, this),
        ),
      },
    };
  }

  // Each series' y axis, as last drawn by the chart
  private _drawnAxes(chart?: ApexCharts): DrawnAxis[] | undefined {
    const state = chart?.getState();
    if (!state) return undefined;
    return drawnAxes({
      minYArr: state.minYArr,
      maxYArr: state.maxYArr,
      seriesCount: state.series.length,
      yaxis: state.config.yaxis,
      seriesYAxisReverseMap: state.seriesYAxisReverseMap,
    });
  }

  // The extrema labels go below the line only if they fit above the x axis, which depends on the y axes
  // ApexCharts picks while drawing: once drawn, place them again and redraw them if they moved.
  private async _redrawExtremaLabels(graphData: ChartUpdate, start: Date, end: Date, now: Date) {
    if (!this._apexChart || !this._config?.series_in_graph.some((serie) => serie.show.extremas)) return;
    const annotations = this._computeAnnotations(start, end, now);
    if (JSON.stringify(annotations) !== JSON.stringify(graphData.annotations)) {
      await this._apexChart.updateOptions({ annotations }, false, false);
    }
  }

  // The threshold gradients depend on the y axes, which ApexCharts may only pick while drawing:
  // once drawn, rebuild the gradients with the axes as drawn and redraw if they changed.
  private async _redrawThresholdFills(graphData: ChartUpdate, brushData: ChartUpdate) {
    const redraws: Promise<unknown>[] = [];
    const redraw = (chart: ApexCharts | undefined, brush: boolean, data: ChartUpdate) => {
      if (!chart || !data.fill) return;
      const fill = this._computeThresholdFill(brush, data.series);
      if (fill && JSON.stringify(fill) !== JSON.stringify(data.fill)) {
        redraws.push(chart.updateOptions({ fill }, false, false));
      }
    };
    redraw(this._apexChart, false, graphData);
    redraw(this._apexBrush, true, brushData);
    await Promise.all(redraws);
  }

  /*
    chart_type: timeline: one row per series shown in the chart, one bar per state, and the
    current state of each series for the header.
  */
  private _timelineSeries(start: Date, end: Date, now: Date, names: string[]): TimelineSeries {
    const config = this._config;
    if (!config) return [];
    const colors = new StateColors(
      config.color_list || DEFAULT_COLORS,
      config.series.map((serie) => serie.state_map),
    );
    const chartStart = this._chartTime(start.getTime());
    const chartEnd = this._chartTime(end.getTime());
    const chartNow = this._chartTime(now.getTime());
    const rows: TimelineRow[] = [];
    const headerText: ({ label: string; color: string } | null)[] = [];
    this._graphs?.forEach((graph, index) => {
      const serie = config.series[index];
      if (!graph) return;
      const states = offsetData(graph.states, this._drawnAt(index));
      const format = this._stateFormatter(serie);
      const row: TimelineRow = { name: '', segments: [], stateMap: serie.state_map, format };
      if (states.length > 0) {
        const rowEnd = timelineRowEnd(serie.extend_to, states[states.length - 1][0], chartNow, chartEnd);
        row.segments = toSegments(states, chartStart, rowEnd);
      }
      const current = graph.lastStateText;
      // Colors are given in row order, so that a state gets the same color in the header and the chart
      const colorOf = (state: string) => computeColor(colors.color(state, serie.state_map), this);
      if (serie.show.in_chart) {
        row.name = names[rows.length] ?? '';
        rows.push(row);
      }
      headerText[index] =
        current === null ? null : { label: stateLabel(current, serie.state_map, format), color: colorOf(current) };
    });
    this._headerText = headerText;
    return timelineSeries(
      rows,
      colors,
      (color) => computeColor(color, this),
      computeColor('var(--primary-text-color)', this),
    );
  }

  // Home Assistant's own text for a state of the series' entity or attribute ("Open" for a door's "on")
  private _stateFormatter(serie: ChartCardSeriesConfig): ((state: string) => string) | undefined {
    const hass = this._hass as
      | (HomeAssistant & {
          formatEntityState?: (stateObj: HassEntityState, state?: string) => string;
          formatEntityAttributeValue?: (stateObj: HassEntityState, attribute: string, value?: unknown) => string;
        })
      | undefined;
    const stateObj = hass?.states[serie.entity];
    // With a transform, the states are the transform's results, not the entity's: shown as they are
    if (!hass || !stateObj || serie.transform) return undefined;
    const attribute = serie.attribute;
    if (attribute) {
      if (!hass.formatEntityAttributeValue) return undefined;
      return (state) => hass.formatEntityAttributeValue?.(stateObj, attribute, state) ?? state;
    }
    if (!hass.formatEntityState) return undefined;
    return (state) => hass.formatEntityState?.(stateObj, state) ?? state;
  }

  private _computeHeaderStateColor(serie: ChartCardSeriesConfig, value: number | null): string {
    if (!this._config?.header?.colorize_states) return '';
    const threshold =
      serie.show.header_color_threshold &&
      serie.thresholds &&
      serie.thresholds.length > 0 &&
      value !== null;
    // Otherwise the series' color, as it is: the browser resolves a CSS variable itself, from this very element
    // like computeColor() does for the chart, so the chart and the header always match.
    const color = threshold
      ? headerThresholdColor(serie, value, this._headerColors[serie.index], this)
      : this._headerColors[serie.index];
    return color ? `color: ${color};` : '';
  }

  // `compare`: each series' header value against its copy's, at the same moment of the previous period, by series
  // index
  private _compareChangesAt(at: number): (number | null)[] {
    const changes: (number | null)[] = [];
    this._config?.series.forEach((copy, index) => {
      const offset = this._seriesOffsetDuration[index];
      const graph = this._graphs?.[index];
      // The previous period: the first copy of the series
      if (copy.compare_of === undefined || copy.compare_of in changes || !offset || !graph) return;
      const compared = graph.nowValue(addDuration(at, offset, this._timezone()), true);
      changes[copy.compare_of] = compareChange(this._headerState[copy.compare_of], compared);
    });
    return changes;
  }

  // `compare`: the change against the previous period, beside the value (no line of its own: turning compare on
  // and off doesn't resize the chart), what it's against in its title: `-12.5%`, "Change % vs -1w"
  private _renderCompareChange(serie: ChartCardSeriesConfig): TemplateResult | string {
    const copy = this._config?.series.find((s) => s.compare_of === serie.index);
    if (!copy) return '';
    const vs = this._t('compare.vs', { offset: formatOffset(copy.offset ?? '', this._lang()) });
    return html`<span id="state__compare" title="${statName('diff_pct', this._lang())} ${vs}"
      >${this._renderStatValue(serie, 'diff_pct', this._compareChanges[serie.index])}</span
    >`;
  }

  // `show.header_stats`: a small line under the series' value, `↓ 31.2  ⌀ 48.7  ↑ 64`
  private _renderHeaderStats(serie: ChartCardSeriesConfig, index: number): TemplateResult | string {
    const stats = serie.show.header_stats;
    const values = this._headerStats[index];
    if (!stats?.length || !values?.length) return '';
    return html`<div id="state__stats">
      ${stats.map(
        (stat, i) =>
          html`<span title="${statName(stat, this._lang())}"
            ><span class="stat__symbol">${statSymbol(stat)}</span>${this._renderStatValue(serie, stat, values[i])}</span
          >`,
      )}
    </div>`;
  }

  private _renderStatValue(serie: ChartCardSeriesConfig, stat: HeaderStat, value: number | null | undefined): TemplateResult {
    const colored = serie.show.header_stats_color;
    const color = colored && value !== undefined ? statColor(stat, value, colored === 'inverted') : undefined;
    return html`<span class="stat__value" style="color: ${color || 'inherit'}"
      >${CHANGE_STATS.includes(stat) && (value ?? 0) > 0 ? '+' : ''}${value === null || value === undefined
        ? NO_VALUE
        : stat === 'diff_pct'
          ? `${this._computeLastState(value, serie.index)}%`
          : this._formatStat(serie, value, serie.index)}</span
    >`;
  }

  private _formatStat(serie: ChartCardSeriesConfig, value: number, index: number): string | number | null {
    return serie.show.as_duration ? prettyPrintTime(value, serie.show.as_duration) : this._computeLastState(value, index);
  }

  private _computeLastState(value: number | null, index: number): string | number | null {
    if (value === null) return value;
    return myFormatNumber(value, this._hass?.locale, this._config?.series[index].float_precision);
  }

  /*
    Makes the chart end at the last timestamp of the data when everything displayed is a
    column and group_by is enabled for every serie, unless a serie is drawn at the middle or
    the end of its buckets (group_by.align). With `aligned: false`, the start of the last
    bucket whatever the align, which is where column padding stops.
  */
  private _findEndOfChart(end: Date, brush: boolean, aligned = true): number {
    const series = (brush ? this._config?.series_in_brush : this._config?.series_in_graph) || [];
    // `end` is in chart time, which the browser's time zone shows: calendar durations are counted there.
    return groupedChartEnd(end.getTime(), chartBuckets(series, aligned));
  }

  private _chartHiddenSeries(names: string[]): number[] {
    const chart = this._apexInternals();
    return chart ? hiddenSeries(names.length, (index) => seriesHiddenAt(chart, index)) : [];
  }

  /**
   * The time range the chart shows now. Also sets how far each series `offset` moves it (_seriesOffset) and
   * where that series stops (_seriesOffsetEnd): a calendar offset (`-1month`) moves both ends by the calendar,
   * see offsetWindow.
   */
  private _getSpanDates(): { start: Date; end: Date } {
    const timezone = isUsingServerTimezone(this._hass) ? this._hass?.config.time_zone : undefined;
    const { start, end } = spanDates(
      this._viewNow(),
      this._graphSpanDuration,
      this._config?.span,
      this._offset,
      timezone,
    );
    this._seriesOffsetDuration.forEach((offset, index) => {
      if (!offset) return;
      const window = offsetWindow(start.getTime(), end.getTime(), offset, timezone);
      this._seriesOffset[index] = window.shift;
      this._seriesOffsetEnd[index] = window.end;
    });
    return { start, end };
  }

  // `entity`: the entity of the actions that don't set one (the series' entity in the header)
  // `inChart`: for a series in the header, its position in `series_in_graph`, -1 when it isn't in the chart
  private _handleAction(
    ev: CustomEvent<ActionHandlerDetail | undefined>,
    actions: ActionsConfig | undefined,
    entity?: string,
    inChart = -1,
    index?: number,
  ) {
    const action = ev.detail?.action;
    if (!this._hass || (action !== 'tap' && action !== 'hold' && action !== 'double_tap')) return;
    const own = gestureAction(actions, action)?.action;
    if (own === TOGGLE_SERIES || own === ISOLATE_SERIES) {
      const chart = this._apexInternals();
      if (chart && inChart >= 0) {
        // The series' compared periods go with it
        const compared = this._comparedInChart(index);
        if (own === TOGGLE_SERIES) toggleSeriesAt(chart, inChart, compared);
        else isolateSeriesAt(chart, inChart, this._config?.series_in_graph.length ?? 0, compared);
      }
      return;
    }
    fireEvent(this, 'hass-action', { config: { ...actions, entity }, action });
  }

  // In the modern layout, hovering a series in the header fades the others, like a hover on the legend. On every
  // move, like the legend: a redraw of the chart, after a tap that hides and shows it again, drops the fading
  // `index`: the series' in the config, whose compared periods stay highlighted with it
  private _highlightSeries(inChart: number | undefined, index?: number) {
    const chart = this._apexInternals();
    if (!chart || this._config?.layout !== 'modern') return;
    highlightSeriesAt(chart, inChart === undefined ? undefined : [inChart, ...this._comparedInChart(index)]);
  }

  // Where the compared periods of the series at `index` in the config are in the chart (see compareSeries)
  private _comparedInChart(index: number | undefined): number[] {
    if (index === undefined) return [];
    return (this._config?.series_in_graph ?? []).flatMap((s, i) => (s.compare_of === index ? [i] : []));
  }

  // ApexCharts' public calls find a series by its name, these internals by its position: names may repeat
  private _apexInternals(): ApexSeriesInternals | undefined {
    return this._apexChart as unknown as ApexSeriesInternals | undefined;
  }

  public getCardSize(): number {
    return 3;
  }

  public getGridOptions() {
    return sectionGridOptions(this._rawConfig?.section_mode, !!this._rawConfig && isRangeBar(this._rawConfig));
  }

  // Home Assistant's layout for the card: `grid` in a section, given after the config
  public set layout(layout: string | undefined) {
    if (layout === this._layout) return;
    this._layout = layout;
    if (this._givenConfig && this._rawConfig?.section_mode === undefined) this.setConfig(this._givenConfig);
  }

  public get layout() {
    return this._layout;
  }

  // The card the card picker adds (stub-config.ts)
  static getStubConfig(hass: HomeAssistant, entities: string[], entitiesFallback: string[]) {
    return stubConfig(hass, entities, entitiesFallback);
  }

  // The visual editor (editor.ts)
  static getConfigElement() {
    return document.createElement('apexcharts-card-editor');
  }
}

// Configure the preview in the Lovelace card picker
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'apexcharts-card',
  name: 'ApexCharts Card',
  preview: true,
  description: 'A graph card based on ApexCharts',
  getEntitySuggestion,
});
