import { describe, expect, it } from 'vitest';
import { gestureAction, TOGGLE_SERIES } from './series-toggle';

describe('gestureAction, the action a tap, hold or double tap runs', () => {
  const actions = {
    tap_action: { action: TOGGLE_SERIES },
    hold_action: { action: 'more-info' },
  };

  it('is the action set for that gesture', () => {
    expect(gestureAction(actions, 'tap')).toEqual({ action: 'toggle-series' });
    expect(gestureAction(actions, 'hold')).toEqual({ action: 'more-info' });
  });

  it('is undefined for a gesture without an action, Home Assistant then runs its default', () => {
    expect(gestureAction(actions, 'double_tap')).toBeUndefined();
    expect(gestureAction(undefined, 'tap')).toBeUndefined();
  });
});
