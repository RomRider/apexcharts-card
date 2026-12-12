import { HassEntityStates } from 'home-assistant-js-websocket';
import { HomeAssistant } from 'custom-card-helpers';

// The `hass` that the code of `EVAL:` sees, and the entities it read through `hass.states`.
export interface TrackedHass {
  hass: HomeAssistant;
  entities: Set<string>;
}

// `EVAL:` code runs once, maybe before the card has received hass. The `hass` it gets reads the card's hass
// of the moment instead, so that a function such as a formatter sees the current states each time
// ApexCharts calls it. Before the card has one, it has no keys.
// Each entity read through `hass.states` (a key with a dot, like button-card) is added to `entities`, so that
// the card can redraw the chart when one of them changes.
export function liveHass(getHass: () => HomeAssistant | undefined): TrackedHass {
  const entities = new Set<string>();
  const currentStates = (): HassEntityStates | undefined => getHass()?.states;
  const states = new Proxy({} as HassEntityStates, {
    get: (_, key) => {
      if (typeof key === 'string' && key.includes('.')) entities.add(key);
      const current = currentStates();
      return current ? Reflect.get(current, key) : undefined;
    },
    has: (_, key) => Reflect.has(currentStates() || {}, key),
    ownKeys: () => Reflect.ownKeys(currentStates() || {}),
    getOwnPropertyDescriptor: (_, key) => describe(currentStates() || {}, key),
  });
  const current = (): object => getHass() || {};
  const hass = new Proxy({} as HomeAssistant, {
    get: (_, key) => {
      const value = Reflect.get(current(), key);
      return key === 'states' && value ? states : value;
    },
    has: (_, key) => Reflect.has(current(), key),
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor: (_, key) => {
      const descriptor = describe(current(), key);
      return descriptor && key === 'states' && 'value' in descriptor ? { ...descriptor, value: states } : descriptor;
    },
  });
  return { hass, entities };
}

// A proxy can only report the properties of its empty target as configurable
function describe(target: object, key: string | symbol): PropertyDescriptor | undefined {
  const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
  return descriptor && { ...descriptor, configurable: true };
}

// Whether one of `entities` changed between two `hass.states`. Without previous states, nothing has been drawn
// with them yet.
export function trackedEntityChanged(
  entities: Set<string>,
  previous: HassEntityStates | undefined,
  current: HassEntityStates | undefined,
): boolean {
  if (!previous || !current || previous === current) return false;
  for (const entity of entities) {
    if (previous[entity] !== current[entity]) return true;
  }
  return false;
}

// Runs the code of an `EVAL:` string and returns its result. Any other string comes back as it is.
// Not strict, like the indirect `eval` this used to be: the code sees the globals, and `hass`.
export function evalString(value: string, hass: HomeAssistant): unknown {
  const code = value.trim();
  if (!code.startsWith('EVAL:')) return value;
  return new Function('hass', `return (${code.slice(5)});`)(hass);
}

// A text option that may be `EVAL:` code giving a function of `args` and `hass`: the function's result as text,
// undefined when it gives none. Any other value comes back as it is.
export function evalText(value: string | undefined, hass: HomeAssistant, ...args: unknown[]): string | undefined {
  if (!value?.trim().startsWith('EVAL:')) return value;
  const result = (evalString(value, hass) as (...a: unknown[]) => unknown)(...args, hass);
  return result == null ? undefined : String(result);
}
