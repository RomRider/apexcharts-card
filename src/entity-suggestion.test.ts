import { describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { HassEntityState } from 'home-assistant-js-websocket';
import { getEntitySuggestion } from './entity-suggestion';

const entity = (id: string, attributes: Record<string, unknown> = {}, state = '12') =>
  ({ entity_id: id, state, attributes }) as unknown as HassEntityState;

const hassWith = (...entities: HassEntityState[]) =>
  ({ states: Object.fromEntries(entities.map((e) => [e.entity_id, e])) }) as unknown as HomeAssistant;

describe('getEntitySuggestion', () => {
  it('suggests nothing for an entity whose history is not worth a chart', () => {
    const hass = hassWith(
      entity('button.restart', {}, '2026-12-10T10:00:00+00:00'),
      entity('sensor.last_boot', { device_class: 'timestamp' }, '2026-12-10T10:00:00+00:00'),
    );
    for (const id of ['button.restart', 'sensor.last_boot']) expect(getEntitySuggestion(hass, id)).toBeNull();
  });

  it('suggests a 24 hour timeline for an entity with states', () => {
    const ids = ['binary_sensor.door', 'light.kitchen', 'switch.plug', 'cover.garage', 'person.alex', 'input_select.mode'];
    const hass = hassWith(
      ...ids.map((id) => entity(id, {}, 'on')),
      entity('sensor.status', {}, 'ok'),
      entity('sensor.washer', { device_class: 'enum' }, 'unavailable'),
    );
    for (const id of [...ids, 'sensor.status', 'sensor.washer']) {
      expect(getEntitySuggestion(hass, id)).toEqual({
        config: { type: 'custom:apexcharts-card', chart_type: 'timeline', graph_span: '24h', series: [{ entity: id, show: { datalabels: true } }] },
      });
    }
  });

  it('suggests the current and target temperatures, and a timeline of what it does, for a thermostat', () => {
    const hass = hassWith(entity('climate.living', { current_temperature: 20, temperature: 21, hvac_action: 'heating' }, 'heat'));
    expect(getEntitySuggestion(hass, 'climate.living')).toEqual([
      {
        label: 'Temperature',
        config: {
          type: 'custom:apexcharts-card',
          graph_span: '24h',
          series: [
            { entity: 'climate.living', attribute: 'current_temperature', name: 'Current' },
            { entity: 'climate.living', attribute: 'temperature', name: 'Target', curve: 'stepline' },
          ],
        },
      },
      {
        label: 'Activity',
        config: {
          type: 'custom:apexcharts-card',
          chart_type: 'timeline',
          graph_span: '24h',
          series: [{ entity: 'climate.living', attribute: 'hvac_action', show: { datalabels: true } }],
        },
      },
    ]);
  });

  it('shows the modes of a thermostat that does not say what it does', () => {
    const hass = hassWith(entity('climate.basic', { current_temperature: 20, temperature: 21 }, 'heat'));
    expect((getEntitySuggestion(hass, 'climate.basic') as { config: unknown }[])[1].config).toMatchObject({
      series: [{ entity: 'climate.basic' }],
    });
  });

  it('shows the low and high targets of a thermostat that keeps a range', () => {
    const hass = hassWith(
      entity('climate.range', { current_temperature: 20, temperature: null, target_temp_low: 19, target_temp_high: 24 }, 'heat_cool'),
    );
    expect((getEntitySuggestion(hass, 'climate.range') as { config: unknown }[])[0].config).toMatchObject({
      series: [
        { entity: 'climate.range', attribute: 'current_temperature', name: 'Current' },
        { entity: 'climate.range', attribute: 'target_temp_low', name: 'Target low', curve: 'stepline' },
        { entity: 'climate.range', attribute: 'target_temp_high', name: 'Target high', curve: 'stepline' },
      ],
    });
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
      entity('sensor.random', {}, '42.5'),
    );
    for (const id of ['sensor.no_stats', 'counter.visits', 'input_number.target', 'number.volume', 'sensor.random']) {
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
