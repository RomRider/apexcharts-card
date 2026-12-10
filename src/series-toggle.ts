import { ActionConfig, ActionsConfig } from './types-config';

// An action of the card's own, not Home Assistant's: hides the series in the chart, or shows it again
export const TOGGLE_SERIES = 'toggle-series';

export type Gesture = 'tap' | 'hold' | 'double_tap';

// The action a gesture runs. Undefined when none is set: Home Assistant then runs its default
export function gestureAction(actions: ActionsConfig | undefined, gesture: Gesture): ActionConfig | undefined {
  return actions?.[`${gesture}_action`];
}
