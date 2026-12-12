import localForage from 'localforage';
import * as pjson from '../../package.json';

localForage.config({
  name: 'apexchart-card',
  version: 1.0,
  storeName: 'entity_history_cache',
  description: 'ApexCharts-card uses caching for the entity history',
});

/** Removes the entries old versions of the card wrote (compressed ones too) and the ones older than their span. */
export async function purgeCache(version: string, now: number): Promise<void> {
  const stale: string[] = [];
  await localForage.iterate((data, key) => {
    const value = data as { card_version?: string; span: number; last_fetched: Date };
    // Entries without the '-raw' suffix were written compressed by old versions of the card
    const old = !key.endsWith('-raw') || value.card_version !== version;
    if (old || new Date(value.last_fetched).getTime() < now - value.span) stale.push(key);
  });
  await Promise.all(stale.map((key) => localForage.removeItem(key)));
}

let purged: Promise<void> | undefined;

/** The history cache, once purged: a series never reads an entry the purge is about to remove. */
export function historyCache(): Promise<typeof localForage> {
  purged ??= purgeCache(pjson.version, Date.now()).catch((err) => console.warn('Purging has errored: ', err));
  return purged.then(() => localForage);
}
