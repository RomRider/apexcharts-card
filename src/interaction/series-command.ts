import {
  ApexSeriesInternals,
  HIDE_SERIES,
  ISOLATE_SERIES,
  seriesHiddenAt,
  setSeriesHiddenAt,
  SHOW_SERIES,
  TOGGLE_SERIES,
} from '../series/series-toggle';
import { ChartCardSeriesConfig } from '../types/types';

// Series hidden or shown from a button of another card: its `fire-dom-event` action makes Home Assistant fire
// `ll-custom` on it, with the whole action as detail, and `apexcharts_card` in there is for the charts of the page

export type SeriesRef = Pick<ChartCardSeriesConfig, 'id' | 'entity' | 'attribute' | 'index' | 'compare_of'>;

// One chart of the page. `series`: those in the chart, in its order. A place of the chart that draws several (a
// category chart's series and its entries, a treemap's group) lists them, one that draws none is empty
export interface SeriesChart {
  chartId?: string;
  series: (SeriesRef | SeriesRef[])[];
  chart: ApexSeriesInternals;
}

interface SeriesPick {
  id?: string;
  entity?: string;
  attribute?: string;
  index?: number;
}
interface SeriesCommand {
  action: string;
  chart_id?: string;
  // Every series when undefined, only for `show-series`
  series?: SeriesPick[];
}

const ACTIONS = [TOGGLE_SERIES, ISOLATE_SERIES, SHOW_SERIES, HIDE_SERIES];

function validPick(pick: SeriesPick | null): boolean {
  if (typeof pick !== 'object' || pick === null) return false;
  const { id, entity, attribute, index } = pick;
  if (id !== undefined) return typeof id === 'string' && entity === undefined && attribute === undefined && index === undefined;
  if (index !== undefined) return typeof index === 'number' && entity === undefined && attribute === undefined;
  return typeof entity === 'string' && (attribute === undefined || typeof attribute === 'string');
}

// Undefined for an event that isn't for the charts. Throws on a mistake in one that is
export function readCommand(detail: unknown): SeriesCommand | undefined {
  const command = (detail as { apexcharts_card?: Record<string, unknown> } | null | undefined)?.apexcharts_card;
  if (command === undefined) return undefined;
  const action = command?.action as string;
  if (!ACTIONS.includes(action)) throw new Error(`apexcharts_card.action must be one of ${ACTIONS.join(', ')}`);
  const chart_id = command.chart_id as string | undefined;
  if (chart_id !== undefined && typeof chart_id !== 'string') {
    throw new Error('apexcharts_card.chart_id must be a string');
  }
  if (command.series === undefined && action === SHOW_SERIES) return { action, chart_id };
  const series = [command.series].flat() as SeriesPick[];
  if (series.length === 0 || !series.every(validPick)) {
    throw new Error('apexcharts_card.series must be one or several of `id`, `entity` (and `attribute`), or `index`');
  }
  return { action, chart_id, series };
}

// The positions in the chart of the series picked, with their compared periods
function positions(series: SeriesChart['series'], picks: SeriesPick[] | undefined): number[] {
  const picked = (serie: SeriesRef) =>
    picks?.some(({ id, entity, attribute, index }) =>
      id !== undefined
        ? serie.id === id
        : index !== undefined
        ? (serie.compare_of ?? serie.index) === index
        : serie.entity === entity && (attribute === undefined || serie.attribute === attribute),
    );
  return series.flatMap((drawn, i) => (!picks || [drawn].flat().some(picked) ? [i] : []));
}

// What to do is decided once for all the charts, so that they end up the same whatever each one showed
export function runCommand({ action, chart_id, series }: SeriesCommand, charts: SeriesChart[]): void {
  const targets = charts
    .filter(({ chartId }) => chart_id === undefined || chartId === chart_id)
    .map((target) => {
      const picked = positions(target.series, series);
      const others = target.series.map((_, i) => i).filter((i) => !picked.includes(i));
      return { chart: target.chart, picked, others };
    })
    .filter(({ picked }) => picked.length > 0);
  if (action === ISOLATE_SERIES) {
    const isolated = targets.every(
      ({ chart, picked, others }) =>
        !picked.some((i) => seriesHiddenAt(chart, i)) && others.every((i) => seriesHiddenAt(chart, i)),
    );
    targets.forEach(({ chart, picked, others }) => {
      // First, so the chart never has none shown
      setSeriesHiddenAt(chart, picked, false);
      setSeriesHiddenAt(chart, others, !isolated);
    });
    return;
  }
  const hide =
    action === HIDE_SERIES ||
    (action === TOGGLE_SERIES &&
      targets.some(({ chart, picked }) => picked.some((i) => !seriesHiddenAt(chart, i))));
  targets.forEach(({ chart, picked }) => setSeriesHiddenAt(chart, picked, hide));
}

// The cards of the page: each gives its chart, undefined while it has none
const cards = new Set<() => SeriesChart | undefined>();

function onCustomEvent(ev: Event) {
  try {
    const command = readCommand((ev as CustomEvent).detail);
    if (command) runCommand(command, [...cards].flatMap((card) => card() ?? []));
  } catch (e) {
    console.error('apexcharts-card:', e);
  }
}

// Makes a card's chart follow the buttons. Returns what stops it
export function joinCommands(card: () => SeriesChart | undefined): () => void {
  // The same listener is only added once
  window.addEventListener('ll-custom', onCustomEvent);
  cards.add(card);
  return () => cards.delete(card);
}
