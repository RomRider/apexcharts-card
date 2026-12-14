import { describe, expect, it } from 'vitest';
import { brushSelection } from './brush-selection';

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
    const last = { min: 500, max: 600 };
    expect(brushSelection('after_now', brush, 520, 100, { current: last, last })).toEqual({ min: 520, max: 620 });
  });
  it('ignores a difference too small to be a drag', () => {
    const last = { min: 500, max: 600 };
    expect(brushSelection('after_now', brush, 520, 100, { current: { min: 501, max: 601 }, last })).toEqual({
      min: 520,
      max: 620,
    });
  });
  it('keeps a selection the user moved', () => {
    const last = { min: 500, max: 600 };
    expect(brushSelection('after_now', brush, 520, 100, { current: moved, last })).toEqual(moved);
    expect(brushSelection('end', { min: 100, max: 1100 }, 520, 100, { current: moved, last })).toEqual(moved);
  });
  it('moves a kept selection that the brush left behind back inside, with the same width', () => {
    const last = { min: 500, max: 600 };
    expect(brushSelection('after_now', { min: 250, max: 1250 }, 520, 100, { current: moved, last })).toEqual({
      min: 250,
      max: 350,
    });
  });
  it('follows the edge again once the user drags the selection back to it', () => {
    const last = { min: 500, max: 600 };
    const oldBrush = { min: 0, max: 1000 };
    const newBrush = { min: 100, max: 1100 };
    expect(brushSelection('end', newBrush, 0, 100, { current: { min: 850, max: 1000 }, last, oldBrush })).toEqual({
      min: 1000,
      max: 1100,
    });
    expect(brushSelection('start', newBrush, 0, 100, { current: { min: 0, max: 150 }, last, oldBrush })).toEqual({
      min: 100,
      max: 200,
    });
  });
});
