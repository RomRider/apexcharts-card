import { HomeAssistant } from 'custom-card-helpers';
import { ChartCardSeriesExternalConfig } from '../types/types-config';

// The card the card picker previews and adds: the hourly averages of the first two numeric sensors. Not their raw
// history: a column for each reading of a sensor that updates every second freezes the browser (#1333)
export function stubConfig(hass: HomeAssistant, entities: string[], entitiesFallback: string[]) {
  const numericSensor = (entityId: string) =>
    entityId.split('.')[0] === 'sensor' &&
    hass.states[entityId] !== undefined &&
    !isNaN(Number(hass.states[entityId].state));
  const [first, second] = [...entities.filter(numericSensor), ...entitiesFallback.filter(numericSensor)];
  const series: ChartCardSeriesExternalConfig[] = [];
  if (first) series.push({ entity: first, group_by: { func: 'avg', duration: '1h' } });
  if (second) series.push({ entity: second, type: 'column', group_by: { func: 'avg', duration: '1h' } });
  return {
    header: { title: 'ApexCharts-Card' },
    series,
  };
}
