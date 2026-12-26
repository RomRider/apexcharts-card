// The options of the card that a `range_selector` preset can change too
export interface ChartCardOptionsExternalConfig {
  color_list?: string[];
  // Picks black or white for the labels drawn on a color as Home Assistant's history graph does
  ha_label_contrast?: boolean;
  locale?: string;
  hours_12?: boolean;
  chart_type?: ChartCardChartType;
  // chart_type: bar: horizontal bars
  horizontal?: boolean;
  // Category charts: their slots in this order, kept when empty; the other labels follow in order of appearance
  categories?: string[];
  update_interval?: string;
  // Does nothing any more, accepted for the configs that have it
  update_delay?: string;
  all_series_config?: ChartCardAllSeriesExternalConfig;
  graph_span?: string;
  span?: ChartCardSpanExtConfig;
  now?: {
    show?: boolean;
    color?: string;
    label?: string;
  };
  show?: {
    loading?: boolean;
    last_updated?: boolean;
    // false: no background, border nor shadow, eg. to sit on a picture or in a custom layout
    background?: boolean;
    version?: boolean;
  };
  cache?: boolean;
  stacked?: boolean;
  layout?: string;
  modern_tooltip?: ChartCardModernTooltipExtConfig;
  apex_config?: unknown;
  header?: ChartCardHeaderExternalConfig;
  brush?: ChartCardBrushExtConfig;
  zoom?: boolean;
  downsample?: boolean | ChartCardDownsampleExtConfig;
  yaxis?: ChartCardYAxisExternal[];
}

export interface ChartCardDownsampleExtConfig {
  threshold?: number;
  points?: number;
}

export interface ChartCardExternalConfig extends ChartCardOptionsExternalConfig {
  type: 'custom:apexcharts-card';
  config_templates?: string[] | string;
  // Values for the code (`[[[ ]]]`) to read as `variables.name`; a value can be code itself
  variables?: { [name: string]: unknown };
  section_mode?: boolean;
  experimental?: {
    // No longer needed since 3.0.0, still accepted so older configs stay valid
    color_threshold?: boolean;
    disable_config_validation?: boolean;
    hidden_by_default?: boolean;
    brush?: boolean;
  };
  series: ChartCardSeriesExternalConfig[];
  range_selector?: ChartCardRangeSelectorExtConfig;
  sync?: ChartCardSyncExtConfig;
  // Names the chart for the buttons of other cards that hide or show its series. Charts can share it
  chart_id?: string;
  // Follows the period of Home Assistant's energy date picker
  energy_date_selection?: boolean | { collection_key?: string; today?: 'period' | 'graph_span' };
  // Support to define style (card-mod/card-mod-v3.0 or picture-entity)
  style?: unknown;
  card_mod?: unknown;
  view_layout?: unknown;
  visibility?: unknown;
  grid_options?: unknown;
  // Keys added to the card's config by Home Assistant or by other integrations/cards, which the
  // card doesn't use but must not reject
  disabled?: boolean;
  uix?: unknown;
  // Linked Lovelace (https://github.com/daredoes/linked-lovelace-ui)
  ll_template?: string;
  ll_context?: unknown;
  ll_key?: string;
  ll_priority?: number;
  index?: number;
  view_index?: number;
}

// Cards of the same `group` show the time hovered on one of them, and share their range_selector preset, its arrows,
// and zoom/pan
export interface ChartCardSyncExtConfig {
  group: string;
  // false: the other cards show only the crosshair and the highlighted points, without their tooltip
  tooltip?: boolean;
  // Takes the range_selector preset, arrows and zoom of the other cards, without giving its own
  follow?: boolean;
}

// The tooltip with every series at the time under the mouse
export interface ChartCardModernTooltipExtConfig {
  // Unset: on in charts over time, unless apex_config sets the tooltip's `custom` or `x.format`
  enabled?: boolean;
  // The time in its title: a moment format, or code: a function of the time and hass
  time_format?: string;
  // Code: a function of the series at that time (see TooltipContext) giving the tooltip's HTML
  custom?: string;
}

