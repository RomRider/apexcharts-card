/**
 * What the card does once an update of its data is over, for what happened while it ran:
 * - `now`: the range_selector arrows moved the chart, load its new period
 * - `delayed`: an entity changed state, update again after `update_delay`, so that the recorder has written it
 * - `update` / `redraw`: an entity read by `EVAL:` code changed (see _refreshForEval)
 * A state change left for later stays pending: it runs after the `now` update.
 */
export function nextUpdate(o: {
  moved: boolean;
  stateChanged: boolean;
  rangeEnded: boolean;
  evalPending?: 'redraw' | 'update';
}): 'now' | 'delayed' | 'redraw' | 'update' | undefined {
  if (o.moved) return 'now';
  if (o.stateChanged && !o.rangeEnded) return 'delayed';
  return o.evalPending;
}
