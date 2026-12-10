import { describe, expect, it } from 'vitest';
import { TArray, TIface, TName, TProp, TType } from 'ts-interface-checker';
import exportedTypeSuite from './types-config-ti';
import { cleanEditorConfig, configForm, FormField, NOT_IN_FORM, subFields } from './editor-schema';

// The interface a type of types-config.ts is, or is a list of
function ifaceOf(type: TType): TIface | undefined {
  if (type instanceof TName) return ifaceOf(exportedTypeSuite[type.name]);
  if (type instanceof TArray) return ifaceOf(type.ttype);
  return type instanceof TIface ? type : undefined;
}

// The options of an interface, with those of the interfaces it extends
function propsOf(iface: TIface): TProp[] {
  return [...iface.bases.flatMap((base) => propsOf(ifaceOf(new TName(base)) as TIface)), ...iface.props];
}

// The options of the config missing from the form, and the fields of the form that aren't options
function compare(iface: TIface, fields: FormField[], path: string): { missing: string[]; unknown: string[] } {
  const props = propsOf(iface);
  const result = {
    missing: [] as string[],
    unknown: fields.filter((f) => !props.some((p) => p.name === f.name)).map((f) => path + f.name),
  };
  for (const prop of new Map(props.map((p) => [p.name, p])).values()) {
    const field = fields.find((f) => f.name === prop.name);
    const sub = field && subFields(field);
    const inner = sub && ifaceOf(prop.ttype);
    if (!field) result.missing.push(path + prop.name);
    else if (sub && !inner) result.unknown.push(path + prop.name);
    else if (sub && inner) {
      const nested = compare(inner, sub, `${path}${prop.name}.`);
      result.missing.push(...nested.missing);
      result.unknown.push(...nested.unknown);
    }
  }
  return result;
}

describe('config editor form', () => {
  const { missing, unknown } = compare(
    ifaceOf(new TName('ChartCardExternalConfig')) as TIface,
    configForm.schema,
    '',
  );

  // A new option fails here until it's given a field in the form or added to NOT_IN_FORM
  it('has every option of the card in the form or in NOT_IN_FORM', () => {
    expect(missing.sort()).toEqual([...NOT_IN_FORM].sort());
  });

  it('has no field that is not an option of the card', () => {
    expect(unknown).toEqual([]);
  });
});

describe('cleanEditorConfig', () => {
  it('removes the "" a deleted nested option leaves, at any depth', () => {
    const config = {
      type: 'custom:apexcharts-card',
      header: { title: 'A', title_actions: '' },
      all_series_config: { group_by: '' },
      series: [
        { entity: 'sensor.a', group_by: '', statistics: '', show: '', header_actions: '' },
        { entity: 'sensor.b', range: { low: { entity: 'sensor.lo', group_by: '', statistics: '' }, high: '' } },
      ],
    };
    expect(cleanEditorConfig(config)).toEqual({
      type: 'custom:apexcharts-card',
      header: { title: 'A' },
      all_series_config: {},
      series: [{ entity: 'sensor.a' }, { entity: 'sensor.b', range: { low: { entity: 'sensor.lo' } } }],
    });
  });

  it('keeps a "" the user wrote in an option that is not an object, and leaves the config given untouched', () => {
    const config = { type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a', unit: '', group_by: '' }] };
    expect(cleanEditorConfig(config)).toEqual({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a', unit: '' }] });
    expect(config.series[0].group_by).toBe('');
  });

  it('keeps the config as it is when there is nothing to remove', () => {
    const config = { type: 'custom:apexcharts-card', series: 'not a list', header: { title: '' } };
    expect(cleanEditorConfig(config)).toEqual(config);
  });
});
