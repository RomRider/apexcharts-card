import { HomeAssistant } from 'custom-card-helpers';
import { ChartCardSeriesExternalConfig } from './types-config';

// The card the card picker adds: the history of the first two numeric sensors, from the entities on the
// dashboard first
export function stubConfig(hass: HomeAssistant, entities: string[], entitiesFallback: string[]) {
  const numericSensor = (entityId: string) =>
    entityId.split('.')[0] === 'sensor' &&
    hass.states[entityId] !== undefined &&
    !isNaN(Number(hass.states[entityId].state));
  const [first, second] = [...entities.filter(numericSensor), ...entitiesFallback.filter(numericSensor)];
  const series: ChartCardSeriesExternalConfig[] = [];
  if (first) series.push({ entity: first });
  if (second) series.push({ entity: second, type: 'column' });
  return {
    // New cards get the modern look, existing ones keep theirs
    layout: 'modern',
    header: { show: true, title: 'ApexCharts-Card', show_states: true, colorize_states: true },
    series,
  };
}
