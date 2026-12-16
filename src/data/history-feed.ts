import { Connection } from 'home-assistant-js-websocket';
import { HassHistoryEntry } from '../types/types';

// A state as Home Assistant sends it: `lu` is its last_updated and `lc` its last_changed, when not the same, in seconds
interface FeedState {
  s: string;
  a?: Record<string, unknown>;
  lu: number;
  lc?: number;
}

// `start_time`: states Home Assistant had saved. The live ones come without
interface FeedMessage {
  states: Record<string, FeedState[]>;
  start_time?: number;
}

// A state and its last_updated in ms, with the microseconds
type Received = [number, HassHistoryEntry];

// How long the states Home Assistant had not saved yet may take to come when the feed opens, in ms
export const CATCH_UP_TIME = 500;

// Rounded to the microseconds Home Assistant has: the seconds come as a float
const toMs = (seconds: number) => Math.round(seconds * 1e6) / 1e3;

/**
 * The history of an entity up to now, from Home Assistant's live feed (`history/stream`, as its own history graphs):
 * the states it has saved, those it was about to save, then each new one a moment after it changed. Asking for the
 * history again at each change instead often misses the last state, which Home Assistant only saves every 5 seconds.
 */
export class HistoryFeed {
  // What `since` can give: the states from _from on, and the one in effect before them
  private _from = Infinity;

  private _before?: HassHistoryEntry;

  private _states: Received[] = [];

  private _subscription?: Promise<() => void>;

  // The opening under way
  private _opening?: { resolve: () => void; reject: (reason: Error) => void; timer?: ReturnType<typeof setTimeout> };

  /** `onStates`: new states came, or may have while the connection was lost */
  constructor(
    private _connection: Connection,
    private _entity: string,
    private _attributes: boolean,
    private _onStates: () => void,
  ) {
    _connection.addEventListener('disconnected', this._lost);
    _connection.addEventListener('ready', this._onStates);
  }

  /**
   * The states from `start` on, as Home Assistant's `history/period` gives them: with `initial`, led by the state in
   * effect at `start`, stamped with it. None when Home Assistant has none saved: the next call asks it again.
   * `current`: when the entity was last updated, to wait for that state. `keep`: whether `start` may come again;
   * otherwise only what the next states need is kept.
   */
  public async since(
    start: number,
    { initial, keep, current }: { initial: boolean; keep: boolean; current: number },
  ): Promise<HassHistoryEntry[]> {
    if (!this._subscription || start < this._from) await this._open(start, current);
    if (start > this._from) {
      const next = this._states.findIndex(([updated]) => updated >= start);
      this._forget(next === -1 ? this._states.length : next);
      this._from = start;
    }
    const states = this._states.map(([, state]) => state);
    if (initial && this._before) {
      const at = new Date(start).toISOString();
      states.unshift({ ...this._before, last_changed: at, last_updated: at });
    }
    if (!keep && this._states.length) {
      this._from = Math.floor(this._states[this._states.length - 1][0]) + 1;
      this._forget(this._states.length);
    }
    return states;
  }

  public close(): void {
    this._connection.removeEventListener('disconnected', this._lost);
    this._connection.removeEventListener('ready', this._onStates);
    this._stop();
    this._opened();
  }

  private _forget(count: number): void {
    if (!count) return;
    this._before = this._states[count - 1][1];
    this._states = this._states.slice(count);
  }

  private _open(start: number, current: number): Promise<void> {
    this._stop();
    this._from = start;
    return new Promise((resolve, reject) => {
      this._opening = { resolve, reject };
      // The last saved state received, and how many messages of them: a second one only comes when there are more, or
      // when the first one had none
      let last = -Infinity;
      let messages = 0;
      const subscription = this._connection.subscribeMessage<FeedMessage>(
        (message) => {
          if (this._subscription !== subscription) return;
          let received = (message.states[this._entity] ?? []).map((state): Received => this._received(state));
          if (message.start_time !== undefined) {
            // Up to 2023.7 at least, the second message starts with the last state of the first one
            received = received.filter(([updated]) => updated > last);
            last = received.length ? received[received.length - 1][0] : last;
            // Home Assistant stamps the state in effect at the start with the start
            if (!messages++ && received[0]?.[0] === start) this._before = received.shift()?.[1];
          }
          this._states = this._states.concat(received);
          // Those Home Assistant was slow to save may come after live ones
          if (message.start_time !== undefined) this._states.sort(([a], [b]) => a - b);
          if (!this._opening) {
            if (received.length) this._onStates();
          } else if (messages === 2 || (last > -Infinity && Math.max(last, received[received.length - 1]?.[0] ?? 0) >= current)) {
            this._opened(last > -Infinity);
          } else {
            this._opening.timer ??= setTimeout(() => this._opened(last > -Infinity), CATCH_UP_TIME);
          }
        },
        {
          type: 'history/stream',
          start_time: new Date(start).toISOString(),
          entity_ids: [this._entity],
          include_start_time_state: true,
          significant_changes_only: false,
          minimal_response: false,
          no_attributes: !this._attributes,
        },
        // Opened again from where it was, not from the start
        { resubscribe: false },
      );
      this._subscription = subscription;
      subscription.catch((e) => this._subscription === subscription && this._fail(e));
    });
  }

  // The feed is open, unless Home Assistant has nothing `saved` for the entity
  private _opened(saved = false): void {
    clearTimeout(this._opening?.timer);
    this._opening?.resolve();
    this._opening = undefined;
    if (!saved) this._stop();
  }

  private _lost = (): void => this._fail(new Error('The connection was lost while the history loaded'));

  private _fail(reason: Error): void {
    clearTimeout(this._opening?.timer);
    this._opening?.reject(reason);
    this._opening = undefined;
    this._stop();
  }

  private _stop(): void {
    // Without a connection, there is nothing left to stop
    this._subscription?.then((unsubscribe) => unsubscribe()).catch(() => undefined);
    this._subscription = undefined;
    this._from = Infinity;
    this._before = undefined;
    this._states = [];
  }

  private _received({ s, a, lu, lc }: FeedState): Received {
    const at = toMs(lu);
    // JavaScript dates drop the microseconds
    const updated = new Date(at).toISOString();
    const changed = lc === undefined ? updated : new Date(toMs(lc)).toISOString();
    return [at, { entity_id: this._entity, state: s, attributes: a ?? {}, last_changed: changed, last_updated: updated }];
  }
}
