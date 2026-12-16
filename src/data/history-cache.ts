import localForage from 'localforage';
import * as pjson from '../../package.json';

localForage.config({
  name: 'apexchart-card',
  version: 1.0,
  storeName: 'entity_history_cache',
  description: 'ApexCharts-card uses caching for the entity history',
});

/** The history cache. An entry read from it may be stale: the purge only runs later (see purgeLater). */
export const historyCache = localForage;

/** Whether an entry was written by another version of the card, or is older than its span: the history replaces it. */
export function isStale(entry: { card_version?: string; span: number; last_fetched: Date }, version: string, now: number): boolean {
  return entry.card_version !== version || new Date(entry.last_fetched).getTime() < now - entry.span;
}

/** Removes the stale entries, and the ones old versions of the card wrote compressed, without the '-raw' suffix. */
export async function purgeCache(version: string, now: number): Promise<void> {
  const stale: string[] = [];
  await localForage.iterate((data, key) => {
    if (!key.endsWith('-raw') || isStale(data as Parameters<typeof isStale>[0], version, now)) stale.push(key);
  });
  await Promise.all(stale.map((key) => localForage.removeItem(key)));
}

// Time for the charts of the dashboard to load
const PURGE_AFTER = 10000;

/** Purges the cache once the charts are there: it reads every entry, whole histories, which would slow them down. */
export function purgeLater(): void {
  setTimeout(
    () => purgeCache(pjson.version, Date.now()).catch((err) => console.warn('Purging has errored: ', err)),
    PURGE_AFTER,
  );
}
