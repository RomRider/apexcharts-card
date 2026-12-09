import { describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { HassEntityState } from 'home-assistant-js-websocket';
import { getEntitySuggestion } from './entity-suggestion';

const entity = (id: string, attributes: Record<string, unknown> = {}, state = '12') =>
  ({ entity_id: id, state, attributes }) as unknown as HassEntityState;

const hassWith = (...entities: HassEntityState[]) =>
  ({ states: Object.fromEntries(entities.map((e) => [e.entity_id, e])) }) as unknown as HomeAssistant;

describe('getEntitySuggestion', () => {
  it('suggests nothing for an entity that is not numeric', () => {
    const hass = hassWith(entity('light.kitchen'), entity('sensor.status', {}, 'ok'), entity('switch.plug'));
    expect(getEntitySuggestion(hass, 'light.kitchen')).toBeNull();
    expect(getEntitySuggestion(hass, 'sensor.status')).toBeNull();
    expect(getEntitySuggestion(hass, 'switch.plug')).toBeNull();
  });

  it('suggests nothing for a sensor that does not exist', () => {
    expect(getEntitySuggestion(hassWith(), 'sensor.gone')).toBeNull();
  });

  it('suggests daily consumption columns over 7 and 30 days for a meter', () => {
    for (const state_class of ['total', 'total_increasing']) {
      const hass = hassWith(entity('sensor.energy', { state_class, unit_of_measurement: 'kWh' }));
      const series = [{ entity: 'sensor.energy', type: 'column', statistics: { type: 'change', period: 'day' } }];
      expect(getEntitySuggestion(hass, 'sensor.energy')).toEqual([
        {
          label: 'Last 7 days',
          config: { type: 'custom:apexcharts-card', graph_span: '7d', span: { end: 'day' }, series },
        },
        {
          label: 'Last 30 days',
          config: { type: 'custom:apexcharts-card', graph_span: '30d', span: { end: 'day' }, series },
        },
      ]);
    }
  });

  it('suggests an hourly mean over 24 hours and a daily mean over 7 days for a measurement', () => {
    const hass = hassWith(entity('sensor.temp', { state_class: 'measurement', unit_of_measurement: '°C' }));
    expect(getEntitySuggestion(hass, 'sensor.temp')).toEqual([
      {
        label: 'Last 24 hours',
        config: {
          type: 'custom:apexcharts-card',
          graph_span: '24h',
          series: [{ entity: 'sensor.temp', statistics: { type: 'mean', period: 'hour' } }],
        },
      },
      {
        label: 'Last 7 days',
        config: {
          type: 'custom:apexcharts-card',
          graph_span: '7d',
          span: { end: 'day' },
          series: [{ entity: 'sensor.temp', statistics: { type: 'mean', period: 'day' } }],
        },
      },
    ]);
  });

  it('suggests a 24 hour line for other numeric entities', () => {
    const hass = hassWith(
      entity('sensor.no_stats', { unit_of_measurement: 'W' }),
      entity('counter.visits'),
      entity('input_number.target'),
      entity('number.volume'),
    );
    for (const id of ['sensor.no_stats', 'counter.visits', 'input_number.target', 'number.volume']) {
      expect(getEntitySuggestion(hass, id)).toEqual({
        config: {
          type: 'custom:apexcharts-card',
          graph_span: '24h',
          series: [{ entity: id, group_by: { func: 'avg' } }],
        },
      });
    }
  });
});
