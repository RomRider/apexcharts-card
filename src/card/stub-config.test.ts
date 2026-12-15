import { describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { stubConfig } from './stub-config';

const hass = {
  states: {
    'sensor.temp': { state: '21.5' },
    'sensor.power': { state: '300' },
    'sensor.humidity': { state: '40' },
    'sensor.text': { state: 'on' },
    'light.kitchen': { state: '1' },
  },
} as unknown as HomeAssistant;

const header = { title: 'ApexCharts-Card' };
const group_by = { func: 'avg', duration: '1h' };

describe('stubConfig, the card the card picker adds', () => {
  it("charts the hourly averages of the first two numeric sensors, the dashboard's first", () => {
    expect(stubConfig(hass, ['light.kitchen', 'sensor.text', 'sensor.power'], ['sensor.temp', 'sensor.humidity'])).toEqual({
      header,
      series: [
        { entity: 'sensor.power', group_by },
        { entity: 'sensor.temp', type: 'column', group_by },
      ],
    });
  });

  it('has no series without a numeric sensor', () => {
    expect(stubConfig(hass, ['sensor.text'], ['sensor.missing'])).toEqual({ header, series: [] });
  });
});
