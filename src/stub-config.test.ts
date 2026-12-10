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

const header = { show: true, title: 'ApexCharts-Card', show_states: true, colorize_states: true };
const layout = 'modern';

describe('stubConfig, the card the card picker adds', () => {
  // New cards get the modern look, existing ones keep theirs
  it("charts the history of the first two numeric sensors, the dashboard's first", () => {
    expect(stubConfig(hass, ['light.kitchen', 'sensor.text', 'sensor.power'], ['sensor.temp', 'sensor.humidity'])).toEqual({
      layout,
      header,
      series: [{ entity: 'sensor.power' }, { entity: 'sensor.temp', type: 'column' }],
    });
  });

  it('has no series without a numeric sensor', () => {
    expect(stubConfig(hass, ['sensor.text'], ['sensor.missing'])).toEqual({ layout, header, series: [] });
  });
});
