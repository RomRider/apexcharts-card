import { deepEqual } from './deep-equal';

// `sync`: cards of the same group on the page show the time hovered on one of them, and share their range_selector
// preset, its arrows, and zoom/pan. Every card runs from the same bundle, so this module is shared by all of them.
export interface SyncMember {
  // The time under the pointer on another card, undefined once it left
  hover(time: number | undefined): void;
  range(value: { preset?: string; shift: number }): void;
  // The zoomed window, undefined for a reset
  zoom(window: { min: number; max: number } | undefined): void;
}
type Kind = keyof SyncMember;
type Value<K extends Kind> = Parameters<SyncMember[K]>[0];

const groups = new Map<string, { members: Set<SyncMember>; last: Partial<Record<Kind, unknown>> }>();

// Adds a card to its group. Returns what takes it out again
export function joinSync(group: string, member: SyncMember): () => void {
  let entry = groups.get(group);
  if (!entry) groups.set(group, (entry = { members: new Set(), last: {} }));
  entry.members.add(member);
  return () => {
    entry.members.delete(member);
    if (!entry.members.size && groups.get(group) === entry) groups.delete(group);
  };
}

let relaying = false;

// Tells the other cards of the group. A card applying it changes too, which must not go back to the others: nothing
// is sent meanwhile, nor later what the group got last (ApexCharts may fire the change after the call)
export function syncSend<K extends Kind>(group: string, from: SyncMember, kind: K, value: Value<K>): void {
  const entry = groups.get(group);
  if (relaying || !entry || (kind in entry.last && deepEqual(entry.last[kind], value))) return;
  entry.last[kind] = value;
  relaying = true;
  try {
    entry.members.forEach((member) => {
      if (member === from) return;
      try {
        (member[kind] as (v: Value<K>) => void)(value);
      } catch (e) {
        console.error(e);
      }
    });
  } finally {
    relaying = false;
  }
}
