import { deepEqual } from '../utils/deep-equal';
import { Duration } from '../data/duration';
import { ChartCardSpanExtConfig, StatisticsPeriod } from '../types/types-config';

// `sync`: cards of the same group on the page show the time hovered on one of them, and share their range_selector
// preset, its arrows, and zoom/pan. Every card runs from the same bundle, so this module is shared by all of them.
export interface SyncMember {
  // The time under the pointer on another card, undefined once it left
  hover(time: number | undefined): void;
  // `window`: what a follower without that preset needs, see followedPreset
  range(value: { preset?: string; shift: number; window?: SyncWindow }): void;
  // The zoomed window, undefined for a reset
  zoom(window: { min: number; max: number } | undefined): void;
}
// The time window of the main card's preset: `adapt` when it sets the bucket size of the series too
export interface SyncWindow {
  graph_span: string;
  span?: ChartCardSpanExtConfig;
  step?: Duration;
  // The main card's preset `skip`, see rangeNow
  skip?: string;
  adapt: boolean;
  // A period picked in the calendar: its end (its length is graph_span), and the sampling picked there
  end?: number;
  sampling?: StatisticsPeriod;
  // The periods the main card's compare control has ticked, as series `compare` offsets
  compare?: string[];
}
type Kind = keyof SyncMember;
type Value<K extends Kind> = Parameters<SyncMember[K]>[0];

// A group keeps what it got last once its cards left (eg. for another view): they get it back when they come back.
// shortcut: groups are never dropped, a few bytes each; drop empty ones if pages ever use many names
const groups = new Map<string, { members: Set<SyncMember>; followers: Set<SyncMember>; last: Partial<Record<Kind, unknown>> }>();

let relaying = false;

function relay(apply: () => void) {
  relaying = true;
  try {
    apply();
  } catch (e) {
    console.error(e);
  } finally {
    relaying = false;
  }
}

// Adds a card to its group, which gives it the range and zoom it got last. A `follower` only takes them: its own
// changes stay on it, its hover is shared. The `range` of a card that is not one starts the group's when it has none,
// for the followers already there too. Returns what takes it out again
export function joinSync(group: string, member: SyncMember, follower = false, range?: Value<'range'>): () => void {
  let entry = groups.get(group);
  if (!entry) groups.set(group, (entry = { members: new Set(), followers: new Set(), last: {} }));
  entry.members.add(member);
  if (follower) entry.followers.add(member);
  const last = entry.last as { range?: Value<'range'>; zoom?: Value<'zoom'> };
  if (last.range) relay(() => member.range(last.range as Value<'range'>));
  else if (range && !follower) syncSend(group, member, 'range', range);
  if (last.zoom) relay(() => member.zoom(last.zoom));
  return () => {
    entry.members.delete(member);
    entry.followers.delete(member);
  };
}

// Tells the other cards of the group. A card applying it changes too, which must not go back to the others: nothing
// is sent meanwhile, nor later what the group got last (ApexCharts may fire the change after the call)
export function syncSend<K extends Kind>(group: string, from: SyncMember, kind: K, value: Value<K>): void {
  const entry = groups.get(group);
  if (relaying || !entry || (kind !== 'hover' && entry.followers.has(from))) return;
  if (kind in entry.last && deepEqual(entry.last[kind], value)) return;
  entry.last[kind] = value;
  entry.members.forEach((member) => {
    if (member !== from) relay(() => (member[kind] as (v: Value<K>) => void)(value));
  });
}

// A card shows another window: the zoom the group got last was into the old one, and the cards that join, as this one
// does with its new chart, don't get it. The cards that stay keep theirs. Not from a follower, as in syncSend
export function syncDropZoom(group: string, from: SyncMember): void {
  const entry = groups.get(group);
  if (entry && !entry.followers.has(from)) entry.last.zoom = undefined;
}