// Buttons or a dropdown that switch the chart between presets, and arrows that move it back and forth in time
export interface ChartCardRangeSelectorExtConfig {
  type?: 'buttons' | 'dropdown';
  // Where each piece goes: a place, then a side of it, then the pieces in their order
  layout?: ChartCardRangeLayoutExtConfig;
  // Deprecated: layout
  position?: 'top' | 'header' | 'bottom';
  // Deprecated: layout
  align?: 'start' | 'center' | 'end';
  // The name of the preset the card shows first
  default?: string;
  // The built-in presets set the bucket size of the series that group their data
  adapt_period?: boolean;
  navigation?: boolean | ChartCardRangeNavigationExtConfig;
  // A control to compare the series with their previous periods, several at once: true for the previous one, a number
  // N for each of the N previous ones, or a list of choices (a number N for the Nth previous period, an offset like -1y)
  compare?: boolean | number | (number | string)[] | ChartCardRangeCompareExtConfig;
  // A string is a built-in preset
  presets: (string | ChartCardRangePresetExtConfig)[];
}

export interface ChartCardRangeCompareExtConfig {
  // The periods that can be ticked: a number N for the Nth previous period, or an offset like -1y. Default: the previous period
  choices?: (number | string)[];
  // The choices the card starts with ticked: one, or a list. 0 or none: nothing compared
  default?: number | string | (number | string)[];
}

export interface ChartCardRangeNavigationExtConfig {
  show_range?: boolean;
  // Deprecated: layout. The side of the presets the arrows are on
  position?: 'start' | 'end';
}

export type ChartCardRangePiece = 'navigation' | 'presets' | 'compare';

// title: beside the header title. header: with the header states. top / bottom: above / under the chart
export interface ChartCardRangeLayoutExtConfig {
  title?: ChartCardRangeZonesExtConfig;
  header?: ChartCardRangeZonesExtConfig;
  top?: ChartCardRangeZonesExtConfig;
  bottom?: ChartCardRangeZonesExtConfig;
}

export interface ChartCardRangeZonesExtConfig {
  start?: ChartCardRangePiece[];
  center?: ChartCardRangePiece[];
  end?: ChartCardRangePiece[];
}

export interface ChartCardRangePresetExtConfig {
  name: string;
  label?: string;
  icon?: string;
  range_label?: string;
  // How far the arrows move this preset
  step?: string;
  // Code: (start, end, hass) => true for a window the arrows pass over
  skip?: string;
  // How many steps the arrows can go past now, into the future
  max?: number;
  config?: ChartCardRangePresetConfig;
  // The `calendar` preset only: the sampling choice in its pop-up, and the presets listed there (false: none)
  sampling?: boolean;
  ranges?: false | (string | ChartCardRangePresetExtConfig)[];
}

export interface ChartCardRangePresetConfig extends ChartCardOptionsExternalConfig {
  // Changes to the card's series, each picked by `id`, by `entity` (and `attribute`) or by `index`
  series?: ChartCardRangePresetSeriesConfig[];
}

export interface ChartCardRangePresetSeriesConfig extends ChartCardAllSeriesExternalConfig {
  id?: string;
  index?: number;
}

export type ChartCardChartType =
  | 'line'
  | 'scatter'
  | 'pie'
  | 'donut'
  | 'radialBar'
  | 'timeline'
  | 'bar'
  | 'radar'
  | 'polarArea'
  | 'treemap'
  | 'heatmap'
  | 'xy'
  | 'funnel';

export interface ChartCardBrushExtConfig {
  selection_span?: string;
  selection_position?: 'start' | 'end' | 'before_now' | 'around_now' | 'after_now';
  apex_config?: unknown;
}

export interface ChartCardSpanExtConfig {
  start?: ChartCardStartEnd;
  end?: ChartCardStartEnd;
  offset?: string;
}

export type ChartCardStartEnd = 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year' | 'isoWeek';

export type StatisticsPeriod = '5minute' | 'hour' | 'day' | 'week' | 'month';

// A part of a name, as in the Home Assistant card editor: the entity, device, area or floor name, or a text
export type EntityNameItem =
  | { type: 'entity' | 'device' | 'parent_device' | 'area' | 'floor' }
  | { type: 'text'; text: string };

export type EntityName = string | EntityNameItem | EntityNameItem[];

