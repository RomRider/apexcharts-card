import { HomeAssistant } from 'custom-card-helpers';
import { ChartCardSeriesExternalConfig } from '../types/types-config';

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
