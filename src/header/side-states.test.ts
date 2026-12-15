import { describe, expect, it } from 'vitest';
import { headerForStates, sideStatesFitAgain, sideStatesFitAgainInHeight, sideStatesOverflow, sideStatesTooHigh } from './side-states';

describe('sideStatesFitAgain: states put on top go back beside the chart', () => {
  // They didn't fit at 300px: they needed 130px
  it('when the card is wider than when they did not fit, and gives them the width they need', () => {
    expect(sideStatesFitAgain(130, 300, 400, false)).toBe(true);
    expect(sideStatesFitAgain(170, 300, 400, false)).toBe(false);
  });

  // The width they need is measured with what the box shows: never move back and forth at one size
  it('never at the width they did not fit at, or narrower', () => {
    expect(sideStatesFitAgain(100, 300, 300, false)).toBe(false);
    expect(sideStatesFitAgain(100, 300, 280, false)).toBe(false);
  });

  it('gives a table half the card, the other modes 40%', () => {
    expect(sideStatesFitAgain(200, 300, 400, true)).toBe(true);
    expect(sideStatesFitAgain(201, 300, 400, true)).toBe(false);
  });
});

describe('headerForStates: the header the states are drawn with', () => {
  it('keeps the header when the states fit', () => {
    const header = { position: 'right' as const, mode: 'table' as const };
    expect(headerForStates(header, false)).toBe(header);
  });

  it('puts states that do not fit on their side on top', () => {
    expect(headerForStates({ position: 'left', mode: 'table' }, true)).toEqual({ position: 'top', mode: 'table' });
    expect(headerForStates({ position: 'right' }, true)).toEqual({ position: 'top' });
  });

  it('moves only states on a side', () => {
    const bottom = { position: 'bottom' as const };
    expect(headerForStates(bottom, true)).toBe(bottom);
    expect(headerForStates(undefined, true)).toBeUndefined();
  });
});

describe('sideStatesOverflow: whether states on a side are wider than their column', () => {
  const box = { scrollWidth: 92, clientWidth: 92 };
  const states = { scrollWidth: 86, clientWidth: 86, marginRight: -5 };

  it('is false when everything fits', () => {
    expect(sideStatesOverflow(box, states)).toBe(false);
  });

  it('is false when only the negative margin of the states passes the box: it is empty', () => {
    expect(sideStatesOverflow({ scrollWidth: 97, clientWidth: 92 }, states)).toBe(false);
  });

  it('is true when the states are wider than the box beyond their margin: a table', () => {
    expect(sideStatesOverflow({ scrollWidth: 140, clientWidth: 92 }, { ...states, marginRight: 0 })).toBe(true);
  });

  it('is true when what is in the states is wider than them', () => {
    expect(sideStatesOverflow(box, { ...states, scrollWidth: 120 })).toBe(true);
  });

  it('allows 1px of rounding', () => {
    expect(sideStatesOverflow({ scrollWidth: 93, clientWidth: 92 }, { scrollWidth: 87, clientWidth: 86, marginRight: 0 })).toBe(false);
  });
});

describe('sideStatesTooHigh: states that the range pieces above and under them leave too little height', () => {
  it('is true when what is in the states is higher than them', () => {
    expect(sideStatesTooHigh({ scrollHeight: 210, clientHeight: 150 })).toBe(true);
  });

  it('is false when they fit, 1px for rounding', () => {
    expect(sideStatesTooHigh({ scrollHeight: 151, clientHeight: 150 })).toBe(false);
  });
});

describe('sideStatesFitAgainInHeight: states put on top for their height go back beside the chart', () => {
  // They didn't fit beside a chart 230px high: they needed 300px
  it('when the chart is higher than when they did not fit, and as high as they need', () => {
    expect(sideStatesFitAgainInHeight(300, 230, 320)).toBe(true);
    expect(sideStatesFitAgainInHeight(300, 230, 290)).toBe(false);
  });

  // On top, a chart of a fixed height keeps it: they never move back and forth
  it('never at the height they did not fit at', () => {
    expect(sideStatesFitAgainInHeight(200, 230, 230)).toBe(false);
  });

  it('always when they were not put on top for their height', () => {
    expect(sideStatesFitAgainInHeight(0, 0, 100)).toBe(true);
  });
});
