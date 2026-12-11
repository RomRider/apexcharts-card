import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOLD_MOVE, HOLD_TIME, touchGesture } from './touch-gesture';

describe('touchGesture', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('fires once the touch is held still long enough', () => {
    const onHold = vi.fn();
    const press = touchGesture(onHold);
    press.start(100, 100);
    vi.advanceTimersByTime(HOLD_TIME - 1);
    expect(onHold).not.toHaveBeenCalled();
    expect(press.held).toBe(false);
    vi.advanceTimersByTime(1);
    // Where the finger went down
    expect(onHold).toHaveBeenCalledExactlyOnceWith(100, 100);
    expect(press.held).toBe(true);
  });
  it('lets the finger shake a little', () => {
    const onHold = vi.fn();
    const press = touchGesture(onHold);
    press.start(100, 100);
    press.move(100 + HOLD_MOVE, 100 - HOLD_MOVE);
    vi.advanceTimersByTime(HOLD_TIME);
    expect(onHold).toHaveBeenCalledOnce();
  });
  it('is a sweep, not a hold, when the finger moves first', () => {
    const onHold = vi.fn();
    const press = touchGesture(onHold);
    press.start(100, 100);
    press.move(100 + HOLD_MOVE + 1, 100);
    vi.advanceTimersByTime(HOLD_TIME);
    expect(onHold).not.toHaveBeenCalled();
    expect(press.held).toBe(false);
  });
  it('is cancelled when the finger lifts before the hold', () => {
    const onHold = vi.fn();
    const press = touchGesture(onHold);
    press.start(100, 100);
    press.end();
    vi.advanceTimersByTime(HOLD_TIME);
    expect(onHold).not.toHaveBeenCalled();
  });
  it('moves freely once held, until the finger lifts', () => {
    const press = touchGesture(() => undefined);
    press.start(100, 100);
    vi.advanceTimersByTime(HOLD_TIME);
    press.move(300, 100);
    expect(press.held).toBe(true);
    press.end();
    expect(press.held).toBe(false);
  });
  it('starts over on a new touch', () => {
    const onHold = vi.fn();
    const press = touchGesture(onHold);
    press.start(100, 100);
    vi.advanceTimersByTime(HOLD_TIME / 2);
    press.start(200, 100);
    vi.advanceTimersByTime(HOLD_TIME / 2);
    expect(onHold).not.toHaveBeenCalled();
    vi.advanceTimersByTime(HOLD_TIME / 2);
    expect(onHold).toHaveBeenCalledOnce();
  });

  it('keeps the page from scrolling under a sideways sweep', () => {
    const press = touchGesture(() => undefined);
    press.start(100, 100);
    press.move(104, 102);
    expect(press.locked).toBe(true);
    // Drifting up or down later doesn't give the page back
    press.move(110, 160);
    expect(press.locked).toBe(true);
    press.end();
    expect(press.locked).toBe(false);
  });
  it('lets the page scroll when the finger first goes up or down, a tie included', () => {
    const press = touchGesture(() => undefined);
    press.start(100, 100);
    press.move(102, 104);
    expect(press.locked).toBe(false);
    press.move(200, 104);
    expect(press.locked).toBe(false);
    press.start(100, 100);
    press.move(103, 97);
    expect(press.locked).toBe(false);
  });
  it('keeps the page from scrolling once held', () => {
    const press = touchGesture(() => undefined);
    press.start(100, 100);
    press.move(100, 101);
    vi.advanceTimersByTime(HOLD_TIME);
    press.move(100, 300);
    expect(press.locked).toBe(true);
  });
  it('decides nothing on a move that goes nowhere', () => {
    const press = touchGesture(() => undefined);
    press.start(100, 100);
    press.move(100, 100);
    press.move(110, 101);
    expect(press.locked).toBe(true);
  });
  it('scrolls the page when the finger first goes up or down, until it lifts', () => {
    const press = touchGesture(() => undefined);
    press.start(100, 100);
    expect(press.scrolling).toBe(false);
    press.move(101, 105);
    expect(press.scrolling).toBe(true);
    press.move(300, 105);
    expect(press.scrolling).toBe(true);
    press.end();
    expect(press.scrolling).toBe(false);
  });
  it('is no scroll when sideways or held', () => {
    const press = touchGesture(() => undefined);
    press.start(100, 100);
    press.move(105, 101);
    expect(press.scrolling).toBe(false);
    press.start(100, 100);
    vi.advanceTimersByTime(HOLD_TIME);
    press.move(100, 105);
    expect(press.scrolling).toBe(false);
  });
});
