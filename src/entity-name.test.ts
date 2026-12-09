import { describe, expect, it, vi } from 'vitest';
import { HassEntity } from 'home-assistant-js-websocket';
import { HomeAssistant } from 'custom-card-helpers';
import { atLeastVersion, entityNameFormatterChanged, formatEntityName, withSeriesName } from './entity-name';
import { computeName, seriesNames } from './utils';
import { ChartCardSeriesExternalConfig } from './types-config';
import { createCheckers } from 'ts-interface-checker';
import exportedTypeSuite from './types-config-ti';

const entity = {
  entity_id: 'sensor.living_room_temperature',
  attributes: { friendly_name: 'Living room Thermostat Temperature' },
} as unknown as HassEntity;

// HA's formatter, simplified: the parts it knows for the entity above
const PARTS: Record<string, string> = { entity: 'Temperature', device: 'Thermostat', area: 'Living room' };
const formatter = vi.fn((_: HassEntity, name?: unknown) => {
  if (!name) return 'Temperature';
  const items = (Array.isArray(name) ? name : [name]) as { type: string; text?: string }[];
  return items
    .map((item) => (item.type === 'text' ? item.text : PARTS[item.type]))
    .filter((part) => part)
    .join(' ');
});

function makeHass(version: string | undefined, withFormatter = true): HomeAssistant {
  return {
    states: { [entity.entity_id]: entity },
    config: { version },
    ...(withFormatter ? { formatEntityName: formatter } : {}),
  } as unknown as HomeAssistant;
}

describe('atLeastVersion', () => {
  it('compares the major and minor versions', () => {
    expect(atLeastVersion('2025.11.0', 2025, 11)).toBe(true);
    expect(atLeastVersion('2025.12.0b1', 2025, 11)).toBe(true);
    expect(atLeastVersion('2026.1.0', 2025, 11)).toBe(true);
    expect(atLeastVersion('2025.10.4', 2025, 11)).toBe(false);
    expect(atLeastVersion('2024.12.0', 2025, 11)).toBe(false);
  });

  it('works with dev versions', () => {
    expect(atLeastVersion('2026.1.0.dev0', 2025, 11)).toBe(true);
  });
});

describe('formatEntityName', () => {
  it('shows the same name as the Home Assistant cards when no name is set', () => {
    expect(formatEntityName(makeHass('2025.11.0'), entity, undefined)).toBe('Temperature');
  });

  it('builds the name from its parts', () => {
    const name = [{ type: 'area' as const }, { type: 'entity' as const }];
    expect(formatEntityName(makeHass('2025.11.0'), entity, name)).toBe('Living room Temperature');
  });

  it('accepts a single part', () => {
    expect(formatEntityName(makeHass('2025.11.0'), entity, { type: 'device' })).toBe('Thermostat');
  });

  it('mixes parts and text', () => {
    const name = [{ type: 'text' as const, text: 'Temperature in' }, { type: 'area' as const }];
    expect(formatEntityName(makeHass('2025.11.0'), entity, name)).toBe('Temperature in Living room');
  });

  it('joins text-only parts without needing the entity or Home Assistant', () => {
    const name = [
      { type: 'text' as const, text: 'Text' },
      { type: 'text' as const, text: 'only' },
    ];
    expect(formatEntityName(undefined, undefined, name)).toBe('Text only');
  });

  it('uses the friendly name before Home Assistant 2025.11', () => {
    expect(formatEntityName(makeHass('2025.10.4'), entity, undefined)).toBe('Living room Thermostat Temperature');
    expect(formatEntityName(makeHass('2025.10.4'), entity, [{ type: 'area' }])).toBe(
      'Living room Thermostat Temperature',
    );
  });

  it('uses the friendly name when Home Assistant has no name formatter', () => {
    expect(formatEntityName(makeHass('2025.11.0', false), entity, undefined)).toBe(
      'Living room Thermostat Temperature',
    );
    expect(formatEntityName(makeHass(undefined), entity, undefined)).toBe('Living room Thermostat Temperature');
  });

  it('uses the entity id without a friendly name', () => {
    const bare = { entity_id: 'sensor.bare', attributes: {} } as unknown as HassEntity;
    expect(formatEntityName(makeHass('2025.10.0'), bare, undefined)).toBe('sensor.bare');
  });

  it('returns an empty name without an entity', () => {
    expect(formatEntityName(makeHass('2025.11.0'), undefined, undefined)).toBe('');
    expect(formatEntityName(makeHass('2025.11.0'), undefined, [{ type: 'area' }])).toBe('');
  });
});

