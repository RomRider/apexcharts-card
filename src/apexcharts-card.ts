import { LitElement, html, TemplateResult, PropertyValues, CSSResultGroup } from 'lit';
import { property, customElement } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { ClassInfo, classMap } from 'lit/directives/class-map.js';
import {
  ChartCardConfig,
  ChartCardSeriesConfig,
  ChartCardYAxis,
  EntityCachePoints,
  EntityEntryCache,
  HistoryPoint,
  minmax_type,
  YAxisBound,
  ActionHandlerDetail,
} from './types';
import { handleAction, HomeAssistant } from 'custom-card-helpers';
import localForage from 'localforage';
import * as pjson from '../package.json';
import { computeColor, computeColors } from './color';
import {
  computeName,
  uniqueSeriesNames,
  seriesUpdates,
  computeTextColor,
  computeUom,
  formatApexDate,
  getLang,
  getPercentFromValue,
  is12Hour,
  log,
  mergeConfigTemplates,
  mergeDeep,
  mergeDeepConfig,
  myFormatNumber,
  offsetData,
  prettyPrintTime,
  truncateFloat,
  validateInterval,
  validateOffset,
  getLovelace,
  isUsingServerTimezone,
  serverTimeToChartTime,
  seriesShowWithDefaults,
} from './utils';
import ApexCharts from 'apexcharts';
import { stylesApex } from './styles';
import { HassEntity } from 'home-assistant-js-websocket';
import { evalApexConfig, getBrushLayoutConfig, getLayoutConfig } from './apex-layouts';
import { liveHass, TrackedHass, trackedEntityChanged } from './eval-hass';
import GraphEntry from './graphEntry';
import {
  axisSeries,
  generateYAxes,
  applyYAxisBound,
  hiddenSeries,
  niceMinMax,
  parseYAxisBound,
  stackedMinMax,
  stackedPoints,
  withSeriesNames,
  yAxisBound,
} from './yaxis';
import { columnBucketDuration, padColumnBuckets } from './column-buckets';
import { alignBuckets, groupedChartEnd } from './bucket-align';
import { Duration, offsetWindow, parseDuration, parseOffset } from './duration';
import { spanDates } from './span';
import { createCheckers } from 'ts-interface-checker';
import {
  ActionConfig,
  ActionsConfig,
  ChartCardColorThreshold,
  ChartCardExternalConfig,
  ChartCardSeriesExternalConfig,
} from './types-config';
import exportedTypeSuite from './types-config-ti';
import {
  stateLabel,
  StateColors,
  timelineAxisRange,
  timelineConfigError,
  timelineRowEnd,
  timelineSeries,
  TimelineRow,
  toSegments,
} from './timeline';
import {
  DEFAULT_FILL_RAW,
  DEFAULT_UPDATE_DELAY,
  NO_VALUE,
  TIMESERIES_TYPES,
} from './const';
import {
  DEFAULT_COLORS,
  DEFAULT_DURATION,
  DEFAULT_FUNC,
  DEFAULT_GROUP_BY_FILL,
  DEFAULT_GRAPH_SPAN,
  DEFAULT_SERIE_TYPE,
  HOUR_24,
} from './const';
import { TinyColor } from '@ctrl/tinycolor';
import { actionHandler } from './action-handler-directive';
import {
  DrawnAxis,
  headerThresholdColor,
  seriesGradientStops,
  thresholdStepColor,
  thresholdStrokeColors,
  usesStepColors,
} from './color-threshold';

/* eslint no-console: 0 */
console.info(
  `%c APEXCHARTS-CARD %c v${pjson.version} `,
  'color: orange; font-weight: bold; background: black',
  'color: white; font-weight: bold; background: dimgray',
);

declare global {
  interface Window {
    // Cards listed in the dashboard's card picker
    customCards?: { type: string; name: string; preview?: boolean; description?: string }[];
  }
}

Object.assign(globalThis, { ApexCharts });

// A series as the card sends it to the chart
type SeriesUpdate = { data: EntityCachePoints; name?: string };

type TimelineSeries = ReturnType<typeof timelineSeries>;

// What the card sends to ApexCharts on each update
interface ChartUpdate extends Omit<ApexCharts.ApexOptions, 'series'> {
  // number[]: one value per series, for pie, donut and radialBar charts; rows of bars for a timeline
  series: SeriesUpdate[] | number[] | TimelineSeries;
}

// The points of a series: pie, donut and radialBar series have a single value instead, timeline rows have bars
function seriesData(serie: SeriesUpdate | TimelineSeries[number] | number | undefined): EntityCachePoints | undefined {
  if (typeof serie !== 'object') return undefined;
  const data: unknown[] = serie.data;
  return data.every((point) => Array.isArray(point)) ? (data as EntityCachePoints) : undefined;
}

// The entity an action applies to, when the action sets one
function actionEntity(action: ActionConfig | undefined): string | undefined {
  return action && 'entity' in action ? action.entity : undefined;
}

// The parts of ApexCharts' internal state that the card reads: not in its typings
interface ApexChartsState {
  globals?: {
    minX?: number;
    maxX?: number;
    minYArr?: number[];
    maxYArr?: number[];
    seriesYAxisReverseMap?: number[];
  };
  config?: { yaxis?: { reversed?: boolean }[] };
}

// Draws the chart again from its current options. `updateOptions` skips an update whose options are the same as
// the last one's, and keeps the axes when only the data changed: neither calls the formatters again.
function redrawChart(chart: ApexCharts): Promise<unknown> {
  return (chart as unknown as { update(): Promise<unknown> }).update();
}

function apexState(chart: ApexCharts | undefined): { w?: ApexChartsState; axes?: { w?: ApexChartsState } } | undefined {
  return chart as unknown as { w?: ApexChartsState; axes?: { w?: ApexChartsState } } | undefined;
}

localForage.config({
  name: 'apexchart-card',
  version: 1.0,
  storeName: 'entity_history_cache',
  description: 'ApexCharts-card uses caching for the entity history',
});

