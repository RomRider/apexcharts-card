import { beforeAll, describe, expect, it, vi } from 'vitest';

// Just enough browser for the card to load in Node (see card-hass.test.ts)
let Card: any;
beforeAll(async () => {
  const g = globalThis as any;
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  await import('../apexcharts-card');
  Card = g.customElements.get('apexcharts-card');
});

// A card of two series, whose loads do what `updates` says
function cardWith(...updates: (() => Promise<boolean>)[]) {
  const c = new Card();
  c.setConfig({
    type: 'custom:apexcharts-card',
    range_selector: { presets: ['last_24h'], navigation: true },
    series: updates.map(() => ({ entity: 'sensor.a' })),
  });
  c._graphs = updates.map((update) => ({ _updateHistory: vi.fn(update), loadOnce: vi.fn(update) }));
  return c;
}
const works = async () => true;
const fails = async () => {
  throw new Error('connection lost');
};
const load = (c: any, once = false) => c._loadSeries(new Date(0), new Date(1), Date.now(), once);

describe('a series that fails to load', () => {
  it("doesn't stop the others", async () => {
    let drawn = false;
    const slow = () => new Promise<boolean>((resolve) => setTimeout(() => resolve((drawn = true)), 5));
    const c = cardWith(fails, slow);
    expect(await load(c)).toBe(false);
    expect(drawn).toBe(true);
    expect(await load(c, true)).toBe(false);
    expect(await load(cardWith(works, works))).toBe(true);
  });

  it('is loaded again in a past period, whose data otherwise never changes', async () => {
    let update = fails as () => Promise<boolean>;
    const c = cardWith(() => update());
    c._rangeShift = -1;
    await load(c);
    expect(c._rangeEnded()).toBe(false);
    update = works;
    await load(c);
    expect(c._rangeEnded()).toBe(true);
  });
});

describe('a data_action that fails', () => {
  it('is told once by the card, for all the series that share it', () => {
    const c = cardWith(works, works, works);
    expect(c._actionErrors()).toEqual([]);
    c._graphs[0].actionError = c._graphs[2].actionError = 'Not found';
    expect(c._actionErrors()).toEqual(['Not found']);
  });

  it('is refused without a data_generator', () => {
    const series = [{ entity: 'weather.home', data_action: { action: 'weather.get_forecasts' } }];
    expect(() => new Card().setConfig({ type: 'custom:apexcharts-card', series })).toThrow('series[0]: data_action needs a data_generator');
  });
});
