import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOLD_MOVE, HOLD_TIME, longPress, zoomConfigError, zoomOn } from './zoom';
import { ChartCardConfig } from './types';
import { ChartCardExternalConfig } from './types-config';

function config(extra: Partial<ChartCardConfig>, brush = false): ChartCardConfig {
  return { series_in_brush: brush ? [{}] : [], ...extra } as unknown as ChartCardConfig;
}

describe('zoomOn', () => {
  it('is on by default with the modern layout', () => {
    expect(zoomOn(config({ layout: 'modern' }))).toBe(true);
  });
  it('is off by default with the other layouts', () => {
    expect(zoomOn(config({ layout: 'classic' }))).toBe(false);
    expect(zoomOn(config({ layout: 'minimal' }))).toBe(false);
  });
  it('is off by default with a brush, which already zooms the chart', () => {
    expect(zoomOn(config({ layout: 'modern' }, true))).toBe(false);
  });
  it('follows zoom when it is set', () => {
    expect(zoomOn(config({ layout: 'modern', zoom: false }))).toBe(false);
    expect(zoomOn(config({ layout: 'classic', zoom: true }))).toBe(true);
  });
});

describe('zoomConfigError', () => {
  const series = (inBrush: boolean) => [{ entity: 'sensor.a', show: { in_brush: inBrush } }];
  it('refuses zoom: true with a brush', () => {
    expect(zoomConfigError({ zoom: true, series: series(true) } as ChartCardExternalConfig)).toMatch(/zoom/);
  });
  it('accepts zoom without a brush, and a brush without zoom: true', () => {
    expect(zoomConfigError({ zoom: true, series: series(false) } as ChartCardExternalConfig)).toBeUndefined();
    expect(zoomConfigError({ series: series(true) } as ChartCardExternalConfig)).toBeUndefined();
    expect(zoomConfigError({ zoom: false, series: series(true) } as ChartCardExternalConfig)).toBeUndefined();
  });
});

describe('longPress', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('fires once the touch is held still long enough', () => {
    const onHold = vi.fn();
    const press = longPress(onHold);
    press.start(100, 100);
    vi.advanceTimersByTime(HOLD_TIME - 1);
    expect(onHold).not.toHaveBeenCalled();
    expect(press.held).toBe(false);
    vi.advanceTimersByTime(1);
    expect(onHold).toHaveBeenCalledOnce();
    expect(press.held).toBe(true);
  });
  it('lets the finger shake a little', () => {
    const onHold = vi.fn();
    const press = longPress(onHold);
    press.start(100, 100);
    press.move(100 + HOLD_MOVE, 100 - HOLD_MOVE);
    vi.advanceTimersByTime(HOLD_TIME);
    expect(onHold).toHaveBeenCalledOnce();
  });
  it('is a sweep, not a hold, when the finger moves first', () => {
    const onHold = vi.fn();
    const press = longPress(onHold);
    press.start(100, 100);
    press.move(100 + HOLD_MOVE + 1, 100);
    vi.advanceTimersByTime(HOLD_TIME);
    expect(onHold).not.toHaveBeenCalled();
    expect(press.held).toBe(false);
  });
  it('is cancelled when the finger lifts before the hold', () => {
    const onHold = vi.fn();
    const press = longPress(onHold);
    press.start(100, 100);
    press.end();
    vi.advanceTimersByTime(HOLD_TIME);
    expect(onHold).not.toHaveBeenCalled();
  });
  it('moves freely once held, until the finger lifts', () => {
    const press = longPress(() => undefined);
    press.start(100, 100);
    vi.advanceTimersByTime(HOLD_TIME);
    press.move(300, 100);
    expect(press.held).toBe(true);
    press.end();
    expect(press.held).toBe(false);
  });
  it('starts over on a new touch', () => {
    const onHold = vi.fn();
    const press = longPress(onHold);
    press.start(100, 100);
    vi.advanceTimersByTime(HOLD_TIME / 2);
    press.start(200, 100);
    vi.advanceTimersByTime(HOLD_TIME / 2);
    expect(onHold).not.toHaveBeenCalled();
    vi.advanceTimersByTime(HOLD_TIME / 2);
    expect(onHold).toHaveBeenCalledOnce();
  });
});