describe('entityNameFormatterChanged', () => {
  it('is true when Home Assistant replaces its name formatter (an entity, device or area was renamed)', () => {
    const before = makeHass('2025.11.0');
    const after = { ...before, formatEntityName: vi.fn() } as unknown as HomeAssistant;
    expect(entityNameFormatterChanged(before, after)).toBe(true);
  });

  it('is false when the formatter is the same, or on the first hass', () => {
    const before = makeHass('2025.11.0');
    expect(entityNameFormatterChanged(before, { ...before } as HomeAssistant)).toBe(false);
    expect(entityNameFormatterChanged(undefined, before)).toBe(false);
  });
});

describe('withSeriesName', () => {
  it("replaces the name from all_series_config with the series' own", () => {
    const merged = { name: { type: 'area', text: 'x' } } as unknown as ChartCardSeriesExternalConfig;
    const serie = { name: { type: 'device' } } as unknown as ChartCardSeriesExternalConfig;
    expect(withSeriesName(merged, serie).name).toEqual({ type: 'device' });
  });

  it('keeps the name from all_series_config when the series has none', () => {
    const merged = { entity: 'sensor.a', name: [{ type: 'area' }] } as unknown as ChartCardSeriesExternalConfig;
    expect(withSeriesName(merged, { entity: 'sensor.a' }).name).toEqual([{ type: 'area' }]);
  });
});

describe('computeName', () => {
  const series = (name?: unknown, extra = {}) =>
    [{ entity: entity.entity_id, name, ...extra }] as unknown as ChartCardSeriesExternalConfig[];

  it('uses the name set in the series as is', () => {
    expect(computeName(0, series('Inside'), makeHass('2025.11.0'), entity)).toBe('Inside');
  });

  it('follows Home Assistant when no name is set', () => {
    expect(computeName(0, series(), makeHass('2025.11.0'), entity)).toBe('Temperature');
  });

  it('builds the name from parts', () => {
    expect(computeName(0, series([{ type: 'area' }, { type: 'entity' }]), makeHass('2025.11.0'), entity)).toBe(
      'Living room Temperature',
    );
  });

  it('still adds the offset', () => {
    const offset = series([{ type: 'area' }], { offset: '-1d', show: { offset_in_name: true } });
    expect(computeName(0, offset, makeHass('2025.11.0'), entity)).toBe('Living room (-1d)');
  });

  it('is empty without the entity, unless the name is only text', () => {
    expect(computeName(0, series(), makeHass('2025.11.0'), undefined)).toBe('');
    expect(computeName(0, series([{ type: 'text', text: 'Mine' }]), makeHass('2025.11.0'), undefined)).toBe('Mine');
  });

  it('names the series the chart knows', () => {
    expect(seriesNames(series([{ type: 'area' }]), makeHass('2025.11.0'))).toEqual(['Living room']);
  });
});

describe('config validation', () => {
  const check = (name: unknown) =>
    createCheckers(exportedTypeSuite).ChartCardExternalConfig.strictCheck({
      type: 'custom:apexcharts-card',
      series: [{ entity: 'sensor.a', name }],
    });

  it('accepts a text, a part or a list of parts as name', () => {
    expect(() => check('Inside')).not.toThrow();
    expect(() => check({ type: 'device' })).not.toThrow();
    expect(() => check([{ type: 'area' }, { type: 'entity' }, { type: 'text', text: 'now' }])).not.toThrow();
    expect(() => check([{ type: 'parent_device' }, { type: 'floor' }])).not.toThrow();
  });

  it('rejects unknown parts and text parts without text', () => {
    expect(() => check([{ type: 'room' }])).toThrow();
    expect(() => check([{ type: 'text' }])).toThrow();
  });
});
