import { describe, expect, it } from 'vitest';
import { missedUpdates, sameWindow, ShownWindow } from './kept-data';

const range_selector = { navigation: true, presets: [{ name: 'a', step: '1d' }] };
const shown = (extra: Partial<ShownWindow> = {}): ShownWindow => ({ shift: 0, preset: 'a', range_selector, ...extra });

describe('sameWindow: whether the data loaded for a window is right for the new config', () => {
  it('is true at now, whatever the range_selector: the dataKey has the spans', () => {
    expect(sameWindow(shown(), shown())).toBe(true);
    expect(sameWindow(shown(), shown({ preset: 'b' }))).toBe(true);
    expect(sameWindow(shown(), shown({ range_selector: undefined, preset: undefined }))).toBe(true);
  });

  it('is true for a window the arrows moved to when its steps are the same', () => {
    expect(sameWindow(shown({ shift: -2 }), shown({ shift: -2 }))).toBe(true);
  });

  it('is false for a moved window when the preset or the step changed', () => {
    const step = { navigation: true, presets: [{ name: 'a', step: '2d' }] };
    expect(sameWindow(shown({ shift: -1 }), shown({ shift: -1, preset: 'b' }))).toBe(false);
    expect(sameWindow(shown({ shift: -1 }), shown({ shift: -1, range_selector: step }))).toBe(false);
  });

  it('is false when a pick brings the chart back to now', () => {
    expect(sameWindow(shown({ shift: -1 }), shown())).toBe(false);
  });

  it('compares the period picked in the calendar by its dates', () => {
    const period = { start: 1, end: 2 };
    expect(sameWindow(shown({ period }), shown({ period: { ...period } }))).toBe(true);
    expect(sameWindow(shown({ period }), shown({ period: { start: 1, end: 3 } }))).toBe(false);
    expect(sameWindow(shown({ period }), shown())).toBe(false);
  });
});

describe('missedUpdates: what is left to load after a chart drawn with the data already there', () => {
  const idle = {
    moved: false,
    loadRuns: false,
    updating: false,
    updateDue: false,
    stateChanged: false,
    onInterval: false,
    entityChanged: false,
  };
  const nothing = { moved: false, loadRuns: false, changed: false };

  it('nothing for a change of the look only', () => {
    expect(missedUpdates(idle)).toEqual(nothing);
  });

  it('the window the arrows moved to', () => {
    expect(missedUpdates({ ...idle, moved: true })).toEqual({ ...nothing, moved: true });
  });

  it('the load that runs, not the wait for update_delay', () => {
    expect(missedUpdates({ ...idle, updating: true })).toEqual({ ...nothing, loadRuns: true });
    expect(missedUpdates({ ...idle, updating: true, updateDue: true })).toEqual(nothing);
    // Not taken yet by the chart that is replaced in its turn
    expect(missedUpdates({ ...idle, loadRuns: true })).toEqual({ ...nothing, loadRuns: true });
  });

  it('a state that changed since the load, unless an update is due or comes by the interval', () => {
    expect(missedUpdates({ ...idle, entityChanged: true })).toEqual({ ...nothing, changed: true });
    expect(missedUpdates({ ...idle, entityChanged: true, updateDue: true })).toEqual(nothing);
    expect(missedUpdates({ ...idle, entityChanged: true, onInterval: true })).toEqual(nothing);
  });

  it('a change already noted, always: the update due may come too soon for it', () => {
    expect(missedUpdates({ ...idle, stateChanged: true, updateDue: true, onInterval: true })).toEqual({
      ...nothing,
      changed: true,
    });
  });
});
