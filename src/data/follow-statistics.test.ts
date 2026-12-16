import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Connection } from 'home-assistant-js-websocket';
import { followStatistics, STATISTICS_SAVED_AFTER } from './follow-statistics';

const FIVE_MINUTES = 'recorder_5min_statistics_generated';
const HOURLY = 'recorder_hourly_statistics_generated';

// Home Assistant's connection: `fire` sends an event, `reconnect` tells the connection is back
function fakeConnection() {
  const subscribed = new Map<string, () => void>();
  const ready = new Set<() => void>();
  return {
    subscribed,
    ready,
    fire: (event: string) => subscribed.get(event)?.(),
    reconnect: () => ready.forEach((callback) => callback()),
    subscribeEvents: async (callback: () => void, event: string) => {
      subscribed.set(event, callback);
      return async () => void subscribed.delete(event);
    },
    addEventListener: (_event: string, callback: () => void) => ready.add(callback),
    removeEventListener: (_event: string, callback: () => void) => ready.delete(callback),
  };
}

const follow = (connection: ReturnType<typeof fakeConnection>, onNew: (hourly: boolean) => void) =>
  followStatistics(connection as unknown as Connection, onNew);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('followStatistics', () => {
  // Home Assistant fires the event just before it saves them
  it('tells of new statistics once they are saved', () => {
    const connection = fakeConnection();
    const onNew = vi.fn();
    follow(connection, onNew);
    connection.fire(FIVE_MINUTES);
    vi.advanceTimersByTime(STATISTICS_SAVED_AFTER - 1);
    expect(onNew).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onNew.mock.calls).toEqual([[false]]);
    connection.fire(FIVE_MINUTES);
    vi.advanceTimersByTime(STATISTICS_SAVED_AFTER);
    expect(onNew.mock.calls).toEqual([[false], [false]]);
  });

  it('tells once of the 5-minute and hourly ones computed together', () => {
    const connection = fakeConnection();
    const onNew = vi.fn();
    follow(connection, onNew);
    connection.fire(FIVE_MINUTES);
    connection.fire(HOURLY);
    vi.advanceTimersByTime(STATISTICS_SAVED_AFTER);
    expect(onNew.mock.calls).toEqual([[true]]);
    connection.fire(FIVE_MINUTES);
    vi.advanceTimersByTime(STATISTICS_SAVED_AFTER);
    expect(onNew.mock.calls).toEqual([[true], [false]]);
  });

  it('tells once the connection is back: the events meanwhile are lost', () => {
    const connection = fakeConnection();
    const onNew = vi.fn();
    follow(connection, onNew);
    connection.reconnect();
    vi.advanceTimersByTime(STATISTICS_SAVED_AFTER);
    expect(onNew.mock.calls).toEqual([[true]]);
  });

  it('stops, also right after it started', async () => {
    const connection = fakeConnection();
    const onNew = vi.fn();
    const stop = follow(connection, onNew);
    connection.fire(FIVE_MINUTES);
    stop();
    await vi.advanceTimersByTimeAsync(STATISTICS_SAVED_AFTER);
    expect(onNew).not.toHaveBeenCalled();
    expect(connection.subscribed.size).toBe(0);
    expect(connection.ready.size).toBe(0);
  });

  it('does without the events when Home Assistant refuses them', async () => {
    const connection = { ...fakeConnection(), subscribeEvents: vi.fn().mockRejectedValue(new Error('no recorder')) };
    const log = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const stop = follow(connection as never, vi.fn());
    await vi.advanceTimersByTimeAsync(0);
    expect(stop).not.toThrow();
    await vi.advanceTimersByTimeAsync(0);
    log.mockRestore();
  });
});
