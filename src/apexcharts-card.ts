import { LitElement, html, noChange, TemplateResult, PropertyValues, CSSResultGroup } from 'lit';
import { property, customElement } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { ClassInfo, classMap } from 'lit/directives/class-map.js';
import {
  ChartCardConfig,
  ChartCardSeriesConfig,
  ChartCardYAxis,
  EntityCachePoints,
  HistoryPoint,
  minmax_type,
  YAxisBound,
  ActionHandlerDetail,
} from './types/types';
import { HomeAssistant } from 'custom-card-helpers';
import { purgeLater } from './data/history-cache';
import * as pjson from '../package.json';
import { computeColor, computeColors, fadeTransparent, haColor } from './series/color';
import {
  computeName,
  seriesNames,
  seriesUpdates,
  computeTextColor,
  computeUom,
  formatApexDate,
  getLang,
  getPercentFromValue,
  getValueFromPercent,
  is12Hour,
  log,
  mergeConfigTemplates,
  myFormatNumber,
  offsetData,
  prettyPrintTime,
  validateInterval,
  validateOffset,
  getLovelace,
  isUsingServerTimezone,
  serverTimeToChartTime,
} from './utils/utils';
import ApexCharts from 'apexcharts';
import { stylesApex } from './card/styles';
import { HassEntityState } from 'home-assistant-js-websocket';
import { brushAnchor, brushSelection, Span } from './interaction/brush-selection';
import { barPoints, besidePlot, CARD_BACKGROUND, cycleAxis, NO_ROW, scaleLabel, runApexConfig, getBrushLayoutConfig, getLayoutConfig, modernTooltipOn, withXYTitles } from './layouts/apex-layouts';
import { fitTitles } from './layouts/fit-titles';
import { historyState, legendStates, rawState, timelineHeaderState } from './series/series-state';
import { deepEqual } from './utils/deep-equal';
import { missedUpdates, sameWindow } from './data/kept-data';
import { nextUpdate } from './data/next-update';
import { CardKey, formatOffset, localize } from './i18n/localize';
import { CodeScope, evalString, evalText, isCode, liveHass, TrackedHass, trackedEntityChanged, usesEval } from './data/eval-hass';
import { hasCode, resolveCode } from './data/code-config';
import { followStatistics } from './data/follow-statistics';
import GraphEntry from './data/graphEntry';
import { toDateKind } from './data/to-date';
import {
  headerActions,
  LOOK_UP_RETRY,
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
  SHOW_SERIES,
  HIDE_SERIES,
  isolateSeriesAt,
  setSeriesHiddenAt,
  toggleSeriesAt,
} from './series/series-toggle';
import { CHANGE_STATS, headerStats, statColor, statLines, statName, statSymbol } from './header/header-stats';
import { compareParts, compareStat, comparedMoment, headerCompareFunc } from './header/header-compare';
import { stateOnRight, statesAlignClass, statesPosition, tableStatColumns } from './header/header-states';
import { headerForStates, sideStatesFitAgain, sideStatesFitAgainInHeight, sideStatesTooHigh, sideStatesOverflow } from './header/side-states';
import { applyZIndex } from './card/z-index';
import { hoverAt, listenBrush, listenPointer, listenTouch } from './interaction/chart-listeners';
import { joinCommands, SeriesChart } from './interaction/series-command';
import { joinSync, syncSend, SyncMember, SyncWindow } from './interaction/sync';
import { headerHighlights, headerShowsDots } from './layouts/modern';
import { headerIsLegend, namedInHeader, slicesInHeader, withNames } from './header/series-names';
import { applyAllSeriesConfig, configError, fillSeries, withCardDefaults } from './card/card-defaults';
import { onlyHeaderChanged } from './card/header-change';
import { holdHeight } from './card/hold-height';
import {
  axisSeries,
  parseYAxes,
  seriesYAxisIndex,
  hiddenSeries,
  stackedPoints,
  updateYAxisRanges,
  withSeriesNames,
} from './series/yaxis';
import { chartBuckets, statisticsEnds } from './data/column-buckets';
import { groupedAxis } from './data/bucket-align';
import { bandPoints, ChartPoints, chartPoints } from './data/chart-points';
import { addDuration, Duration, offsetPointTime, offsetWindow, parseDuration, parseOffset } from './data/duration';
import { firstWeekday } from './data/first-weekday';
import { cycleLabels, cycleOf, leapDay, slotCount } from './data/cycle';
import { spanDates } from './data/span';
import { NearScreen } from './card/near-screen';
import { brushHeight, chartHeight } from './card/reserved-height';
import {
  brushChartPixels,
  cardRows,
  chartBottomSpace,
  contentMinRows,
  sectionGridOptions,
  sectionMode,
  wrapperStyle,
} from './card/section-mode';
import { checkRangeBar, isRangeBar } from './series/range-bar';
import {
  chartSide,
  chartSideValue,
  curveBetween,
  edgeSeriesIndex,
  entityEdge,
  followedCurves,
  followsSeries,
  hasSideEdge,
  isChartEdge,
  sideYAxes,
} from './series/band-edges';
import { compareConfigError, compareSeries, spanOffsets } from './data/compare';
import {
  barGroup,
  categoryRange,
  CategoryRow,
  categoryRows,
  categorySlots,
  entrySeries,
  hasSlotAxis,
  hasSlots,
  isCategoryChart,
  isOneRow,
  oneRow,
  oneRowName,
  POLAR_OPACITY,
  headerName,
  headerOrder,
  treemapGroups,
  treemapSeries,
} from './series/category';
import { cellGap, colorRanges, heatmapRows, scaleColors, solidBackground } from './series/heatmap';
import { givesPairs, niceAxis, trendLine, XYPoint, xyPoints, xySeries } from './series/xy';
import { apexForCompared, comparedYAxes, drawColumnsInOrder, ownPositions } from './data/compare-apex';
import {
  checkEnergyDate,
  energyCollectionKey,
  energyConfig,
  EnergyState,
  energyToday,
  EnergyWindow,
  energyWindow,
} from './data/energy-date';
import './editor/editor';
import { stubConfig } from './card/stub-config';
import {
  findPreset,
  followedPreset,
  parseRangeSelector,
  rangeControls,
  presetConfig,
  compareChoices,
  comparePicked,
  tickCompare,
  RangePreset,
  rangeLabel,
  rangeLabelSamples,
  breakAfterDash,
  rangeNeedsYear,
  rangeNow,
  RangeSelector,
  rangeStep,
} from './interaction/range-selector';
import { placedLayout, RangeLayout, RangePiece, RangePlace, RangeZone } from './interaction/range-layout';
import {
  calendarFields,
  CalendarPeriod,
  CalendarPick,
  calendarPreset,
  syncedPeriod,
} from './interaction/range-calendar';
import './interaction/range-calendar-dialog';
import type { ApexChartsCardCalendar } from './interaction/range-calendar-dialog';
import { createCheckers } from 'ts-interface-checker';
import {
  ActionConfig,
  ActionsConfig,
  ChartCardExternalConfig,
  ChartCardSeriesExternalConfig,
  HeaderStat,
  StatisticsPeriod,
} from './types/types-config';
import exportedTypeSuite from './types/types-config-ti';
import { entityNameFormatterChanged } from './series/entity-name';
import {
  stateLabel,
  StateColors,
  timelineAxisRange,
  timelineRowEnd,
  timelineSeries,
  TimelineRow,
  toSegments,
} from './series/timeline';
import {
  axisStateLabel,
  axisStateRange,
  ownAxisLabels,
  rawLabel,
  stateFormatter,
  statShowsState,
  valueLabel,
  withRepeatedLabels,
  withStateLabels,
  withStateRange,
} from './series/state-values';
import {
  DEFAULT_COLORS,
  DEFAULT_GRAPH_SPAN,
  HOUR_24,
  NO_VALUE,
  TIMESERIES_TYPES,
  UPDATE_SPACING,
  UPDATE_WAIT,
} from './card/const';
import { actionHandler } from './card/action-handler-directive';
import { getEntitySuggestion } from './editor/entity-suggestion';
import { fireEvent } from './card/fire-event';
import { extremaPlot } from './series/extremas';
import { extremaAnnotations, nowAnnotation } from './series/annotations';
import {
  DrawnAxis,
  drawnAxes,
  headerThresholdColor,
  ParsedThreshold,
  parseThresholds,
  resolveThresholds,
  fadesOut,
  seriesGradientStops,
  thresholdStepColor,
  thresholdStrokeColors,
  usesStepColors,
} from './series/color-threshold';
import { zoomOn } from './interaction/zoom';

