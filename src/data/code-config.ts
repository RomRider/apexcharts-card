import { HomeAssistant } from 'custom-card-helpers';
import { evalString, isTemplate, liveHass } from './eval-hass';

// `[[[ ]]]` code in any option of the card's config: the card runs it before reading the config, and again when
// an entity it read changes. The value is what the code returns; an option whose code returns nothing is not set.

type Path = (string | number)[];

// The options that run their code themselves, as a function of their own values (see eval-hass), and `EVAL:`.
// `*` is any position in a list. A path ends with one of these, wherever it is (a preset's config too).
const OWN_CODE: Path[] = [
  ['variables'],
  ['apex_config'],
  ['transform'],
  ['data_generator'],
  ['data_action'],
  ['yaxis', '*', 'min'],
  ['yaxis', '*', 'max'],
  ['color_threshold', '*', 'value'],
  ['now', 'label'],
  ['now', 'color'],
  ['modern_tooltip', 'time_format'],
  ['modern_tooltip', 'custom'],
  ['presets', '*', 'skip'],
  ['presets', '*', 'range_label'],
];

function ownCode(path: Path): boolean {
  return OWN_CODE.some(
    (own) =>
      own.length <= path.length &&
      own.every((key, i) => {
        const at = path[path.length - own.length + i];
        return key === '*' ? typeof at === 'number' : key === at;
      }),
  );
}

// `series[0].name`
function pathText(path: Path): string {
  return path.map((key, i) => (typeof key === 'number' ? `[${key}]` : i ? `.${key}` : key)).join('');
}

// Whether the config has `[[[ ]]]` code for the card to run before reading it
export function hasCode(value: unknown, path: Path = []): boolean {
  if (ownCode(path)) return false;
  if (isTemplate(value)) return true;
  if (value === null || typeof value !== 'object') return false;
  return Object.entries(value).some(([key, sub]) => hasCode(sub, [...path, Array.isArray(value) ? Number(key) : key]));
}

// A copy of the config with its `[[[ ]]]` code replaced by what it returns, and the entities the code read.
// Throws on code that fails, naming its option.
// `card` is `this` in the code.
export function resolveCode<T>(
  config: T,
  getHass: () => HomeAssistant | undefined,
  card?: unknown,
): { config: T; read: Set<string> } {
  const { variables } = config as { variables?: Record<string, unknown> };
  const tracked = liveHass(getHass, { card, variables });
  const resolve = (value: unknown, path: Path): unknown => {
    if (ownCode(path)) return value;
    if (isTemplate(value)) {
      try {
        return evalString(value as string, tracked.hass) ?? undefined;
      } catch (e) {
        throw new Error(`${pathText(path)}: ${e instanceof Error ? e.message : e}`);
      }
    }
    if (Array.isArray(value)) return value.map((sub, i) => resolve(sub, [...path, i]));
    if (value === null || typeof value !== 'object') return value;
    const result: Record<string, unknown> = {};
    Object.entries(value).forEach(([key, sub]) => {
      const resolved = resolve(sub, [...path, key]);
      if (resolved !== undefined) result[key] = resolved;
    });
    return result;
  };
  return { config: resolve(config, []) as T, read: tracked.entities };
}
