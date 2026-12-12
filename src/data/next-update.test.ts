import { describe, expect, it } from 'vitest';
import { nextUpdate } from './next-update';

const idle = { moved: false, loadRuns: false, stateChanged: false, rangeEnded: false };

describe('nextUpdate', () => {
  it('nothing when nothing happened during the update', () => {
    expect(nextUpdate(idle)).toBeUndefined();
  });

  it('updates again after update_delay when a state changed during the update', () => {
    expect(nextUpdate({ ...idle, stateChanged: true })).toBe('delayed');
  });

  it('not for a state change once the period shown has ended', () => {
    expect(nextUpdate({ ...idle, stateChanged: true, rangeEnded: true })).toBeUndefined();
  });

  it('updates again at once when the arrows moved the chart, before anything else', () => {
    expect(nextUpdate({ ...idle, moved: true, stateChanged: true, evalPending: 'redraw' })).toBe('now');
  });

  it('waits for the load the chart before started, after a move and before anything else', () => {
    expect(nextUpdate({ ...idle, loadRuns: true, stateChanged: true, evalPending: 'redraw' })).toBe('running');
    expect(nextUpdate({ ...idle, loadRuns: true, moved: true })).toBe('now');
  });

  it('a state change goes before a refresh for EVAL code: the update refreshes it too', () => {
    expect(nextUpdate({ ...idle, stateChanged: true, evalPending: 'update' })).toBe('delayed');
  });

  it('refreshes for EVAL code when nothing else is left', () => {
    expect(nextUpdate({ ...idle, evalPending: 'redraw' })).toBe('redraw');
    expect(nextUpdate({ ...idle, evalPending: 'update' })).toBe('update');
  });
});
