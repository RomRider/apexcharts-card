import { ApexOptions } from 'apexcharts';
import type { ColorThreshold } from '../series/color-threshold';
import type { Cycle } from '../data/cycle';
import {
  ChartCardBrushExtConfig,
  ChartCardCompareStyle,
  ChartCardExternalConfig,
  ChartCardSeriesExternalConfig,
  ChartCardSeriesShowConfigExt,
  ChartCardYAxisExternal,
  GroupByFill,
  GroupByAlign,
  GroupByFunc,
} from './types-config';

export interface ChartCardConfig extends ChartCardExternalConfig {
  series: ChartCardSeriesConfig[];
  series_in_graph: ChartCardSeriesConfig[];
  series_in_brush: ChartCardSeriesConfig[];
  graph_span: string;
  cache: boolean;
  apex_config?: ApexOptions;
  brush?: ChartCardBrushExtConfig & { apex_config?: ApexOptions };
  yaxis?: ChartCardYAxis[];
}

export interface ChartCardSeriesConfig extends ChartCardSeriesExternalConfig {
  // Set by the card: the low edge's entity for a rangeArea series configured without one (see band_only)
  entity: string;
  // A rangeArea series without an entity: it has no value of its own, only its band
  band_only?: boolean;
  // A copy `compare` draws over a previous period: the index of its series
  compare_of?: number;
  // Its style among its series' `compare_styles`
  compare_style?: ChartCardCompareStyle;
  // xy charts: the series whose x this one is, or whose trend line (see xySeries), and how long a point is (see Cycle.slot)
  x_of?: number;
  trend_of?: number;
  // The x of the pairs of a data_generator: only their name and unit
  pairs?: true;
  // Those of a series: no value of its own, the header shows its name (see hasSlots)
  only_name?: true;
  point_slot?: Cycle['slot'];
  // An entry of a series with `entities` (category charts): the index of its series, and its own in `entities`
  entry_of?: number;
  slot?: number;
  // Its 5-minute statistics were picked by the range selector: hourly ones can replace them (see _fetchPeriod)
  period_picked?: true;
  index: number;
  group_by: {
    duration: string;
    func: GroupByFunc;
    fill: GroupByFill;
    start_with_last?: boolean;
    align?: GroupByAlign;
  };
  show: ChartCardSeriesShowConfig;
  ignore_history: boolean;
  // chart_type: timeline: the series keeps its raw states as text (see states in GraphEntry)
  timeline?: boolean;
  // color_threshold with the values of the last draw, sorted (see resolveThresholds)
  thresholds?: ColorThreshold[];
}

export interface ChartCardSeriesShowConfig extends ChartCardSeriesShowConfigExt {
  in_tooltip: boolean;
  legend_value: boolean | 'raw' | 'before_now' | 'after_now';
  in_header: boolean | 'raw' | 'before_now' | 'after_now';
  unit: boolean | 'before_value';
  name_in_header: boolean;
  null_in_header: boolean;
  zero_in_header: boolean;
  in_chart: boolean;
  offset_in_name: boolean;
}

export interface EntityEntryCache {
  span: number;
  card_version: string;
  last_fetched: Date;
  // The last_updated of the last history entry fetched: the next fetch starts after it. Not the last point, which is
  // stamped with last_changed: entries where only an attribute changed would be fetched again, and counted twice.
  last_updated?: number;
  data: EntityCachePoints;
}

export type EntityCachePoints = Array<HistoryPoint>;

export type HistoryPoint = [number, number | null];

/** A point of a rangeArea series: its timestamp and the low and high edges of the band, both null in a gap */
export type RangePoint = [number, [number | null, number | null]];

/** A point of a candlestick series: its timestamp and its open, high, low and close, all null in a gap */
export type CandlePoint = [number, [number | null, number | null, number | null, number | null]];

export interface Statistics {
  [statisticId: string]: StatisticValue[];
}

export interface StatisticValue {
  statistic_id: string;
  start: number;
  end: number;
  last_reset: string | null;
  max: number | null;
  mean: number | null;
  min: number | null;
  sum: number | null;
  state: number | null;
  change: number | null;
}

export type HassHistory = Array<[HassHistoryEntry] | undefined>;

export interface HassHistoryEntry {
  entity_id?: string;
  last_updated: string;
  state: string;
  last_changed: string;
  attributes?: Record<string, unknown>;
}

export interface HistoryBucket {
  timestamp: number;
  data: EntityCachePoints;
}

export type HistoryBuckets = Array<HistoryBucket>;

export interface ChartCardYAxis extends ChartCardYAxisExternal {
  series_id?: number[];
  min_type?: minmax_type;
  max_type?: minmax_type;
  // The `min` and `max`, as `parseYAxisBound` read them
  min_bound?: YAxisBound;
  max_bound?: YAxisBound;
}

// A y-axis `min` or `max`. See `parseYAxisBound`.
export interface YAxisBound {
  type: minmax_type;
  // The number of a fixed, soft or relative bound
  value?: number;
  // Reads that number from an entity instead: `undefined` while its state isn't a number
  read?: () => number | undefined;
  // The function of an `EVAL:function`
  function?: (value: number) => unknown;
}

export enum minmax_type {
  AUTO,
  FIXED,
  SOFT,
  ABSOLUTE,
  FUNCTION,
  ENTITY,
}

export interface ActionHandlerOptions {
  hasHold?: boolean;
  hasDoubleClick?: boolean;
  disabled?: boolean;
}

export interface ActionHandlerDetail {
  action: 'hold' | 'tap' | 'double_tap';
}