export interface ChartCardAllSeriesExternalConfig {
  entity?: string;
  attribute?: string;
  name?: EntityName;
  // scatter: in a chart_type: bar or xy only
  type?: 'line' | 'column' | 'area' | 'rangeArea' | 'candlestick' | 'scatter';
  stack_group?: string;
  z_index?: number;
  color?: string;
  opacity?: number;
  fade?: boolean;
  curve?: 'smooth' | 'straight' | 'stepline' | 'monotoneCubic';
  stroke_width?: number;
  stroke_dash?: number | number[];
  extend_to?: false | 'end' | 'now';
  unit?: string;
  invert?: boolean;
  data_generator?: string;
  data_action?: ChartCardDataActionConfig;
  statistics?: ChartCardStatisticsConfig;
  float_precision?: number;
  min?: number;
  max?: number;
  offset?: string;
  // The series drawn again over the previous period, that many previous periods, or the periods at these offsets
  // (-1y, -1span)
  compare?: boolean | number | string | string[];
  // How the compared periods are drawn, whatever compares them: `compare`, the range_selector or the energy date picker
  compare_styles?: ChartCardCompareStyle[];
  time_delta?: string;
  fill_raw?: GroupByFill;
  show?: ChartCardSeriesShowConfigExt;
  group_by?: {
    duration?: string;
    func?: GroupByFunc;
    fill?: GroupByFill;
    start_with_last?: boolean;
    align?: GroupByAlign;
  };
  // Category charts: folds the period on a day, a week, a month or a year, a slot per bucket of group_by.duration
  // The lengths written out: the config's check names them in its error
  cycle?: 'day' | 'week' | 'month' | 'year' | ChartCardCycleConfig;
  // Heatmaps: a row for each day, week, month or year of the period, or for each day of the week, its weeks averaged
  rows?: 'weekday' | 'day' | 'week' | 'month' | 'year';
  // xy charts: what the points are drawn against, an entity or its options, and a line through them
  x?: string | ChartCardXConfig;
  trend?: boolean;
  transform?: string;
  color_threshold?: ChartCardColorThreshold[];
  state_map?: ChartCardStateMap;
  yaxis_id?: string;
  header_actions?: ActionsConfig;
  // An edge is an entity, or the id of another series: the band follows its line
  range?: {
    low?: ChartCardRangeEdgeConfig | string;
    high?: ChartCardRangeEdgeConfig | string;
  };
}

export interface ChartCardCompareStyle {
  // The period it is for, like those of `compare` (-1y, -1span). Any period by default: the first style that fits is used
  offset?: string;
  // In place of what the card picks for the period
  color?: string;
  opacity?: number;
  stroke_width?: number;
  stroke_dash?: number | number[];
}

export interface ChartCardXConfig {
  // The series' own by default, with another attribute
  entity?: string;
  attribute?: string;
  // Of its values over the time of a point
  func?: 'avg' | 'min' | 'max' | 'last' | 'first' | 'sum' | 'median' | 'delta' | 'diff' | 'increase' | 'time_avg';
  statistics?: ChartCardStatisticsConfig;
  transform?: string;
  name?: string;
  unit?: string;
  float_precision?: number;
}

export type CycleLength = 'day' | 'week' | 'month' | 'year';

export interface ChartCardCycleConfig {
  length: CycleLength;
  // Of the values of each slot
  func?: 'avg' | 'median' | 'min' | 'max' | 'sum' | 'last';
  // Only the last ones, counted back from the end of the chart
  periods?: number;
  // Whether the slot not over yet counts: by default, not for avg, median and min
  include_current?: boolean;
}

// A Home Assistant action that returns data, for the data_generator. Home Assistant checks the target and the data
export interface ChartCardDataActionConfig {
  action: string;
  target?: unknown;
  data?: unknown;
}

// An edge of the band of a rangeArea series
export interface ChartCardRangeEdgeConfig {
  entity?: string;
  attribute?: string;
  statistics?: ChartCardStatisticsConfig;
  // Over the series' group_by; align follows the series, which places the whole band
  group_by?: {
    duration?: string;
    func?: GroupByFunc;
    fill?: GroupByFill;
    start_with_last?: boolean;
  };
}

export interface ChartCardStatisticsConfig {
  type?: 'mean' | 'max' | 'min' | 'sum' | 'state' | 'change';
  period?: StatisticsPeriod;
  align?: 'start' | 'end' | 'middle';
}

export interface ActionsConfig {
  tap_action?: ActionConfig;
  hold_action?: ActionConfig;
  double_tap_action?: ActionConfig;
  entity?: string;
}

// What `show.header_stats` and `show.chart_stats` can show: min, max, avg, time_avg, median, first, last, sum, diff,
// diff_pct, range or a percentile `p<N>` (N from 0 to 100), checked by statsConfigError (the type checker can't spell `p<N>`)
export type HeaderStat = string;

