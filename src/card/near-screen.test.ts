import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// What the browser tells of the cards: on the screen (or near it), or not
type Entry = { target: Element; isIntersecting: boolean };
let tell: (entries: Entry[]) => void;
const observed = new Set<Element>();

// The module keeps the cards of the page: a new one for each test
let NearScreen: typeof import('./near-screen').NearScreen;

beforeEach(async () => {
  vi.useFakeTimers();
  observed.clear();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: Entry[]) => void) {
        tell = callback;
      }
      observe = (element: Element) => observed.add(element);
      unobserve = (element: Element) => observed.delete(element);
    },
  );
  vi.resetModules();
  ({ NearScreen } = await import('./near-screen'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// A card that asks for its turn: `started` lists those that got it
function cards(names: string[]) {
  const started: string[] = [];
  const made = names.map((name) => {
    const element = { name } as unknown as Element;
    const screen = new NearScreen();
    screen.watch(element);
    const ask = () => screen.turn().then(() => started.push(name));
    ask();
    return { screen, ask, see: (isIntersecting: boolean) => ({ target: element, isIntersecting }) };
  });
  return { started, made };
}
const idle = () => vi.advanceTimersByTimeAsync(60);

describe('NearScreen', () => {
  it('starts the cards on the screen at once, the others once those are drawn, one by one', async () => {
    const { started, made } = cards(['below', 'on', 'on too', 'further']);
    await idle();
    expect(started).toEqual([]);
    tell(made.map(({ see }, i) => see(i === 1 || i === 2)));
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toEqual(['on', 'on too']);
    made[1].screen.done();
    await idle();
    expect(started).toEqual(['on', 'on too']);
    made[2].screen.done();
    await idle();
    expect(started).toEqual(['on', 'on too', 'below']);
    await idle();
    expect(started).toEqual(['on', 'on too', 'below', 'further']);
  });

  it('starts a waiting card at once when it comes on the screen', async () => {
    const { started, made } = cards(['on', 'below', 'further']);
    tell(made.map(({ see }, i) => see(i === 0)));
    tell([made[2].see(true)]);
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toEqual(['on', 'further']);
  });

  it("doesn't wait for ever for a card that is never drawn", async () => {
    const { started, made } = cards(['on', 'below']);
    tell(made.map(({ see }, i) => see(i === 0)));
    await vi.advanceTimersByTimeAsync(2500);
    expect(started).toEqual(['on']);
    await vi.advanceTimersByTimeAsync(1000);
    expect(started).toEqual(['on', 'below']);
  });

  it('a card that leaves the page holds nothing back, and is not watched any more', async () => {
    const { started, made } = cards(['on', 'below', 'further']);
    tell(made.map(({ see }, i) => see(i === 0)));
    made[0].screen.leave();
    made[1].screen.leave();
    await vi.advanceTimersByTimeAsync(0);
    expect(observed.size).toBe(1);
    await idle();
    // 'below' is told too, so that nothing waits for ever: the card sees that it left
    expect(started).toEqual(['on', 'below', 'further']);
  });

  it('a card that asks several times has one turn', async () => {
    const { started, made } = cards(['on', 'below', 'further']);
    tell(made.map(({ see }, i) => see(i === 0)));
    made[1].ask();
    made[0].screen.done();
    await idle();
    expect(started).toEqual(['on', 'below', 'below']);
  });

  it('a card that never waits still holds the others back while it loads', async () => {
    const { started, made } = cards(['below']);
    const group = new NearScreen();
    group.loads();
    tell([made[0].see(false)]);
    await idle();
    expect(started).toEqual([]);
    group.done();
    await idle();
    expect(started).toEqual(['below']);
  });

  it('tells when a card comes back near the screen, once it stays there', async () => {
    const back = vi.fn();
    const element = {} as Element;
    const screen = new NearScreen(back);
    screen.watch(element);
    expect(screen.away).toBe(false);
    const see = (isIntersecting: boolean) => tell([{ target: element, isIntersecting }]);
    see(true);
    await vi.advanceTimersByTimeAsync(200);
    see(false);
    expect(screen.away).toBe(true);
    // Scrolled past
    see(true);
    await vi.advanceTimersByTimeAsync(50);
    see(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(back).not.toHaveBeenCalled();
    see(true);
    expect(screen.away).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(back).toHaveBeenCalledTimes(1);
    // Nor once it has left the page
    see(false);
    see(true);
    screen.leave();
    await vi.advanceTimersByTimeAsync(200);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('starts every card at once in a browser that can not tell', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.resetModules();
    ({ NearScreen } = await import('./near-screen'));
    const { started } = cards(['on', 'below']);
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toEqual(['on', 'below']);
  });
});
