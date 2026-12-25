import { HomeAssistant } from 'custom-card-helpers';
import { isConnectionLost } from 'home-assistant-js-websocket';
import { ChartCardDataActionConfig, ChartCardExternalConfig } from '../types/types-config';
import { errorText } from '../utils/utils';
import { evalString, isTemplate } from './eval-hass';

// A series' `data_action`: a Home Assistant action that returns data (weather.get_forecasts, calendar.get_events...),
// which the data_generator gets as `response`.

/** The action failed, or the code in its options: the card shows the message */
export class DataActionError extends Error {}

// The requests without an answer yet: the series that ask for the same thing at once share it
const waiting = new Map<string, Promise<string>>();

/** Performs the action for the window of the chart and gives its answer. `hass`: see liveHass */
export async function callDataAction(
  config: ChartCardDataActionConfig,
  entity: string,
  hass: HomeAssistant,
  start: Date,
  end: Date,
): Promise<unknown> {
  try {
    const { action, target, data } = resolve(config, (code) =>
      (evalString(code, hass, 'start, end') as (start: Date, end: Date) => unknown)(start, end),
    ) as ChartCardDataActionConfig;
    const [domain, service] = action.split('.');
    // Home Assistant refuses a target for an action that takes none
    const ownTarget = hass.services[domain]?.[service]?.target && !(data as { entity_id?: unknown } | undefined)?.entity_id;
    const request = {
      type: 'call_service',
      domain,
      service,
      service_data: data,
      target: target ?? (ownTarget ? { entity_id: entity } : undefined),
      // Also makes Home Assistant refuse the actions that return nothing, like light.turn_on
      return_response: true,
    };
    const key = JSON.stringify(request);
    let answer = waiting.get(key);
    if (!answer) {
      answer = hass
        .callWS<{ response: unknown }>(request)
        .then(({ response }) => JSON.stringify(response))
        .finally(() => waiting.delete(key));
      waiting.set(key, answer);
    }
    // A copy for each series: its code may change it, with a sort for example
    return JSON.parse(await answer);
  } catch (e) {
    const message = `data_action ${config.action}: ${errorText(e)}`;
    // Home Assistant itself tells that the connection is lost
    throw isConnectionLost(e) ? new Error(message) : new DataActionError(message);
  }
}

// A copy of the value with its `[[[ ]]]` code run
function resolve(value: unknown, run: (code: string) => unknown): unknown {
  if (isTemplate(value)) return run(value as string) ?? undefined;
  if (Array.isArray(value)) return value.map((sub) => resolve(sub, run));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, sub]) => [key, resolve(sub, run)]));
}

export function dataActionConfigError(config: ChartCardExternalConfig): string | undefined {
  const index = config.series.findIndex((serie) => serie.data_action && !serie.data_generator);
  return index < 0 ? undefined : `series[${index}]: data_action needs a data_generator, which makes the points from its answer`;
}
