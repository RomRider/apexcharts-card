import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdHeight } from './hold-height';

const fakeCard = (height = '') => ({ style: { height } }) as unknown as HTMLElement;

describe('holdHeight', () => {
  beforeEach(() => vi.stubGlobal('getComputedStyle', () => ({ height: '351.4px' })));
  afterEach(() => vi.unstubAllGlobals());

  it.each(['render', 'update'] as const)("keeps the card's exact height during %s()", (method) => {
    const card = fakeCard();
    const draw = function (this: unknown, options: string) {
      return [this === chart, options, card.style.height];
    };
    const chart = { render: draw, update: draw };
    holdHeight(chart, card);
    expect(chart[method]('options')).toEqual([true, 'options', '351.4px']);
    expect(card.style.height).toBe('');
  });

  it('gives back the height set before, also after an error', () => {
    const card = fakeCard('400px');
    const fail = () => {
      throw new Error('drawing');
    };
    const chart = { render: fail, update: fail };
    holdHeight(chart, card);
    expect(() => chart.update()).toThrow('drawing');
    expect(card.style.height).toBe('400px');
  });
});