localForage
  .iterate((data, key) => {
    // Entries without the '-raw' suffix were written compressed by old versions of the card: drop them.
    if (!key.endsWith('-raw')) {
      localForage.removeItem(key);
      return;
    }
    const value = data as EntityEntryCache;
    if (value.card_version !== pjson.version) {
      localForage.removeItem(key);
    }
    const start = new Date();
    start.setTime(start.getTime() - value.span);
    if (new Date(value.last_fetched) < start) {
      localForage.removeItem(key);
    }
  })
  .catch((err) => {
    console.warn('Purging has errored: ', err);
  });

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

  // What one of those entities changing during an update left to do after it: draw the chart again, or update
  // it first when a y-axis `min` or `max` depends on the states (the update computes the range of the y-axes)
  private _evalPending?: 'redraw' | 'update';

  private _graphs: (GraphEntry | undefined)[] | undefined;

  @property({ attribute: false }) private _config?: ChartCardConfig;

  private _entities: HassEntity[] = [];

  private _interval?: number;

  private _intervalTimeout?: ReturnType<typeof setTimeout>;

  private _colors: string[] = [];

  private _brushColors: string[] = [];

  private _headerColors: string[] = [];

  private _graphSpan: number = HOUR_24;

  // graph_span, which can follow the calendar (`1month`); _graphSpan is its fixed length
  private _graphSpanDuration: Duration = { ms: HOUR_24 };

  private _offset: Duration | undefined = undefined;

  @property({ attribute: false }) private _headerState: (number | null)[] = [];

  // chart_type: timeline: the current state of each series shown in the header, with its color
  @property({ attribute: false }) private _headerText: ({ label: string; color: string } | null)[] = [];

  private _dataLoaded = false;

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

  // Set when the user shows times in the server's time zone: see serverTimeToChartTime.
  private _toChartTime?: (ts: number) => number;

  @property({ attribute: false }) _lastUpdated: Date = new Date();

  @property({ type: Boolean }) private _warning = false;

  public connectedCallback() {
    super.connectedCallback();
    if (this._config && this._hass && !this._loaded) {
      this._initialLoad();
    } else if (this._config && this._hass && this._apexChart && !this._config.update_interval) {
      window.requestAnimationFrame(() => {
        this._updateOnInterval();
      });
    }
    if (this._config?.update_interval) {
      window.requestAnimationFrame(() => {
        this._updateOnInterval();
      });
    }
    this._restartInterval();
  }

  disconnectedCallback() {
    this._stopInterval();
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

  private _restartInterval(): void {
    this._stopInterval();
    if (this._config?.update_interval && this._interval) {
      this._intervalTimeout = setInterval(() => this._updateOnInterval(), this._interval);
    }
  }

  private _updateOnInterval(): void {
    if (!this._updating && this._hass) {
      this._updating = true;
      this._updateData();
    }
  }

  protected updated(changedProperties: PropertyValues) {
    super.updated(changedProperties);
    if (this._config && this._hass && this.isConnected && !this._loaded) {
      this._initialLoad();
    }
  }

  private _firstDataLoad() {
    if (this._updating || this._dataLoaded || !this._apexChart || !this._config || !this._hass) return;
    this._dataLoaded = true;
    this._updating = true;
    // `hidden_by_default` series are already hidden: the layout sets their `hidden`
    this._updateData();
  }

  public set hass(hass: HomeAssistant) {
    const previousStates = this._hass?.states;
    this._hass = hass;
    if (!this._config || !this._graphs || !hass) return;

    this._graphs.map((graph) => {
      if (graph) graph.hass = hass;
    });

    let updated = false;
    let rawHeaderStatesUpdated = false;
    this._config.series.forEach((serie, index) => {
      const entityState = (hass && hass.states[serie.entity]) || undefined;
      if (!entityState) {
        this._entities[index] = entityState;
      } else if (entityState && this._entities[index] !== entityState) {
        this._entities[index] = entityState;
        updated = true;
        if (serie.show.in_header === 'raw') {
          this._headerState[index] = truncateFloat(
            serie.attribute ? entityState.attributes[serie.attribute] : entityState.state,
            serie.float_precision,
          ) as number;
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
      this._reset();
    }
    if (updated) {
      this._entities = [...this._entities];
      if (!this._updating && !this._config.update_interval) {
        if (!this._dataLoaded) {
          this._firstDataLoad();
        } else {
          this._updating = true;
          // give time to HA's recorder component to write the data in the history
          setTimeout(() => {
            this._updateData();
          }, this._updateDelay);
        }
      }
    }
    if (this._evalHass && trackedEntityChanged(this._evalHass.entities, previousStates, hass.states)) {
      // A bound that is a function or reads an entity changes with the states
      const dynamic = (bound?: YAxisBound) => bound?.type === minmax_type.FUNCTION || !!bound?.read;
      const bounds = this._yAxisConfig?.some((yaxis) => dynamic(yaxis.min_bound) || dynamic(yaxis.max_bound));
      this._refreshForEval(bounds || this._evalPending === 'update' ? 'update' : 'redraw');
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
    this._evalPending = undefined;
    if (this._apexChart) {
      this._apexChart.destroy();
      this._apexChart = undefined;
      this._loaded = false;
      this._dataLoaded = false;
      if (this._apexBrush) {
        this._apexBrush.destroy();
        this._apexBrush = undefined;
        this._brushInit = false;
      }
    }
  }

  private _reset() {
    this._updating = false;
    this._destroyCharts();
    if (this._config && this._hass && !this._loaded) {
      this._initialLoad();
    }
  }

  public setConfig(config: ChartCardExternalConfig) {
    // `entities` is the old name of `series`
    let configDup: ChartCardExternalConfig & { entities?: ChartCardSeriesExternalConfig[] } = JSON.parse(
      JSON.stringify(config),
    );
    if (configDup.entities) {
      configDup.series = configDup.entities;
      delete configDup.entities;
    }
    if (configDup.config_templates) {
      configDup.config_templates =
        configDup.config_templates && Array.isArray(configDup.config_templates)
          ? configDup.config_templates
          : [configDup.config_templates];
      configDup = mergeConfigTemplates(getLovelace(), configDup);
    }
    try {
      const { ChartCardExternalConfig } = createCheckers(exportedTypeSuite);
      if (!configDup.experimental?.disable_config_validation) {
        ChartCardExternalConfig.strictCheck(configDup);
      }
      if (configDup.all_series_config) {
        configDup.series.forEach((serie, index) => {
          const allDup = JSON.parse(JSON.stringify(configDup.all_series_config));
          configDup.series[index] = mergeDeepConfig(allDup, serie) as ChartCardSeriesExternalConfig;
        });
      }
      const timelineError = timelineConfigError(configDup);
      if (timelineError) throw new Error(timelineError);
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
      this._colors = [];
      this._brushColors = [];
      this._headerColors = [];
      this._headerState = [];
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

      const config = mergeDeep(
        {
          graph_span: DEFAULT_GRAPH_SPAN,
          cache: true,
          show: { loading: true },
        },
        configDup,
      ) as ChartCardConfig;
      this._config = config;

      const defColors = this._config?.color_list || DEFAULT_COLORS;
      if (this._config) {
        this._graphs = this._config.series.map((serie, index) => {
          serie.index = index;
          serie.ignore_history = !!(
            this._config?.chart_type &&
            ['donut', 'pie', 'radialBar'].includes(this._config?.chart_type) &&
            (!serie.group_by || serie.group_by?.func === 'raw') &&
            !serie.data_generator &&
            !serie.statistics &&
            !serie.offset
          );
          this._headerColors[index] = serie.color || defColors[index % defColors.length];
          serie.fill_raw = serie.fill_raw || DEFAULT_FILL_RAW;
          serie.timeline = this._config?.chart_type === 'timeline';
          // A timeline shows the current state until now, like Home Assistant's history graph
          serie.extend_to = serie.extend_to !== undefined ? serie.extend_to : serie.timeline ? 'now' : 'end';
          serie.type = this._config?.chart_type ? undefined : serie.type || DEFAULT_SERIE_TYPE;
          if (!serie.group_by) {
            serie.group_by = { duration: DEFAULT_DURATION, func: DEFAULT_FUNC, fill: DEFAULT_GROUP_BY_FILL };
          } else {
            serie.group_by.duration = serie.group_by.duration || DEFAULT_DURATION;
            serie.group_by.func = serie.group_by.func || DEFAULT_FUNC;
            serie.group_by.fill = serie.group_by.fill || DEFAULT_GROUP_BY_FILL;
          }
          serie.show = seriesShowWithDefaults(serie.show);
          validateInterval(serie.group_by.duration, `series[${index}].group_by.duration`);
          if (serie.color_threshold && serie.color_threshold.length > 0) {
            const sorted: ChartCardColorThreshold[] = JSON.parse(JSON.stringify(serie.color_threshold));
            sorted.sort((a, b) => (a.value < b.value ? -1 : 1));
            serie.color_threshold = sorted;
          }

          if (serie.entity) {
            const editMode = getLovelace()?.editMode;
            // disable caching for editor
            const caching = editMode === true ? false : config.cache;
            const graphEntry = new GraphEntry(index, this._graphSpan, caching, serie, this._config?.span);
            if (this._hass) graphEntry.hass = this._hass;
            return graphEntry;
          }
          return undefined;
        });
        this._config.series_in_graph = [];
        this._config.series_in_brush = [];
        this._config.series.forEach((serie, index) => {
          if (serie.show.in_chart) {
            this._colors.push(this._headerColors[index]);
            config.series_in_graph.push(serie);
          }
          if (this._config?.experimental?.brush && serie.show.in_brush) {
            this._brushColors.push(this._headerColors[index]);
            config.series_in_brush.push(serie);
          }
        });
        if (this._config.yaxis && this._config.yaxis.length > 1) {
          if (
            this._config.series_in_graph.some((serie) => {
              return !serie.yaxis_id;
            })
          ) {
            throw new Error(`Multiple yaxis detected: Some series are missing the 'yaxis_id' configuration.`);
          }
          if (
            this._config.yaxis.some((yaxis) => {
              return !yaxis.id;
            })
          ) {
            throw new Error(`Multiple yaxis detected: Some yaxis are missing an 'id'.`);
          }
        }
        // The code of `EVAL:` reads the card's hass of the moment it runs, even if the card has none yet.
        const evalHass = liveHass(() => this._hass);
        this._evalHass = evalHass;
        if (this._config.yaxis) {
          const yAxes = generateYAxes(this._config);
          this._yAxisConfig = yAxes?.axes;
          const yAxisConfig = yAxes?.apexYAxes;
          if (this._config.apex_config) {
            this._config.apex_config.yaxis = yAxisConfig;
          } else {
            this._config.apex_config = {
              yaxis: yAxisConfig,
            };
          }
          this._yAxisConfig?.forEach((yaxis, index) => {
            const min = parseYAxisBound(yaxis.min, evalHass.hass);
            const max = parseYAxisBound(yaxis.max, evalHass.hass);
            [yaxis.min, yaxis.min_type, yaxis.min_bound] = [min.value, min.type, min];
            [yaxis.max, yaxis.max_type, yaxis.max_bound] = [max.value, max.type, max];
            // A fixed bound from `EVAL:` was a string for `generateYAxes`
            if (yAxisConfig?.[index] && min.type === minmax_type.FIXED) yAxisConfig[index].min = min.value;
            if (yAxisConfig?.[index] && max.type === minmax_type.FIXED) yAxisConfig[index].max = max.value;
          });
        } else {
          this._yAxisConfig = undefined;
        }
        // Evaluate the `EVAL:` values once. The chart reuses `apex_config.yaxis` on every update.
        if (this._config.apex_config) this._config.apex_config = evalApexConfig(this._config.apex_config, evalHass.hass);
        if (this._config.brush?.apex_config) {
          this._config.brush.apex_config = evalApexConfig(this._config.brush.apex_config, evalHass.hass);
        }
      }
    } catch (e) {
      throw new Error(`/// apexcharts-card version ${pjson.version} /// ${e instanceof Error ? e.message : e}`);
    }
    // Rebuild the chart and reload the data with the new config
    this._reset();
    if (this.isConnected) this._restartInterval();
    // Read the entities of the new config now instead of waiting for the next state change
    if (this._hass) this.hass = this._hass;
  }

  // The names ApexCharts knows the series in the chart by. They come from the entities' friendly names,
  // which may change after the chart is built.
  private _seriesNames(): string[] {
    const series = this._config?.series_in_graph;
    if (!series) return [];
    return uniqueSeriesNames(
      series.map((serie, index) => computeName(index, series, undefined, this._hass?.states[serie.entity])),
    );
  }

  static get styles(): CSSResultGroup {
    return stylesApex;
  }

  protected render(): TemplateResult {
    if (!this._config || !this._hass) return html``;
    if (this._warning || this._config.series.some((_, index) => this._entities[index] === undefined)) {
      return this._renderWarnings();
    }

    const spinnerClass: ClassInfo = {
      'lds-ring': this._config.show?.loading && this._updating ? true : false,
    };
    const wrapperClasses: ClassInfo = {
      wrapper: true,
      'with-header': this._config.header?.show || true,
    };
    const haCardClasses: ClassInfo = {
      section: this._config.section_mode || false,
    };

    const standardHeaderTitle = this._config.header?.standard_format ? this._config.header?.title : undefined;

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
          ${this._config.header?.show && (this._config.header.show_states || !this._config.header.standard_format)
            ? this._renderHeader()
            : html``}
          <div id="graph-wrapper">
            <div id="graph"></div>
            ${this._config.series_in_brush.length ? html`<div id="brush"></div>` : ``}
          </div>
        </div>
        ${this._renderLastUpdated()} ${this._renderVersion()}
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

  private _renderHeader(): TemplateResult {
    const classes: ClassInfo = {
      floating: this._config?.header?.floating || false,
    };
    return html`
      <div id="header" class=${classMap(classes)}>
        ${!this._config?.header?.standard_format && this._config?.header?.title ? this._renderTitle() : html``}
        ${this._config?.header?.show_states ? this._renderStates() : html``}
      </div>
    `;
  }

  private _renderTitle(): TemplateResult {
    const classes =
      this._config?.header?.disable_actions ||
      !this._config?.header?.title_actions ||
      (this._config?.header?.title_actions?.tap_action?.action === 'none' &&
        (!this._config?.header?.title_actions?.hold_action?.action ||
          this._config?.header?.title_actions?.hold_action?.action === 'none') &&
        (!this._config?.header?.title_actions?.double_tap_action?.action ||
          this._config?.header?.title_actions?.double_tap_action?.action === 'none'))
        ? 'disabled'
        : 'actions';

    return html`<div
      id="header__title"
      class="${classes}"
      @action=${(ev) => {
        this._handleTitleAction(ev);
      }}
      .actionHandler=${actionHandler({
        hasDoubleClick:
          this._config?.header?.title_actions?.double_tap_action?.action &&
          this._config?.header?.title_actions.double_tap_action.action !== 'none',
        hasHold:
          this._config?.header?.title_actions?.hold_action?.action &&
          this._config?.header?.title_actions?.hold_action.action !== 'none',
      })}
    >
      <span>${this._config?.header?.title}</span>
      ${classes === 'actions' ? html`<ha-ripple></ha-ripple>` : ''}
    </div>`;
  }

  private _renderStates(): TemplateResult {
    return html`
      <div id="header__states">
        ${this._config?.series.map((serie, index) => {
          const timeline = this._config?.chart_type === 'timeline';
          const text = this._headerText[index];
          if (
            serie.show.in_header &&
            (timeline
              ? serie.show.null_in_header || !!text
              : (serie.show.null_in_header || this._headerState?.[index] !== null) &&
                (serie.show.zero_in_header || this._headerState?.[index] !== 0))
          ) {
            const disabled =
              this._config?.header?.disable_actions ||
              (serie.header_actions?.tap_action?.action === 'none' &&
                (!serie.header_actions?.hold_action?.action || serie.header_actions?.hold_action?.action === 'none') &&
                (!serie.header_actions?.double_tap_action?.action ||
                  serie.header_actions?.double_tap_action?.action === 'none'));
            return html`
              <div
                id="states__state"
                class="${disabled ? 'disabled' : 'actions'}"
                @action=${(ev) => {
                  this._handleAction(ev, serie);
                }}
                .actionHandler=${actionHandler({
                  hasDoubleClick:
                    serie.header_actions?.double_tap_action?.action &&
                    serie.header_actions.double_tap_action.action !== 'none',
                  hasHold:
                    serie.header_actions?.hold_action?.action && serie.header_actions?.hold_action.action !== 'none',
                })}
              >
                ${timeline
                  ? html`<div id="state__value">
                      <span id="state" style="${text && this._config?.header?.colorize_states ? `color: ${text.color};` : ''}"
                        >${text?.label ?? NO_VALUE}</span
                      >
                    </div>`
                  : html`<div id="state__value">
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
                    : ''}
                </div>`}
                ${serie.show.name_in_header
                  ? html`<div id="state__name">${computeName(index, this._config?.series, this._entities)}</div>`
                  : ''}
                ${disabled ? '' : html`<ha-ripple></ha-ripple>`}
              </div>
            `;
          } else {
            return html``;
          }
        })}
      </div>
    `;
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
    const graph = this.shadowRoot?.querySelector('#graph');
    const brush = this.shadowRoot?.querySelector('#brush');
    if (!this._apexChart && graph && this._config) {
      this._loaded = true;
      const layout = getLayoutConfig(this._config, () => this._hass, this._graphs);
      if (this._yAxisConfig && Array.isArray(layout.yaxis)) {
        layout.yaxis = withSeriesNames(layout.yaxis, this._yAxisConfig, this._seriesNames());
      }
      // The brush finds the chart it controls by this id
      const chartId = Math.random().toString(36).substring(7);
      if (this._config.series_in_brush.length && layout.chart) {
        layout.chart.id = chartId;
      }
      const apexChart = new ApexCharts(graph as HTMLElement, layout);
      this._apexChart = apexChart;
      // Hiding or showing a series from the legend changes the automatic range of its y-axis
      apexChart.addEventListener('updated', () => this._onChartUpdated(apexChart));
      const promises: Promise<unknown>[] = [];
      promises.push(this._apexChart.render());
      if (this._config.series_in_brush.length && brush) {
        this._apexBrush = new ApexCharts(brush as HTMLElement, getBrushLayoutConfig(this._config, this._hass, chartId));
        promises.push(this._apexBrush.render());
      }
      await Promise.all(promises);
      this._firstDataLoad();
    }
  }

  // ApexCharts fires `updated` after every redraw, also when a series is hidden or shown from the legend.
  // The y-axes' automatic range only counts the visible series: compute it again when they changed.
  // The update this sends fires `updated` too, with nothing changed this time.
  private _onChartUpdated(chart: ApexCharts) {
    if (chart !== this._apexChart || !this._config || !this._yAxisConfig) return;
    const names = this._seriesNames();
    const hidden = this._chartHiddenSeries(names);
    if (
      hidden.length === this._rangeHiddenSeries.length &&
      hidden.every((index, i) => index === this._rangeHiddenSeries[i])
    ) {
      return;
    }
    const { start, end } = this._getSpanDates();
    const yaxis = this._computeYAxisAutoMinMax(start, end, names, hidden);
    // Not from within ApexCharts' own event: let it finish its redraw first
    setTimeout(() => {
      if (chart === this._apexChart) chart.updateOptions({ yaxis }, false, false).catch(log);
    });
  }

  private async _updateData() {
    // Callers set _updating before calling: it must be cleared on every exit path,
    // otherwise no later update (update_interval, state change) will ever run again.
    if (!this._config || !this._apexChart || !this._graphs) {
      this._updating = false;
      return;
    }
    // If the chart is destroyed or replaced while this update runs, whoever did it has
    // already reset _updating, and a new load may own it now: leave it alone then.
    const chart = this._apexChart;
    // Set on every update, so that a change of the user's time zone setting is picked up.
    this._toChartTime = isUsingServerTimezone(this._hass)
      ? serverTimeToChartTime(this._hass?.config.time_zone)
      : undefined;

    try {
      const { start, end } = this._getSpanDates();
      const now = new Date();
      this._lastUpdated = now;
      const editMode = getLovelace()?.editMode;
      const caching = editMode === true ? false : this._config.cache;
      const promise = this._graphs.map((graph, index) => {
        if (graph) graph.cache = caching;
        return graph?._updateHistory(
          this._seriesOffset[index] ? new Date(start.getTime() + this._seriesOffset[index]) : start,
          this._seriesOffset[index]
            ? new Date(this._seriesOffsetEnd[index] ?? end.getTime() + this._seriesOffset[index])
            : end,
        );
      });
      await Promise.all(promise);
      // The chart was destroyed (card disconnected) while history loaded, and maybe already
      // rebuilt by a reconnect: don't draw this stale data into it.
      if (this._apexChart !== chart) return;
      const graphData: ChartUpdate = { series: [] };
      const brushData: ChartUpdate = { series: [] };
      // Names come from the entities' friendly names, which may have changed since the chart was built.
      const names = this._seriesNames();
      if (this._config.chart_type === 'timeline') {
        graphData.series = this._timelineSeries(start, end, now, names);
        graphData.xaxis = timelineAxisRange(this._chartTime(start.getTime()), this._chartTime(end.getTime()));
        graphData.annotations = this._computeAnnotations(start, end, new Date(this._chartTime(now.getTime())));
      } else if (TIMESERIES_TYPES.includes(this._config.chart_type)) {
        const graphSeries: SeriesUpdate[] = [];
        const brushSeries: SeriesUpdate[] = [];
        this._graphs.forEach((graph, index) => {
          if (!graph) return [];
          const inHeader = this._config?.series[index].show.in_header;
          if (inHeader && inHeader !== 'raw') {
            if (inHeader === 'after_now' || inHeader === 'before_now') {
              // before_now / after_now
              this._headerState[index] = graph.nowValue(
                now.getTime() + (this._seriesOffset[index] ? this._seriesOffset[index] : 0),
                inHeader === 'before_now',
              );
            } else {
              // not raw
              this._headerState[index] = graph.lastState;
            }
          }
          if (!this._config?.series[index].show.in_chart && !this._config?.series[index].show.in_brush) {
            return;
          }
          if (graph.history.length === 0) {
            if (this._config?.series[index].show.in_chart) graphSeries.push({ data: [] });
            if (this._config?.series[index].show.in_brush) brushSeries.push({ data: [] });
            return;
          }
          let data: EntityCachePoints = [];
          const offset = (this._seriesOffset[index] || 0) - (this._seriesTimeDelta[index] || 0);
          if (offset || this._toChartTime) {
            data = offsetData(graph.history, offset, this._toChartTime);
          } else {
            data = [...graph.history];
          }
          if (this._config?.series[index].type !== 'column' && this._config?.series[index].extend_to) {
            const lastPoint = data[data.length - 1];
            if (
              this._config?.series[index].extend_to === 'end' &&
              lastPoint[0] < this._chartTime(end.getTime())
            ) {
              data.push([this._chartTime(end.getTime()), lastPoint[1]]);
            } else if (
              this._config?.series[index].extend_to === 'now' &&
              lastPoint[0] < this._chartTime(now.getTime())
            ) {
              data.push([this._chartTime(now.getTime()), lastPoint[1]]);
            }
          }
          if (this._config?.series[index].type === 'column') {
            const bucket = columnBucketDuration(this._config.series[index]);
            if (bucket) {
              data = padColumnBuckets(
                data,
                bucket,
                this._chartTime(start.getTime()),
                this._findEndOfChart(new Date(this._chartTime(end.getTime())), false, false),
              );
            }
          }
          const groupBy = this._config?.series[index].group_by;
          if (groupBy && groupBy.func !== 'raw' && groupBy.align && groupBy.align !== 'start') {
            const bucket = parseDuration(groupBy.duration, `series[${index}].group_by.duration`);
            data = alignBuckets(data, bucket, groupBy.align);
          }
          const result = this._config?.series[index].invert ? { data: this._invertData(data) } : { data };
          if (this._config?.series[index].show.in_chart) graphSeries.push(result);
          if (this._config?.series[index].show.in_brush) brushSeries.push(result);
          return;
        });
        graphData.series = seriesUpdates(graphSeries, names, this._chartHiddenSeries(names));
        brushData.series = brushSeries;
        graphData.annotations = this._computeAnnotations(start, end, new Date(this._chartTime(now.getTime())));
        if (this._yAxisConfig) {
          graphData.yaxis = this._computeYAxisAutoMinMax(start, end, names);
        }
        if (!this._apexBrush) {
          graphData.xaxis = {
            min: this._chartTime(start.getTime()),
            max: this._findEndOfChart(new Date(this._chartTime(end.getTime())), false),
          };
        }
      } else {
        // No timeline charts
        graphData.series = this._graphs.flatMap((graph, index) => {
          if (!graph) return [];
          let data = 0;
          if (graph.history.length === 0) {
            if (this._config?.series[index].show.in_header !== 'raw') {
              this._headerState[index] = null;
            }
            data = 0;
          } else {
            const lastState = graph.lastState;
            data = lastState || 0;
            if (this._config?.series[index].show.in_header !== 'raw') {
              this._headerState[index] = lastState;
            }
          }
          if (!this._config?.series[index].show.in_chart) {
            return [];
          }
          if (this._config?.chart_type === 'radialBar') {
            return [getPercentFromValue(data, this._config.series[index].min, this._config.series[index].max)];
          } else {
            return [data];
          }
        });
        graphData.labels = names;
      }
      graphData.colors = this._computeChartColors(false);
      if (this._apexBrush) {
        brushData.colors = this._computeChartColors(true);
      }
      if (this._config.experimental?.color_threshold && this._config.series.some((serie) => serie.color_threshold)) {
        graphData.markers = {
          colors: computeColors(
            this._config.series_in_graph.flatMap((serie, index) => {
              if (serie.type === 'column') return [];
              return [this._colors[index]];
            }),
            this,
          ),
        };
        // graphData.fill = { colors: graphData.colors };
        const markerColors = computeColors(this._colors, this);
        graphData.legend = { markers: { fillColors: markerColors } };
        graphData.tooltip = { marker: { fillColors: markerColors } };
        graphData.fill = this._computeThresholdFill(false, graphData.series);
        if (this._apexBrush) brushData.fill = this._computeThresholdFill(true, brushData.series);
        graphData.stroke = this._computeThresholdStroke(false, graphData.colors);
        if (this._apexBrush) brushData.stroke = this._computeThresholdStroke(true, brushData.colors);
      }
      // graphData.tooltip = { marker: { fillColors: ['#ff0000', '#00ff00'] } };
      const chartGlobals = apexState(this._apexChart)?.axes?.w?.globals;
      const brushIsAtEnd =
        this._apexBrush && this._brushInit && chartGlobals?.maxX === apexState(this._apexBrush)?.axes?.w?.globals?.maxX;
      const currentMin = chartGlobals?.minX;
      const currentMax = chartGlobals?.maxX;
      this._headerState = [...this._headerState];
      if (this._apexBrush) {
        const newMin = this._chartTime(start.getTime());
        const newMax = this._findEndOfChart(new Date(this._chartTime(end.getTime())), true);
        brushData.xaxis = {
          min: newMin,
          max: newMax,
        };
        // Keep the selection where the user left it, unless it was at the end of the brush: then follow the end.
        const selectionXAxis =
          brushIsAtEnd || !this._brushInit || currentMin === undefined || currentMax === undefined
            ? {
                min: newMax - (this._brushSelectionSpan ? this._brushSelectionSpan : this._graphSpan / 4),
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
      const chartUpdates: Promise<unknown>[] = [];
      chartUpdates.push(
        this._apexChart?.updateOptions(
          graphData,
          false,
          TIMESERIES_TYPES.includes(this._config.chart_type) || this._config.chart_type === 'timeline' ? false : true,
        ),
      );
      if (this._apexBrush) {
        chartUpdates.push(this._apexBrush.updateOptions(brushData, false, false));
      }
      await Promise.all(chartUpdates);
      if (this._apexChart === chart) await this._redrawThresholdFills(graphData, brushData);
    } catch (err) {
      log(err);
    } finally {
      if (this._apexChart === chart) {
        this._updating = false;
        if (this._evalPending) this._refreshForEval(this._evalPending);
      }
    }
  }

  private _chartTime(ts: number): number {
    return this._toChartTime ? this._toChartTime(ts) : ts;
  }

  private _computeAnnotations(start: Date, end: Date, now: Date) {
    return {
      ...this._computeMinMaxPointsAnnotations(start, end),
      ...this._computeNowAnnotation(now),
    };
  }

  private _computeMinMaxPointsAnnotations(start: Date, end: Date) {
    const sameDay =
      start.getFullYear() === end.getFullYear() &&
      start.getMonth() === end.getMonth() &&
      start.getDate() === end.getDate();
    const minMaxPoints = this._config?.series_in_graph.flatMap((serie, index) => {
      if (serie.show.extremas) {
        const { min, max } = this._graphs?.[serie.index]?.minMaxWithTimestamp(
          this._seriesOffset[serie.index]
            ? new Date(start.getTime() + this._seriesOffset[serie.index]).getTime()
            : start.getTime(),
          this._seriesOffset[serie.index]
            ? new Date(end.getTime() + this._seriesOffset[serie.index]).getTime()
            : end.getTime(),
          -(this._seriesTimeDelta[serie.index] || 0),
        ) || {
          min: [0, null],
          max: [0, null],
        };
        const bgColor = computeColor(this._colors[index], this);
        const txtColor = computeTextColor(bgColor);
        const extremas: ApexCharts.PointAnnotations[] = [];
        if (min[0] && ['min', 'min+time', true, 'time'].includes(serie.show.extremas)) {
          const withTime = serie.show.extremas === 'time' || serie.show.extremas === 'min+time';
          extremas.push(
            ...this._getPointAnnotationStyle(
              min,
              this._seriesOffset[serie.index],
              bgColor,
              txtColor,
              serie,
              index,
              serie.invert,
              sameDay,
              withTime,
            ),
          );
        }
        if (max[0] && ['max', 'max+time', true, 'time'].includes(serie.show.extremas)) {
          const withTime = serie.show.extremas === 'time' || serie.show.extremas === 'max+time';
          extremas.push(
            ...this._getPointAnnotationStyle(
              max,
              this._seriesOffset[serie.index],
              bgColor,
              txtColor,
              serie,
              index,
              serie.invert,
              sameDay,
              withTime,
            ),
          );
        }
        return extremas;
      } else {
        return [];
      }
    });
    return { points: [...(minMaxPoints || []), ...(this._config?.apex_config?.annotations?.points || [])] };
  }

  private _getPointAnnotationStyle(
    value: HistoryPoint,
    offset: number,
    bgColor: string,
    txtColor: string,
    serie: ChartCardSeriesConfig,
    index: number,
    invert = false,
    sameDay: boolean,
    withTime: boolean,
  ): ApexCharts.PointAnnotations[] {
    const points: ApexCharts.PointAnnotations[] = [];
    const multiYAxis =
      this._config?.apex_config?.yaxis &&
      Array.isArray(this._config.apex_config.yaxis) &&
      this._config.apex_config.yaxis.length > 1;
    points.push({
      x: this._chartTime(offset ? value[0] - offset : value[0]),
      y: invert && value[1] ? -value[1] : value[1],
      seriesIndex: index,
      yAxisIndex: multiYAxis ? index : 0,
      marker: {
        strokeColor: bgColor,
        fillColor: 'var(--card-background-color)',
      },
      label: {
        text: myFormatNumber(value[1], this._hass?.locale, serie.float_precision) ?? undefined,
        borderColor: 'var(--card-background-color)',
        borderWidth: 2,
        style: {
          background: bgColor,
          color: txtColor,
        },
      },
    });
    if (withTime) {
      let bgColorTime = new TinyColor(computeColor('var(--card-background-color)', this));
      bgColorTime =
        bgColorTime.isValid && bgColorTime.getLuminance() > 0.5 ? bgColorTime.darken(20) : bgColorTime.lighten(20);
      const txtColorTime = computeTextColor(bgColorTime.toHexString());
      let options: Intl.DateTimeFormatOptions = { timeStyle: 'medium' };
      if (!sameDay) {
        options.dateStyle = 'medium';
      }
      const hours12: Intl.DateTimeFormatOptions = is12Hour(this._config, this._hass)
        ? { hour12: true }
        : { hourCycle: 'h23' };
      options = { ...options, ...hours12 };
      const lang = getLang(this._config, this._hass);
      points.push({
        x: this._chartTime(offset ? value[0] - offset : value[0]),
        y: invert && value[1] ? -value[1] : value[1],
        seriesIndex: index,
        yAxisIndex: multiYAxis ? index : 0,
        marker: {
          size: 0,
        },
        label: {
          text: `${Intl.DateTimeFormat(lang, options).format(this._chartTime(value[0]))}`,
          borderColor: 'var(--card-background-color)',
          offsetY: -22,
          borderWidth: 0,
          style: {
            background: bgColorTime.toHexString(),
            color: txtColorTime,
            fontSize: '8px',
            fontWeight: 200,
          },
        },
      });
    }
    return points;
  }

  private _computeNowAnnotation(now: Date) {
    if (this._config?.now?.show) {
      const color = computeColor(this._config.now.color || 'var(--primary-color)', this);
      const textColor = computeTextColor(color);
      return {
        xaxis: [
          {
            x: now.getTime(),
            strokeDashArray: 3,
            label: {
              text: this._config.now.label,
              borderColor: color,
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
        const minMax = series.map(({ index: id }) => {
          const lMinMax = this._graphs?.[id]?.minMaxWithTimestampForYAxis(
            this._seriesOffset[id] ? new Date(start.getTime() + this._seriesOffset[id]).getTime() : start.getTime(),
            this._seriesOffset[id] ? new Date(end.getTime() + this._seriesOffset[id]).getTime() : end.getTime(),
          );
          if (!lMinMax) return undefined;
          if (this._config?.series[id].invert) {
            const cmin = lMinMax.min[1];
            const cmax = lMinMax.max[1];
            if (cmin !== null) {
              lMinMax.max[1] = -cmin;
            }
            if (cmax !== null) {
              lMinMax.min[1] = -cmax;
            }
          }
          return lMinMax;
        });
        let min: number | null = null;
        let max: number | null = null;
        minMax?.forEach((elt) => {
          if (!elt) return;
          if (min === undefined || min === null) {
            min = elt.min[1];
          } else if (elt.min[1] !== null && min > elt.min[1]) {
            min = elt.min[1];
          }
          if (max === undefined || max === null) {
            max = elt.max[1];
          } else if (elt.max[1] !== null && max < elt.max[1]) {
            max = elt.max[1];
          }
        });
        if (this._config?.stacked) {
          // Stacked series are drawn on top of each other: make room for the whole stack
          const stacked = stackedMinMax(
            series.flatMap((serie) => {
              const history = this._graphs?.[serie.index]?.history;
              if (!history) return [];
              return stackedPoints(
                serie,
                history,
                start.getTime(),
                end.getTime(),
                this._seriesOffset[serie.index],
                this._seriesTimeDelta[serie.index],
              );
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
    const defaultColors: (string | (({ value }) => string))[] = computeColors(
      brush ? this._brushColors : this._colors,
      this,
    );
    const series = brush ? this._config?.series_in_brush : this._config?.series_in_graph;
    series?.forEach((serie, index) => {
      if (
        this._config?.experimental?.color_threshold &&
        usesStepColors(this._config.chart_type, serie.type) &&
        serie.color_threshold &&
        serie.color_threshold.length > 0
      ) {
        const colors = brush ? this._brushColors : this._colors;
        const thresholds = serie.color_threshold;
        defaultColors[index] = ({ value }, sortedL = thresholds, defColor = colors[index]) => {
          return thresholdStepColor(sortedL, value, defColor, this);
        };
      }
    });
    return defaultColors.slice(0, series?.length);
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
    if (!this._config?.experimental?.color_threshold || !this._config.series.some((serie) => serie.color_threshold))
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
    const w = apexState(chart)?.w;
    const globals = w?.globals;
    const maxYArr = globals?.maxYArr;
    if (!globals?.minYArr || !maxYArr) return undefined;
    return globals.minYArr.map((min, index) => ({
      min,
      max: maxYArr[index],
      reversed: !!w?.config?.yaxis?.[globals.seriesYAxisReverseMap?.[index] ?? 0]?.reversed,
    }));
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
      const offset = (this._seriesOffset[index] || 0) - (this._seriesTimeDelta[index] || 0);
      const states = offsetData(graph.states, offset, this._toChartTime);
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
          formatEntityState?: (stateObj: HassEntity, state?: string) => string;
          formatEntityAttributeValue?: (stateObj: HassEntity, attribute: string, value?: unknown) => string;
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
    let color = '';
    if (this._config?.header?.colorize_states) {
      if (
        this._config.experimental?.color_threshold &&
        serie.show.header_color_threshold &&
        serie.color_threshold &&
        serie.color_threshold.length > 0 &&
        value !== null
      ) {
        color = headerThresholdColor(serie, value, this._headerColors[serie.index], this) || '';
      } else {
        // The color is used as-is here: when it is a CSS variable, the browser
        // resolves it itself, and computeColor() now reads those variables from
        // this very element, so the chart and the header always match.
        return this._headerColors && this._headerColors.length > 0 ? `color: ${this._headerColors[serie.index]};` : '';
      }
    }
    return color ? `color: ${color};` : '';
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
    const onlyGroupBy = series.length > 0 && series.every((serie) => serie.group_by.func !== 'raw');
    // `end` is in chart time, which the browser's time zone shows: calendar durations are counted there.
    return groupedChartEnd(
      end.getTime(),
      onlyGroupBy
        ? series.map((serie) => ({
            duration: parseDuration(serie.group_by.duration, 'group_by.duration'),
            align: aligned ? serie.group_by.align : undefined,
          }))
        : undefined,
    );
  }

  private _invertData(data: EntityCachePoints): EntityCachePoints {
    return data.map((item) => {
      if (item[1] === null) return item;
      return [item[0], -item[1]];
    });
  }

  private _chartHiddenSeries(names: string[]): number[] {
    const chart = this._apexChart;
    return chart ? hiddenSeries(names, (name) => chart.isSeriesHidden(name)) : [];
  }

  /**
   * The time range the chart shows now. Also sets how far each series `offset` moves it (_seriesOffset) and
   * where that series stops (_seriesOffsetEnd): a calendar offset (`-1month`) moves it by the length of the
   * months before its start, and stops at the end of that month.
   */
  private _getSpanDates(): { start: Date; end: Date } {
    const timezone = isUsingServerTimezone(this._hass) ? this._hass?.config.time_zone : undefined;
    const { start, end } = spanDates(Date.now(), this._graphSpanDuration, this._config?.span, this._offset, timezone);
    this._seriesOffsetDuration.forEach((offset, index) => {
      if (!offset) return;
      const window = offsetWindow(start.getTime(), end.getTime(), offset, timezone);
      this._seriesOffset[index] = window.shift;
      this._seriesOffsetEnd[index] = window.end;
    });
    return { start, end };
  }

  private _handleAction(ev: CustomEvent<ActionHandlerDetail | undefined>, serieConfig: ChartCardSeriesConfig) {
    const hass = this._hass;
    if (ev.detail?.action && hass) {
      const configDup: ActionsConfig = serieConfig.header_actions
        ? JSON.parse(JSON.stringify(serieConfig.header_actions))
        : {};

      switch (ev.detail.action) {
        case 'tap':
        case 'hold':
        case 'double_tap':
          configDup.entity = actionEntity(configDup[`${ev.detail.action}_action`]) || serieConfig.entity;
          handleAction(this, hass, configDup, ev.detail.action);
          break;
        default:
          break;
      }
    }
    return;
  }

  private _handleTitleAction(ev: CustomEvent<ActionHandlerDetail | undefined>) {
    const hass = this._hass;
    if (ev.detail?.action && hass) {
      const configDup: ActionsConfig = this._config?.header?.title_actions
        ? JSON.parse(JSON.stringify(this._config?.header?.title_actions))
        : {};

      switch (ev.detail.action) {
        case 'tap':
        case 'hold':
        case 'double_tap':
          configDup.entity = actionEntity(configDup[`${ev.detail.action}_action`]);
          handleAction(this, hass, configDup, ev.detail.action);
          break;
        default:
          break;
      }
    }
    return;
  }


  public getCardSize(): number {
    return 3;
  }

  public getGridOptions() {
    if (!this._config?.section_mode) {
      return {};
    }
    return {
      rows: 6,
      columns: 12,
      min_rows: 2,
      min_columns: 6,
    };
  }

  static getStubConfig(hass: HomeAssistant, entities: string[], entitiesFallback: string[]) {
    const entityFilter = (stateObj: HassEntity): boolean => {
      return !isNaN(Number(stateObj.state));
    };
    const _arrayFilter = <T>(array: T[], conditions: Array<(value: T) => boolean>, maxSize: number): T[] => {
      if (!maxSize || maxSize > array.length) {
        maxSize = array.length;
      }

      const filteredArray: T[] = [];

      for (let i = 0; i < array.length && filteredArray.length < maxSize; i++) {
        let meetsConditions = true;

        for (const condition of conditions) {
          if (!condition(array[i])) {
            meetsConditions = false;
            break;
          }
        }

        if (meetsConditions) {
          filteredArray.push(array[i]);
        }
      }

      return filteredArray;
    };
    const _findEntities = (
      hass: HomeAssistant,
      maxEntities: number,
      entities: string[],
      entitiesFallback: string[],
      includeDomains?: string[],
      entityFilter?: (stateObj: HassEntity) => boolean,
    ) => {
      const conditions: Array<(value: string) => boolean> = [];

      if (includeDomains?.length) {
        conditions.push((eid) => includeDomains.includes(eid.split('.')[0]));
      }

      if (entityFilter) {
        conditions.push((eid) => hass.states[eid] && entityFilter(hass.states[eid]));
      }

      const entityIds = _arrayFilter(entities, conditions, maxEntities);

      if (entityIds.length < maxEntities && entitiesFallback.length) {
        const fallbackEntityIds = _findEntities(
          hass,
          maxEntities - entityIds.length,
          entitiesFallback,
          [],
          includeDomains,
          entityFilter,
        );

        entityIds.push(...fallbackEntityIds);
      }

      return entityIds;
    };
    const includeDomains = ['sensor'];
    const maxEntities = 2;

    const foundEntities = _findEntities(hass, maxEntities, entities, entitiesFallback, includeDomains, entityFilter);
    const conf = {
      header: { show: true, title: 'ApexCharts-Card', show_states: true, colorize_states: true },
      series: [] as ChartCardSeriesExternalConfig[],
    };
    if (foundEntities[0]) {
      conf.series[0] = {
        entity: foundEntities[0],
        data_generator: `// REMOVE ME
const now = new Date();
const data = [];
for(let i = 0; i <= 24; i++) {
  data.push([now.getTime() - i * 1000 * 60 * 60, Math.floor((Math.random() * 10) + 1)])
}
return data.reverse();
`,
      };
    }
    if (foundEntities[1]) {
      conf.series[1] = {
        entity: foundEntities[1],
        type: 'column',
        data_generator: `// REMOVE ME
const now = new Date();
const data = [];
for(let i = 0; i <= 24; i++) {
  data.push([now.getTime() - i * 1000 * 60 * 60, Math.floor((Math.random() * 10) + 1)])
}
return data.reverse();
`,
      };
    }
    return conf;
  }
}

// Configure the preview in the Lovelace card picker
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'apexcharts-card',
  name: 'ApexCharts Card',
  preview: true,
  description: 'A graph card based on ApexCharts',
});
