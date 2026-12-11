// Same hold as the card's hold actions
export const HOLD_TIME = 500;
// How far a held finger may shake, in px, before it counts as a sweep
export const HOLD_MOVE = 10;

// A touch on the chart. `held`: held still for HOLD_TIME, a sweep (a move past HOLD_MOVE first) or a lift cancels it.
// `locked`: the page must not scroll under it, either held or a sweep that first went sideways (the tooltip's).
// `scrolling`: it first went up or down, without a hold: the page scrolls, the chart shows nothing.
// The first move decides: browsers only let a page stop the scroll before it starts.
export function touchGesture(onHold: (x: number, y: number) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let start = { x: 0, y: 0 };
  let held = false;
  let sideways: boolean | undefined;
  const cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  return {
    get held() {
      return held;
    },
    get locked() {
      return held || !!sideways;
    },
    get scrolling() {
      return !held && sideways === false;
    },
    start(x: number, y: number) {
      cancel();
      held = false;
      sideways = undefined;
      start = { x, y };
      timer = setTimeout(() => {
        timer = undefined;
        held = true;
        onHold(x, y);
      }, HOLD_TIME);
    },
    move(x: number, y: number) {
      const dx = Math.abs(x - start.x);
      const dy = Math.abs(y - start.y);
      if (sideways === undefined && (dx || dy)) sideways = dx > dy;
      if (timer && Math.max(dx, dy) > HOLD_MOVE) cancel();
    },
    end() {
      cancel();
      held = false;
      sideways = undefined;
    },
  };
}
