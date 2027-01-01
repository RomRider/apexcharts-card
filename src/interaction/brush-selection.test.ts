import { describe, expect, it } from 'vitest';
import { brushAnchor, brushSelection } from './brush-selection';

const brush = { min: 0, max: 1000 };

describe('brushSelection, first selection', () => {
  it('ends at the end of the brush by default', () => {
    expect(brushSelection(undefined, brush, 500, 100)).toEqual({ min: 900, max: 1000 });
    expect(brushSelection('end', brush, 500, 100)).toEqual({ min: 900, max: 1000 });
  });
  it('starts at the start of the brush', () => {
    expect(brushSelection('start', brush, 500, 100)).toEqual({ min: 0, max: 100 });
  });
  it('ends at now, starts at now or is centred on now', () => {
    expect(brushSelection('before_now', brush, 500, 100)).toEqual({ min: 400, max: 500 });
    expect(brushSelection('after_now', brush, 500, 100)).toEqual({ min: 500, max: 600 });
    expect(brushSelection('around_now', brush, 500, 100)).toEqual({ min: 450, max: 550 });
  });
  it('stays inside the brush when now is close to an edge or outside it', () => {
    expect(brushSelection('after_now', brush, 950, 100)).toEqual({ min: 900, max: 1000 });
    expect(brushSelection('before_now', brush, 50, 100)).toEqual({ min: 0, max: 100 });
    expect(brushSelection('around_now', brush, 2000, 100)).toEqual({ min: 900, max: 1000 });
    expect(brushSelection('after_now', brush, -2000, 100)).toEqual({ min: 0, max: 100 });
  });
});

describe('brushSelection, on refresh', () => {
  const moved = { min: 200, max: 300 };
  it('follows now while the selection is where the card put it', () => {
    const lastAnchor = { min: 500, max: 600 };
    expect(brushSelection('after_now', brush, 520, 100, { current: lastAnchor, lastAnchor })).toEqual({
      min: 520,
      max: 620,
    });
  });
  it('ignores a difference too small to be a drag', () => {
    const lastAnchor = { min: 500, max: 600 };
    expect(brushSelection('after_now', brush, 520, 100, { current: { min: 501, max: 601 }, lastAnchor })).toEqual({
      min: 520,
      max: 620,
    });
  });
  it('keeps a selection the user moved', () => {
    const lastAnchor = { min: 500, max: 600 };
    expect(brushSelection('after_now', brush, 520, 100, { current: moved, lastAnchor })).toEqual(moved);
    expect(brushSelection('end', { min: 100, max: 1100 }, 520, 100, { current: moved, lastAnchor })).toEqual(moved);
  });
  it('keeps a moved selection on every later refresh', () => {
    // As the card runs it: the main chart shows what one update returns, and the card keeps that update's anchor
    let lastAnchor = brushAnchor('after_now', brush, 500, 100);
    let current = moved;
    for (const now of [520, 540, 560]) {
      current = brushSelection('after_now', brush, now, 100, { current, lastAnchor, oldBrush: brush });
      expect(current).toEqual(moved);
      lastAnchor = brushAnchor('after_now', brush, now, 100);
    }
  });
  it('moves a kept selection that the brush left behind back inside, with the same width', () => {
    const lastAnchor = { min: 500, max: 600 };
    expect(brushSelection('after_now', { min: 250, max: 1250 }, 520, 100, { current: moved, lastAnchor })).toEqual({
      min: 250,
      max: 350,
    });
  });
  it('follows the edge again once the user drags the selection back to it, keeping its width', () => {
    const lastAnchor = { min: 500, max: 600 };
    const oldBrush = { min: 0, max: 1000 };
    const newBrush = { min: 100, max: 1100 };
    // The 150 wide selection on the old end edge moves with the brush's end
    expect(brushSelection('end', newBrush, 0, 100, { current: { min: 850, max: 1000 }, lastAnchor, oldBrush })).toEqual(
      {
        min: 950,
        max: 1100,
      },
    );
    expect(brushSelection('start', newBrush, 0, 100, { current: { min: 0, max: 150 }, lastAnchor, oldBrush })).toEqual({
      min: 100,
      max: 250,
    });
  });
  it('advances a resized selection at the end without going back to the default width', () => {
    // The default span is 100; the user stretched the selection to 200, still ending at the brush's end
    const oldBrush = { min: 0, max: 1000 };
    const lastAnchor = brushAnchor('end', oldBrush, 500, 100);
    const resized = { min: 800, max: 1000 };
    let current = resized;
    let old = oldBrush;
    for (const [now, brush] of [
      [520, { min: 20, max: 1020 }],
      [540, { min: 40, max: 1040 }],
    ] as const) {
      current = brushSelection('end', brush, now, 100, { current, lastAnchor, oldBrush: old });
      expect(current).toEqual({ min: brush.max - 200, max: brush.max });
      old = brush;
    }
  });
});
