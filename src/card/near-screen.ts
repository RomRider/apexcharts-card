// Which cards are on the screen or near it. They draw their first chart at once, the others once those are drawn, one by
// one while the browser has nothing else to do. Away from the screen, a card doesn't update: it catches up when back.

// How far from the screen a card is near it: about a card's height
const MARGIN = '300px';
// How long a card holds the others back at most: its data may be slow, or it may never have a chart
const MAX_HOLD = 3000;
// How long a card that comes back near the screen must stay there to count: not scrolled past
const STAY = 100;

const watched = new WeakMap<Element, NearScreen>();
// The cards that hold the others back, and those that wait, in the order of the page
const loading = new Set<NearScreen>();
const waiting = new Set<NearScreen>();
let scheduled = false;

const observer =
  typeof IntersectionObserver === 'undefined'
    ? undefined
    : new IntersectionObserver(
        (entries) => entries.forEach(({ target, isIntersecting }) => watched.get(target)?.moved(isIntersecting)),
        // Also counts in a pop-up or a panel that scrolls. Not both: they add up when the page scrolls
        'scrollMargin' in IntersectionObserver.prototype ? { scrollMargin: MARGIN } : { rootMargin: MARGIN },
      );

// Safari has no requestIdleCallback
const whenIdle = (run: () => void) =>
  typeof requestIdleCallback === 'undefined' ? setTimeout(run, 50) : requestIdleCallback(run, { timeout: 1000 });

function startNext(): void {
  if (scheduled || loading.size || !waiting.size) return;
  scheduled = true;
  whenIdle(() => {
    scheduled = false;
    if (!loading.size) [...waiting][0]?.start();
    startNext();
  });
}

/** The place of a card in the page */
export class NearScreen {
  // Undefined until the browser tells
  private _near?: boolean;
  private _element?: Element;
  private _turn?: Promise<void>;
  private _resolve?: () => void;
  private _hold?: ReturnType<typeof setTimeout>;
  private _stay?: ReturnType<typeof setTimeout>;

  /** `_back`: what to do when the card comes back near the screen */
  constructor(private _back?: () => void) {}

  /** Known to be far from the screen, or hidden */
  public get away(): boolean {
    return this._near === false;
  }

  public watch(element: Element): void {
    this._unwatch();
    this._element = element;
    watched.set(element, this);
    observer?.observe(element);
  }

  /** Resolves when the card can draw its first chart, or has left the page */
  public turn(): Promise<void> {
    if (!observer) return Promise.resolve();
    if (!this._turn) {
      this._turn = new Promise((resolve) => (this._resolve = resolve));
      if (this._near !== undefined) this.moved(this._near);
    }
    return this._turn;
  }

  /** The card loads without waiting for its turn */
  public loads(): void {
    if (!observer) return;
    clearTimeout(this._hold);
    this._hold = setTimeout(() => this.done(), MAX_HOLD);
    loading.add(this);
  }

  /** The card is drawn, or has no chart to draw */
  public done(): void {
    clearTimeout(this._hold);
    if (loading.delete(this)) startNext();
  }

  public leave(): void {
    this._unwatch();
    this._near = undefined;
    clearTimeout(this._stay);
    this.start();
    this.done();
  }

  /** The browser told whether the card is near the screen */
  public moved(near: boolean): void {
    clearTimeout(this._stay);
    if (near && this.away) this._stay = setTimeout(() => this._back?.(), STAY);
    this._near = near;
    if (!this._turn) return;
    if (near) {
      this.loads();
      this.start();
    } else {
      waiting.add(this);
      startNext();
    }
  }

  /** It is the card's turn */
  public start(): void {
    waiting.delete(this);
    this._resolve?.();
    this._turn = this._resolve = undefined;
  }

  private _unwatch(): void {
    if (!this._element) return;
    observer?.unobserve(this._element);
    watched.delete(this._element);
    this._element = undefined;
  }
}
