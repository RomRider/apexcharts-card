// The options of the card that a `range_selector` preset can change too
export interface ChartCardOptionsExternalConfig {
  color_list?: string[];
  locale?: string;
  hours_12?: boolean;
  chart_type?: ChartCardChartType;
  update_interval?: string;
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
    version?: boolean;
  };
  cache?: boolean;
  stacked?: boolean;
  layout?: string;
  apex_config?: unknown;
  header?: ChartCardHeaderExternalConfig;
  brush?: ChartCardBrushExtConfig;
  yaxis?: ChartCardYAxisExternal[];
}

export interface ChartCardExternalConfig extends ChartCardOptionsExternalConfig {
  type: 'custom:apexcharts-card';
  config_templates?: string[] | string;
  section_mode?: boolean;
  experimental?: {
    color_threshold?: boolean;
    disable_config_validation?: boolean;
    hidden_by_default?: boolean;
    brush?: boolean;
  };
  series: ChartCardSeriesExternalConfig[];
  range_selector?: ChartCardRangeSelectorExtConfig;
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

// Buttons or a dropdown that switch the chart between presets, and arrows that move it back and forth in time
export interface ChartCardRangeSelectorExtConfig {
  type?: 'buttons' | 'dropdown';
  position?: 'top' | 'header' | 'bottom';
  align?: 'start' | 'center' | 'end';
  // The name of the preset the card shows first
  default?: string;
  // The built-in presets set the bucket size of the series that group their data
  adapt_period?: boolean;
  navigation?: boolean | ChartCardRangeNavigationExtConfig;
  // A string is a built-in preset
  presets: (string | ChartCardRangePresetExtConfig)[];
}

export interface ChartCardRangeNavigationExtConfig {
  step?: string;
  show_range?: boolean;
  // How many steps the arrows can go past now, into the future
  max?: number;
}

export interface ChartCardRangePresetExtConfig {
  name: string;
  label?: string;
  icon?: string;
  range_label?: string;
  config?: ChartCardRangePresetConfig;
}

export interface ChartCardRangePresetConfig extends ChartCardOptionsExternalConfig {
  // Changes to the card's series, each picked by `index` or by `entity` (and `attribute`)
  series?: ChartCardRangePresetSeriesConfig[];
}

export interface ChartCardRangePresetSeriesConfig extends ChartCardAllSeriesExternalConfig {
  index?: number;
}

export type ChartCardChartType = 'line' | 'scatter' | 'pie' | 'donut' | 'radialBar' | 'timeline';

export interface ChartCardBrushExtConfig {
  selection_span?: string;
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
  type?: 'line' | 'column' | 'area' | 'rangeArea' | 'candlestick';
  stack_group?: string;
  color?: string;
  opacity?: number;
  curve?: 'smooth' | 'straight' | 'stepline' | 'monotoneCubic';
  stroke_width?: number;
  stroke_dash?: number | number[];
  extend_to?: false | 'end' | 'now';
  unit?: string;
  invert?: boolean;
  data_generator?: string;
  statistics?: ChartCardStatisticsConfig;
  float_precision?: number;
  min?: number;
  max?: number;
  offset?: string;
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
  transform?: string;
  color_threshold?: ChartCardColorThreshold[];
  state_map?: ChartCardStateMap;
  yaxis_id?: string;
  header_actions?: ActionsConfig;
  range?: {
    low?: ChartCardRangeEdgeConfig;
    high?: ChartCardRangeEdgeConfig;
  };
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

export interface ChartCardSeriesShowConfigExt {
  as_duration?: ChartCardPrettyTime;
  in_legend?: boolean;
  legend_value?: boolean | 'raw' | 'before_now' | 'after_now';
  in_header?: boolean | 'raw' | 'before_now' | 'after_now';
  unit?: boolean | 'before_value';
  name_in_header?: boolean;
  null_in_header?: boolean;
  zero_in_header?: boolean;
  header_color_threshold?: boolean;
  in_chart?: boolean;
  datalabels?: boolean | 'total' | 'percent';
  hidden_by_default?: boolean;
  extremas?: boolean | 'time' | 'min' | 'max' | 'min+time' | 'max+time';
  in_brush?: boolean;
  offset_in_name?: boolean;
}

export interface ChartCardSeriesExternalConfig extends ChartCardAllSeriesExternalConfig {
  // Optional only for a rangeArea series whose range has both edges' entities (see rangeAreaConfigError)
  entity?: string;
}

export type ChartCardPrettyTime = 'millisecond' | 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';

export type GroupByFill = 'null' | 'last' | 'zero';

export type GroupByAlign = 'start' | 'middle' | 'end';

export type GroupByFunc = 'raw' | 'avg' | 'min' | 'max' | 'last' | 'first' | 'sum' | 'median' | 'delta' | 'diff' | 'increase' | 'time_avg';

export interface ChartCardHeaderExternalConfig {
  show?: boolean;
  floating?: boolean;
  title?: string;
  show_states?: boolean;
  colorize_states?: boolean;
  standard_format?: boolean;
  disable_actions?: boolean;
  title_actions?: ActionsConfig;
}

export interface ChartCardStateMapEntry {
  color?: string;
  label?: string;
}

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

export interface ToggleMenuActionConfig extends BaseActionConfig {
  action: 'toggle-menu';
  haptic?: HapticType;
}
export interface ToggleActionConfig extends BaseActionConfig {
  action: 'toggle';
  haptic?: HapticType;
}
export interface CallServiceActionConfig extends BaseActionConfig {
  action: 'call-service';
  service: string;
  service_data?: unknown;
  haptic?: HapticType;
}
export interface NavigateActionConfig extends BaseActionConfig {
  action: 'navigate';
  navigation_path: string;
  haptic?: HapticType;
}
export interface UrlActionConfig extends BaseActionConfig {
  action: 'url';
  url_path: string;
  haptic?: HapticType;
}
export interface MoreInfoActionConfig extends BaseActionConfig {
  action: 'more-info';
  entity?: string;
  haptic?: HapticType;
}
export interface NoActionConfig extends BaseActionConfig {
  action: 'none';
  haptic?: HapticType;
}
export interface CustomActionConfig extends BaseActionConfig {
  action: 'fire-dom-event';
  haptic?: HapticType;
  browser_mod?: unknown;
}
export interface BaseActionConfig {
  confirmation?: ConfirmationRestrictionConfig;
}

export interface ConfirmationRestrictionConfig {
  text?: string;
  exemptions?: RestrictionConfig[];
}

export interface RestrictionConfig {
  user: string;
}

export declare type HapticType = 'success' | 'warning' | 'failure' | 'light' | 'medium' | 'heavy' | 'selection';
export declare type ActionConfig =
  | ToggleActionConfig
  | CallServiceActionConfig
  | NavigateActionConfig
  | UrlActionConfig
  | MoreInfoActionConfig
  | NoActionConfig
  | CustomActionConfig
  | ToggleMenuActionConfig;
