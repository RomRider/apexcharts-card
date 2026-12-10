import { describe, expect, it } from 'vitest';
import { TArray, TIface, TName, TProp, TType, TUnion } from 'ts-interface-checker';
import exportedTypeSuite from './types-config-ti';
import { configForm, configFromForm, configToForm, FormField, NOT_IN_FORM, subFields } from './editor-schema';

// The interface a type of types-config.ts is, or is a list of
function ifaceOf(type: TType): TIface | undefined {
  if (type instanceof TName) return ifaceOf(exportedTypeSuite[type.name]);
  if (type instanceof TArray) return ifaceOf(type.ttype);
  // `boolean | {…}`, `string | {…}`: the form edits the object
  if (type instanceof TUnion) return type.ttypes.map(ifaceOf).find((iface) => iface);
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

describe('configFromForm', () => {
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
    expect(configFromForm(config)).toEqual({
      type: 'custom:apexcharts-card',
      header: { title: 'A' },
      series: [{ entity: 'sensor.a' }, { entity: 'sensor.b', range: { low: { entity: 'sensor.lo' } } }],
    });
  });

  it('keeps a "" the user wrote in an option that is not an object, and leaves the config given untouched', () => {
    const config = { type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a', unit: '', group_by: '' }] };
    expect(configFromForm(config)).toEqual({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a', unit: '' }] });
    expect(config.series[0].group_by).toBe('');
  });

  it('keeps the config as it is when there is nothing to change', () => {
    const config = { type: 'custom:apexcharts-card', series: 'not a list', header: { title: '' } };
    expect(configFromForm(config)).toEqual(config);
  });

  it('turns a number that a text field gives back as text into a number, where the option takes numbers', () => {
    const config = {
      type: 'custom:apexcharts-card',
      yaxis: [{ id: '1', min: '5', max: ' -2.5 ', decimals: 0 }, { min: '~20', max: 'EVAL:() => 5' }],
      series: [{ entity: 'sensor.a', unit: '5', color_threshold: [{ value: '0', color: 'red' }, { value: '50%' }] }],
    };
    expect(configFromForm(config)).toEqual({
      type: 'custom:apexcharts-card',
      yaxis: [{ id: '1', min: 5, max: -2.5, decimals: 0 }, { min: '~20', max: 'EVAL:() => 5' }],
      series: [{ entity: 'sensor.a', unit: '5', color_threshold: [{ value: 0, color: 'red' }, { value: '50%' }] }],
    });
  });
});

describe('configFromForm and the sections or lists emptied in the form', () => {
  it('removes a section whose fields were all cleared, and a list whose entries were all deleted', () => {
    const config = {
      type: 'custom:apexcharts-card',
      range_selector: { presets: [] },
      header: {},
      color_list: [],
      yaxis: [],
      series: [{ entity: 'sensor.a', color_threshold: [] }],
    };
    expect(configFromForm(config)).toEqual({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a' }] });
  });

  it('removes a section whose cleared fields are still there, undefined', () => {
    expect(configFromForm({ type: 'custom:apexcharts-card', range_selector: { type: undefined }, series: [] })).toEqual({
      type: 'custom:apexcharts-card',
      series: [],
    });
  });

  it('keeps the series, which the card needs, even when there is none', () => {
    expect(configFromForm({ type: 'custom:apexcharts-card', series: [] })).toEqual({
      type: 'custom:apexcharts-card',
      series: [],
    });
  });
});

describe('configToForm and configFromForm', () => {
  // What the card's YAML says, and what the form shows for it
  const yaml = {
    type: 'custom:apexcharts-card',
    range_selector: { navigation: true, presets: ['last_24h', { name: 'week', label: 'W', config: { graph_span: '7d' } }] },
    series: [
      {
        entity: 'sensor.a',
        extend_to: false,
        show: { legend_value: false, in_header: 'raw', unit: true, datalabels: 'total', extremas: true },
      },
      { entity: 'sensor.b', extend_to: 'now' },
    ],
  };
  const form = {
    type: 'custom:apexcharts-card',
    range_selector: { navigation: {}, presets: [{ name: 'last_24h' }, { name: 'week', label: 'W', config: { graph_span: '7d' } }] },
    series: [
      {
        entity: 'sensor.a',
        extend_to: 'false',
        show: { legend_value: 'false', in_header: 'raw', unit: 'true', datalabels: 'total', extremas: 'true' },
      },
      { entity: 'sensor.b', extend_to: 'now' },
    ],
  };

  it('shows true and false as choices of a select, navigation: true as a dialog, a built-in preset as an entry', () => {
    expect(configToForm(yaml)).toEqual(form);
  });

  it('gives the card back its own values', () => {
    expect(configFromForm(form)).toEqual(yaml);
  });

  it('keeps navigation: false, which the form shows as not set', () => {
    const config = { type: 'custom:apexcharts-card', range_selector: { navigation: false, presets: ['last_24h'] } };
    expect(configFromForm(configToForm(config))).toEqual(config);
  });
});
