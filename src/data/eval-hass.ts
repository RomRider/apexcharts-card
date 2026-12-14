import { HassEntityStates } from 'home-assistant-js-websocket';
import { HomeAssistant } from 'custom-card-helpers';

// The `hass` that code (`[[[ ]]]` or `EVAL:`) sees, and the entities it read through `hass.states`.
export interface TrackedHass {
  hass: HomeAssistant;
  entities: Set<string>;
}

// What a card gives its code besides hass: itself as `this`, and its `variables` as written
export interface CodeScope {
  card?: unknown;
  variables?: Record<string, unknown>;
}

// The scope rides on the hass that liveHass makes, so that code gets it wherever that hass is passed
const SCOPE = Symbol('code scope');

// Code runs once, maybe before the card has received hass. The `hass` it gets reads the card's hass
// of the moment instead, so that a function such as a formatter sees the current states each time
// ApexCharts calls it. Before the card has one, it has no keys.
// Each entity read through `hass.states` (a key with a dot, like button-card) is added to `entities`, so that
// the card can redraw the chart when one of them changes.
export function liveHass(getHass: () => HomeAssistant | undefined, scope: CodeScope = {}): TrackedHass {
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
      if (key === SCOPE) return scope;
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

// `[[[ body ]]]`, like button-card: JavaScript code whose `return` gives the result
const TEMPLATE = /^\[\[\[([\s\S]*)\]\]\]$/;

// Whether a value is `[[[ ]]]` code
export function isTemplate(value: unknown): boolean {
  return typeof value === 'string' && TEMPLATE.test(value.trim());
}

// Whether a value is code: `[[[ ]]]`, or the deprecated `EVAL:`
export function isCode(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  return text.startsWith('EVAL:') || TEMPLATE.test(text);
}

// Runs code and returns its result. Any other string comes back as it is.
// - `EVAL:` code is an expression: its value.
// - `[[[ body ]]]` gets `hass`, `states` and `user`. With `params` (how the option names its arguments, eg. 'min, max'): the function of them whose
//   body it is, as `EVAL:function (min, max) { body }` would give. Without `params`: what the body returns.
// Not strict, like the indirect `eval` this used to be: the code sees the globals, and `hass`.
export function evalString(value: string, hass: HomeAssistant, params?: string): unknown {
  const code = value.trim();
  if (code.startsWith('EVAL:')) return new Function('hass', `return (${code.slice(5)});`)(hass);
  const body = code.match(TEMPLATE)?.[1];
  if (body === undefined) return value;
  // Like button-card, the code also gets `states` and `user`, read from `hass` when it runs, `variables`, and the card as `this`
  const states = statesOf(hass);
  const { card } = scopeOf(hass);
  const variables = variablesOf(hass);
  if (params === undefined) {
    return new Function('hass', 'states', 'user', 'variables', body).call(card, hass, states, hass.user, variables);
  }
  // The body ends on its own line: a comment on its last line would hide the closing brace
  return new Function(
    'hass',
    'states',
    'variables',
    `return function (${params}) { var user = hass.user;${body}\n}.bind(this);`,
  ).call(card, hass, states, variables);
}

function scopeOf(hass: HomeAssistant): CodeScope {
  return (hass as unknown as Record<symbol, CodeScope | undefined>)[SCOPE] ?? {};
}

// The card's `variables`, as code reads them: a `[[[ ]]]` one runs each time it is read, with the same hass (so
// that the entities it reads are followed too), and can read the others in any order, like button-card.
const variableViews = new WeakMap<HomeAssistant, Record<string, unknown>>();
export function variablesOf(hass: HomeAssistant): Record<string, unknown> {
  let view = variableViews.get(hass);
  if (view) return view;
  const own = scopeOf(hass).variables ?? {};
  const reading = new Set<string | symbol>();
  view = new Proxy(own, {
    get: (_, key) => {
      const value = Reflect.get(own, key);
      if (!isTemplate(value)) return value;
      if (reading.has(key)) throw new Error(`variables.${String(key)} reads itself`);
      reading.add(key);
      try {
        return evalString(value as string, hass);
      } finally {
        reading.delete(key);
      }
    },
  });
  variableViews.set(hass, view);
  return view;
}

// `hass.states` of the moment the code reads it: the code may be made before the card has hass
function statesOf(hass: HomeAssistant): HassEntityStates {
  const current = (): HassEntityStates => hass.states || {};
  return new Proxy({} as HassEntityStates, {
    get: (_, key) => Reflect.get(current(), key),
    has: (_, key) => Reflect.has(current(), key),
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor: (_, key) => describe(current(), key),
  });
}

// A text option that may be code giving a function of `args` (named `params` in `[[[ ]]]`) and `hass`: the
// function's result as text, undefined when it gives none. Any other value comes back as it is.
export function evalText(
  value: string | undefined,
  hass: HomeAssistant,
  params: string,
  ...args: unknown[]
): string | undefined {
  if (!value || !isCode(value)) return value;
  const result = (evalString(value, hass, params) as (...a: unknown[]) => unknown)(...args, hass);
  return result == null ? undefined : String(result);
}

// Whether a config still has deprecated `EVAL:` code somewhere
export function usesEval(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().startsWith('EVAL:');
  if (value === null || typeof value !== 'object') return false;
  return Object.values(value).some(usesEval);
}
