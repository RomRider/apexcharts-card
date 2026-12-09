import { HomeAssistant } from 'custom-card-helpers';
import { HassEntity } from 'home-assistant-js-websocket';
import { ChartCardSeriesExternalConfig, EntityNameItem } from './types-config';

// Whether Home Assistant's `version` (`2025.11.0`, `2026.1.0b2`, ...) is at least `major`.`minor`
export function atLeastVersion(version: string, major: number, minor: number): boolean {
  const [haMajor, haMinor] = version.split('.', 2).map(Number);
  return haMajor > major || (haMajor === major && haMinor >= minor);
}

// The name of an entity the way the Home Assistant cards show it: built from the entity, device, area and floor
// names, or from the parts in `name`. Home Assistant knows `formatEntityName` with parts since 2025.11: before
// that, the friendly name. Parts that are all text need no entity.
export function formatEntityName(
  hass: HomeAssistant | undefined,
  entity: HassEntity | undefined,
  name: EntityNameItem | EntityNameItem[] | undefined,
): string {
  const items = name === undefined ? undefined : Array.isArray(name) ? name : [name];
  if (items?.length && items.every((item) => item.type === 'text')) {
    return items.map((item) => (item as { text: string }).text).join(' ');
  }
  if (!entity) return '';
  if (hass?.formatEntityName && hass.config?.version && atLeastVersion(hass.config.version, 2025, 11)) {
    // HA's EntityNameItem lists the same parts
    return hass.formatEntityName(entity, items as Parameters<typeof hass.formatEntityName>[1]) || '';
  }
  return entity.attributes?.friendly_name || entity.entity_id || '';
}

// Home Assistant makes a new `formatEntityName` when an entity, a device, an area or a floor is renamed, and once its
// translations are loaded: the names change then, without any state change.
export function entityNameFormatterChanged(previous: HomeAssistant | undefined, hass: HomeAssistant): boolean {
  return !!previous && previous.formatEntityName !== hass.formatEntityName;
}

// A series merged with `all_series_config`: its own `name` replaces the one there, parts are not merged together
export function withSeriesName(
  merged: ChartCardSeriesExternalConfig,
  serie: ChartCardSeriesExternalConfig,
): ChartCardSeriesExternalConfig {
  if (serie.name !== undefined) merged.name = serie.name;
  return merged;
}