// What the header shows against a compared period (series `compare`): the change in percent or in the series' unit,
// or the compared value
export type HeaderCompare = 'diff_pct' | 'diff' | 'last';
// What a compared row of the tooltip shows beside the compared value: the change in percent or in the series' unit
export type TooltipCompare = 'diff_pct' | 'diff';

export interface ChartCardSeriesShowConfigExt {
  as_duration?: ChartCardPrettyTime;
  in_legend?: boolean;
  in_tooltip?: boolean;
  legend_value?: boolean | 'raw' | 'before_now' | 'after_now';
  in_header?: boolean | 'raw' | 'before_now' | 'after_now';
  unit?: boolean | 'before_value';
  name_in_header?: boolean;
  highlight_on_hover?: boolean;
  null_in_header?: boolean;
  zero_in_header?: boolean;
  header_stats?: HeaderStat[];
  chart_stats?: HeaderStat[];
  header_color_threshold?: boolean;
  header_stats_color?: boolean | 'inverted';
  // Beside the value of a compared series: diff_pct (the default), diff or last against its first compared period
  header_compare?: boolean | HeaderCompare;
  // Beside the value of each compared row of the tooltip: diff_pct (the default) or diff
  tooltip_compare?: boolean | TooltipCompare;
  in_chart?: boolean;
  datalabels?: boolean | 'total' | 'percent';
  // false: no points on a radar or a bar chart's scatter
  points?: boolean;
  hidden_by_default?: boolean;
  extremas?: boolean | 'time' | 'min' | 'max' | 'min+time' | 'max+time';
  in_brush?: boolean;
  offset_in_name?: boolean;
}

export interface ChartCardSeriesExternalConfig extends ChartCardAllSeriesExternalConfig {
  // Optional only for a rangeArea series whose range has both edges' entities (see rangeAreaConfigError)
  entity?: string;
  // Names the series for range_selector presets and buttons, unique in the card
  id?: string;
  // Category charts: the series' slots, one entry each, with the series' options
  entities?: ChartCardEntryExternalConfig[];
}

// A slot of a series in a category chart: its data options override the series'. Drawing options stay on the series
export interface ChartCardEntryExternalConfig {
  entity?: string;
  // The slot's label: the entity's name by default
  name?: EntityName;
  attribute?: string;
  statistics?: ChartCardStatisticsConfig;
  group_by?: {
    duration?: string;
    func?: GroupByFunc;
    fill?: GroupByFill;
    start_with_last?: boolean;
    align?: GroupByAlign;
  };
  transform?: string;
  offset?: string;
  invert?: boolean;
  state_map?: ChartCardStateMap;
  fill_raw?: GroupByFill;
  data_generator?: string;
  data_action?: ChartCardDataActionConfig;
  show?: {
    in_header?: boolean | 'raw';
  };
}

export type ChartCardPrettyTime = 'millisecond' | 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';

export type GroupByFill = 'null' | 'last' | 'zero';

export type GroupByAlign = 'start' | 'middle' | 'end';

export type GroupByFunc = 'raw' | 'avg' | 'min' | 'max' | 'last' | 'first' | 'sum' | 'median' | 'delta' | 'diff' | 'increase' | 'time_avg';

export interface ChartCardHeaderExternalConfig {
  show?: boolean;
  floating?: boolean;
  title?: string;
  icon?: string;
  show_states?: boolean;
  colorize_states?: boolean;
  show_dots?: boolean;
  standard_format?: boolean;
  disable_actions?: boolean;
  states_align?: 'start' | 'center' | 'end' | 'spread' | 'axis';
  position?: 'top' | 'bottom' | 'left' | 'right';
  size?: 'small' | 'medium' | 'large';
  mode?: 'stacked' | 'compact' | 'table';
  title_actions?: ActionsConfig;
}

export interface ChartCardStateMapEntry {
  color?: string;
  label?: string;
  // The number a line, area or column series draws for the state (#1386)
  value?: number;
}

// By state. A number gives its name to that number: `1: { label: Heating }`
export interface ChartCardStateMap {
  [state: string]: ChartCardStateMapEntry;
}

export interface ChartCardColorThreshold {
  value: number | string;
  color?: string;
  opacity?: number;
}

export interface ChartCardYAxisExternal {
  id?: string;
  show?: boolean;
  opposite?: boolean;
  min?: 'auto' | number | string;
  max?: 'auto' | number | string;
  align_to?: number;
  decimals?: number;
  apex_config?: unknown;
}

// Home Assistant checks and performs the actions: any of its actions works, with all its options
export interface ActionConfig {
  action: string;
  [option: string]: unknown;
}
