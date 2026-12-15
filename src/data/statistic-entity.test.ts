import { describe, expect, it, vi } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { HassEntityState } from 'home-assistant-js-websocket';
import {
  STATISTICS_REFRESH_INTERVAL,
  headerActions,
  lookUpStatistics,
  refreshInterval,
  statisticEntity,
  statisticIdsToLookUp,
  withStatisticEntities,
} from './statistic-entity';

const entity = (id: string, state = '1') => ({ entity_id: id, state, attributes: {} }) as unknown as HassEntityState;

const hassWith = (states: Record<string, HassEntityState>, callWS?: (msg: unknown) => Promise<unknown>) =>
  ({ states, language: 'en', callWS }) as unknown as HomeAssistant;

describe('statisticIdsToLookUp', () => {
  const states = { 'sensor.a': entity('sensor.a') };

  it('lists the statistics series whose entity does not exist, once each', () => {
    const series = [
      { entity: 'sensor.a', statistics: {} },
      { entity: 'gazpar:consumption', statistics: { type: 'sum' } },
      { entity: 'sensor.removed', statistics: {} },
      { entity: 'gazpar:consumption', statistics: { type: 'state' } },
    ];
    expect(statisticIdsToLookUp(series, states, {})).toEqual(['gazpar:consumption', 'sensor.removed']);
  });

  it('leaves out series without statistics: a missing entity stays an error', () => {
    expect(statisticIdsToLookUp([{ entity: 'sensor.missing' }], states, {})).toEqual([]);
  });

  it('leaves out the ids already looked up, found or not', () => {
    const series = [
      { entity: 'gazpar:found', statistics: {} },
      { entity: 'gazpar:unknown', statistics: {} },
    ];
    expect(statisticIdsToLookUp(series, states, { 'gazpar:found': entity('gazpar:found'), 'gazpar:unknown': null })).toEqual(
      [],
    );
  });
});

describe('statisticEntity', () => {
  it('takes its name and unit from the statistic', () => {
    const standIn = statisticEntity({
      statistic_id: 'gazpar:consumption',
      name: 'Gas consumption',
      statistics_unit_of_measurement: 'm³',
      display_unit_of_measurement: 'm³',
    });
    expect(standIn.entity_id).toBe('gazpar:consumption');
    expect(standIn.attributes.friendly_name).toBe('Gas consumption');
    expect(standIn.attributes.unit_of_measurement).toBe('m³');
  });

  it('is named after the statistic id when the statistic has no name', () => {
    const standIn = statisticEntity({ statistic_id: 'sensor.removed', name: null, statistics_unit_of_measurement: null });
    expect(standIn.attributes.friendly_name).toBe('sensor.removed');
    expect(standIn.attributes.unit_of_measurement).toBeUndefined();
  });

  it('has no state of its own', () => {
    expect(statisticEntity({ statistic_id: 'gazpar:consumption' }).state).toBe('unknown');
  });
});

describe('lookUpStatistics', () => {
  it('asks the recorder for the statistics, null for those it does not know', async () => {
    const callWS = vi.fn().mockResolvedValue([
      { statistic_id: 'gazpar:consumption', name: 'Gas', statistics_unit_of_measurement: 'kWh' },
    ]);
    const found = await lookUpStatistics(hassWith({}, callWS), ['gazpar:consumption', 'gazpar:typo']);
    expect(callWS).toHaveBeenCalledWith({
      type: 'recorder/get_statistics_metadata',
      statistic_ids: ['gazpar:consumption', 'gazpar:typo'],
    });
    expect(found?.['gazpar:consumption']?.attributes.friendly_name).toBe('Gas');
    expect(found?.['gazpar:typo']).toBeNull();
  });

  it("doesn't know when the question fails", async () => {
    const callWS = vi.fn().mockRejectedValue({ code: 3, message: 'Connection lost' });
    expect(await lookUpStatistics(hassWith({}, callWS), ['gazpar:consumption'])).toBeUndefined();
  });

  it('finds nothing without a recorder', async () => {
    const callWS = vi.fn().mockRejectedValue({ code: 'unknown_command' });
    expect(await lookUpStatistics(hassWith({}, callWS), ['gazpar:consumption'])).toEqual({ 'gazpar:consumption': null });
  });
});

describe('withStatisticEntities', () => {
  it('is the same hass when there is no statistic entity', () => {
    const hass = hassWith({ 'sensor.a': entity('sensor.a') });
    expect(withStatisticEntities(hass, {})).toBe(hass);
    expect(withStatisticEntities(hass, { 'gazpar:unknown': null })).toBe(hass);
  });

  it('adds the statistic entities to the states, keeping the rest of hass', async () => {
    const callWS = vi.fn().mockResolvedValue('ok');
    const a = entity('sensor.a');
    const standIn = entity('gazpar:consumption', 'unknown');
    const hass = withStatisticEntities(hassWith({ 'sensor.a': a }, callWS), { 'gazpar:consumption': standIn });
    expect(hass.states['sensor.a']).toBe(a);
    expect(hass.states['gazpar:consumption']).toBe(standIn);
    expect(hass.language).toBe('en');
    expect(await hass.callWS({ type: 'x' })).toBe('ok');
  });

  it('never hides a real entity', () => {
    const real = entity('sensor.back');
    const hass = withStatisticEntities(hassWith({ 'sensor.back': real }), {
      'sensor.back': entity('sensor.back', 'unknown'),
    });
    expect(hass.states['sensor.back']).toBe(real);
  });
});

describe('refreshInterval', () => {
  it('keeps update_interval when there is one', () => {
    expect(refreshInterval(60000, true)).toBe(60000);
    expect(refreshInterval(60000, false)).toBe(60000);
  });

  it('refreshes statistics without an entity on their own, since nothing else would', () => {
    expect(refreshInterval(undefined, true)).toBe(STATISTICS_REFRESH_INTERVAL);
    expect(STATISTICS_REFRESH_INTERVAL).toBe(5 * 60 * 1000);
  });

  it('does not refresh on a timer otherwise', () => {
    expect(refreshInterval(undefined, false)).toBeUndefined();
  });
});

describe('headerActions', () => {
  it('does nothing on a tap by default: there is no entity to show', () => {
    expect(headerActions(undefined, true)).toEqual({ tap_action: { action: 'none' } });
  });

  it('keeps the actions the series sets', () => {
    const actions = { tap_action: { action: 'navigate' as const, navigation_path: '/energy' } };
    expect(headerActions(actions, true)).toBe(actions);
  });

  it('keeps the default of a series with an entity', () => {
    expect(headerActions(undefined, false)).toBeUndefined();
  });

  it('with layout: modern, hides or shows the series on a tap, and opens more-info on a hold', () => {
    expect(headerActions(undefined, false, true)).toEqual({
      tap_action: { action: 'toggle-series' },
      hold_action: { action: 'more-info' },
    });
  });

  it('with layout: modern, has no more-info for a statistic without an entity', () => {
    expect(headerActions(undefined, true, true)).toEqual({ tap_action: { action: 'toggle-series' } });
  });

  it('with layout: modern, keeps the actions the series sets', () => {
    const actions = { tap_action: { action: 'more-info' as const } };
    expect(headerActions(actions, false, true)).toBe(actions);
  });
});
