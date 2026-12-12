import { describe, expect, it } from 'vitest';
import { TArray, TIface, TName, TProp, TType, TUnion } from 'ts-interface-checker';
import exportedTypeSuite from '../types/types-config-ti';
import {
  configForm,
  configFromForm,
  configToForm,
  FormField,
  GROUPS,
  localizedGroups,
  localizedSchema,
  NOT_IN_FORM,
  seriesSummary,
  subFields,
} from './editor-schema';
import en from '../i18n/translations/editor/en.json';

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
    unknown: fields.filter((f) => !f.display && !props.some((p) => p.name === f.name)).map((f) => path + f.name),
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

  it('shows every field of the form in one group, once', () => {
    const grouped = GROUPS.flatMap((g) => g.fields);
    expect([...grouped].sort()).toEqual(configForm.schema.map((f) => f.name).sort());
  });
});

describe('localizedGroups', () => {
  it('gives each group its title and its fields, labelled, in the order of the group', () => {
    const groups = localizedGroups('en');
    expect(groups.map((g) => g.title)).toEqual(GROUPS.map((g) => en[`group.${g.id}` as keyof typeof en].label));
    expect(groups[0].fields.map((f) => f.name)).toEqual(GROUPS[0].fields);
    expect(groups[0].fields[0].label).toBe(en[GROUPS[0].fields[0] as keyof typeof en].label);
  });

  it('falls back to English for the title of a group', () => {
    expect(localizedGroups('xx', { xx: { 'group.chart': { label: 'Graphique' } } }).map((g) => g.title)).toEqual([
      'Graphique',
      ...localizedGroups('en').slice(1).map((g) => g.title),
    ]);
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

  it('removes an option whose YAML box was emptied, which gives {}', () => {
    const config = {
      type: 'custom:apexcharts-card',
      apex_config: {},
      config_templates: {},
      yaxis: [{ id: 'a', apex_config: {} }],
      series: [{ entity: 'sensor.a', stroke_dash: {}, state_map: {} }],
    };
    expect(configFromForm(config)).toEqual({
      type: 'custom:apexcharts-card',
      yaxis: [{ id: 'a' }],
      series: [{ entity: 'sensor.a' }],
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
    downsample: true,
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
    downsample: {},
    range_selector: { navigation: {}, presets: [{ name: 'last_24h' }, { name: 'week', label: 'W', config: { graph_span: '7d' } }] },
    series: [
      {
        summary: '',
        entity: 'sensor.a',
        extend_to: 'false',
        show: { legend_value: 'false', in_header: 'raw', unit: 'true', datalabels: 'total', extremas: 'true' },
      },
      { summary: '', entity: 'sensor.b', extend_to: 'now' },
    ],
  };

  it('shows true and false as choices of a select, navigation: true as a dialog, a built-in preset as an entry', () => {
    expect(configToForm(yaml)).toEqual(form);
  });

  it('gives the card back its own values', () => {
    expect(configFromForm(form)).toEqual(yaml);
  });

  it('shows range_selector.compare true or a number as a dialog, and gives them back', () => {
    const config = (compare: unknown) => ({ type: 'custom:apexcharts-card', range_selector: { compare, presets: ['today'] } });
    expect(configToForm(config(true)).range_selector).toEqual({ compare: {}, presets: [{ name: 'today' }] });
    expect(configToForm(config(3)).range_selector).toEqual({ compare: { max: 3 }, presets: [{ name: 'today' }] });
    [true, 3, { max: 2, default: 1 }].forEach((compare) => expect(configFromForm(configToForm(config(compare)))).toEqual(config(compare)));
  });

  it('keeps navigation: false, which the form shows as not set', () => {
    const config = { type: 'custom:apexcharts-card', range_selector: { navigation: false, presets: ['last_24h'] } };
    expect(configFromForm(configToForm(config))).toEqual(config);
  });
});

describe('the summary of each series in the list of series', () => {
  it('says what draws the series: its type, group_by, statistics, data_generator', () => {
    expect(seriesSummary({ entity: 'sensor.a' })).toBe('');
    expect(seriesSummary({ entity: 'sensor.a', type: 'column', group_by: { func: 'avg', duration: '2h' } })).toBe(
      'column · avg 2h',
    );
    expect(seriesSummary({ entity: 'sensor.a', group_by: { func: 'max' } })).toBe('max 1h');
    expect(seriesSummary({ entity: 'sensor.a', group_by: { func: 'raw', duration: '2h' } })).toBe('');
    expect(seriesSummary({ entity: 'sensor.a', statistics: { type: 'max', period: 'day' } })).toBe('statistics: max day');
    expect(seriesSummary({ entity: 'sensor.a', statistics: {} })).toBe('statistics: mean hour');
    expect(seriesSummary({ type: 'area', name: 'Forecast', data_generator: 'return [];' })).toBe(
      'Forecast · area · data_generator',
    );
  });

  it('is in the form only: shown under each series, and never given back to the card', () => {
    const config = {
      type: 'custom:apexcharts-card',
      all_series_config: { type: 'column' },
      series: [{ entity: 'sensor.a', type: 'column', group_by: { func: 'avg' } }, { entity: 'sensor.b' }],
    };
    const form = configToForm(config);
    expect(form.series.map((s) => (s as { summary?: string }).summary)).toEqual(['column · avg 1h', '']);
    expect(form.all_series_config).toEqual({ type: 'column' });
    expect(configFromForm(form)).toEqual(config);
    const series = localizedSchema('en').find((f) => f.name === 'series') as FormField;
    expect(series.selector?.object).toMatchObject({ label_field: 'entity', description_field: 'summary' });
  });
});

describe('the labels and help texts of the form', () => {
  // The path of every field of the form, as the strings name them: `series.group_by.func`
  const paths = (fields: FormField[], path = ''): string[] =>
    fields.flatMap((f) => [path + f.name, ...paths(subFields(f) ?? [], `${path}${f.name}.`)]);
  const all = paths(configForm.schema);

  it('has an English label for every field, and no string for a field that is not there', () => {
    const unlabelled = (fields: FormField[], path = ''): string[] =>
      fields.flatMap((f) => [
        ...(f.label || f.display ? [] : [path + f.name]),
        ...unlabelled(subFields(f) ?? [], `${path}${f.name}.`),
      ]);
    expect(unlabelled(localizedSchema('en'))).toEqual([]);
    const groupKeys = GROUPS.map((g) => `group.${g.id}`);
    expect(Object.keys(en).filter((key) => !all.includes(key) && !groupKeys.includes(key))).toEqual([]);
  });

  const field = (fields: FormField[], ...names: string[]): FormField => {
    const found = fields.find((f) => f.name === names[0]) as FormField;
    return names.length === 1 ? found : field(subFields(found) as FormField[], ...names.slice(1));
  };

  it('labels each field by where it is: the type of a series is not the type of the range selector', () => {
    const schema = localizedSchema('en');
    expect(field(schema, 'series', 'type').label).toBe(en['series.type'].label);
    expect(field(schema, 'range_selector', 'type').label).toBe(en['range_selector.type'].label);
    expect(en['series.type'].label).not.toBe(en['range_selector.type'].label);
    expect(configForm.computeLabel(field(schema, 'graph_span'))).toBe(en.graph_span.label);
    expect(configForm.computeHelper(field(schema, 'graph_span'))).toBe(en.graph_span.helper);
  });

  it('gives the fields of a dialog the label and description Home Assistant shows there', () => {
    const series = field(localizedSchema('en'), 'series');
    const groupBy = series.selector?.object?.fields?.group_by as FormField;
    expect(groupBy.label).toBe(en['series.group_by'].label);
    expect(groupBy.selector?.object?.fields?.func).toMatchObject({
      label: en['series.group_by.func'].label,
      description: en['series.group_by.func'].helper,
    });
  });

  it('falls back to English, string by string', () => {
    const schema = localizedSchema('xx', { xx: { graph_span: { label: 'Période' } } });
    expect(field(schema, 'graph_span').label).toBe('Période');
    expect(field(schema, 'graph_span').helper).toBe(en.graph_span.helper);
    expect(field(schema, 'chart_type').label).toBe(en.chart_type.label);
    expect(field(localizedSchema('pt-BR'), 'chart_type').label).toBe(en.chart_type.label);
  });

  it('keeps the name of the option as the label of a field without one', () => {
    expect(configForm.computeLabel({ name: 'graph_span' })).toBe('graph_span');
  });
});