/* eslint no-console: 0 */
// From a timer: a console call made while this file loads has Chromium parse all of it a second time, to know the line
// it comes from. Any other one at the top level of a module would cost the same.
setTimeout(() =>
  console.info(
    `%c APEXCHARTS-CARD %c v${pjson.version} `,
    'color: orange; font-weight: bold; background: black',
    'color: white; font-weight: bold; background: dimgray',
  ),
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
type SeriesUpdate = { data: ChartPoints; name?: string };
// A slice of a polar area or a stage of a funnel: the value of a slot, of the series `source` (none: an empty slot)
type Slice = { name: string; value: number | null; color: string; slot: number; source: number | undefined };
// What the header shows: the state of a series, or one of its slices
type StateItem = { serie: ChartCardSeriesConfig; slice?: Slice };

type TimelineSeries = ReturnType<typeof timelineSeries>;

// What the card sends to ApexCharts on each update
interface ChartUpdate extends Omit<ApexCharts.ApexOptions, 'series'> {
  // number[]: one value per series, for pie, donut and radialBar charts; rows of bars for a timeline, groups of tiles
  // for a treemap
  series: SeriesUpdate[] | number[] | TimelineSeries | ReturnType<typeof treemapSeries> | { name: string; data: (number | null)[] }[];
}

// The points of a series: pie, donut and radialBar series have a single value instead, timeline rows have bars,
// treemap groups tiles
function seriesData(serie: ChartUpdate['series'][number] | undefined): ChartPoints | undefined {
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

purgeLater();

// How long a card out of the page keeps its chart. Home Assistant takes its cards out and puts them back in when the
// number of columns changes (screen rotated, sidebar opened), over a few frames on a slow device. Less than the 150 ms
// after which ApexCharts follows the size of its box, none out of the page.
const MOVE_TIME = 100;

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

  // When the last look-up that failed was sent, undefined once one works
  private _statisticLookupFailed?: number;

  private _interval?: number;

  // While the card is out of the page, until it has really left: see MOVE_TIME
  private _leaving?: ReturnType<typeof setTimeout>;

  private _intervalTimeout?: ReturnType<typeof setTimeout>;
  private _intervalLength?: number;

  // The update that waits for its time (see _updateSoon): it goes on when the chart is built again
  private _delayTimeout?: ReturnType<typeof setTimeout>;

  // _updating is only the wait of _updateSoon: nothing loads yet
  private _waitsForDelay = false;

  // The chart was replaced while its data loaded: the new one takes that data once it is there
  private _loadRuns = false;

  // A series failed to load the last time
  private _loadFailed = false;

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

  private _brushInit = false;

  private _brushSelectionSpan = 0;

  // Where the card placed the selection last: while the chart still shows that, the user hasn't moved it
  private _brushLastAnchor?: Span;

  // The pointer is down on the brush: the user is drawing or moving its selection, and the chart waits for them
  private _brushDown = false;

  // An update held back while the user had the brush, for once they let go (see _brushLetGo)
  private _brushHeld?: 'load' | 'running' | 'loaded';

  private _brushResume?: ReturnType<typeof setTimeout>;

  private _yAxisConfig?: ChartCardYAxis[];
  // The default y-axis of the chart, and the same once it shows states (see _defaultStateYAxis)
  // Of the config, not of each update: ApexCharts compares its function by identity, and skips an update without changes
  private _cycleAxis?: ReturnType<typeof cycleAxis>;

  private _stateYAxis?: { axis: ApexCharts.ApexYAxis; withRange?: ApexCharts.ApexYAxis };

  // The series that were hidden in the chart when the y-axes' automatic range was last computed
  private _rangeHiddenSeries: number[] = [];

  // The x of the pointer on the page, last seen over the chart: see the time tooltip
  private _pointerX?: number;
  // Category charts: the series of each value of the chart, by series and slot (see _slotSerie)
  private _slotSources?: (number | undefined)[][];
  // The slices of a polar area, the stages of a funnel
  private _slices?: Slice[];
  // Whether the header reads as a legend (see _statesHeader)
  private _legendHeader = false;
  // A chart of one row of values: the colour of each slot (see _categoryData)
  private _slotColors?: string[];
  // The names of a heatmap's rows
  private _rowNames?: string[];
  // The points of an xy chart's series, and the series hidden when its trend lines were drawn
  private _xyPoints?: XYPoint[][];
  private _hiddenTrends: number[] = [];

  // `show.header_stats` of each series, in the order it asks for them, computed at each update
  private _headerStats: (number | null)[][] = [];
  // `compare`: what each series' header value is compared with, see _comparedAt
  private _comparedValues: (number | null)[] = [];

  // `compare` of a series that adds up: its copies' bucket counted up to the same moment, by copy index (see
  // _refreshToDate), and the moment each was last asked for
  private _toDateValues: (number | null)[] = [];
  private _toDateAsked: number[] = [];
  // `show.chart_stats` of each series in the chart, in the order it asks for them, computed at each update
  private _chartStats: (number | null)[][] = [];
  // The series hidden in the chart when the lines of chart_stats were last computed: theirs are left out
  private _statLinesHidden: number[] = [];

  // The window the user zoomed or panned to. ApexCharts drops it whenever the series are updated: put back after each
  private _zoom?: { min: number; max: number };

  // `sync`: what the other cards of the group tell this one (see sync.ts)
  private _leaveSync?: () => void;

  private _leaveCommands?: () => void;
  // `sync.follow`: what the group gave last, applied again to a new config
  private _followed?: { group: string; value: Parameters<SyncMember['range']>[0] };

  // energy_date_selection: the collection followed, and the period it shows
  private _energyKey?: string;
  private _energyUnsub?: () => void;
  private _energyWindow?: EnergyWindow;
  // Stops following Home Assistant's new statistics
  private _statisticsUnsub?: () => void;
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
        const previousCompare = this._rangeCompare;
        // The group's compare, read by _applyPreset
        this._rangeCompare = window?.compare ?? [];
        if (!this._showRange(preset, syncedPeriod(window, this._timezone()), window?.sampling)) {
          this._rangeCompare = previousCompare;
          return;
        }
        this._showPicked(shown);
      }
      if (this._rangeSelector?.navigation && shift !== this._rangeShift) this._moveRange(shift - this._rangeShift);
    },
    zoom: (window) => {
      // Not the chart about to be replaced: the new one gets the group's zoom when it joins. Not slots: no time to zoom
      if (!this._swap && !isCategoryChart(this._config?.chart_type) && this._config?.chart_type !== 'xy') this._apexChart?.zoomX(window?.min as number, window?.max as number);
    },
  };

  private _syncSend<K extends keyof SyncMember>(kind: K, value: Parameters<SyncMember[K]>[0]) {
    const group = this._config?.sync?.group;
    if (group) syncSend(group, this._syncMember, kind, value);
  }

  // The time hovered on another card of the `sync` group
  private _syncHover(time: number | undefined) {
    hoverAt(this.shadowRoot?.querySelector('#graph'), this._apexChart, time, this._config?.sync?.tooltip !== false);
  }

  // The positions in `series_in_graph` of the series hidden in the chart, from the legend or the header
  @property({ attribute: false }) private _hiddenInChart: number[] = [];

  // header.position left/right: the states didn't fit beside the chart at a width of the card's content
  // (_sideStatesTried) and are on top, until it is wider and gives them the width they needed (_sideStatesNeed).
  // The same in height, with range_selector pieces above or under them, for the chart's row (_sideStatesHeight*)
  @property({ attribute: false }) private _statesOnTop = false;
  private _sideStatesNeed = 0;
  private _sideStatesTried = 0;
  private _sideStatesHeightNeed = 0;
  private _sideStatesHeightTried = 0;
  private _resizeObserver?: ResizeObserver;
  private _observedCard?: Element;
  // Whether the card is near the screen: the first charts to draw are, and only those update
  private _nearScreen = new NearScreen(() => this._catchUp());
  // An update was due while the card was away from the screen
  private _missedUpdate = false;

  // Set when the user shows times in the server's time zone: see serverTimeToChartTime.
  private _toChartTime?: (ts: number) => number;

  @property({ attribute: false }) _lastUpdated: Date = new Date();

  @property({ type: Boolean }) private _warning = false;
  // `[[[ ]]]` code in the config (see code-config.ts): a config waiting for hass to run it, the entities it read,
  // and its mistake, shown in the card
  private _waitingConfig?: ChartCardExternalConfig;
  private _codeRead = new Set<string>();
  @property() private _codeError?: string;
  // Whether it has any, and while setConfig runs it again for a new window: the window shown before
  private _hasCode = false;
  private _picked?: { shown: ReturnType<ChartsCard['_shownData']>; moved: boolean };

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

  // The texts the arrows can show (rangeLabelSamples), what they were made for, and whether those with a year are needed
  private _rangeLabels = { key: '', thisYear: '', all: '', withYear: false };
  // The preset's `skip`: its code, and the function it gives
  private _rangeSkipCode?: string;
  private _rangeSkip?: (start: Date, end: Date, hass: HomeAssistant) => unknown;
  // The period picked in the calendar's pop-up (not for presets nor ranges), and the sampling picked there
  private _rangePeriod?: CalendarPeriod;
  private _rangeSampling?: StatisticsPeriod;
  // How many previous periods the range_selector's compare control compares the series with
  // The periods the compare control has ticked, as series `compare` offsets
  @property({ attribute: false }) private _rangeCompare?: string[];

  // The chart must load its data again after the update that runs: the arrows moved it meanwhile
  private _rerunUpdate = false;

  // ApexCharts drew the chart, legend included, since the last update was sent to it
  private _redrawn = false;

  // An entity changed state while an update ran: update again once it is over
  private _stateChanged = false;

  public connectedCallback() {
    super.connectedCallback();
    const moved = this._movedBack();
    if (!moved) this._leaveCommands = joinCommands(() => this._seriesChart());
    const ready = !!this._config && !!this._hass;
    if (ready && !this._loaded) this._initialLoad();
    if (this._sourceHass) {
      this._followEnergy(this._sourceHass);
      this._followStatistics(this._sourceHass);
    }
    if (!moved && (this._config?.update_interval || (ready && this._loaded && this._apexChart))) {
      window.requestAnimationFrame(() => this._updateOnInterval());
    }
    this._restartInterval(moved);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._leaving = setTimeout(() => this._leave(), MOVE_TIME);
  }

  // Whether the card is back in the page with its chart still there: it goes on as if it had not left
  private _movedBack(): boolean {
    if (!this._leaving) return false;
    clearTimeout(this._leaving);
    this._leaving = undefined;
    // ApexCharts empties a chart that it draws out of the page, and leaves it so
    const emptied = (chart: ApexCharts | undefined, id: string) =>
      !!chart && !this.shadowRoot?.querySelector(`#${id} .apexcharts-svg`);
    if (!emptied(this._apexChart, 'graph') && !emptied(this._apexBrush, 'brush')) return true;
    this._leave();
    return false;
  }

  private _leave(): void {
    this._leaving = undefined;
    this._resizeObserver?.disconnect();
    this._nearScreen.leave();
    this._observedCard = undefined;
    this._leaveCommands?.();
    this._stopInterval();
    this._energyUnsub?.();
    this._energyUnsub = undefined;
    this._energyKey = undefined;
    this._statisticsUnsub?.();
    this._statisticsUnsub = undefined;
    this._graphs?.forEach((graph) => {
      graph?.close();
      // New ones may come meanwhile
      graph?.newStatistics(true);
    });
    this._updating = false;
    // ApexCharts adds a window resize listener that only destroy() removes, so a chart left
    // alive here keeps the whole card in memory after HA discards it (dashboard save or
    // navigation). connectedCallback rebuilds it through _initialLoad().
    this._destroyCharts();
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
    this._graphs?.forEach((graph) => graph?.newStatistics(true));
    if (this._swap || this._drawLoaded) {
      // Once the chart being built is drawn
      this._stateChanged = true;
    } else if (!this._updating && this._hass && !this._rangeEnded()) {
      if (this._nearScreen.away) {
        this._missedUpdate = true;
        return;
      }
      this._updating = true;
      this._updateData();
    }
  }

  // Back near the screen: what was due while the card was away
  private _catchUp(): void {
    if (this._missedUpdate) {
      // The update refreshes the data for the `EVAL:` code too: only the redraw is left
      if (this._evalPending) this._evalPending = 'redraw';
      this._updateNow();
    } else if (this._evalPending && !this._updating) {
      this._refreshForEval(this._evalPending);
    }
  }

  // During a swap, the header and the chart stay those of the previous config
  protected shouldUpdate(): boolean {
    return !this._swap || this._swap.picked;
  }

  protected updated(changedProperties: PropertyValues) {
    super.updated(changedProperties);
    if (this._config && this._hass && this.isConnected && !this._loaded) {
      this._initialLoad();
    }
    this._observeCard();
    this._fitSideStates();
  }

  // The card's place, and its size: states on a side may no longer fit, or fit again. The card element itself is inline.
  private _observeCard() {
    const card = this.renderRoot.querySelector('ha-card');
    if (!card || card === this._observedCard) return;
    this._observedCard = card;
    this._nearScreen.watch(card);
    if (typeof ResizeObserver === 'undefined') return;
    this._resizeObserver ??= new ResizeObserver(() => this._fitSideStates());
    this._resizeObserver.disconnect();
    this._resizeObserver.observe(card);
  }

  // States on a side that are wider than the room beside the chart go on top, until the card is wide enough
  private _fitSideStates() {
    const header = this._config?.header;
    const position = header?.show && header.show_states ? statesPosition(header) : 'top';
    if (position !== 'left' && position !== 'right') return;
    const wrapper = this.renderRoot.querySelector('.wrapper');
    if (!wrapper) return;
    const chartRow = this.renderRoot.querySelector('#graph-wrapper')?.clientHeight ?? 0;
    if (this._statesOnTop) {
      const table = header?.mode === 'table';
      if (
        sideStatesFitAgain(this._sideStatesNeed, this._sideStatesTried, wrapper.clientWidth, table) &&
        sideStatesFitAgainInHeight(this._sideStatesHeightNeed, this._sideStatesHeightTried, chartRow)
      ) {
        this._statesOnTop = false;
      }
      return;
    }
    const box = this.renderRoot.querySelector('#states-box');
    const states = box?.querySelector('#header__states');
    if (!box || !states) return;
    const wide = sideStatesOverflow(box, { scrollWidth: states.scrollWidth, clientWidth: states.clientWidth, marginRight: parseFloat(getComputedStyle(states).marginRight) || 0 });
    // With range pieces in their column, in a section: outside one the row grows for them. Without, states higher than
    // the chart are cut (they scroll in a section)
    const high = !!this._config?.section_mode && !!box.querySelector('#range-header') && sideStatesTooHigh(states);
    if (!wide && !high) return;
    if (wide) {
      this._sideStatesNeed = Math.max(this._sideStatesNeed, box.scrollWidth);
      this._sideStatesTried = wrapper.clientWidth;
    }
    if (high) {
      this._sideStatesHeightNeed = Math.max(this._sideStatesHeightNeed, box.scrollHeight);
      this._sideStatesHeightTried = chartRow;
    }
    this._statesOnTop = true;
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

  public set hass(hass: HomeAssistant | undefined) {
    // Some containers, like Tabbed Card, set it to undefined while they build their cards: keep the last one
    if (!hass) return;
    const previousStates = this._hass?.states;
    // A rename of an entity, device or area changes the names, not the states
    const namesChanged = entityNameFormatterChanged(this._sourceHass, hass);
    // The tints of a heatmap are of the card's background, light or dark
    const themeChanged = this._config?.chart_type === 'heatmap' && this._sourceHass?.themes !== hass.themes;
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
        const resolved = resolveCode(this._prepareConfig(this._givenConfig), () => this._hass, this);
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
    this._followEnergy(hass);
    if (!this._config || !this._graphs) return;
    this._followStatistics(hass);
    this._lookUpStatistics(hass);
    hass = withStatisticEntities(hass, this._statisticEntities);
    this._hass = hass;

    this._graphs.forEach((graph) => {
      if (graph) graph.hass = hass;
    });

    let updated = namesChanged;
    let newStates = namesChanged;
    let rawHeaderStatesUpdated = false;
    const series = this._config.series;
    series.forEach((serie, index) => {
      // A series with entities has no entity of its own: its first entry's gives its unit
      const entityId = serie.entity ?? (serie.entities && series.find((entry) => entry.entry_of === index)?.entity);
      const entityState = hass.states[entityId as string];
      if (!entityState) {
        this._entities[index] = entityState;
      } else if (
        this._entities[index] !== entityState ||
        // The band of a range follows the states of its edges
        [entityEdge(serie.range?.low)?.entity, entityEdge(serie.range?.high)?.entity].some(
          (edge) => edge && previousStates?.[edge] !== hass.states[edge],
        )
      ) {
        this._entities[index] = entityState;
        newStates = true;
        // A new state gives no new statistics: see _followStatistics. The legend may still show it
        // A trend line follows its series
        if (serie.trend_of === undefined && (!serie.statistics || serie.show.legend_value === 'raw' || !this._dataLoaded)) updated = true;
        if (serie.show.in_header === 'raw') {
          this._headerState[index] = rawState(entityState, serie.attribute, serie.float_precision, serie.state_map);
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
    if (newStates) this._entities = [...this._entities];
    if (updated) this._dataChanged();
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
    } else if (themeChanged) {
      this._refreshForEval('update');
    }
  }

  // The series have new data: update the chart
  private _dataChanged(): void {
    if (this._config?.update_interval) {
      // The interval updates the data
    } else if (this._updating) {
      // The update that runs may have read the data before this change. One that waits will have it
      if (!this._delayTimeout) this._stateChanged = true;
    } else if (!this._dataLoaded) {
      this._firstDataLoad();
    } else if (!this._rangeEnded()) {
      this._updateSoon();
    }
  }

  // Home Assistant computes statistics every 5 minutes, whatever the states do, and tells when there are new ones
  private _followStatistics(hass: HomeAssistant) {
    const wanted =
      this.isConnected &&
      !!this._config?.series.some((serie) => serie.statistics || entityEdge(serie.range?.low)?.statistics || entityEdge(serie.range?.high)?.statistics);
    if (wanted === !!this._statisticsUnsub) return;
    this._statisticsUnsub?.();
    this._statisticsUnsub = wanted ? followStatistics(hass.connection, (hourly) => this._newStatistics(hourly)) : undefined;
  }

  private _newStatistics(hourly: boolean) {
    this._graphs?.forEach((graph) => graph?.newStatistics(hourly));
    this._dataChanged();
  }

  // The `EVAL:` code read an entity that changed: draw the chart again, so that its formatters run again, after
  // an update of the data when a y-axis `min` or `max` depends on the states. Not during an update: after it.
  private _refreshForEval(refresh: 'redraw' | 'update') {
    if (!this._apexChart) return;
    // Not while the user has the brush either: once they let go
    if (this._brushDown) {
      this._evalPending = refresh;
      return;
    }
    if (this._updating || this._nearScreen.away) {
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
    if (this._brushResume) {
      clearTimeout(this._brushResume);
      this._brushResume = undefined;
    }
    this._brushDown = false;
    this._brushHeld = undefined;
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
    const now = Date.now();
    const retry = this._statisticLookupFailed !== undefined && now - this._statisticLookupFailed >= LOOK_UP_RETRY;
    const ids = statisticIdsToLookUp(this._config.series, hass.states, retry ? {} : this._statisticEntities).filter(
      (id) => !this._statisticLookups.has(id),
    );
    if (ids.length === 0) return;
    // The card keeps its warning during another try
    if (retry) this._statisticLookupFailed = now;
    else ids.forEach((id) => this._statisticLookups.add(id));
    this._statisticLookup = lookUpStatistics(hass, ids).then((found) => {
      ids.forEach((id) => this._statisticLookups.delete(id));
      this._statisticLookupFailed = found ? undefined : now;
      // After a failure, shown as not available until the next try
      const missing = Object.fromEntries(ids.map((id) => [id, null]));
      this._statisticEntities = found ? { ...this._statisticEntities, ...found } : { ...missing, ...this._statisticEntities };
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
    this._statesOnTop = false;
    this._sideStatesNeed = 0;
    this._sideStatesTried = 0;
    this._sideStatesHeightNeed = 0;
    this._sideStatesHeightTried = 0;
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
    this._hasCode = code;
    const picked = this._picked;
    const shown = picked?.shown ?? this._shownData();
    const pickedShift = this._rangeShift;
    let keepData = false;
    // Its `[[[ ]]]` code may read the states: the config waits for them
    if (code && !this._hass) {
      this._waitingConfig = config;
      return;
    }
    try {
      if (code) {
        const resolved = resolveCode(configDup, () => this._hass, this);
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
      if (!picked && previous && this._config && onlyHeaderChanged(previous, resolved)) {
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
        ? []
        : this._rangeCompare !== undefined && this._rangeCompare.every((choice) => compare.choices.includes(choice))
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
            shown.calendar && this._rangePeriod ? calendarPreset(shown, this._rangePeriod, this._timezone()) : shown,
            this._rangeSampling,
          );
        }
      } else {
        this._rangePreset = undefined;
        const energy = configDup.energy_date_selection ? this._energyWindow : undefined;
        // _applyConfig fills in the defaults: the raw config keeps the buckets left to the energy picker unset
        if (configDup.energy_date_selection) this._applyConfig(energyConfig(configDup, energy, this._timezone()));
        else this._applyConfig(configDup);
        // On today with `today: graph_span`: no fixed period, the chart follows now
        this._rangePeriod = energy && !energyToday(configDup, energy.period, this._timezone()) ? energy.period : undefined;
      }
      this._givenConfig = config;
      this._appliedConfig = resolvedConfig;
      // What the main card of the group shows, which joinSync would give again only once the chart is built
      const followed = this._followed;
      if (followed && configDup.sync?.follow && configDup.sync.group === followed.group) this._applyFollowed(followed.value);
      // Stays where the arrows moved it, unless their steps changed
      const next = { period: this._rangePeriod, preset: this._rangePreset, shift: picked ? pickedShift : shown.shift };
      if (picked) this._rangeShift = pickedShift;
      if (
        !picked?.moved &&
        sameWindow(
          { ...shown, range_selector: previous?.range_selector },
          { ...next, range_selector: resolved.range_selector },
        )
      ) {
        this._rangeShift = next.shift;
        keepData = this._keepLoaded(shown);
      }
    } catch (e) {
      // Shows the mistake, not the card as it was
      if (this._swap) this._updating = false;
      this._endSwap();
      this._closeReplaced(shown.graphs);
      throw new Error(`apexcharts-card v${pjson.version}: ${e instanceof Error ? e.message : e}`);
    }
    // Statistics without an entity are looked up again: one may have been imported since. Not when they have data: the
    // card is empty during the look-up
    if (!keepData) {
      this._statisticEntities = {};
      this._statisticLookups.clear();
      this._statisticLookupFailed = undefined;
    }
    this._showNew(shown, keepData, !!picked);
  }

  // `[[[ ]]]` code runs again for each new window shown: setConfig, with the window shown before. False without code
  private _reconfigure(shown: ReturnType<ChartsCard['_shownData']>, moved = false): boolean {
    if (!this._hasCode || !this._givenConfig) return false;
    this._picked = { shown, moved };
    try {
      this._setConfigWithCode(this._givenConfig);
    } finally {
      this._picked = undefined;
    }
    return true;
  }

  // Another preset, period or comparison, picked here or in the sync group, or the energy dates
  private _showPicked(shown: ReturnType<ChartsCard['_shownData']>, keepZoom = false) {
    const same = sameWindow(shown, { period: this._rangePeriod, preset: this._rangePreset, shift: this._rangeShift });
    const spans = (config?: ChartCardConfig) => [config?.graph_span, config?.span];
    // As in _reloadWindow. A comparison keeps the window, and the zoom into it
    const moved = !same || !deepEqual(spans(shown.config), spans(this._config));
    if (moved && !keepZoom) this._syncSend('zoom', undefined);
    if (this._reconfigure(shown)) return;
    this._showNew(shown, same && this._keepLoaded(shown), true);
  }

  // The series that are no longer there stop following their history
  private _closeReplaced(graphs: typeof this._graphs) {
    graphs?.forEach((graph) => !this._graphs?.includes(graph) && graph?.close());
  }

  // Shows the new config: at once when the data is there, else the old chart stays until it is
  private _showNew(shown: ReturnType<ChartsCard['_shownData']>, keepData: boolean, picked: boolean) {
    this._closeReplaced(shown.graphs);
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
      let loaded: boolean;
      do {
        // Moved by the arrows, the series that have their data need the one of the new window too
        moved = this._rerunUpdate;
        this._rerunUpdate = false;
        const { start, end } = this._getSpanDates();
        loaded = await this._loadSeries(start, end, Date.now(), !moved);
      } while (this._swap === swap && this._rerunUpdate);
      if (!loaded && this._swap === swap) this._rerunUpdate = true;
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
        [serie.entity, entityEdge(serie.range?.low)?.entity, entityEdge(serie.range?.high)?.entity].filter((id): id is string => !!id),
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

  // `once`: only the series that have no data yet. One that fails doesn't stop the others: it keeps the data it had.
  // Gives whether they all loaded.
  private async _loadSeries(start: Date, end: Date, now: number, once = false): Promise<boolean> {
    this._loadedStates = this._sourceHass?.states;
    // The cache only keeps the history up to now: not for a window the arrows moved
    const caching = getLovelace()?.editMode === true || this._viewNow(now) !== now ? false : !!this._config?.cache;
    const loaded = await Promise.all(
      (this._graphs ?? []).map(async (graph, index) => {
        if (!graph) return true;
        graph.cache = caching;
        const [from, to] = this._seriesWindow(index, start, end).map((ts) => new Date(ts));
        // `now` is read just after the window
        const live = from.getTime() <= now && to.getTime() >= now - 1000;
        try {
          await (once ? graph.loadOnce(from, to, live) : graph._updateHistory(from, to, live));
          return true;
        } catch (e) {
          log(e);
          return false;
        }
      }),
    );
    this._loadFailed = !loaded.every(Boolean);
    return !this._loadFailed;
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
      // The names of the slots of a cycle are made with its data
      const sameNames = !this._config?.series[index].cycle || deepEqual(previous?.cycleFormat(), graph?.cycleFormat());
      return graph && previous?.dataKey === graph.dataKey && previous.namesSlots === graph.namesSlots && previous.givesRows === graph.givesRows && previous.givesPairs === graph.givesPairs && sameNames ? previous : graph;
    });
    this._linkBands();
    if (!this._allLoaded()) return false;
    this._headerState = shown.headerState;
    this._headerText = shown.headerText;
    this._legendNow = shown.legendNow;
    this._legendState = shown.legendState;
    return true;
  }

  // The card's y-axis of a band, as last computed (see _computeYAxisAutoMinMax)
  private _bandYAxis(serie: ChartCardSeriesConfig): ApexCharts.ApexYAxis | undefined {
    const axes = this._config?.apex_config?.yaxis;
    if (!this._yAxisConfig || !Array.isArray(axes)) return undefined;
    return axes[axes.length === 1 ? 0 : this._yAxisConfig.findIndex((yaxis) => yaxis.id === serie.yaxis_id)];
  }

  // The bands that follow other series span them (see GraphEntry.followed)
  private _linkBands() {
    const series = this._config?.series ?? [];
    this._graphs?.forEach((graph, index) => {
      const serie = series[index];
      if (!graph || !serie || !followsSeries(serie)) return;
      graph.followed = [serie.range?.low, serie.range?.high].map((edge) =>
        isChartEdge(edge) ? this._graphs?.[edgeSeriesIndex(series, edge)] : undefined,
      );
    });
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
    // line is the default: written out, it must change nothing (#1378)
    if (configDup.chart_type === 'line') configDup = { ...configDup, chart_type: undefined };
    applyAllSeriesConfig(configDup);
    const compareError = compareConfigError(configDup);
    if (compareError) throw new Error(compareError);
    // A new object: the series of the card's own config stay without the copies
    configDup = { ...configDup, series: spanOffsets(configDup) };
    configDup = { ...configDup, series: compareSeries(configDup) };
    const error = configError(configDup);
    if (error) throw new Error(error);
    // After the checks, which name the entries by their series
    configDup = { ...configDup, series: entrySeries(configDup) };
    configDup = { ...configDup, series: xySeries(configDup) };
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
    this._toDateValues = [];
    this._toDateAsked = [];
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
    const config = withCardDefaults(configDup);
    config.section_mode = sectionMode(configDup.section_mode, this._layout, { rows: cardRows(configDup, isRangeBar(configDup)) });
    this._config = config;
    this._cycleAxis = cycleAxis(config, () => this._graphs, this._chartWidth, this._besidePlot);

    const defColors = config.color_list || DEFAULT_COLORS;
    // disable caching for editor
    const caching = getLovelace()?.editMode === true ? false : config.cache;
    this._graphs = config.series.map((serie, index) => {
      fillSeries(serie, index, config.chart_type, config.graph_span);
      // An entry is drawn in its series' colour, but in a chart of one row of values, where it is a slice or a stage
      const own = serie.entry_of === undefined ? index : isOneRow(config.chart_type) ? (serie.slot as number) : serie.entry_of;
      this._headerColors[index] = haColor(serie.color || defColors[own % defColors.length]);
      // A series with entities draws their values: it loads none of its own
      if (!serie.entity || serie.entities || serie.trend_of !== undefined || serie.pairs) return undefined;
      const graphEntry = new GraphEntry(index, this._graphSpan, caching, serie, config.span, this._codeScope(config));
      // Not an entry, which is one slot
      graphEntry.namesSlots = isCategoryChart(config.chart_type) && serie.entry_of === undefined;
      graphEntry.givesPairs = config.chart_type === 'xy' && givesPairs(serie) && serie.show.in_chart;
      graphEntry.givesRows = config.chart_type === 'heatmap' && serie.entry_of === undefined && serie.show.in_chart;
      graphEntry.cycleFormat = () => ({ lang: getLang(config, this._hass), hour12: is12Hour(config, this._hass) });
      graphEntry.onNewStates = () => this._dataChanged();
      if (this._hass) graphEntry.hass = this._hass;
      return graphEntry;
    });
    this._linkBands();
    followedCurves(config.series);
    config.series_in_graph = config.series.filter((serie) => serie.show.in_chart);
    config.series_in_brush = config.series.filter((serie) => serie.show.in_brush);
    this._colors = config.series_in_graph.map((serie) => this._headerColors[serie.index]);
    this._brushColors = config.series_in_brush.map((serie) => this._headerColors[serie.index]);
    // The code of `EVAL:` reads the card's hass of the moment it runs, even if the card has none yet.
    const evalHass = liveHass(() => this._hass, this._codeScope(config));
    this._evalHass = evalHass;
    this._yAxisConfig = undefined;
    // `top` and `bottom` edges of bands need the card to set the range of the y-axis
    config.yaxis = config.yaxis ?? (sideYAxes(config) as ChartCardConfig['yaxis']);
    const yAxes = config.yaxis && parseYAxes(config, evalHass.hass);
    this._yAxisConfig = yAxes?.axes;
    if (yAxes) {
      // An axis whose series all draw states shows them, unless its apex_config has its own labels
      const apexYAxes = yAxes.apexYAxes.map((axis, index) =>
        ownAxisLabels(config.yaxis?.[index]?.apex_config) ? axis : withStateLabels(axis, (value) => this._axisStateLabel(index, value)),
      );
      config.apex_config = { ...config.apex_config, yaxis: apexYAxes };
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

  // What the card's code gets besides hass: the card as `this`, and the `variables`
  private _codeScope(config: ChartCardConfig): CodeScope {
    return { card: this, variables: config.variables };
  }

  // Runs the code of `apex_config` with the states of now. The chart reuses `apex_config.yaxis` on every update.
  private _runApexConfig(config: ChartCardConfig, strict: boolean) {
    try {
      const scope = this._codeScope(config);
      const main = runApexConfig(this._apexSource.main, () => this._hass, scope);
      const brush = runApexConfig(this._apexSource.brush, () => this._hass, scope);
      if (main.value) config.apex_config = apexForCompared(main.value, config.series_in_graph);
      if (brush.value && config.brush) {
        config.brush.apex_config = apexForCompared(brush.value, config.series_in_brush);
      }
      const axes = (this._apexSource.axes ?? []).map((axis) => runApexConfig(axis, () => this._hass, scope));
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
      this._applyPreset(preset.calendar && period ? calendarPreset(preset, period, this._timezone()) : preset, sampling);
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

  // The compare control ticked these periods: for this card and the others of its sync group. The window shown stays,
  // arrows included
  private _pickCompare(picked: string[]) {
    const preset = findPreset(this._rangeSelector, this._rangePreset);
    if (!preset || picked.join() === (this._rangeCompare ?? []).join()) return;
    const previous = this._rangeCompare;
    const shown = this._shownData();
    this._rangeCompare = picked;
    try {
      this._applyPreset(preset.calendar && this._rangePeriod ? calendarPreset(preset, this._rangePeriod, this._timezone()) : preset, this._rangeSampling);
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
    if (shown && deepEqual(shown, window)) return;
    this._energyWindow = window;
    if (!this._rawConfig) return;
    const shownData = this._shownData();
    try {
      this._applyConfig(energyConfig(this._rawConfig, window, this._timezone()));
    } catch (e) {
      log(e);
      return;
    }
    this._rangePeriod = energyToday(this._rawConfig, window.period, this._timezone()) ? undefined : window.period;
    this._rangeShift = 0;
    // The first dates are not a pick: a card that comes later leaves the zoom of its sync group
    this._showPicked(shownData, !shown);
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
  private _openCalendar() {
    const calendar = this._rangeSelector?.presets.find((p) => p.calendar)?.calendar;
    if (!calendar) return;
    const { start, end } = this._getSpanDates();
    const inList = calendar.ranges.some((r) => r.name === this._rangePreset);
    this.shadowRoot?.querySelector<ApexChartsCardCalendar>('apexcharts-card-calendar')?.open({
      fields: calendarFields({ start: start.getTime(), end: end.getTime() }, this._timezone()),
      range: inList && this._rangeShift === 0 ? this._rangePreset : undefined,
      sampling: inList || this._rangePeriod ? this._rangeSampling : undefined,
    });
  }

  // Whether the group's range differs from the one shown
  private _rangeChanged(preset: string, window?: SyncWindow): boolean {
    return (
      preset !== this._rangePreset ||
      window?.end !== this._rangePeriod?.end ||
      window?.sampling !== this._rangeSampling ||
      (window?.compare ?? []).join() !== (this._rangeCompare ?? []).join()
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
    const period = syncedPeriod(window, this._timezone());
    const changed = this._rangeChanged(preset, window);
    if (changed) {
      const previousCompare = this._rangeCompare;
      // The main card's compare, read by _applyPreset
      this._rangeCompare = window?.compare ?? [];
      try {
        if (own && (!own.calendar || period)) {
          this._applyPreset(own.calendar && period ? calendarPreset(own, period, this._timezone()) : own, window?.sampling);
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
    // A zoom into the old window would stay there, without data: reset, on the other cards of the group too. Also from a
    // range bar, which has no zoom of its own
    this._syncSend('zoom', undefined);
    this._zoom = undefined;
    // The brush selection starts again at the end of the new window
    this._brushInit = false;
    if (this._reconfigure(this._shownData(), true)) return;
    this._updateNow();
  }

  private _updateNow(data: 'load' | 'running' | 'loaded' = 'load') {
    if (this._updating && this._waitsForDelay && !this._swap) {
      // This update doesn't wait: the state that changed is loaded after it
      clearTimeout(this._delayTimeout);
      this._delayTimeout = undefined;
      this._stateChanged = true;
      this._updateData();
    } else if (this._updating) {
      this._rerunUpdate = true;
    } else if (this._apexChart) {
      this._updating = true;
      this._updateData(data);
    }
  }

  // The pointer went down on the brush or came back up
  private _brushInput(down: boolean) {
    if (this._brushDown === down) return;
    this._brushDown = down;
    if (this._brushResume) {
      clearTimeout(this._brushResume);
      this._brushResume = undefined;
    }
    if (!down) this._brushLetGo();
  }

  // The user let go of the brush: the update held back runs once ApexCharts has told the chart the selection they
  // made (its own selection event comes a moment after the last move)
  private _brushLetGo() {
    if (!this._brushHeld && !this._evalPending) return;
    this._brushResume = setTimeout(() => {
      this._brushResume = undefined;
      if (this._brushDown || !this._apexChart) return;
      const held = this._brushHeld;
      if (!held) {
        if (this._evalPending && !this._updating) this._refreshForEval(this._evalPending);
        return;
      }
      this._brushHeld = undefined;
      this._updateNow(held);
    }, 60);
  }

  // An update asked while the user has the brush: kept for once they let go. A load of new data wins over waiting
  // for one that runs, which wins over a redraw of the data already there.
  private _holdUpdate(data: 'load' | 'running' | 'loaded') {
    this._updating = false;
    const rank = { loaded: 0, running: 1, load: 2 };
    if (!this._brushHeld || rank[data] > rank[this._brushHeld]) this._brushHeld = data;
  }

  // The "now" of the chart: the real now, moved by the arrows of the range_selector
  private _viewNow(now: number = Date.now()): number {
    const timezone = isUsingServerTimezone(this._hass) ? this._hass?.config.time_zone : undefined;
    const weekStart = firstWeekday(this._hass?.locale);
    const skipFn = this._rangeSkip;
    const skip =
      skipFn &&
      ((ts: number) => {
        const { start, end } = spanDates(ts, this._graphSpanDuration, this._config?.span, this._offset, timezone, weekStart);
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

  // The arrows moved the chart to a window that has ended: its data won't change any more, once it is all there
  private _rangeEnded(): boolean {
    return !this._loadFailed && (this._rangeShift < 0 || !!this._rangePeriod) && this._getSpanDates().end.getTime() <= Date.now();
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
      minimal: config.layout === 'minimal',
      'time-tooltip': modernTooltipOn(config),
      'no-background': config.show?.background === false,
      'range-bar': !!this._rawConfig && isRangeBar(this._rawConfig),
    };

    const standardHeaderTitle = config.header?.standard_format ? config.header?.title : undefined;
    const headerShown = !!config.header?.show && (!!config.header.show_states || !config.header.standard_format);
    // A range bar: its title (if any) and its range_selector, no states nor chart
    const rangeBar = !!this._rawConfig && isRangeBar(this._rawConfig);
    const range = this._placedRange(config.header, rangeBar, !!config.sync?.follow);
    const statesHeader = this._statesHeader(config);
    // header.position: the states leave the header for their own place around the chart
    const statesAt =
      config.header?.show && config.header.show_states
        ? statesPosition(statesHeader)
        : 'top';
    const wrapperClasses: ClassInfo = {
      wrapper: true,
      'with-header': true,
      'range-bottom': !!range.bottom,
      [`states-${statesAt}`]: statesAt !== 'top',
      [`header-${config.header?.size}`]: !!config.header?.size,
      'header-table': statesHeader?.mode === 'table',
      'header-stacked': (statesHeader?.mode || 'stacked') === 'stacked',
      'header-slices': isOneRow(config.chart_type) && this._legendHeader,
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
        ${this._dataErrors().map((error) => html`<ha-alert alert-type="warning">${error}</ha-alert>`)}
        <div class=${classMap(wrapperClasses)} style=${wrapperStyle(chartBottomSpace(config))}>
          ${headerShown ? this._renderHeader(range, statesAt === 'top' && !rangeBar) : html``}
          ${this._renderRange(range, 'top')}
          ${rangeBar
            ? html``
            : html`<div id="graph-wrapper">
                  <div id="graph-box"><div id="graph" style="--ac-height: ${chartHeight(config)}"></div></div>
                  ${config.series_in_brush.length ? html`<div id="brush" style="--ac-height: ${brushHeight(config)}"></div>` : ``}
                </div>
                ${statesAt !== 'top'
                  ? html`<div id="states-box" class=${range.header ? 'with-range' : ''}>${this._renderRange(range, 'header', frozen ? noChange : this._renderStates())}</div>`
                  : html``}`}
          ${this._renderRange(range, 'bottom')}
        </div>
        ${this._renderLastUpdated()} ${this._renderVersion()} ${this._renderCalendar()}
      </ha-card>
    `;
  }

  // Why the `data_action`s of the series failed, once for the series that share one, and why the slots a
  // data_generator names can't be drawn
  private _dataErrors(): string[] {
    const errors = (this._graphs ?? []).flatMap((graph) => [graph?.actionError, graph?.slotsError]);
    // As categoryConfigError for a series with entities: these slots are only known now
    const { chart_type: type, series_in_graph: drawn = [] } = this._config ?? {};
    if (isOneRow(type) && drawn.length > 1 && drawn.some((serie) => this._namesSlots(serie))) {
      errors.push(`chart_type: ${type} draws one series whose data_generator names slots, without other series`);
    }
    return [...new Set(errors.filter((error): error is string => !!error))];
  }

  private _renderWarnings(): TemplateResult {
    return html`
      <ha-card class="warning">
        <hui-warning>
          <div style="font-weight: bold;">apexcharts-card</div>
          ${
            // Once each: the lines the card adds to a series have its entity
            [...new Set(this._config?.series.filter((_, index) => !this._entities[index]).map((serie) => serie.entity))].map(
              (entity) => html` <div>Entity not available: ${entity}</div> `,
            )
          }
        </hui-warning>
      </ha-card>
    `;
  }

  // The places of the range_selector the card shows, with the pieces it shows: `header` goes with the states
  private _placedRange(header: ChartCardConfig['header'] | undefined, rangeBar: boolean, follow: boolean): RangeLayout {
    const controls = rangeControls(this._rangeSelector, follow);
    if (!controls || !this._rangeSelector) return {};
    const headerShown = !!header?.show && (!!header.show_states || !header.standard_format);
    return placedLayout(this._rangeSelector.layout, controls, {
      header: headerShown,
      states: headerShown && !!header?.show_states && !rangeBar,
    });
  }

  private _renderHeader(range: RangeLayout, withStates = true): TemplateResult {
    const frozen = !!this._swap?.picked;
    const header = (this._swap?.config ?? this._config)?.header;
    const classes: ClassInfo = {
      floating: header?.floating || false,
    };
    const hasTitle = !header?.standard_format && !!(header?.title || header?.icon);
    // The states went elsewhere (header.position): no empty header left above the chart
    if (!withStates && !hasTitle && !range.title) return html``;
    const title = !hasTitle ? html`` : frozen ? noChange : this._renderTitle();
    return html`
      <div id="header" class=${classMap(classes)}>
        ${range.title ? html`<div id="header__top">${title}${this._renderRange(range, 'title')}</div>` : title}
        ${!withStates || !header?.show_states
          ? html``
          : this._renderRange(range, 'header', frozen ? noChange : this._renderStates())}
      </div>
    `;
  }

  // A place of the range_selector: its pieces on its start, center and end. `header` holds the states between them
  private _renderRange(range: RangeLayout, place: RangePlace, states?: unknown): unknown {
    const zones = range[place];
    if (!zones) return states ?? html``;
    const zone = (name: RangeZone) =>
      html`<div class="range-zone range-${name}">${(zones[name] ?? []).map((piece) => this._renderRangePiece(piece))}</div>`;
    if (place === 'header') {
      return html`<div id="range-header" class="range">
        ${zones.start ? zone('start') : ''}${states}${zones.center ? zone('center') : ''}${zones.end ? zone('end') : ''}
      </div>`;
    }
    // An empty side only takes room to keep the center in the middle
    const side = (name: 'start' | 'end') => (zones[name]?.length || zones.center?.length ? zone(name) : '');
    return html`<div id="range-${place}" class="range">${side('start')}${zones.center?.length ? zone('center') : ''}${side('end')}</div>`;
  }

  // A piece of the range_selector: the presets as buttons or a dropdown, its arrows, or its compare control
  private _renderRangePiece(piece: RangePiece): TemplateResult {
    const selector = this._rangeSelector;
    if (!selector) return html``;
    if (piece === 'compare') return this._renderCompare();
    const navigation = selector.navigation;
    if (piece === 'navigation') {
      // A period picked in the calendar goes back to the default preset, the others to now
      const backToNow = () =>
        this._rangePeriod ? this._selectRangePreset(selector.default) : this._moveRange(-this._rangeShift);
      return !navigation
        ? html``
        : html`<div class="range-nav">
            <button class="range-arrow" aria-label=${this._t('range.previous')} title=${this._t('range.previous')} @click=${() =>
              this._moveRange(-1)}>
              <ha-icon icon="mdi:chevron-left"></ha-icon>
            </button>
            ${navigation.show_range
              ? html`<button
                  class="range-label"
                  title=${this._t('range.back_to_now')}
                  ?disabled=${this._rangeShift === 0 && !this._rangePeriod}
                  data-widest=${this._widestRangeLabel()}
                  @click=${backToNow}
                >
                  ${breakAfterDash(this._rangeLabel())}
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
          </div>`;
    }
    // The calendar is the one shown for its periods and its ranges
    const shown = (preset: RangePreset) =>
      preset.name === this._rangePreset || !!preset.calendar?.ranges.some((r) => r.name === this._rangePreset);
    const shownName = selector.presets.find(shown)?.name;
    return selector.type === 'dropdown'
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
        </div>`;
  }

  // range_selector.compare: a toggle for a single choice, else a button that opens a menu where periods are ticked. Both
  // show the period compared beside their icon
  private _renderCompare(): TemplateResult {
    const compare = this._rangeSelector?.compare;
    if (!compare || !this._config) return html``;
    const lang = this._lang();
    const picked = this._rangeCompare ?? [];
    const summary = comparePicked(picked, this._config.graph_span, lang);
    const title = `${this._t('range.compare')}: ${summary.label}`;
    const active = picked.length > 0;
    if (compare.choices.length === 1) {
      const toggleTitle = `${this._t('range.compare')}: ${compareChoices(compare.choices, this._config.graph_span, lang)[0].label}`;
      return html`<div class="range-presets range-compare">
        <button
          class=${classMap({ 'range-preset': true, active })}
          aria-pressed=${active ? 'true' : 'false'}
          aria-label=${toggleTitle}
          title=${toggleTitle}
          @click=${() => this._pickCompare(active ? [] : compare.choices)}
        >
          <ha-icon icon="mdi:compare-horizontal"></ha-icon>${summary.badge ? html`<span class="range-compare-count">${summary.badge}</span>` : ''}
        </button>
      </div>`;
    }
    const choices = compareChoices(compare.choices, this._config.graph_span, lang);
    return html`<div class="range-presets range-compare">
      <button
        class=${classMap({ 'range-preset': true, active })}
        aria-haspopup="dialog"
        aria-label=${title}
        title=${title}
        @click=${this._openCompareMenu}
      >
        <ha-icon icon="mdi:compare-horizontal"></ha-icon>${summary.badge ? html`<span class="range-compare-count">${summary.badge}</span>` : ''}
      </button>
      <dialog
        id="compare-menu"
        aria-label=${this._t('range.compare')}
        @click=${(ev: Event) => ev.target === ev.currentTarget && (ev.currentTarget as HTMLDialogElement).close()}
      >
        <div class="compare-menu">
          ${choices.map(
            (choice) => html`<label>
              <input
                type="checkbox"
                .checked=${live(picked.includes(choice.value))}
                @change=${(ev: Event) =>
                  this._pickCompare(tickCompare(compare.choices, this._rangeCompare ?? [], choice.value, (ev.target as HTMLInputElement).checked))}
              />${choice.label}
            </label>`,
          )}
        </div>
      </dialog>
    </div>`;
  }

  // The compare menu, under its button (above it when there's no room below), kept inside the window. A modal dialog:
  // above everything, closed by Escape or a click outside
  private _openCompareMenu(ev: Event) {
    const button = ev.currentTarget as HTMLElement;
    const menu = button.parentElement?.querySelector('dialog');
    if (!menu || menu.open) return;
    menu.showModal();
    const box = button.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu;
    const below = box.bottom + 4 + height <= window.innerHeight;
    menu.style.left = `${Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8))}px`;
    menu.style.top = `${below ? box.bottom + 4 : Math.max(8, box.top - 4 - height)}px`;
  }

  private _renderCalendar(): TemplateResult {
    const calendar = this._rangeSelector?.presets.find((p) => p.calendar);
    if (!calendar || !this._rawConfig) return html``;
    return html`<apexcharts-card-calendar
      .calendar=${calendar}
      .config=${this._rawConfig}
      .adapt=${!!this._rangeSelector?.adapt_period}
      .timezone=${this._timezone()}
      .lang=${this._lang()}
      .locale=${this._hass?.locale}
      .hours12=${is12Hour(this._config, this._hass)}
      @calendar-pick=${({ detail }: CustomEvent<CalendarPick>) =>
        this._pickRange(detail.range?.name ?? calendar.name, detail.period, detail.sampling)}
    ></apexcharts-card-calendar>`;
  }

  // The text between the arrows: the window the chart shows
  private _rangeLabel(): string {
    if (!this._config) return '';
    const { start, end } = this._getSpanDates();
    const options = { ...this._rangeLabelOptions(), start: start.getTime(), end: end.getTime(), shift: this._rangeShift };
    try {
      return rangeLabel(options);
    } catch (e) {
      // A mistake in the `range_label` code: show the default text
      log(e);
      return rangeLabel({ ...options, rangeLabel: undefined });
    }
  }

  private _rangeLabelOptions() {
    return {
      now: Date.now(),
      graphSpan: this._graphSpanDuration,
      span: this._config?.span,
      lang: getLang(this._config, this._hass),
      timezone: isUsingServerTimezone(this._hass) ? this._hass?.config.time_zone : undefined,
      hour12: is12Hour(this._config, this._hass),
      rangeLabel: findPreset(this._rangeSelector, this._rangePreset)?.range_label,
      pinned: !!this._rangePeriod,
      hass: this._hass as HomeAssistant,
    };
  }

  // The texts the arrows can show, one a line: the CSS keeps the room of the widest. Those with a year only once the chart
  // went to another year, and then until another preset or day: the arrows move once, not on the way back
  private _widestRangeLabel(): string {
    if (!this._config) return '';
    const { hass, now, ...options } = this._rangeLabelOptions();
    const step = this._rangeStep ?? this._graphSpanDuration;
    const weekStart = firstWeekday(this._hass?.locale);
    const key = JSON.stringify([options, step, weekStart, this._offset, this._rangePeriod, new Date(now).toDateString()]);
    if (key !== this._rangeLabels.key) {
      const { thisYear, all } = rangeLabelSamples({ ...options, hass, now }, this._rangePeriod?.end ?? now, step, (ts) =>
        spanDates(ts, this._graphSpanDuration, this._config?.span, this._offset, options.timezone, weekStart),
      );
      const lines = (texts: string[]) => texts.map(breakAfterDash).join('\n');
      this._rangeLabels = { key, thisYear: lines(thisYear), all: lines(all), withYear: false };
    }
    const { start, end } = this._getSpanDates();
    this._rangeLabels.withYear ||= rangeNeedsYear(start.getTime(), end.getTime(), now, options.timezone);
    return this._rangeLabels.withYear ? this._rangeLabels.all : this._rangeLabels.thisYear;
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
    const header = this._statesHeader();
    const items = this._stateItems();
    // Its margins would take room from the title
    if (!items.length) return html``;
    if (header?.mode === 'table') return this._renderStatesTable(items);
    return html`
      <div id="header__states" class="${statesAlignClass(header)} mode-${header?.mode || 'stacked'}">
        ${items.map(({ serie, slice }) => {
          const entry = this._stateEntry(serie, slice);
          return html`
            <div
              id="states__state"
              class="${entry.classes}"
              role=${ifDefined(entry.pressed && 'button')}
              tabindex=${ifDefined(entry.pressed && '0')}
              aria-pressed=${ifDefined(entry.pressed)}
              @action=${entry.onAction}
              @mousemove=${entry.onMove}
              @mouseleave=${() => this._highlightSeries(undefined)}
              .actionHandler=${entry.handler}
            >
              ${this._onlyName(serie)
                ? this._renderStateName(serie)
                : slice
                ? html`${this._renderStateValue(serie, false, slice)} ${this._renderStateName(serie, slice)}`
                : html`${this._renderStateValue(serie)} ${this._renderStateName(serie)} ${this._renderHeaderStats(serie, serie.index)}`}
              ${entry.disabled ? '' : html`<ha-ripple></ha-ripple>`}
            </div>
          `;
        })}
      </div>
    `;
  }

  // header.mode: table: a row per series, a column per stat
  private _renderStatesTable(items: StateItem[]): TemplateResult {
    const named = this._named();
    // Slices have no stats
    const values = items.flatMap(({ serie, slice }) => (slice || named.includes(serie) ? [] : [serie]));
    const columns = tableStatColumns(values.map((serie) => serie.show.header_stats));
    // Compared periods: a last column with show.header_compare against each series' first compared period, named in
    // the column's title when all the series share it, else in each cell
    const copyOf = (serie: ChartCardSeriesConfig) =>
      headerCompareFunc(serie.show.header_compare) ? this._config?.series.find((s) => s.compare_of === serie.index) : undefined;
    const offsets = values.map((serie) => copyOf(serie)?.offset).filter((offset): offset is string => !!offset);
    const compared = offsets[0];
    const shared = offsets.every((offset) => offset === compared);
    return html`
      <table id="header__states" class="mode-table">
        ${columns.length || compared
          ? html`<thead>
              <tr>
                <th></th>
                <th></th>
                ${columns.map((stat) => html`<th title="${statName(stat, this._lang())}">${statSymbol(stat)}</th>`)}
                ${compared
                  ? html`<th>${shared ? this._t('compare.vs', { offset: formatOffset(compared, this._lang()) }) : ''}</th>`
                  : ''}
              </tr>
            </thead>`
          : ''}
        <tbody>
          ${items.map(({ serie, slice }) => {
            const entry = this._stateEntry(serie, slice);
            const onlyName = named.includes(serie);
            const stats = (!onlyName && !slice && serie.show.header_stats) || [];
            const change = onlyName || slice ? undefined : this._renderCompared(serie);
            return html`<tr
              id="states__state"
              class="${entry.classes}"
              tabindex=${ifDefined(entry.pressed && '0')}
              @action=${entry.onAction}
              @mousemove=${entry.onMove}
              @mouseleave=${() => this._highlightSeries(undefined)}
              .actionHandler=${entry.handler}
            >
              <td>${this._renderStateName(serie, slice)}</td>
              <td>${onlyName ? '' : this._renderStateValue(serie, false, slice)}</td>
              ${columns.map((stat) => {
                const i = stats.indexOf(stat);
                return html`<td>${i < 0 ? '' : this._renderStatValue(serie, stat, this._headerStats[serie.index]?.[i])}</td>`;
              })}
              ${compared
                ? html`<td title=${change?.title ?? ''}>
                    ${change?.html ?? ''}${!onlyName && !shared && copyOf(serie)
                      ? html` <span class="compare__vs">${this._t('compare.vs', { offset: change?.offset ?? '' })}</span>`
                      : ''}
                  </td>`
                : ''}
            </tr>`;
          })}
        </tbody>
      </table>
    `;
  }

  // What the header shows: the states of the series, and the slices of a polar area or the stages of a funnel instead
  // of their series, as it shows entries
  private _stateItems(): StateItem[] {
    const items = headerOrder(this._config?.series || []).flatMap((serie): StateItem[] => {
      const slices = this._slicesOf(serie);
      if (slices) return slices.filter(({ value }) => this._valueShown(serie, value)).map((slice) => ({ serie, slice }));
      return this._stateShown(serie) ? [{ serie }] : [];
    });
    if (!isOneRow(this._config?.chart_type)) return items;
    // Those of a series in the order of the chart, which `categories` sets
    const owner = ({ serie }: StateItem) => serie.entry_of ?? serie.index;
    const slot = ({ serie, slice }: StateItem) => slice?.slot ?? this._slotSources?.[0]?.indexOf(serie.index) ?? 0;
    return items.sort((a, b) => owner(a) - owner(b) || slot(a) - slot(b));
  }

  // The slices of a series with a cycle, or whose data_generator names them, when the header lists them. With the empty
  // slots of `categories`, whose place the chart keeps: all a series with entities has here, its entries have their state
  private _slicesOf(serie: ChartCardSeriesConfig): Slice[] | undefined {
    const config = this._config;
    if (config?.layout !== 'modern' || !isOneRow(config.chart_type) || !serie.show.in_header || !serie.show.in_chart) return undefined;
    const cycle = cycleOf(serie);
    if (this._slices?.length && (cycle || serie.entities || this._namesSlots(serie)))
      return this._slices.filter(({ source }) => source === serie.index || source === undefined);
    if (!cycle) return undefined;
    // Before they load: their names, for the card not to grow then
    const names = cycleLabels(cycle, { lang: getLang(config, this._hass), hour12: is12Hour(config, this._hass), weekStart: firstWeekday(this._hass?.locale) });
    const palette = config.color_list || DEFAULT_COLORS;
    return names.map((name, slot) => ({ name, value: null, color: haColor(serie.color || palette[slot % palette.length]), slot, source: serie.index }));
  }

  private _valueShown(serie: ChartCardSeriesConfig, value: number | null): boolean {
    return (!!serie.show.null_in_header || value !== null) && (!!serie.show.zero_in_header || value !== 0);
  }

  // Whether the header shows the state of this series now
  private _stateShown(serie: ChartCardSeriesConfig): boolean {
    if (this._onlyName(serie)) return true;
    // Several slots: no value of its own
    if (!serie.show.in_header || hasSlots(serie, this._graphs)) return false;
    if (this._config?.chart_type === 'timeline') return !!serie.show.null_in_header || !!this._headerText[serie.index];
    return this._valueShown(serie, this._headerState?.[serie.index]);
  }

  // The chart's series a state of the header shows and hides: its series' (an entry's is drawn by its series), a polar
  // area's slice, a treemap's group of an entry. -1 when it has none of its own: a funnel's stages are the points of
  // one series, the series of their own share a treemap's group
  private _inChart(serie: ChartCardSeriesConfig): number {
    const type = this._config?.chart_type;
    // Several slices of one series: a button can't hide them all. The header has each (see _stateEntry)
    if (type === 'polarArea') return this._namesSlots(serie) ? -1 : (this._slotSources?.[0]?.indexOf(serie.index) ?? -1);
    // Nor hides ApexCharts a row of a heatmap
    if (type === 'funnel' || type === 'heatmap') return -1;
    if (type === 'treemap') {
      const group = serie.entry_of !== undefined || this._namesSlots(serie);
      return group ? (this._slotSources?.findIndex((sources) => sources.includes(serie.index)) ?? -1) : -1;
    }
    const drawn = serie.entry_of ?? serie.index;
    return this._config?.series_in_graph.findIndex((graphSerie) => graphSerie.index === drawn) ?? -1;
  }

  // What tapping and hovering the state of a series does, and its classes
  private _stateEntry(serie: ChartCardSeriesConfig, slice?: Slice) {
    const actions = headerActions(
      serie.header_actions,
      // A series with entities has no more-info of its own either
      !!serie.entities || !!this._statisticEntities[serie.entity],
      // ApexCharts can't hide a funnel's stages
      this._config?.layout === 'modern' && this._config.chart_type !== 'funnel',
    );
    // An entry's value is drawn by its series
    const drawn = serie.entry_of ?? serie.index;
    // ApexCharts hides a slice, not the stage of a funnel
    const inChart = !slice ? this._inChart(serie) : this._config?.chart_type === 'polarArea' ? slice.slot : -1;
    const hidden = inChart >= 0 && this._hiddenInChart.includes(inChart);
    const disabled = !!this._config?.header?.disable_actions || noActions(actions);
    const right = stateOnRight(this._statesHeader(), this._config?.yaxis, serie);
    return {
      disabled,
      // Reached with the keyboard, as in ApexCharts' legend: a polar area's slices, which a tap hides
      pressed:
        this._config?.chart_type === 'polarArea' && inChart >= 0 && gestureAction(actions, 'tap')?.action === TOGGLE_SERIES && !disabled
          ? (`${!hidden}` as const)
          : undefined,
      classes: `${disabled ? 'disabled' : 'actions'}${hidden ? ' hidden' : ''}${right ? ' right' : ''}`,
      onAction: (ev: CustomEvent<ActionHandlerDetail | undefined>) =>
        this._handleAction(ev, actions, serie.entity, inChart, drawn),
      onMove: () => inChart >= 0 && !hidden && headerHighlights(this._config, serie) && this._highlightSeries(inChart, drawn),
      handler: actionHandler(actionHandlerOptions(actions)),
    };
  }

  // `withCompare`: false in a table header, whose own column shows the compared period
  private _renderStateValue(serie: ChartCardSeriesConfig, withCompare = true, slice?: Slice): TemplateResult {
    const index = serie.index;
    const value = slice ? slice.value : this._headerState?.[index];
    if (this._config?.chart_type === 'timeline') {
      const text = this._headerText[index];
      return html`<div id="state__value">
        <span id="state" style="${text && this._config?.header?.colorize_states ? `color: ${text.color};` : ''}"
          >${text?.label ?? NO_VALUE}</span
        >
      </div>`;
    }
    // A state shows as its text, without the unit (#1386)
    const label =
      serie.show.in_header === 'raw' && !slice
        ? rawLabel(this._entities[index], serie, this._hass)
        : valueLabel(value, serie, this._graphs?.[index]?.hasStates, this._hass);
    // An empty slot of `categories` has neither a colour nor a unit
    const empty = !!slice && slice.source === undefined;
    const unit = label === undefined && !serie.show.as_duration && !empty;
    return html`<div id="state__value">
      ${unit && serie.show.unit === 'before_value'
        ? html`<span id="uom">${computeUom(index, this._config?.series, this._entities)}</span>`
        : ''}
      <span id="state" style="${this._computeHeaderStateColor(serie, value, empty ? '' : slice?.color)}"
        >${label !== undefined
          ? label
          : value === 0
          ? 0
          : serie.show.as_duration
          ? prettyPrintTime(value, serie.show.as_duration)
          : this._computeLastState(value, index) || NO_VALUE}</span
      >
      ${unit && serie.show.unit === true
        ? html`<span id="uom">${computeUom(index, this._config?.series, this._entities)}</span>`
        : ''}${withCompare ? this._renderCompareChange(serie) : ''}
    </div>`;
  }

  private _renderStateName(serie: ChartCardSeriesConfig, slice?: Slice): TemplateResult | string {
    if (!serie.show.name_in_header) return '';
    return html`<div id="state__name">
      ${this._headerDots()
        ? html`<span class="legend-dot" style="background: ${slice?.color ?? this._headerColors[serie.index]}"></span>`
        : ''}${slice?.name ?? this._headerName(serie)}
    </div>`;
  }

  private _headerName(serie: ChartCardSeriesConfig): string {
    const alone = isOneRow(this._config?.chart_type) && !!this._config?.series[serie.entry_of ?? serie.index].show.in_chart;
    return headerName(serie, (index) => computeName(index, this._config?.series, this._hass, this._entities[index]), alone);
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
    // Disconnected while waiting: building the chart now would leak it. Or done by another call.
    if (!this.isConnected || this._loaded) return;
    // A range bar has no chart: its range_selector only drives its sync group
    if (this._rawConfig && isRangeBar(this._rawConfig)) {
      this._loaded = true;
      this.shadowRoot?.querySelector<HTMLElement>('ha-card')?.style.removeProperty('min-height');
      const sync = this._config?.sync;
      if (sync && !this._leaveSync) this._leaveSync = joinSync(sync.group, this._syncMember, false, this._syncRange(), true);
      return;
    }
    this._observeCard();
    // The first card of a sync group to load gives the others its range: they don't wait
    if (this._config?.sync) this._nearScreen.loads();
    else await this._nearScreen.turn();
    await this.updateComplete;
    if (!this.isConnected) return;
    const graph = this.shadowRoot?.querySelector('#graph');
    const brush = this.shadowRoot?.querySelector('#brush');
    // A warning instead of the chart
    if (!graph) this._nearScreen.done();
    if (!this._apexChart && graph && this._config) {
      this._loaded = true;
      // Not before: the tooltip of the chart shown until now needs them. A time chart has none: its tooltip and data labels
      // would take the series of the slots for theirs
      this._slotSources = undefined;
      this._slotColors = undefined;
      // The card back in the page keeps those the header lists
      if (!this._allLoaded()) this._slices = undefined;
      this._rowNames = undefined;
      this._runApexConfig(this._config, false);
      const layout = getLayoutConfig(
        this._config,
        () => this._hass,
        this._graphs,
        (index) => this._legendState[index],
        () => this._pointerX,
        this,
        (index, time) => this._outsideChart(index, time),
        (seriesIndex, dataPointIndex) => this._slotSerie(seriesIndex, dataPointIndex),
        this._chartWidth,
        (seriesIndex, dataPointIndex) => this._pointTime(seriesIndex, dataPointIndex),
      );
      // First: a scroll's moves don't reach the tooltip
      this._chartListeners?.abort();
      const { signal } = (this._chartListeners = new AbortController());
      const chart = () => this._apexChart;
      listenTouch(graph, {
        zoom: zoomOn(this._config),
        chart,
        // No tooltip, crosshair or highlight, here and on the cards of the `sync` group
        hideHover: () => {
          this._syncHover(undefined);
          this._syncSend('hover', undefined);
        },
        signal,
      });
      listenPointer(graph, {
        config: () => this._config,
        chart,
        card: () => this.shadowRoot?.querySelector('ha-card'),
        moved: (x) => (this._pointerX = x),
        // What is under the mouse on an xy chart is no time
        hover: (time) => this._syncSend('hover', this._config?.chart_type === 'xy' ? undefined : time),
        signal,
      });
      this._stateYAxis = undefined;
      if (this._yAxisConfig && Array.isArray(layout.yaxis)) {
        layout.yaxis = withXYTitles(withSeriesNames(layout.yaxis, this._yAxisConfig, this._seriesNames()), this._yAxisConfig, this._config, this._hass);
      } else if (Array.isArray(layout.yaxis)) {
        layout.yaxis = comparedYAxes(layout.yaxis, this._config.series_in_graph, this._seriesNames());
      } else if (layout.yaxis && this._config.chart_type !== 'heatmap' && !ownAxisLabels(this._config.apex_config?.yaxis)) {
        layout.yaxis = withStateLabels(layout.yaxis, (value) => this._axisStateLabel(0, value));
        this._stateYAxis = { axis: layout.yaxis };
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
          // Turned on in apex_config, the zoom of an xy chart is no time
          if (this._config?.chart_type !== 'xy') this._syncSend('zoom', this._zoom);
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
        this._redrawn = true;
        this._applyZIndex(graph, this._config?.series_in_graph);
        this._fitTitles(graph);
        this._onChartUpdated(apexChart);
      });
      const promises: Promise<unknown>[] = [];
      promises.push(this._apexChart.render());
      if (this._config.series_in_brush.length && brush) {
        this._apexBrush = new ApexCharts(brush as HTMLElement, getBrushLayoutConfig(this._config, () => this._hass, chartId));
        drawColumnsInOrder(this._apexBrush, ownPositions(this._config.series_in_brush));
        if (card) holdHeight(this._apexBrush, card);
        this._apexBrush.addEventListener('updated', () => this._applyZIndex(brush, this._config?.series_in_brush));
        listenBrush(brush, { down: (down) => this._brushInput(down), signal });
        promises.push(this._apexBrush.render());
      }
      // apex_config code that fails on the empty chart costs a label, not the data (#1381)
      await Promise.all(promises).catch(log);
      this._fitTitles(graph);
      card?.style.removeProperty('min-height');
      // Once drawn: the group may give it another range at once, which rebuilds it
      const sync = this._config?.sync;
      if (sync && this._apexChart === apexChart) {
        this._leaveSync = joinSync(sync.group, this._syncMember, !!sync.follow, this._syncRange());
      }
      if (this._apexChart === apexChart) this._firstDataLoad();
    }
  }

  // As ApexCharts last measured it, before each draw
  private _chartWidth = () => (this._apexChart as unknown as { w?: { globals: { svgWidth?: number } } } | undefined)?.w?.globals.svgWidth;

  // The width the names beside the plot take: numbers, or a heatmap's rows
  private _besidePlot = () => besidePlot(this._rowNames);

  // `z_index`: after each draw, the series in its order. Only when a series sets one: the chart is left as drawn
  private _applyZIndex(host: Element, series: ChartCardSeriesConfig[] | undefined) {
    if (!series?.some((serie) => serie.z_index !== undefined)) return;
    applyZIndex(host.querySelector('.apexcharts-graphical'), (index) => series[index]?.z_index ?? 0);
  }

  private _fitTitles(graph: Element) {
    if (this._config?.chart_type === 'xy') fitTitles(graph, this._apexInternals()?.w.layout);
  }

  // ApexCharts fires `updated` after every redraw, also when a series is hidden or shown from the legend.
  // The y-axes' automatic range only counts the visible series: compute it again when they changed.
  // The update this sends fires `updated` too, with nothing changed this time.
  private _onChartUpdated(chart: ApexCharts) {
    if (chart !== this._apexChart || !this._config || this._swap) return;
    const names = this._seriesNames();
    const hidden = this._chartHiddenSeries(names);
    // The header dims the hidden series, a polar area's slices and a treemap's groups
    const inChart = this._chartHiddenSeries(names, this._chartSeriesCount());
    if (inChart.join() !== this._hiddenInChart.join()) this._hiddenInChart = inChart;
    const rangeChanged = !!this._yAxisConfig && hidden.join() !== this._rangeHiddenSeries.join();
    const linesChanged =
      this._config.series_in_graph.some((serie) => serie.show.chart_stats?.length) &&
      hidden.join() !== this._statLinesHidden.join();
    // A trend line hides with its series
    const trendsChanged = this._config.series_in_graph.some((serie) => serie.trend_of !== undefined) && hidden.join() !== this._hiddenTrends.join();
    if (!rangeChanged && !linesChanged && !trendsChanged) return;
    // Bands at the top or the bottom of a y-axis follow its new range, a category chart's from its slots: the chart
    // is drawn again from its data
    if (trendsChanged || (rangeChanged && (this._config.series.some(hasSideEdge) || hasSlotAxis(this._config.chart_type) || this._config.chart_type === 'xy'))) {
      setTimeout(() => {
        if (chart !== this._apexChart || this._updating) return;
        this._updating = true;
        this._updateData('loaded');
      });
      return;
    }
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
    this._waitsForDelay = false;
    // Callers set _updating before calling: it must be cleared on every exit path,
    // otherwise no later update (update_interval, state change) will ever run again.
    if (!this._config || !this._apexChart || !this._graphs) {
      this._updating = false;
      return;
    }
    // The chart shown isn't the one of this config any more
    if (this._swap) return;
    // The user is choosing the period on the brush: the chart is left alone until they let go
    if (this._brushDown) {
      this._holdUpdate(data);
      return;
    }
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
      if (data === 'load') this._missedUpdate = false;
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
        const lastBucket = this._chartAxis(start, end, false, false).max;
        const series = this._config.series;
        // Before the points: the `top` and `bottom` edges of bands are the ends of their y-axis
        const yaxis = this._yAxisConfig ? this._computeYAxisAutoMinMax(start, end, names) : undefined;
        // Each series' points once: a band may follow the line of a series drawn before or after it, or not at all
        const drawn = new Map<number, ChartPoints>();
        const pointsOf = (index: number): ChartPoints => {
          const serie = series[index];
          const graph = this._graphs?.[index];
          if (!serie || !graph) return [];
          let data = drawn.get(index);
          if (data) return data;
          const options = {
            start: chartStart,
            end: chartEnd,
            now: chartNow,
            lastBucket,
            drawnAt: this._drawnAt(index),
            statisticsTimezone: isUsingServerTimezone(this._hass) ? undefined : this._hass?.config.time_zone,
          };
          data =
            serie.type === 'rangeArea'
              ? bandPoints(serie, graph, options, !serie.band_only && graph.ofStates, (id) => {
                  const side = chartSide(id);
                  if (side) return chartSideValue(this._bandYAxis(serie), side);
                  const followed = edgeSeriesIndex(series, id);
                  if (followed < 0) return undefined;
                  // A data_generator's {x, y} points too
                  const points = pointsOf(followed).map((point) =>
                    Array.isArray(point) ? [point[0], point[1]] : [(point as { x: number }).x, (point as { y: number | null }).y],
                  ) as EntityCachePoints;
                  return { points, between: curveBetween(series[followed].curve) };
                })
              : chartPoints(serie, graph, options);
          drawn.set(index, data);
          return data;
        };
        this._graphs.forEach((graph, index) => {
          const serie = this._config?.series[index];
          if (!graph || !serie) return;
          const seriesNow = viewNow + (this._seriesOffset[index] || 0);
          const headerState = historyState(serie.show.in_header, graph, seriesNow);
          if (headerState !== undefined) this._headerState[index] = headerState;
          this._legendNow[index] = historyState(serie.show.legend_value, graph, seriesNow);
          if (!serie.show.in_chart && !serie.show.in_brush) return;
          const data = pointsOf(index);
          if (serie.show.in_chart) graphSeries.push({ data });
          if (serie.show.in_brush) brushSeries.push({ data });
        });
        graphData.series = seriesUpdates(graphSeries, names, this._chartHiddenSeries(names));
        brushData.series = brushSeries;
        annotationsNow = new Date(chartNow);
        graphData.annotations = this._computeAnnotations(start, end, annotationsNow);
        if (this._yAxisConfig) {
          graphData.yaxis = yaxis;
        } else {
          const stateYAxis = this._stateYAxis && this._defaultStateYAxis(this._stateYAxis);
          if (stateYAxis) graphData.yaxis = stateYAxis;
        }
        if (!this._apexBrush) {
          graphData.xaxis = this._chartAxis(start, end, false);
        }
      } else if (hasSlotAxis(this._config.chart_type)) {
        const { series, rows, slots } = this._categoryData();
        graphData.series = this._slotSeries(series, slots, names);
        graphData.xaxis = this._slotXAxis(slots.labels);
        if (this._yAxisConfig) graphData.yaxis = this._categoryYAxis(series, rows, names);
        else {
          const stateYAxis = this._stateYAxis && this._defaultStateYAxis(this._stateYAxis);
          if (stateYAxis) graphData.yaxis = stateYAxis;
        }
      } else if (this._config.chart_type === 'xy') {
        const { points, xaxis } = this._xyData();
        graphData.series = seriesUpdates(points.map((data) => ({ data: data.map(([x, y]) => [x, y]) as ChartPoints })), names, this._chartHiddenSeries(names));
        if (xaxis) graphData.xaxis = xaxis;
        const rows = points.map((data): CategoryRow => ({ labels: [], values: data.map(([, y]) => y), indexes: [] }));
        if (this._yAxisConfig) graphData.yaxis = this._categoryYAxis(this._config.series_in_graph, rows, names);
        else {
          const stateYAxis = this._stateYAxis && this._defaultStateYAxis(this._stateYAxis);
          if (stateYAxis) graphData.yaxis = stateYAxis;
        }
      } else if (this._config.chart_type === 'heatmap') {
        const { heatmap = [], slots } = this._categoryData();
        graphData.series = heatmap.length ? heatmap.map(({ name }, row) => ({ name, data: slots.data[row] })) : [NO_ROW];
        graphData.xaxis = this._slotXAxis(slots.labels);
        const own = this._config.apex_config;
        const gap = cellGap(this._apexInternals()?.w.layout, heatmap.length, slots.labels.length);
        if (own?.stroke?.width === undefined) graphData.stroke = { width: gap };
        const ranges = this._heatmapRanges(slots.data.flat());
        // ApexCharts keeps room for a short number at the end of its scale. -20: its own offset of a legend
        const longest = scaleLabel(ranges?.[ranges.length - 1]?.to ?? 0, this._config, this._hass);
        if (own?.legend?.offsetX === undefined) graphData.legend = { offsetX: -20 + Math.min(0, 54 - longest.length * 6) };
        graphData.plotOptions = {
          heatmap: { ...(ranges ? { colorScale: { ranges } } : {}), ...(own?.plotOptions?.heatmap?.radius === undefined ? { radius: gap } : {}) },
        };
      } else if (this._config.chart_type === 'treemap') {
        const { groups = [] } = this._categoryData();
        // A series of its own has its colour, the tiles of a series of several slots its group's, which ApexCharts shades
        const series = this._config.series;
        const grouped = (source: number) => series[source].entry_of !== undefined || this._namesSlots(series[source]);
        graphData.series = treemapSeries(groups, (source) => (grouped(source) ? undefined : this._headerColors[source]));
      } else if (isOneRow(this._config.chart_type)) {
        const { slots } = this._categoryData();
        const [values] = slots.data;
        if (this._config.chart_type === 'polarArea') {
          graphData.series = values.map((value) => value ?? 0);
          graphData.labels = slots.labels;
          // A slice's fill is its series' opacity
          graphData.fill = { opacity: slots.sources[0].map((source) => (source === undefined ? undefined : this._config?.series[source].opacity) ?? POLAR_OPACITY) };
        } else {
          const name = oneRowName(this._config.series_in_graph, names, this._graphs);
          graphData.series = [{ name, data: values as unknown as ChartPoints }];
          graphData.xaxis = { categories: slots.labels };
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
      // After a failed load, it isn't known: loaded again later. The card tells why a data_action failed
      const noData = { text: this._t(this._loadFailed && !this._dataErrors().length ? 'loading' : 'no_data') };
      if (this._config.apex_config?.noData?.text === undefined) graphData.noData = noData;
      if (this._config.brush?.apex_config?.noData?.text === undefined) brushData.noData = noData;
      graphData.colors = this._computeChartColors(false);
      if (this._apexBrush) {
        brushData.colors = this._computeChartColors(true);
      }
      if (this._config.chart_type !== 'heatmap' && this._config.series.some((serie) => serie.color_threshold)) {
        const markerColors = computeColors(this._colors, this);
        graphData.markers = { colors: markerColors };
        graphData.legend = { markers: { fillColors: markerColors } };
        graphData.tooltip = { marker: { fillColors: markerColors } };
        graphData.stroke = this._computeThresholdStroke(false, graphData.colors);
        if (this._apexBrush) brushData.stroke = this._computeThresholdStroke(true, brushData.colors);
      }
      // A line over the slots its data_generator names, or of a cycle, has no points, one of a single value does: known now
      const generated = this._config.series_in_graph.some((serie) => (serie.data_generator || serie.cycle) && serie.type !== 'column');
      if (this._config.chart_type === 'bar' && generated && this._config.apex_config?.markers?.size === undefined) {
        graphData.markers = { ...graphData.markers, size: barPoints(this._config, this._graphs) };
      }
      // Only when there is one: an undefined `fill` would replace the chart's own
      const graphFill = this._computeGradientFill(false, graphData.series);
      if (graphFill) graphData.fill = graphFill;
      const brushFill = this._apexBrush && this._computeGradientFill(true, brushData.series);
      if (brushFill) brushData.fill = brushFill;
      // `getState()`: the chart's current axes, from ApexCharts' public API
      const chartState = this._apexChart?.getState();
      const brushState = this._apexBrush?.getState();
      this._headerStats = this._config.series.map((serie) => this._seriesStats(serie, serie.show.header_stats, start, end));
      // The last points of an xy chart, already set (see _xyData): the header shows no value of the moment
      if (this._config.chart_type !== 'xy') this._comparedValues = this._comparedAt(Math.min(viewNow, now.getTime()), viewNow >= now.getTime());
      this._headerState = [...this._headerState];
      let brushAnchorNext: Span | undefined;
      if (this._apexBrush) {
        const { min: newMin, max: newMax } = this._chartAxis(start, end, true);
        brushData.xaxis = { min: newMin, max: newMax };
        const brush = { min: newMin, max: newMax };
        const brushNow = this._chartTime(now.getTime());
        const selectionSpan = this._brushSelectionSpan || this._graphSpan / 4;
        const selectionXAxis = brushSelection(
          this._config.brush?.selection_position,
          brush,
          brushNow,
          selectionSpan,
          this._brushInit && chartState && brushState
            ? {
                current: { min: chartState.minX, max: chartState.maxX },
                lastAnchor: this._brushLastAnchor,
                oldBrush: { min: brushState.minX, max: brushState.maxX },
              }
            : undefined,
        );
        brushAnchorNext = brushAnchor(this._config.brush?.selection_position, brush, brushNow, selectionSpan);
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
      }
      const legendState = legendStates(this._config.series, this._legendNow, this._hass?.states || {});
      const legendChanged = legendState.some((v) => v !== undefined) && !deepEqual(legendState, this._legendState);
      this._legendState = legendState;
      // The states first: in a section, the chart takes the height they leave. False when this moves them to the top
      if (!(await this.updateComplete)) await this.updateComplete;
      if (!current()) return;
      // The user took the brush while the data loaded: the chart waits for them to let go
      if (this._brushDown) {
        this._holdUpdate('loaded');
        return;
      }
      if (brushAnchorNext) {
        this._brushLastAnchor = brushAnchorNext;
        this._brushInit = true;
      }
      // Nor a heatmap: ApexCharts moves every cell on its own, and grows them all again when its animations are off
      const animate = data !== 'loaded' && !TIMESERIES_TYPES.includes(this._config.chart_type) && !['timeline', 'heatmap', 'xy'].includes(this._config.chart_type ?? '');
      this._redrawn = false;
      await Promise.all([
        chart.updateOptions(graphData, false, animate),
        this._apexBrush?.updateOptions(brushData, false, false),
      ]);
      if (!current()) return;
      this._drawn = true;
      // ApexCharts skips an update with the same options, but the legend's values don't come from them (#828)
      if (legendChanged && !this._redrawn) await redrawChart(chart);
      if (this._zoom && current()) chart.zoomX(this._zoom.min, this._zoom.max);
      if (current()) await this._redrawGradientFills(graphData, brushData);
      if (current() && annotationsNow) await this._redrawExtremaLabels(graphData, start, end, annotationsNow);
    } catch (err) {
      log(err);
    } finally {
      if (current()) {
        this._updating = false;
        this._nearScreen.done();
        // Held for the user's brush: the update that runs once they let go takes these flags over
        if (!this._brushHeld) {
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
            this._updateSoon();
          } else if (next) {
            this._refreshForEval(next);
          }
          // Else in a past period, _stateChanged stays: that state is loaded once back at now
        }
      }
    }
  }

  // New data: the update takes what else changes in the next moment, and leaves some time after the one before
  private _updateSoon() {
    this._updating = true;
    this._waitsForDelay = true;
    if (this._delayTimeout) return;
    const sinceLast = Date.now() - this._lastUpdated.getTime();
    this._delayTimeout = setTimeout(() => {
      this._delayTimeout = undefined;
      if (this._swap || this._drawLoaded) {
        // Once the chart being built is drawn
        this._stateChanged = true;
        return;
      }
      if (this._nearScreen.away) {
        this._missedUpdate = true;
        this._waitsForDelay = false;
        this._updating = false;
        return;
      }
      this._updating = true;
      this._updateData();
      // A clock set back must not make it wait longer
    }, Math.min(Math.max(UPDATE_WAIT, UPDATE_SPACING - sinceLast), UPDATE_SPACING));
  }

  private _chartTime(ts: number): number {
    return this._toChartTime ? this._toChartTime(ts) : ts;
  }

  // The stats of a series over the points the chart shows (see headerStats)
  private _seriesStats(serie: ChartCardSeriesConfig, stats: string[] | undefined, start: Date, end: Date) {
    const graph = this._graphs?.[serie.index];
    if (!graph || !stats?.length || this._config?.chart_type === 'timeline') return [];
    const [from, to] = this._seriesWindow(serie.index, start, end);
    return headerStats(graph.historyInside, from, to, stats, graph.carriesIn, graph.candles);
  }

  // The time range series `index` shows over the chart's `start`..`end`: moved by its offset (see offsetWindow)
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

  // Whether the point that series `index`, or a series its band follows, draws at `time` is outside the chart
  private _outsideChart(index: number, time: number): boolean {
    const graphs = this._graphs ?? [];
    const graph = graphs[index];
    if (!graph) return false;
    const drawnAt = this._drawnAt(index);
    return (
      graph.outsideTimes.some((ts) => drawnAt(ts) === time) ||
      !!graph.followed?.some((followed) => !!followed && this._outsideChart(graphs.indexOf(followed), time))
    );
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

  /*
    The default y-axis once all its series draw states (#1386): from the lowest to the highest of their states, where
    the chart's own min and max aren't set. The same object at each update, which ApexCharts then skips. ApexCharts takes
    a min or max function as a fixed bound: only an axis of states gets them.
  */
  private _defaultStateYAxis(state: { axis: ApexCharts.ApexYAxis; withRange?: ApexCharts.ApexYAxis }): ApexCharts.ApexYAxis | undefined {
    if (state.withRange) return state.withRange;
    const series = (this._config?.series_in_graph ?? []).filter((_, position) => this._yAxisIndex(position) === 0);
    const range = axisStateRange(this._valueSeries(series), this._drawnOf);
    if (!range) return undefined;
    const { axis } = state;
    state.withRange = {
      ...withRepeatedLabels(axis),
      min: axis.min ?? ((min: number) => Math.min(min, range[0])),
      max: axis.max ?? ((max: number) => Math.max(max, range[1])),
    };
    return state.withRange;
  }

  // The graph of a series that draws its values on its y-axis (#1386): not a band, drawn at the values of its edges
  private _drawnOf = ({ index }: { index: number }) =>
    this._config?.series[index]?.type === 'rangeArea' ? undefined : this._graphs?.[index];

  // The label of `value` on the y-axis at `axis` when its series have one there (#1386), see axisStateLabel
  private _axisStateLabel(axis: number, value: number): string | undefined {
    const series = (this._config?.series_in_graph ?? []).filter((_, position) => this._yAxisIndex(position) === axis);
    return axisStateLabel(this._valueSeries(series), value, this._drawnOf, this._hass);
  }

  // The series whose values these series of the chart draw: a series with entities draws those of its entries
  private _valueSeries(series: ChartCardSeriesConfig[]): ChartCardSeriesConfig[] {
    const all = this._config?.series ?? [];
    return series.flatMap((serie) =>
      serie.entities ? all.filter((entry) => entry.entry_of === serie.index && entry.compare_of === undefined) : [serie],
    );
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
        textColor: computeTextColor(color, this._config?.ha_label_contrast),
        yAxisIndex: this._yAxisIndex(index),
        format: (value, stat) => this._statText(serie, stat, value),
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
    const formatTime = (ts: number) =>
      new Intl.DateTimeFormat(getLang(this._config, this._hass), {
        timeStyle: 'medium',
        ...(sameDay ? {} : { dateStyle: 'medium' }),
        ...(is12Hour(this._config, this._hass) ? { hour12: true } : { hourCycle: 'h23' }),
      }).format(this._chartTime(ts));
    const points = this._config?.series_in_graph.flatMap((serie, index) => {
      if (!serie.show.extremas) return [];
      const minMax = this._graphs?.[serie.index]?.minMaxWithTimestamp(
        ...this._seriesWindow(serie.index, start, end),
        -(this._seriesTimeDelta[serie.index] || 0),
      );
      if (!minMax) return [];
      return extremaAnnotations(serie, minMax, {
        seriesIndex: index,
        yAxisIndex: this._yAxisIndex(index),
        color: computeColor(this._colors[index], this),
        cardBackground: computeColor('var(--card-background-color)', this),
        haContrast: this._config?.ha_label_contrast,
        plot: extremaPlot(axes, index, plotHeight, spaceAbove),
        drawnAt: this._drawnAt(serie.index, true, false),
        formatValue: (value) => myFormatNumber(value, this._hass?.locale, serie.float_precision) ?? undefined,
        formatTime,
      });
    });
    return { points: [...(points || []), ...(this._config?.apex_config?.annotations?.points || [])] };
  }

  private _computeNowAnnotation(now: Date) {
    if (this._config?.now?.show && this._evalHass) {
      const { label, color: nowColor } = this._config.now;
      // The functions get the real time: `now` is in the chart's time zone
      const real = new Date();
      const color = computeColor(evalText(nowColor, this._evalHass.hass, 'now', real) || 'var(--primary-color)', this);
      return {
        xaxis: [
          nowAnnotation(now.getTime(), evalText(label, this._evalHass.hass, 'now', real), color, this._config.ha_label_contrast),
          ...(this._config?.apex_config?.annotations?.xaxis || []),
        ],
      };
    }
    return {};
  }

  // `hidden`: the positions of the series hidden in the chart, left out of the automatic range
  // Category charts: the values of their series slot by slot, and the header's states of their series and entries,
  // with the value of their first compared period (`compare`)
  private _categoryData() {
    const config = this._config as ChartCardConfig;
    const compared: (number | null)[] = [];
    this._graphs?.forEach((graph, index) => {
      const serie = config.series[index];
      if (graph && serie.show.in_header !== 'raw') this._headerState[index] = graph.lastState;
      if (graph) this._legendNow[index] = graph.lastState;
      if (graph && serie.compare_of !== undefined && !(serie.compare_of in compared)) compared[serie.compare_of] = graph.lastState;
    });
    this._comparedValues = compared;
    // A previous period's value goes to the slot of its series or entry
    const label = (serie: ChartCardSeriesConfig) => {
      const index = serie.compare_of ?? serie.index;
      return computeName(index, config.series, this._hass, this._hass?.states[config.series[index].entity]);
    };
    const graphs = this._graphs;
    // A period its code returns nothing for, when it names slots for the compared one: no slots, rather than one of its own
    const original = (serie: ChartCardSeriesConfig) => serie.compare_of ?? serie.index;
    const naming = config.series.filter((serie) => graphs?.[serie.index]?.slots).map(original);
    graphs?.forEach((graph, index) => {
      if (graph && !graph.history.length && naming.includes(original(config.series[index]))) graph.slots ??= [];
    });
    // Those of a cycle that didn't load yet: none, rather than one of its own. Nor has a heatmap's series one
    const several = (serie: ChartCardSeriesConfig) => !!serie.cycle || (config.chart_type === 'heatmap' && !serie.entities);
    const slotsOf = (index: number) => graphs?.[index]?.slots ?? (several(config.series[index]) ? [] : undefined);
    const rows = categoryRows(config.series, (index) => graphs?.[index]?.lastState ?? null, label, slotsOf);
    // 29 February only with a value: a line would stop at it
    const leap = graphs?.map((graph) => leapDay(graph?.grid?.[0]?.slots ?? graph?.slots)).find((day) => day);
    // Those of a cycle in their order, also after a series that names some of them
    const cycled = rows.find((row) => config.series[row.indexes[0]]?.cycle)?.labels ?? [];
    const drawn = config.series_in_graph;
    // A heatmap's rows: its series', or several for one
    // Without a column, a series that didn't load has no row
    const heatmap =
      config.chart_type === 'heatmap'
        ? heatmapRows(drawn, rows, drawn.map(label), drawn.map((serie) => graphs?.[serie.index]?.grid)).filter((row) => row.labels.length)
        : undefined;
    this._rowNames = heatmap?.map(({ name }) => name);
    const all = categorySlots([...(config.categories ?? []), ...cycled], heatmap ?? rows, leap);
    const slots = isOneRow(config.chart_type) ? oneRow(all) : all;
    // A treemap's series are groups of tiles, each a slot with a value
    const groups =
      config.chart_type === 'treemap'
        ? treemapGroups(config.categories, rows, drawn.map(label), drawn.map((serie) => hasSlots(serie, this._graphs)))
        : undefined;
    this._slotSources = groups ? groups.map((group) => group.sources) : slots.sources;
    // A chart of one row of values: a colour per slot, its series' or entry's, or the palette's for the slots a
    // data_generator names, in their order as entries. An empty slot of the categories: no colour of the palette
    const palette = config.color_list || DEFAULT_COLORS;
    this._slotColors = isOneRow(config.chart_type)
      ? slots.labels.map((slot, k) => {
          const source = slots.sources[0][k];
          if (source === undefined) return 'var(--divider-color)';
          const named = graphs?.[source]?.slots;
          if (!named) return this._headerColors[source];
          const own = named.findIndex(([name]) => name === slot);
          return haColor(config.series[source].color || palette[own % palette.length]);
        })
      : undefined;
    this._slices = this._slotColors?.map((color, slot) => {
      const [value, source] = [slots.data[0][slot], slots.sources[0][slot]];
      // Before `invert`, as the labels and the tooltip
      return { name: slots.labels[slot], value: value && source !== undefined && config.series[source].invert ? -value : value, color, slot, source };
    });
    return { series: drawn, rows, slots, groups, heatmap };
  }

  // The axis of the slots, with the names of those of a cycle that fit
  private _slotXAxis(categories: string[]): ApexCharts.ApexXAxis {
    const { tickAmount, labels } = this._cycleAxis ?? {};
    return { categories, ...(labels ? { labels: { formatter: labels.formatter } } : {}), ...(tickAmount ? { tickAmount } : {}) } as ApexCharts.ApexXAxis;
  }

  // The colours of a heatmap's cells, from `values`: undefined when apex_config has its own
  private _heatmapRanges(values: (number | null)[]) {
    const config = this._config as ChartCardConfig;
    if (config.apex_config?.plotOptions?.heatmap?.colorScale?.ranges) return undefined;
    const range = categoryRange(values, undefined, false);
    if (!range) return [];
    const [min, max] = [range.min[1] as number, range.max[1] as number];
    const [first] = config.series_in_graph;
    const parsed = this._thresholds[first.index];
    const color = computeColor(this._headerColors[first.index], this);
    const background = solidBackground(computeColor(CARD_BACKGROUND, this), computeColor('var(--primary-text-color)', this));
    // Percentages are of all the values, on the one scale
    const thresholds = parsed && resolveThresholds(parsed, { min, max });
    return colorRanges(scaleColors(min, max, color, background, thresholds, this)).map((range) => ({
      ...range,
      foreColor: computeTextColor(range.color, config.ha_label_contrast),
    }));
  }

  // The points of the series of an xy chart, `[x, y]` and their time, an inverted y drawn as its opposite, then those of
  // the trend lines, none for a hidden series; the bounds of its axis; and the header's values: those of the last points
  private _xyData(): { points: XYPoint[][]; xaxis?: ApexCharts.ApexXAxis } {
    const config = this._config as ChartCardConfig;
    const drawn = config.series_in_graph;
    const pointsOf = (serie: ChartCardSeriesConfig): XYPoint[] => {
      const history = this._graphs?.[serie.index]?.history ?? [];
      const x = config.series.findIndex((other) => other.x_of === serie.index && !other.pairs);
      return x < 0 ? (history as XYPoint[]) : xyPoints(history, this._graphs?.[x]?.history, serie.type !== 'scatter');
    };
    const values = drawn.map((serie) => (serie.trend_of === undefined ? pointsOf(serie) : []));
    const compared: (number | null)[] = [];
    this._graphs?.forEach((graph, index) => {
      const serie = config.series[index];
      if (!graph) return;
      const last = serie.show.in_chart ? (values[drawn.indexOf(serie)]?.slice(-1)[0]?.[1] ?? null) : graph.lastState;
      if (serie.show.in_header !== 'raw') this._headerState[index] = last;
      this._legendNow[index] = last;
      if (serie.compare_of !== undefined && !(serie.compare_of in compared)) compared[serie.compare_of] = last;
    });
    this._comparedValues = compared;
    const hidden = this._chartHiddenSeries(this._seriesNames());
    const own = drawn.map((serie, i) => (serie.invert ? values[i].map(([x, y, ts]): XYPoint => [x, y === null ? null : -y, ts]) : values[i]));
    const points = drawn.map((serie, i) => {
      if (serie.trend_of === undefined) return own[i];
      const of = drawn.findIndex(({ index }) => index === serie.trend_of);
      return hidden.includes(of) ? [] : trendLine(own[of] ?? []);
    });
    this._hiddenTrends = hidden;
    this._xyPoints = points;
    // The bounds of apex_config are kept: the others around them
    const bounds = config.apex_config?.xaxis ?? {};
    const xs = own.flatMap((series) => series.map(([x]) => x));
    const number = (bound: unknown, value: number) => (typeof bound === 'number' ? bound : value);
    const [low, high] = [xs.reduce((a, b) => Math.min(a, b), Infinity), xs.reduce((a, b) => Math.max(a, b), -Infinity)];
    // shortcut: a name every 60px, not after their width
    const count = Math.min(10, Math.max(3, Math.floor((this._chartWidth() ?? 500) / 60)));
    const axis = xs.length ? niceAxis(number(bounds.min, low), number(bounds.max, high), count) : undefined;
    if (!axis) return { points };
    // From one bound of apex_config, whole steps past the points
    const past = (length: number) => Math.max(1, Math.ceil(length / axis.step - 1e-9)) * axis.step;
    const round = (value: number) => Number(value.toPrecision(12));
    const min = number(bounds.min, typeof bounds.max === 'number' ? round(bounds.max - past(bounds.max - low)) : axis.min);
    const max = number(bounds.max, typeof bounds.min === 'number' ? round(bounds.min + past(high - bounds.min)) : axis.max);
    return {
      points,
      xaxis: {
        ...(bounds.min === undefined ? { min } : {}),
        ...(bounds.max === undefined ? { max } : {}),
        ...(bounds.tickAmount === undefined ? { tickAmount: Math.max(1, Math.round((max - min) / axis.step)) } : {}),
      },
    };
  }

  // The time in the chart point `dataPointIndex` of an xy chart's series is of, undefined for the pairs of a data_generator
  private _pointTime(seriesIndex: number, dataPointIndex: number): number | undefined {
    const time = this._xyPoints?.[seriesIndex]?.[dataPointIndex]?.[2];
    if (time === undefined) return undefined;
    // Days and months are Home Assistant's: the browser's date at their start may be the day before
    const days = typeof this._config?.series_in_graph[seriesIndex].point_slot === 'string';
    return (days && serverTimeToChartTime(this._hass?.config.time_zone)?.(time)) || this._chartTime(time);
  }

  // A series whose data_generator names slots, on a category chart (see GraphEntry.slots)
  private _namesSlots(serie: ChartCardSeriesConfig): boolean {
    return !!this._graphs?.[serie.index]?.slots;
  }

  // The series of a bar chart or a radar, slot by slot: a bar chart's columns in their group (see barGroup)
  private _slotSeries(series: ChartCardSeriesConfig[], slots: ReturnType<typeof categorySlots>, names: string[]) {
    const config = this._config as ChartCardConfig;
    const bar = config.chart_type === 'bar';
    return seriesUpdates(
      slots.data.map((data, i) => ({
        data: data as unknown as ChartPoints,
        ...(bar ? { group: barGroup(config, series[i], hasSlots(series[i], this._graphs)) } : {}),
      })),
      names,
      this._chartHiddenSeries(names),
    );
  }

  // Whether the names in the header have a dot of their color
  private _headerDots(): boolean {
    return !!this._config && headerShowsDots(this._config);
  }

  // The series the header shows by their name only, which has no value to show
  private _named(config = this._config): ChartCardSeriesConfig[] {
    return config ? namedInHeader(config, this._graphs) : [];
  }

  private _onlyName(serie: ChartCardSeriesConfig): boolean {
    return this._named().includes(serie);
  }

  // The header the states are drawn with. While a picked period loads, its series don't know their slots yet: as before
  private _statesHeader(config = this._config) {
    if (!this._swap?.picked) this._legendHeader = !!config && headerIsLegend(config, this._graphs);
    return headerForStates(withNames(config?.header, this._legendHeader), this._statesOnTop);
  }

  // The series whose value is drawn in slot `dataPointIndex` of the chart's series `seriesIndex`: an entry, or the
  // series itself
  private _slotSerie(seriesIndex: number, dataPointIndex: number): ChartCardSeriesConfig | undefined {
    const index = this._slotSources?.[seriesIndex]?.[dataPointIndex];
    return index === undefined ? undefined : this._config?.series[index];
  }

  // The card's `yaxis` of a category chart, its range from the values in its slots
  private _categoryYAxis(drawn: ChartCardSeriesConfig[], rows: CategoryRow[], names: string[]) {
    const config = this._config;
    const apexYAxes = config?.apex_config?.yaxis;
    if (!config || !Array.isArray(apexYAxes)) return apexYAxes;
    const axes = this._yAxisConfig || [];
    const rowOf = (index: number) => rows[drawn.findIndex((serie) => serie.index === index)];
    const points = (index: number): EntityCachePoints => rowOf(index)?.values.map((value, slot): HistoryPoint => [slot, value]) ?? [];
    // What _onChartUpdated compares with, to draw it again once a series is hidden or shown
    this._rangeHiddenSeries = this._chartHiddenSeries(names);
    updateYAxisRanges(config, apexYAxes, axes, this._rangeHiddenSeries, {
      minMax: (index) => {
        const serie = config.series[index];
        const range = categoryRange(rowOf(index)?.values ?? [], serie.invert, serie.type === 'column');
        // Each state has its label on the axis, also those the chart doesn't show (#1386)
        return this._valueSeries([serie]).reduce((all, value) => withStateRange(all, value.state_map, this._drawnOf(value)), range);
      },
      stacked: (serie) => ({ group: barGroup(config, serie), data: points(serie.index) }),
    });
    return withXYTitles(withSeriesNames(apexYAxes, axes, names), axes, config, this._hass).map((apexYAxis, index) =>
      axisStateRange(this._valueSeries(axisSeries(config, axes[index])), this._drawnOf) ? withRepeatedLabels(apexYAxis) : apexYAxis,
    );
  }

  private _computeYAxisAutoMinMax(start: Date, end: Date, names: string[], hidden = this._chartHiddenSeries(names)) {
    if (!this._config) return;
    this._rangeHiddenSeries = hidden;
    // One per card `yaxis`, generated in setConfig when `yaxis` is set, which is when this runs
    const apexYAxes = this._config.apex_config?.yaxis;
    if (!Array.isArray(apexYAxes)) return apexYAxes;
    const axes = this._yAxisConfig || [];
    updateYAxisRanges(this._config, apexYAxes, axes, hidden, {
      minMax: (index) => {
        const graph = this._graphs?.[index];
        const range = graph?.minMaxWithTimestampForYAxis(...this._seriesWindow(index, start, end));
        // Each state has its label on the axis, also those the chart doesn't show (#1386)
        return withStateRange(range, this._config?.series[index].state_map, this._drawnOf({ index }));
      },
      stacked: (serie) => {
        const history = this._graphs?.[serie.index]?.history;
        return history && stackedPoints(serie, history, ...this._seriesWindow(serie.index, start, end), 0, this._drawnAt(serie.index, false));
      },
    });
    const config = this._config;
    return withSeriesNames(apexYAxes, axes, names).map((apexYAxis, index) =>
      config && axisStateRange(axisSeries(config, axes[index]), this._drawnOf) ? withRepeatedLabels(apexYAxis) : apexYAxis,
    );
  }

  private _computeChartColors(brush: boolean): (string | (({ value, seriesIndex, dataPointIndex }) => string))[] {
    // A chart of one row of values: a colour per slot (see _categoryData)
    if (!brush && isOneRow(this._config?.chart_type) && this._slotColors) return this._slotColors;
    // A heatmap's cells have those of its scale, and one it doesn't cover none
    if (!brush && this._config?.chart_type === 'heatmap') return (this._slotSources ?? [[]]).map(() => 'transparent');
    // A treemap's groups: their series' colour
    if (!brush && this._config?.chart_type === 'treemap' && this._slotSources) {
      // An entry has its series' colour: see setConfig
      return this._slotSources.map(([first]) => (first === undefined ? 'transparent' : this._headerColors[first]));
    }
    const colors = brush ? this._brushColors : this._colors;
    const chartColors: (string | (({ value, seriesIndex, dataPointIndex }) => string))[] = computeColors(colors, this);
    const series = (brush ? this._config?.series_in_brush : this._config?.series_in_graph) || [];
    series.forEach((serie, index) => {
      const thresholds = serie.thresholds;
      if (usesStepColors(this._config?.chart_type, serie.type) && thresholds && thresholds.length > 0) {
        const radialBar = this._config?.chart_type === 'radialBar';
        const slots = hasSlotAxis(this._config?.chart_type);
        chartColors[index] = ({ value, seriesIndex, dataPointIndex }) => {
          // `invert` draws the opposite of the value, in charts with a time axis, and in a slot that of its entry
          const inverted = slots
            ? (this._slotSerie(seriesIndex, dataPointIndex) ?? serie).invert
            : serie.invert && TIMESERIES_TYPES.includes(this._config?.chart_type);
          return thresholdStepColor(
            thresholds,
            // A radialBar is given the percentage of min..max
            radialBar ? getValueFromPercent(value, serie.min, serie.max) : inverted ? -value : value,
            colors[index],
            this,
          );
        };
      } else if (
        (this._config?.chart_type === 'xy' && serie.type === 'scatter') ||
        (serie.compare_of !== undefined && (serie.type === 'line' || serie.type === 'column'))
      ) {
        chartColors[index] = fadeTransparent(chartColors[index] as string, serie.opacity ?? 1);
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
      // Over the points in the chart only, not those outside it the y axis fits too. A series with entities: over
      // the values of its entries
      const range = this._graphs?.[index]?.minMaxWithTimestamp(...this._seriesWindow(index, start, end), 0);
      const entries = serie.entities
        ? this._config?.series.flatMap((entry) => (entry.entry_of === index ? [this._graphs?.[entry.index]?.lastState] : []))
        : this._graphs?.[index]?.slots?.map(([, value]) => value);
      const values = entries?.filter((value): value is number => typeof value === 'number');
      const [min, max] = values?.length ? [Math.min(...values), Math.max(...values)] : [range?.min[1], range?.max[1]];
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

  // Gradients of line/area series with color_threshold and of the areas the modern layout fades out: undefined when
  // there are none, or when there are only the latter and `apex_config` sets a gradient.
  // `series` is the series data as sent to the chart.
  private _computeGradientFill(brush: boolean, series: ChartUpdate['series']): ApexCharts.ApexFill | undefined {
    // A heatmap's color_threshold is its scale (see _heatmapRanges)
    if (!this._config || this._config.chart_type === 'heatmap') return undefined;
    const apexConfig = brush ? this._config.brush?.apex_config : this._config.apex_config;
    const modern = this._config.layout === 'modern';
    const fades = modern && !apexConfig?.fill?.gradient && this._config.series.some(fadesOut);
    if (!fades && !this._config.series.some((serie) => serie.color_threshold)) return undefined;
    const configs = brush ? this._config.series_in_brush : this._config.series_in_graph;
    const colors = brush ? this._brushColors : this._colors;
    const axes = this._drawnAxes(brush ? this._apexBrush : this._apexChart);
    const fillToEnd = this._config.apex_config?.plotOptions?.area?.fillTo === 'end';
    return {
      gradient: {
        type: 'vertical',
        colorStops: configs.map((serie, index) =>
          seriesGradientStops(
            serie,
            seriesData(series[index]),
            computeColor(colors[index], this),
            axes?.[index],
            fillToEnd,
            this,
            modern,
          ),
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

  // The gradients depend on the y axes, which ApexCharts may only pick while drawing:
  // once drawn, rebuild the gradients with the axes as drawn and redraw if they changed.
  private async _redrawGradientFills(graphData: ChartUpdate, brushData: ChartUpdate) {
    const redraws: Promise<unknown>[] = [];
    const redraw = (chart: ApexCharts | undefined, brush: boolean, data: ChartUpdate) => {
      if (!chart || !data.fill) return;
      const fill = this._computeGradientFill(brush, data.series);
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
    const viewNow = this._viewNow(now.getTime());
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
      const source = serie.show.in_header;
      const entity = this._hass?.states[serie.entity];
      const current = timelineHeaderState(
        source,
        graph.states,
        viewNow + (this._seriesOffset[index] || 0),
        serie.attribute ? entity?.attributes[serie.attribute] : entity?.state,
      );
      // The entity's own state is not the transform's result
      const headerFormat = source === 'raw' ? this._stateFormatter({ ...serie, transform: undefined }) : format;
      // Colors are given in row order, so that a state gets the same color in the header and the chart
      const colorOf = (state: string) => computeColor(colors.color(state, serie.state_map), this);
      if (serie.show.in_chart) {
        row.name = names[rows.length] ?? '';
        rows.push(row);
      }
      headerText[index] =
        current === null ? null : { label: stateLabel(current, serie.state_map, headerFormat), color: colorOf(current) };
    });
    this._headerText = headerText;
    return timelineSeries(
      rows,
      colors,
      (color) => computeColor(color, this),
      computeColor('var(--primary-text-color)', this),
      config.ha_label_contrast,
    );
  }

  // Home Assistant's own text for a state of the series' entity or attribute ("Open" for a door's "on")
  private _stateFormatter(serie: ChartCardSeriesConfig): ((state: string) => string) | undefined {
    // With a transform, the states are the transform's results, not the entity's: shown as they are
    if (serie.transform) return undefined;
    return stateFormatter(this._hass, serie.entity, serie.attribute);
  }

  // `own`: that of a slice
  private _computeHeaderStateColor(serie: ChartCardSeriesConfig, value: number | null, own = this._headerColors[serie.index]): string {
    if (!this._config?.header?.colorize_states) return '';
    const threshold =
      serie.show.header_color_threshold &&
      serie.thresholds &&
      serie.thresholds.length > 0 &&
      value !== null;
    // Otherwise the series' color, as it is: the browser resolves a CSS variable itself, from this very element
    // like computeColor() does for the chart, so the chart and the header always match.
    const color = threshold
      ? headerThresholdColor(serie, value, own, this)
      : own;
    return color ? `color: ${color};` : '';
  }

  // `compare`: the value of each series' first copy at the same moment of its period, by series index. For a series
  // that adds up while the chart shows now (`live`), the copy's bucket up to that moment, which comes later (see
  // _refreshToDate)
  private _comparedAt(at: number, live: boolean): (number | null)[] {
    const values: (number | null)[] = [];
    this._config?.series.forEach((copy, index) => {
      const offset = this._seriesOffsetDuration[index];
      const graph = this._graphs?.[index];
      if (copy.compare_of === undefined || copy.compare_of in values || !offset || !graph) return;
      const serie = this._config?.series[copy.compare_of] ?? copy;
      const shownAt = comparedMoment(serie.show.in_header, this._graphs?.[copy.compare_of]?.historyInside, at);
      const moment = addDuration(shownAt, offset, this._timezone());
      const kind = toDateKind(serie, graph.statisticsPeriod, live);
      values[copy.compare_of] = kind ? this._toDateValues[index] ?? null : graph.nowValue(moment, true);
      if (kind) {
        this._toDateAsked[index] = moment;
        this._refreshToDate(index, graph, moment, kind);
      }
    });
    return values;
  }

  // The bucket of copy `index` counted up to `moment`, then shown in the header. Kept by the graph for 5 minutes
  private async _refreshToDate(index: number, graph: GraphEntry, moment: number, kind: 'group_by' | 'statistics') {
    let value: number | null | undefined;
    try {
      value = await graph.valueToDate(moment, kind);
    } catch (e) {
      log(e);
      return;
    }
    // A config, graphs or moment changed meanwhile (answers come in any order): their own refresh comes
    const of = this._config?.series[index]?.compare_of;
    if (this._graphs?.[index] !== graph || this._toDateAsked[index] !== moment || of === undefined) return;
    // Not countable: the value at that moment, as for any series
    value ??= graph.nowValue(moment, true);
    if (this._toDateValues[index] === value && this._comparedValues[of] === value) return;
    this._toDateValues[index] = value;
    this._comparedValues = Object.assign([...this._comparedValues], { [of]: value });
    this.requestUpdate();
  }

  // `show.header_compare` of a compared series, as its header shows it: `▼ 2.3%`, `▲ 0.5 °C`, `20.8 °C`, coloured
  // like the header stats. undefined when it shows nothing
  private _renderCompared(serie: ChartCardSeriesConfig): { offset: string; html: TemplateResult; title: string } | undefined {
    const copy = this._config?.series.find((s) => s.compare_of === serie.index);
    const func = headerCompareFunc(serie.show.header_compare);
    if (!copy || !func) return undefined;
    const offset = formatOffset(copy.offset ?? '', this._lang());
    const title = `${statName(func, this._lang())} ${this._t('compare.vs', { offset })}`;
    const stat = compareStat(func, this._headerState[serie.index], this._comparedValues[serie.index]);
    if (stat === null) return { offset, title, html: html`<span class="stat__value">${NO_VALUE}</span>` };
    // Written like the value beside it: as a duration, with its unit after or before it, or without
    const duration = func !== 'diff_pct' && !!serie.show.as_duration;
    const uom = duration || !serie.show.unit ? '' : computeUom(serie.index, this._config?.series, this._entities);
    const format = (value: number) =>
      String(func === 'diff_pct' ? this._computeLastState(value, serie.index) : this._formatStat(serie, value, serie.index));
    const parts = compareParts(func, stat, format, uom, serie.show.unit === 'before_value');
    const colored = serie.show.header_stats_color;
    const color = colored && func !== 'last' ? statColor(func, stat, colored === 'inverted') : undefined;
    return {
      offset,
      title,
      html: html`<span class="stat__value" style="color: ${color || 'inherit'}"
        >${parts.arrow ? html`<span class="compare__arrow">${parts.arrow}</span>` : ''}${parts.text}</span
      >`,
    };
  }

  // Beside the value (no line of its own: turning compare on and off doesn't resize the chart): `▼ 2.3% vs -1d`, or
  // `-1d: 20.8 °C`
  private _renderCompareChange(serie: ChartCardSeriesConfig): TemplateResult | string {
    const compared = this._renderCompared(serie);
    if (!compared) return '';
    const { offset, title } = compared;
    return html`<span id="state__compare" title="${title}"
      >${headerCompareFunc(serie.show.header_compare) === 'last'
        ? html`${offset}: ${compared.html}`
        : html`${compared.html} ${this._t('compare.vs', { offset })}`}</span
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
          : this._statText(serie, stat, value)}</span
    >`;
  }

  // A stat of the series' values shows as a state when it is one (#1386)
  private _statText(serie: ChartCardSeriesConfig, stat: HeaderStat, value: number): string | number | null {
    const label = statShowsState(stat) ? valueLabel(value, serie, this._graphs?.[serie.index]?.hasStates, this._hass) : undefined;
    return label ?? this._formatStat(serie, value, serie.index);
  }

  private _formatStat(serie: ChartCardSeriesConfig, value: number, index: number): string | number | null {
    return serie.show.as_duration ? prettyPrintTime(value, serie.show.as_duration) : this._computeLastState(value, index);
  }

  private _computeLastState(value: number | null, index: number): string | number | null {
    if (value === null) return value;
    return myFormatNumber(value, this._hass?.locale, this._config?.series[index].float_precision);
  }

  /*
    Where the x-axis starts and ends: at the first and last columns when every serie is grouped or from statistics (see
    groupedAxis). With `aligned: false`, the start of the last group_by bucket whatever its align, which is where column
    padding stops.
  */
  private _chartAxis(start: Date, end: Date, brush: boolean, aligned = true): { min: number; max: number } {
    const series = (brush ? this._config?.series_in_brush : this._config?.series_in_graph) || [];
    const loaded = (serie: ChartCardSeriesConfig) => this._graphs?.[serie.index]?.statisticsPeriod;
    const ends = (serie: ChartCardSeriesConfig): [number | undefined, number | undefined] => {
      const [from, to] = this._seriesWindow(serie.index, start, end);
      const drawnAt = this._drawnAt(serie.index);
      const [first, last] = statisticsEnds(from, to, loaded(serie), serie.statistics?.align, this._hass?.config.time_zone);
      return [drawnAt(first), drawnAt(last)];
    };
    // In chart time, which the browser's time zone shows: calendar durations are counted there.
    const [min, max] = [start, end].map((date) => this._chartTime(date.getTime()));
    return groupedAxis(min, max, chartBuckets(series, aligned, loaded, ends));
  }

  private _chartHiddenSeries(names: string[], count = names.length): number[] {
    const chart = this._apexInternals();
    return chart ? hiddenSeries(count, (index) => seriesHiddenAt(chart, index)) : [];
  }

  // The number of the chart's series: a polar area's slices, a treemap's groups (see _inChart)
  private _chartSeriesCount(): number {
    const type = this._config?.chart_type;
    const slots = this._slotSources ?? [];
    return type === 'polarArea' ? (slots[0]?.length ?? 0) : type === 'treemap' || type === 'heatmap' ? slots.length : this._userSeries(this._config).length;
  }

  // The series of the chart but its trend lines, the last ones: ApexCharts hides none of these, they have no points
  // without their series (see _xyData)
  private _userSeries(config: ChartCardConfig | undefined): ChartCardSeriesConfig[] {
    return config?.series_in_graph.filter((serie) => serie.trend_of === undefined) ?? [];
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
      firstWeekday(this._hass?.locale),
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
    if (own === TOGGLE_SERIES || own === ISOLATE_SERIES || own === SHOW_SERIES || own === HIDE_SERIES) {
      const chart = this._apexInternals();
      if (chart && inChart >= 0) {
        // The series' compared periods go with it
        const compared = this._comparedInChart(index);
        if (own === TOGGLE_SERIES) toggleSeriesAt(chart, inChart, compared);
        else if (own === ISOLATE_SERIES) isolateSeriesAt(chart, inChart, this._chartSeriesCount(), compared);
        else setSeriesHiddenAt(chart, [inChart, ...compared], own === HIDE_SERIES);
      }
      return;
    }
    fireEvent(this, 'hass-action', { config: { ...actions, entity }, action });
  }

  // Hovering a series in the header fades the others, like a hover on the legend (see headerHighlights). On every
  // move, like the legend: a redraw of the chart, after a tap that hides and shows it again, drops the fading
  // `index`: the series' in the config, whose compared periods stay highlighted with it
  private _highlightSeries(inChart: number | undefined, index?: number) {
    const chart = this._apexInternals();
    if (!chart || !this._config) return;
    const kept = inChart === undefined ? undefined : [inChart, ...this._comparedInChart(index)];
    // With their trend lines
    const { series_in_graph: drawn } = this._config;
    const trends = drawn.flatMap((serie, i) => (serie.trend_of !== undefined && kept?.some((at) => drawn[at]?.index === serie.trend_of) ? [i] : []));
    highlightSeriesAt(chart, kept && [...kept, ...trends]);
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

  // For the buttons of other cards. While a new config loads, the chart still has the series of the old one
  private _seriesChart(): SeriesChart | undefined {
    const chart = this._apexInternals();
    const config = this._swap?.config ?? this._config;
    if (!chart || !config) return undefined;
    if (this._swap || !isCategoryChart(config.chart_type)) return { chartId: config.chart_id, series: this._userSeries(config), chart };
    // A category chart's series reached as the header reaches them (see _inChart), an entry with its series, whose
    // `id` and `index` reach its slices
    const places = Array.from({ length: this._chartSeriesCount() }, (): ChartCardSeriesConfig[] => []);
    config.series.forEach((serie) =>
      places[this._inChart(serie)]?.push(serie, ...(serie.entry_of === undefined ? [] : [config.series[serie.entry_of]])),
    );
    return { chartId: config.chart_id, series: places, chart };
  }

  public getCardSize(): number {
    return 3;
  }

  public getGridOptions() {
    const config = withCardDefaults(this._rawConfig ?? {});
    // The entries of a series, in the header in its place, and the names of series
    const all = this._rawConfig?.series ? xySeries({ ...this._rawConfig, series: entrySeries(this._rawConfig) }) : [];
    const shown = { ...config, series: all as ChartCardSeriesConfig[] };
    const named = namedInHeader(shown);
    const series = all.filter((serie) => serie.show?.in_header !== false && (!hasSlots(serie) || named.includes(serie as ChartCardSeriesConfig)));
    // With the slices of a cycle, at most 12, the 6 rows a card has by default: a longer list scrolls. shortcut: those a
    // data_generator names, only known once it has run, count as one
    const cycles = all.flatMap((serie) => (serie.show?.in_header === false ? [] : cycleOf(serie) ?? []));
    const slices = () => Math.min(12, cycles.reduce((count, cycle) => count + slotCount(cycle), series.length));
    const states = slicesInHeader(shown) ? slices() : series.length;
    return sectionGridOptions(
      this._rawConfig?.section_mode,
      !!this._rawConfig && isRangeBar(this._rawConfig),
      this._rawConfig?.header,
      !!this._rawConfig?.series?.some((serie) => serie.show?.in_brush),
      this._rawConfig &&
        contentMinRows(
          withNames(config.header, headerIsLegend(shown)),
          states,
          this._placedRange(config.header, isRangeBar(this._rawConfig), !!this._rawConfig.sync?.follow),
          {
            stats: series.some((serie) => !hasSlots(serie) && serie.show?.header_stats?.length),
            narrow: ((this._rawConfig.grid_options as { columns?: unknown } | undefined)?.columns as number) <= 6,
            brush: this._rawConfig.series?.some((serie) => serie.show?.in_brush) ? brushChartPixels(this._rawConfig.brush) : 0,
            colors: config.chart_type === 'heatmap' && config.layout !== 'minimal' && config.apex_config?.legend?.show !== false,
            title: config.chart_type === 'xy' && config.layout !== 'minimal',
          },
        ),
      this._rawConfig && cardRows(this._rawConfig, isRangeBar(this._rawConfig)),
    );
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
