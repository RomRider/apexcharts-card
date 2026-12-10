import { describe, expect, it } from 'vitest';
import { TArray, TIface, TName, TProp, TType } from 'ts-interface-checker';
import exportedTypeSuite from './types-config-ti';
import { configForm, FormField, NOT_IN_FORM } from './editor-schema';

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

// The fields of a section or of the dialog of a list; undefined for a field that edits its whole value
function subFields(field: FormField): FormField[] | undefined {
  if (field.schema) return field.schema;
  const fields = (field.selector as { object?: { fields?: Record<string, object> } } | undefined)?.object?.fields;
  return fields && Object.entries(fields).map(([name, f]) => ({ name, ...f }));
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
