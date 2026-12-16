import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Connection } from 'home-assistant-js-websocket';
import { CATCH_UP_TIME, HistoryFeed } from './history-feed';

const ENTITY = 'sensor.a';
const T0 = Date.UTC(2026, 0, 1);
const at = (seconds: number) => T0 + seconds * 1000;
const iso = (seconds: number) => new Date(at(seconds)).toISOString();

// A state of Home Assistant's feed, updated `seconds` after T0
const state = (seconds: number, s: string, extra = {}) => ({ s, a: {}, lu: at(seconds) / 1000, ...extra });

// Home Assistant's end of the feed: the test sends the messages of the last one opened
function fakeConnection() {
  const listeners: Record<string, Set<() => void>> = { disconnected: new Set(), ready: new Set() };
  const opened: { message: any; options: any; send: (message: unknown) => void; closed: boolean }[] = [];
  const last = () => opened[opened.length - 1];
  return {
    opened,
    listeners,
    fail: undefined as unknown,
    // The states Home Assistant had saved, then those it saves at once when the feed opens
    saved: (...states: unknown[]) => last().send({ states: states.length ? { [ENTITY]: states } : {}, start_time: 1, end_time: 2 }),
    live: (...states: unknown[]) => last().send({ states: { [ENTITY]: states } }),
    fire: (event: string) => listeners[event].forEach((callback) => callback()),
    addEventListener: (event: string, callback: () => void) => listeners[event].add(callback),
    removeEventListener: (event: string, callback: () => void) => listeners[event].delete(callback),
    async subscribeMessage(send: (message: unknown) => void, message: unknown, options: unknown) {
      if (this.fail) throw this.fail;
      const feed = { message, options, send, closed: false };
      opened.push(feed);
      return async () => void (feed.closed = true);
    },
  };
}

const feedOf = (connection: ReturnType<typeof fakeConnection>, onStates = vi.fn(), attributes = false) =>
  new HistoryFeed(connection as unknown as Connection, ENTITY, attributes, onStates);

