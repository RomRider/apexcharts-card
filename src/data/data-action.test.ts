import { describe, expect, it, vi } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { ERR_CONNECTION_LOST } from 'home-assistant-js-websocket';
import { callDataAction, DataActionError, dataActionConfigError } from './data-action';
import { CodeScope, liveHass } from './eval-hass';

const START = new Date('2026-12-20T00:00:00Z');
const END = new Date('2026-12-27T00:00:00Z');

// `answer`: what Home Assistant gives back for the request, or throws
function setup(answer: (request: any) => unknown = () => ({}), scope: CodeScope = {}) {
  const callWS = vi.fn(async (request: any) => ({ context: {}, response: await answer(request) }));
  const hass = {
    states: { 'input_select.type': { state: 'hourly' } },
    services: { weather: { get_forecasts: { target: {} } }, recorder: { get_statistics: {} } },
    callWS,
  } as unknown as HomeAssistant;
  const live = liveHass(() => hass, scope).hass;
  return { callWS, call: (config: any) => callDataAction(config, 'weather.home', live, START, END) };
}
// What was sent, as Home Assistant reads it
const sent = (callWS: any, index = 0) => JSON.parse(JSON.stringify(callWS.mock.calls[index][0]));

describe('callDataAction', () => {
  it("performs the action on the series' entity and gives its answer", async () => {
    const { callWS, call } = setup(() => ({ 'weather.home': { forecast: [1] } }));
    expect(await call({ action: 'weather.get_forecasts', data: { type: 'daily' } })).toEqual({ 'weather.home': { forecast: [1] } });
    expect(sent(callWS)).toEqual({
      type: 'call_service',
      domain: 'weather',
      service: 'get_forecasts',
      service_data: { type: 'daily' },
      target: { entity_id: 'weather.home' },
      return_response: true,
    });
  });

  it('keeps the target of the config', async () => {
    const { callWS, call } = setup();
    await call({ action: 'weather.get_forecasts', target: { area_id: 'garden' } });
    expect(sent(callWS).target).toEqual({ area_id: 'garden' });
  });

  it.each([
    ['the action takes none', { action: 'recorder.get_statistics' }],
    ['the data has the entity', { action: 'weather.get_forecasts', data: { entity_id: 'weather.other' } }],
    ['Home Assistant does not know the action', { action: 'weather.nope' }],
  ])('adds no target when %s', async (_, config) => {
    const { callWS, call } = setup();
    await call(config);
    expect(sent(callWS)).not.toHaveProperty('target');
  });

  it('runs the [[[ ]]] code at any depth, with the window and the usual names', async () => {
    const { callWS, call } = setup(undefined, { variables: { days: 7 } });
    await call({
      action: '[[[ return "weather.get_forecasts" ]]]',
      target: { entity_id: ['[[[ return "weather.a" ]]]'] },
      data: {
        type: "[[[ return states['input_select.type'].state ]]]",
        start_date_time: '[[[ return start ]]]',
        end_date_time: '[[[ return end ]]]',
        more: { days: '[[[ return variables.days ]]]', unset: '[[[ return; ]]]' },
      },
    });
    expect(sent(callWS)).toMatchObject({ domain: 'weather', service: 'get_forecasts', target: { entity_id: ['weather.a'] } });
    expect(sent(callWS).service_data).toEqual({
      type: 'hourly',
      start_date_time: START.toISOString(),
      end_date_time: END.toISOString(),
      more: { days: 7 },
    });
  });

  it('asks once for the series that want the same at once, and gives each its own copy', async () => {
    const { callWS, call } = setup(() => ({ list: [2, 1] }));
    const config = { action: 'weather.get_forecasts', data: { type: 'daily' } };
    const [first, second] = (await Promise.all([call(config), call({ ...config })])) as { list: number[] }[];
    await call({ ...config, data: { type: 'hourly' } });
    expect(callWS).toHaveBeenCalledTimes(2);
    first.list.sort();
    expect(second.list).toEqual([2, 1]);
    // The next update has new data
    await call(config);
    expect(callWS).toHaveBeenCalledTimes(3);
  });

  it("fails with Home Assistant's message, then asks again", async () => {
    let fails = true;
    const { call } = setup(() => {
      if (fails) throw { code: 'service_validation_error', message: 'Validation error: no hourly forecast' };
      return { ok: true };
    });
    const error: any = await call({ action: 'weather.get_forecasts' }).catch((e) => e);
    expect(error).toBeInstanceOf(DataActionError);
    expect(error.message).toBe('data_action weather.get_forecasts: Validation error: no hourly forecast');
    fails = false;
    expect(await call({ action: 'weather.get_forecasts' })).toEqual({ ok: true });
  });

  it('fails with the message of its code', async () => {
    const { call, callWS } = setup();
    await expect(call({ action: 'weather.get_forecasts', data: { type: '[[[ return nope ]]]' } })).rejects.toThrow(
      'data_action weather.get_forecasts: nope is not defined',
    );
    expect(callWS).not.toHaveBeenCalled();
  });

  // Home Assistant shows it already
  it("isn't a failed action when the connection is lost", async () => {
    const { call } = setup(() => {
      throw { type: 'result', success: false, error: { code: ERR_CONNECTION_LOST, message: 'Connection lost' } };
    });
    const error: any = await call({ action: 'weather.get_forecasts' }).catch((e) => e);
    expect(error).not.toBeInstanceOf(DataActionError);
    expect(error.message).toBe('data_action weather.get_forecasts: Connection lost');
  });
});

describe('dataActionConfigError', () => {
  const data_action = { action: 'weather.get_forecasts' };
  it('needs a data_generator', () => {
    const series = (...list: any[]) => ({ type: '', series: list }) as any;
    expect(dataActionConfigError(series({}, { data_action }))).toBe('series[1]: data_action needs a data_generator, which makes the points from its answer');
    expect(dataActionConfigError(series({}, { data_action, data_generator: 'return [];' }))).toBeUndefined();
  });
});
