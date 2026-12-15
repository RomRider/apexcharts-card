import { HomeAssistant } from 'custom-card-helpers';
import { HassEntityStates, HassEntityState } from 'home-assistant-js-websocket';
import { ActionsConfig } from '../types/types-config';
import { TOGGLE_SERIES } from '../series/series-toggle';

/**
 * Statistics without an entity: the ones integrations import from outside (`gazpar:consumption`,
 * `opower:...`), or those of an entity that was removed. A series with `statistics` can read them
 * by their statistic id: the card then stands in for the missing entity with one built from the
 * statistic's metadata, so its name and unit show like an entity's.
 */

// What `recorder/get_statistics_metadata` tells about a statistic (the fields the card uses)
export interface StatisticMetadata {
  statistic_id: string;
  name?: string | null;
  statistics_unit_of_measurement?: string | null;
  display_unit_of_measurement?: string | null;
}

// The statistics looked up: a stand-in entity, or null when the recorder doesn't know the id
export type StatisticEntities = Record<string, HassEntityState | null>;

// How often a card refreshes when it has statistics without an entity and no `update_interval`
export const STATISTICS_REFRESH_INTERVAL = 5 * 60 * 1000;

// The statistic ids of the series that read statistics without an entity and weren't looked up yet
export function statisticIdsToLookUp(
  series: { entity: string; statistics?: unknown }[],
  states: HassEntityStates,
  known: StatisticEntities,
): string[] {
  const ids = series
    .filter((serie) => serie.statistics && !states[serie.entity] && !(serie.entity in known))
    .map((serie) => serie.entity);
  return [...new Set(ids)];
}

// The entity a statistic without one shows as: its name and unit, no state
export function statisticEntity(meta: StatisticMetadata): HassEntityState {
  // The card fetches statistics without `units`, so they come in the statistic's own unit
  const unit = meta.statistics_unit_of_measurement ?? undefined;
  const now = new Date().toISOString();
  return {
    entity_id: meta.statistic_id,
    state: 'unknown',
    attributes: { friendly_name: meta.name || meta.statistic_id, unit_of_measurement: unit },
    last_changed: now,
    last_updated: now,
    context: { id: '', parent_id: null, user_id: null },
  };
}

// After a look-up that failed, how long until the next one
export const LOOK_UP_RETRY = 60 * 1000;

// Asks the recorder about the statistics; an id it doesn't know (or a Home Assistant without recorder) gets null.
// undefined when the question failed, like on a lost connection: to ask again
export async function lookUpStatistics(hass: HomeAssistant, ids: string[]): Promise<StatisticEntities | undefined> {
  const found: StatisticEntities = Object.fromEntries(ids.map((id) => [id, null]));
  try {
    const metadata = await hass.callWS<StatisticMetadata[]>({
      type: 'recorder/get_statistics_metadata',
      statistic_ids: ids,
    });
    metadata.forEach((meta) => {
      if (meta.statistic_id in found) found[meta.statistic_id] = statisticEntity(meta);
    });
  } catch (e) {
    if ((e as { code?: unknown } | undefined)?.code !== 'unknown_command') return undefined;
    // Not found: the card shows them as not available
  }
  return found;
}

// hass, with the statistic entities among its states. A real entity always wins over a stand-in.
export function withStatisticEntities(hass: HomeAssistant, entities: StatisticEntities): HomeAssistant {
  const added = Object.entries(entities).filter(
    (entry): entry is [string, HassEntityState] => entry[1] !== null && !hass.states[entry[0]],
  );
  if (added.length === 0) return hass;
  return { ...hass, states: { ...hass.states, ...Object.fromEntries(added) } };
}

// How often the card refreshes on its own, in ms: statistics without an entity never change state, which is
// what refreshes the other series
export function refreshInterval(updateInterval: number | undefined, hasStatisticEntity: boolean): number | undefined {
  if (updateInterval) return updateInterval;
  return hasStatisticEntity ? STATISTICS_REFRESH_INTERVAL : undefined;
}

// The header actions of a series, when it sets none. A statistic without an entity has no more-info to open
export function headerActions(
  actions: ActionsConfig | undefined,
  isStatisticEntity: boolean,
  modern = false,
): ActionsConfig | undefined {
  if (actions) return actions;
  // With layout: modern, the header is the legend: a tap hides or shows the series
  if (modern) {
    return isStatisticEntity
      ? { tap_action: { action: TOGGLE_SERIES } }
      : { tap_action: { action: TOGGLE_SERIES }, hold_action: { action: 'more-info' } };
  }
  return isStatisticEntity ? { tap_action: { action: 'none' } } : undefined;
}
