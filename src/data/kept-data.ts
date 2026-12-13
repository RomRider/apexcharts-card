import { deepEqual } from '../utils/deep-equal';

/** What places the window a card shows: the period picked in the calendar, the preset and the steps of the arrows */
export interface ShownWindow {
  period?: { start: number; end: number };
  preset?: string;
  shift: number;
  range_selector?: unknown;
}

/**
 * Whether a new config or a pick in the range_selector shows the window the data was loaded for, so that the series can keep it. The spans are in the
 * series' dataKey: left are the period picked, and the arrows, whose steps come from the range_selector and its preset.
 */
export function sameWindow(shown: ShownWindow, next: ShownWindow): boolean {
  if (shown.shift !== next.shift || !deepEqual(shown.period, next.period)) return false;
  return shown.shift === 0 || (shown.preset === next.preset && deepEqual(shown.range_selector, next.range_selector));
}

/**
 * What is left to load after a chart is drawn with the data its series already have:
 * - `moved`: the window the arrows moved to
 * - `loadRuns`: the load the chart before started, which still runs: wait for it
 * - `changed`: a state that changed since the data was loaded
 */
export function missedUpdates(o: {
  moved: boolean;
  loadRuns: boolean;
  updating: boolean;
  // An update waits for update_delay: it goes on with the new chart
  updateDue: boolean;
  stateChanged: boolean;
  // update_interval: the states don't update the data
  onInterval: boolean;
  entityChanged: boolean;
}): { moved: boolean; loadRuns: boolean; changed: boolean } {
  return {
    moved: o.moved,
    loadRuns: o.loadRuns || (o.updating && !o.updateDue),
    changed: o.stateChanged || (o.entityChanged && !o.updateDue && !o.onInterval),
  };
}
