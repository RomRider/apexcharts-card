import { compareConfigError, compareSeries, periodSpan } from './compare';
import { DEFAULT_GRAPH_SPAN, moment } from '../card/const';
import { CalendarPeriod } from '../interaction/range-calendar';
import { followedPreset, presetConfig, SAMPLINGS } from '../interaction/range-selector';
import { ChartCardExternalConfig, StatisticsPeriod } from '../types/types-config';
import { validateInterval } from '../utils/utils';
import { drawsCompare, isCategoryChart } from '../series/category';

type EnergyOption = ChartCardExternalConfig['energy_date_selection'];

/** What Home Assistant's energy collection gives its subscribers: the period its date picker shows */
export interface EnergyState {
  start: Date;
  // The last millisecond of the period, none for "until now"
  end?: Date;
  compareMode?: '' | 'previous' | 'yoy' | boolean;
  startCompare?: Date;
}

/** The period shown, and where the compared one starts when the picker compares. `previous`: with the period before */
export interface EnergyWindow {
  period: CalendarPeriod;
  compare?: number;
  previous?: boolean;
}

/**
 * The key of the collection on hass.connection Home Assistant keeps the picker's period in: one per dashboard
 * (`_energy_<url>`), or the one named by the picker's `collection_key`.
 */
export function energyCollectionKey(option: EnergyOption, panelUrl: string | undefined): string {
  if (typeof option === 'object' && option.collection_key) return `_${option.collection_key}`;
  return panelUrl ? `_energy_${panelUrl}` : '_energy';
}

export function checkEnergyDate(config: ChartCardExternalConfig) {
  const option = config.energy_date_selection;
  if (!option) return;
  if (config.range_selector) {
    throw new Error("energy_date_selection: the energy date picker sets the period, a range_selector can't");
  }
  if (config.sync?.follow) {
    throw new Error("energy_date_selection: the energy date picker sets the period, sync.follow can't");
  }
  const key = typeof option === 'object' ? option.collection_key : undefined;
  if (key !== undefined && !key.startsWith('energy_')) {
    throw new Error(`energy_date_selection.collection_key: '${key}' should start with 'energy_', like the picker's`);
  }
}

/** The picker's period, its end after its last millisecond */
export function energyPeriod(state: EnergyState, now: number = Date.now()): CalendarPeriod {
  return { start: state.start.getTime(), end: state.end ? state.end.getTime() + 1 : now };
}

export function energyWindow(state: EnergyState, now?: number): EnergyWindow {
  const compare = state.compareMode && state.startCompare ? state.startCompare.getTime() : undefined;
  return { period: energyPeriod(state, now), compare, previous: state.compareMode === 'previous' };
}

/** The bucket Home Assistant's energy cards draw a period with: hours up to 3 days, days, months for whole months */
export function energySampling(start: number, end: number, timezone?: string): StatisticsPeriod {
  const zoned = (ts: number) => (timezone ? moment.tz(ts, timezone) : moment(ts));
  const last = zoned(end - 1);
  const days = last.diff(zoned(start), 'days');
  const wholeMonths = zoned(start).date() === 1 && last.date() === last.daysInMonth();
  if (wholeMonths && days > 35) return 'month';
  return days > 2 ? 'day' : 'hour';
}

/** With `today: graph_span`, whether the picker's period is the day that holds now: the card's graph_span shows it */
export function energyToday(
  card: ChartCardExternalConfig,
  period: CalendarPeriod,
  timezone?: string,
  now: number = Date.now(),
): boolean {
  const option = card.energy_date_selection;
  if (typeof option !== 'object' || option.today !== 'graph_span') return false;
  const { start, end } = period;
  return start <= now && now < end && periodSpan(start, end, timezone) === '1d';
}

/**
 * The config that shows the picker's period: its length from its start, the series that group their data without a
 * bucket of their own sampled like Home Assistant's energy cards, and the series compared when the picker compares. A copy of the card's before the picker gives a period.
 */
export function energyConfig(
  card: ChartCardExternalConfig,
  window: EnergyWindow | undefined,
  timezone?: string,
  now: number = Date.now(),
): ChartCardExternalConfig {
  if (!window) return JSON.parse(JSON.stringify(card));
  const { start, end } = window.period;
  // On today: the card's graph_span up to now, its buckets those of that length
  const today = energyToday(card, window.period, timezone, now);
  const graphSpan = today ? card.graph_span || DEFAULT_GRAPH_SPAN : periodSpan(start, end, timezone);
  const config = presetConfig(card, followedPreset('energy', { graph_span: graphSpan }), false);
  const sampling = today
    ? energySampling(now - validateInterval(graphSpan, 'graph_span'), now, timezone)
    : energySampling(start, end, timezone);
  config.series.forEach((serie) => {
    serie.entities?.forEach((entry) => {
      if (entry.statistics && !entry.statistics.period) entry.statistics.period = sampling;
    });
    // A cycle has its own slots, whatever the period, and an xy chart its points
    if (serie.cycle || config.chart_type === 'xy') return;
    if (serie.statistics && !serie.statistics.period) serie.statistics.period = sampling;
    // A category chart's group_by without a bucket covers the whole period
    else if (!isCategoryChart(config.chart_type) && serie.group_by?.func && serie.group_by.func !== 'raw' && !serie.group_by.duration) {
      serie.group_by.duration = SAMPLINGS[sampling];
    }
  });
  if (window.compare !== undefined && drawsCompare(config.chart_type)) {
    // The picker compares the series with the period before, or the same period a year before (yoy): as far back as
    // its compared period starts. A series that compares more periods keeps its number of them
    config.series.forEach((serie) => {
      if (!serie.compare) serie.compare = 1;
    });
    const error = compareConfigError(config);
    if (error) throw new Error(error);
    const back = periodSpan(window.compare, start, timezone);
    // The period before is a graph_span back for the looks, also when it has another length (31 days after a month)
    config.series = compareSeries(config, back, window.previous ? back : undefined);
  }
  return config;
}