// The states since `start`, as `time state`, times in seconds after T0
const since = async (feed: HistoryFeed, start: number, options: Partial<Parameters<HistoryFeed['since']>[1]> = {}) =>
  (await feed.since(at(start), { initial: true, keep: true, current: at(0), ...options })).map(
    (entry) => `${(Date.parse(entry.last_updated) - T0) / 1000} ${entry.state}`,
  );

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('HistoryFeed', () => {
  it('asks for every state since the start, the one in effect there too', async () => {
    const connection = fakeConnection();
    const states = since(feedOf(connection), 10);
    connection.saved(state(10, '1'), state(20, '2'));
    expect(await states).toEqual(['10 1', '20 2']);
    expect(connection.opened[0].message).toEqual({
      type: 'history/stream',
      start_time: iso(10),
      entity_ids: [ENTITY],
      include_start_time_state: true,
      significant_changes_only: false,
      minimal_response: false,
      no_attributes: true,
    });
    const withAttributes = feedOf(connection, vi.fn(), true).since(at(10), { initial: true, keep: true, current: at(10) });
    connection.saved(state(10, '1', { a: { power: 5 } }));
    expect((await withAttributes)[0].attributes).toEqual({ power: 5 });
    expect(connection.opened[1].message.no_attributes).toBe(false);
  });

  it('gives them like the history: dates as text, last_changed apart when only an attribute changed', async () => {
    const connection = fakeConnection();
    const states = feedOf(connection).since(at(10), { initial: true, keep: true, current: at(30) });
    // With the microseconds of Home Assistant, which JavaScript dates drop
    connection.saved(state(10, '1'), state(20, '2', { lu: (at(20) + 0.123456 * 1000) / 1000 }), state(30, '2', { lc: at(20) / 1000 }));
    expect(await states).toEqual([
      { entity_id: ENTITY, state: '1', attributes: {}, last_changed: iso(10), last_updated: iso(10) },
      { entity_id: ENTITY, state: '2', attributes: {}, last_changed: iso(20.123), last_updated: iso(20.123) },
      { entity_id: ENTITY, state: '2', attributes: {}, last_changed: iso(20), last_updated: iso(30) },
    ]);
  });

  it('opens once: what comes next is added, and tells', async () => {
    const connection = fakeConnection();
    const onStates = vi.fn();
    const feed = feedOf(connection, onStates);
    const first = since(feed, 10);
    connection.saved(state(10, '1'), state(20, '2'));
    await first;
    expect(onStates).not.toHaveBeenCalled();
    connection.live(state(30, '3'), state(31, '4'));
    expect(onStates).toHaveBeenCalledTimes(1);
    expect(await since(feed, 10)).toEqual(['10 1', '20 2', '30 3', '31 4']);
    expect(connection.opened.length).toBe(1);
  });

  // Like `history/period`: the state in effect at the start of the window, stamped with it
  it('a window that moves on starts with the state in effect then', async () => {
    const connection = fakeConnection();
    const feed = feedOf(connection);
    const first = since(feed, 10);
    connection.saved(state(10, '1'), state(20, '2'), state(30, '3'));
    await first;
    expect(await since(feed, 15)).toEqual(['15 1', '20 2', '30 3']);
    expect(await since(feed, 20)).toEqual(['20 1', '20 2', '30 3']);
    expect(await since(feed, 100)).toEqual(['100 3']);
    expect(await since(feed, 110, { initial: false })).toEqual([]);
    expect(connection.opened.length).toBe(1);
  });

  it('an earlier window than it has is asked for', async () => {
    const connection = fakeConnection();
    const feed = feedOf(connection);
    const first = since(feed, 20);
    connection.saved(state(20, '1'));
    await first;
    const earlier = since(feed, 10);
    connection.saved(state(10, '0'), state(15, '1'));
    expect(await earlier).toEqual(['10 0', '15 1']);
    expect(connection.opened.map((o) => o.closed)).toEqual([true, false]);
  });

  it("keeps only the last one for a series that has the others, without losing one if they weren't used", async () => {
    const connection = fakeConnection();
    const feed = feedOf(connection);
    const first = since(feed, 10, { keep: false });
    connection.saved(state(10, '1'), state(20, '2'));
    expect(await first).toEqual(['10 1', '20 2']);
    expect((feed as any)._states).toEqual([]);
    connection.live(state(30, '3'));
    expect(await since(feed, 20.001, { keep: false, initial: false })).toEqual(['30 3']);
    expect(await since(feed, 40, { keep: false })).toEqual(['40 3']);
    // The ones it gave before: asked for again
    const again = since(feed, 20.001, { keep: false, initial: false });
    connection.saved(state(20.001, '2'), state(30, '3'));
    expect(await again).toEqual(['30 3']);
  });

  it('a state that comes in the same millisecond as the last one used is not skipped', async () => {
    const connection = fakeConnection();
    const feed = feedOf(connection);
    const first = since(feed, 10, { keep: false });
    connection.saved(state(10, '1'), state(20, '2'));
    await first;
    connection.live(state(20.0004, '3'));
    expect(await since(feed, 20.001, { keep: false, initial: false })).toEqual(['20 3']);
  });

  describe('the states Home Assistant had not saved yet', () => {
    it('are waited for when the entity is further', async () => {
      const connection = fakeConnection();
      const onStates = vi.fn();
      const states = since(feedOf(connection, onStates), 10, { current: at(30) });
      connection.saved(state(10, '1'));
      connection.saved(state(30, '3'));
      expect(await states).toEqual(['10 1', '30 3']);
      expect(onStates).not.toHaveBeenCalled();
    });

    it('not for long: they are told when they come later, in their place', async () => {
      const connection = fakeConnection();
      const onStates = vi.fn();
      const feed = feedOf(connection, onStates);
      const states = since(feed, 10, { current: at(30) });
      connection.saved(state(10, '1'));
      await vi.advanceTimersByTimeAsync(CATCH_UP_TIME);
      expect(await states).toEqual(['10 1']);
      connection.live(state(40, '4'));
      connection.saved(state(30, '3'));
      expect(onStates).toHaveBeenCalledTimes(2);
      expect(await since(feed, 10)).toEqual(['10 1', '30 3', '40 4']);
    });

    // Home Assistant 2023.7 starts them at the last one it sent, included
    it('come once, though older versions send the last one again', async () => {
      const connection = fakeConnection();
      const states = since(feedOf(connection), 10, { current: at(30) });
      connection.saved(state(10, '1'), state(20, '2'));
      connection.saved(state(20, '2'), state(30, '3'));
      expect(await states).toEqual(['10 1', '20 2', '30 3']);
    });
  });

  // An entity left out of the recorder: its live states would be gone at the next load
  it('nothing saved: no states, and the next time asks again', async () => {
    const connection = fakeConnection();
    const onStates = vi.fn();
    const feed = feedOf(connection, onStates);
    const states = since(feed, 10);
    connection.saved();
    connection.saved();
    expect(await states).toEqual([]);
    expect(connection.opened[0].closed).toBe(true);
    connection.live(state(30, '3'));
    expect(onStates).not.toHaveBeenCalled();
    const next = since(feed, 11);
    connection.saved();
    connection.saved(state(40, '4'));
    expect(await next).toEqual(['40 4']);
  });

  it('a lost connection: tells once it is back, and opens again from the start it is asked for', async () => {
    const connection = fakeConnection();
    const onStates = vi.fn();
    const feed = feedOf(connection, onStates);
    const first = since(feed, 10);
    connection.saved(state(10, '1'));
    await first;
    expect(connection.opened[0].options).toEqual({ resubscribe: false });
    connection.fire('disconnected');
    connection.fire('ready');
    expect(onStates).toHaveBeenCalledTimes(1);
    const again = since(feed, 10.001);
    connection.saved(state(10.001, '1'), state(50, '5'));
    expect(await again).toEqual(['10.001 1', '50 5']);
    expect(connection.opened.length).toBe(2);
  });

  it('fails when the connection is lost while it opens, or when Home Assistant refuses it, and works again after', async () => {
    const connection = fakeConnection();
    const feed = feedOf(connection);
    const lost = since(feed, 10);
    connection.fire('disconnected');
    await expect(lost).rejects.toThrow('connection');
    connection.fail = new Error('unknown_command');
    await expect(since(feed, 10)).rejects.toThrow('unknown_command');
    connection.fail = undefined;
    const states = since(feed, 10);
    await Promise.resolve();
    connection.saved(state(10, '1'));
    expect(await states).toEqual(['10 1']);
  });

  it('closes, also while it opens', async () => {
    const connection = fakeConnection();
    const onStates = vi.fn();
    const feed = feedOf(connection, onStates);
    const states = since(feed, 10);
    feed.close();
    expect(await states).toEqual([]);
    await vi.advanceTimersByTimeAsync(0);
    expect(connection.opened[0].closed).toBe(true);
    connection.saved(state(10, '1'));
    connection.fire('ready');
    expect(onStates).not.toHaveBeenCalled();
    expect(connection.listeners.ready.size + connection.listeners.disconnected.size).toBe(0);
  });

  it('holds a very long history', async () => {
    const connection = fakeConnection();
    const states = feedOf(connection).since(at(0), { initial: true, keep: true, current: at(200000) });
    connection.saved(...Array.from({ length: 10 }, (_, i) => state(i, '1')));
    connection.opened[0].send({ states: { [ENTITY]: Array.from({ length: 300000 }, (_, i) => state(10 + i, '2')) }, start_time: 1 });
    expect((await states).length).toBe(300010);
  });
});
