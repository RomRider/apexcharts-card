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
  withCode,
  withLayoutDefaults,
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

  it("drops an empty category, which the list's Add leaves, and the list once empty", () => {
    const config = { type: 'custom:apexcharts-card', chart_type: 'bar', categories: ['Kitchen', ''] };
    expect(configFromForm(config).categories).toEqual(['Kitchen']);
    expect(configFromForm({ ...config, categories: [''] })).not.toHaveProperty('categories');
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

// Home Assistant's text field shows the number 0 as empty, and a required one can't be saved then
describe('a number in a text field', () => {
  it('is given to the form as text, 0 too, and back to the card as a number', () => {
    const yaml = {
      yaxis: [{ min: 0, max: '~20', decimals: 0 }],
      series: [{ entity: 'sensor.a', color_threshold: [{ value: 0, color: 'red' }, { value: '50%' }, { value: 1e-7 }] }],
    };
    const form = configToForm(yaml);
    expect(form.yaxis).toEqual([{ min: '0', max: '~20', decimals: 0 }]);
    expect(form.series[0].color_threshold).toEqual([{ value: '0', color: 'red' }, { value: '50%' }, { value: '1e-7' }]);
    expect(configFromForm(form)).toEqual(yaml);
  });

  it('is text too in a number field shown as text for the code of another entry', () => {
    const yaml = { series: [{ entity: 'sensor.a', stroke_width: '[[[ return 2; ]]]' }, { entity: 'sensor.b', stroke_width: 0 }] };
    const form = configToForm(yaml);
    expect(form.series[1].stroke_width).toBe('0');
    expect(configFromForm(form)).toEqual(yaml);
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
    // A number N is the choices 1 to N
    expect(configToForm(config(3)).range_selector).toEqual({ compare: { choices: ['1', '2', '3'] }, presets: [{ name: 'today' }] });
    expect(configFromForm(configToForm(config(3)))).toEqual(config([1, 2, 3]));
    [true, { default: 1 }].forEach((compare) => expect(configFromForm(configToForm(config(compare)))).toEqual(config(compare)));
  });

  it('shows the choices of range_selector.compare as a list of texts, numbers given back as numbers', () => {
    const config = (compare: unknown) => ({ type: 'custom:apexcharts-card', range_selector: { compare, presets: ['today'] } });
    expect(configToForm(config([1, '-1y'])).range_selector).toEqual({ compare: { choices: ['1', '-1y'] }, presets: [{ name: 'today' }] });
    [[1, '-1y'], { choices: ['-1y'], default: '-1y' }, { choices: [2], default: 2 }].forEach((compare) =>
      expect(configFromForm(configToForm(config(compare)))).toEqual(config(compare)),
    );
  });

  it('shows a series compare as a list of texts: a number, an offset or several', () => {
    const config = (compare: unknown) => ({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a', compare }] });
    expect(configToForm(config('-1y')).series).toEqual([expect.objectContaining({ compare: ['-1y'] })]);
    [2, '-1y', ['-1span', '-1y']].forEach((compare) => expect(configFromForm(configToForm(config(compare)))).toEqual(config(compare)));
  });

  it('gives back a series compare of true or false as it was: false keeps a series out of the compare control', () => {
    const config = (compare: unknown) => ({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a', compare }] });
    [true, false].forEach((compare) => expect(configFromForm(configToForm(config(compare)))).toEqual(config(compare)));
    const all = { type: 'custom:apexcharts-card', all_series_config: { compare: false }, series: [{ entity: 'sensor.a' }] };
    expect(configFromForm(configToForm(all))).toEqual(all);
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

  it("names the entries of a series with entities, and a category chart's group_by over the whole period", () => {
    const levels = {
      name: 'Levels',
      group_by: { func: 'avg' },
      entities: [{ entity: 'sensor.a', name: 'Kitchen' }, { entity: 'sensor.b' }, { entity: 'sensor.c', name: { entity: true } }],
    };
    expect(seriesSummary(levels, { chart_type: 'bar' })).toBe('Levels · Kitchen, sensor.b, sensor.c · avg');
    expect(seriesSummary({ entity: 'sensor.a', group_by: { func: 'max', duration: '1d' } }, { chart_type: 'radar' })).toBe('max 1d');
    expect(seriesSummary({ entity: 'sensor.a', cycle: 'week' }, { chart_type: 'bar' })).toBe('cycle: week');
    expect(seriesSummary({ entity: 'sensor.a', cycle: { length: 'day' }, statistics: { type: 'max' } }, { chart_type: 'bar' })).toBe('statistics: max · cycle: day');
    expect(seriesSummary({ entity: 'sensor.a', cycle: 'day', rows: 'weekday' }, { chart_type: 'heatmap' })).toBe('cycle: day · rows: weekday');
    const day = { entity: 'sensor.a', statistics: { type: 'change' }, group_by: { duration: '1d' } };
    expect(seriesSummary({ ...day, x: 'sensor.b' }, { chart_type: 'xy' })).toBe('statistics: change · x: sensor.b');
    expect(seriesSummary({ ...day, x: { entity: 'sensor.b' } }, { chart_type: 'xy' })).toBe('statistics: change · x: sensor.b');
    // The summary of the form: with the card's chart type
    const form = configToForm({ type: 'custom:apexcharts-card', chart_type: 'treemap', series: [levels] });
    expect(form.series.map((s) => (s as { summary?: string }).summary)).toEqual(['Levels · Kitchen, sensor.b, sensor.c · avg']);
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

describe('[[[ ]]] code in the form', () => {
  const field = (fields: FormField[], name: string) => fields.find((f) => f.name === name) as FormField;
  const schema = localizedSchema('en');

  it('shows a field that holds code as a text field, with its label', () => {
    const fields = withCode(schema, { chart_type: '[[[ return "line"; ]]]', header: { show: '[[[ return true; ]]]' } });
    const chartType = field(fields, 'chart_type');
    expect(chartType.selector).toEqual({ text: { multiline: true } });
    expect(chartType.label).toBe(field(schema, 'chart_type').label);
    const header = field(fields, 'header');
    expect(field(header.schema as FormField[], 'show').selector).toEqual({ text: { multiline: true } });
    expect(field(header.schema as FormField[], 'title')).toBe(field(field(schema, 'header').schema as FormField[], 'title'));
  });

  it('leaves the fields that are text, and those without code', () => {
    const fields = withCode(schema, { graph_span: '[[[ return "1h"; ]]]', chart_type: 'line' });
    expect(field(fields, 'graph_span')).toBe(field(schema, 'graph_span'));
    expect(field(fields, 'chart_type')).toBe(field(schema, 'chart_type'));
  });

  // The fields of a list's dialog, by name
  const dialog = (f: FormField) => f.selector?.object?.fields as Record<string, Omit<FormField, 'name'>>;

  it("shows code in a list's dialog in that field only, for every entry: the dialog has one form for all", () => {
    const series = field(withCode(schema, { series: [{ entity: 'sensor.a' }, { entity: 'sensor.b', stroke_width: '[[[ return 2; ]]]' }] }), 'series');
    const original = dialog(field(schema, 'series'));
    expect(dialog(series).stroke_width.selector).toEqual({ text: { multiline: true } });
    expect(dialog(series).stroke_width.label).toBe(original.stroke_width.label);
    expect(dialog(series).entity).toBe(original.entity);
    // The name is a picker of Home Assistant
    const name = field(withCode(schema, { series: [{ entity: 'sensor.a', name: '[[[ return "A"; ]]]' }] }), 'series');
    expect(dialog(name).name.selector).toEqual({ text: { multiline: true } });
  });

  it('goes into the dialogs of a dialog', () => {
    const series = field(withCode(schema, { series: [{ entity: 'sensor.a', show: { in_chart: '[[[ return false; ]]]' } }] }), 'series');
    const show = { name: 'show', ...dialog(series).show };
    expect(dialog(show).in_chart.selector).toEqual({ text: { multiline: true } });
    expect(dialog(show).in_legend).toBe(dialog({ name: 'show', ...dialog(field(schema, 'series')).show }).in_legend);
  });

  it('shows code in place of an object as YAML', () => {
    const series = field(withCode(schema, { series: [{ entity: 'sensor.a', show: '[[[ return {}; ]]]' }] }), 'series');
    expect(dialog(series).show.selector).toEqual({ object: {} });
  });

  it('shows the edge of a band that follows another series, its id, as YAML in place of the edge dialog', () => {
    const config = {
      series: [
        { entity: 'sensor.temperature', id: 'temperature' },
        { entity: 'switch.heater', type: 'rangeArea', range: { low: { entity: 'sensor.floor' }, high: 'temperature' } },
      ],
    };
    const range = { name: 'range', ...dialog(field(withCode(schema, config), 'series')).range };
    expect(dialog(range).high.selector).toEqual({ object: {} });
    expect(dialog(range).low.selector?.object?.fields).toBeDefined();
    expect(configFromForm(configToForm(config))).toEqual(config);
    // Without one, the edges stay dialogs
    const plain = { name: 'range', ...dialog(field(withCode(schema, { series: [config.series[0]] }), 'series')).range };
    expect(dialog(plain).high.selector?.object?.fields).toBeDefined();
  });

  it('leaves a list without code in a field that is not text', () => {
    const kept = field(withCode(schema, { series: [{ entity: 'sensor.a', unit: '[[[ return "W"; ]]]' }] }), 'series');
    expect(kept).toBe(field(schema, 'series'));
  });

  it("gives a number back for the plain value of another entry in a field shown as text", () => {
    const fromForm = configFromForm({ series: [{ entity: 'sensor.a', stroke_width: '[[[ return 2; ]]]' }, { entity: 'sensor.b', stroke_width: '4' }] });
    expect(fromForm).toEqual({ series: [{ entity: 'sensor.a', stroke_width: '[[[ return 2; ]]]' }, { entity: 'sensor.b', stroke_width: 4 }] });
  });

  it('keeps code as written on its way to the form and back', () => {
    const config = {
      type: 'custom:apexcharts-card',
      series: [{ entity: 'sensor.a', stroke_width: '[[[ return 2; ]]]' }],
      range_selector: { presets: ['1h', { name: '24h', sampling: '[[[ return true; ]]]' }], navigation: '[[[ return true; ]]]' },
    };
    const form: any = configToForm(config);
    expect(form.series[0].stroke_width).toBe('[[[ return 2; ]]]');
    expect(form.range_selector.navigation).toBe('[[[ return true; ]]]');
    expect(configFromForm(form)).toEqual(config);
  });

  it('gives a number or a boolean back for the plain value written in place of code', () => {
    const fromForm = configFromForm({ header: { show: 'false' }, chart_type: 'line', yaxis: [{ decimals: '2' }] });
    expect(fromForm).toEqual({ header: { show: false }, chart_type: 'line', yaxis: [{ decimals: 2 }] });
  });
});

describe('the color fields', () => {
  const colors = (colorPicker?: boolean) => {
    const found: Record<string, unknown> = {};
    const walk = (fields: FormField[], path: string) =>
      fields.forEach((field) => {
        if (field.name === 'color') found[path] = field.selector;
        walk(subFields(field) ?? [], `${path}${field.name}.`);
      });
    walk(
      localizedGroups('en', undefined, colorPicker).flatMap((group) => group.fields),
      '',
    );
    return found;
  };
  const everywhere = (selector: unknown) =>
    Object.fromEntries(
      ['series.', 'all_series_config.'].flatMap((path) => [path, `${path}compare_styles.`, `${path}color_threshold.`]).concat('now.').map((path) => [path, selector]),
    );

  it("are Home Assistant's color picker", () => {
    expect(colors()).toEqual(everywhere({ ui_color: {} }));
  });

  it('are text where the picker takes no other color than its own', () => {
    expect(colors(false)).toEqual(everywhere({ text: {} }));
  });

  it('show code as text', () => {
    const now = configForm.schema.filter((field) => field.name === 'now');
    const [shown] = withCode(now, { now: { color: "[[[ return 'red'; ]]]" } });
    expect(shown.schema?.find((field) => field.name === 'color')?.selector).toEqual({ text: { multiline: true } });
  });
});

describe('withLayoutDefaults', () => {
  const at = (path: string[], layout?: string) =>
    path.reduce<FormField | undefined>(
      (field, name) => (field ? subFields(field) : withLayoutDefaults(configForm.schema, layout))?.find((f) => f.name === name),
      undefined,
    )?.default;

  it('shows the dots and the highlight of the header as on by default with the modern layout only', () => {
    for (const path of [['header', 'show_dots'], ['series', 'show', 'highlight_on_hover'], ['all_series_config', 'show', 'highlight_on_hover']]) {
      expect([at(path), at(path, 'modern'), at(path, 'classic'), at(path, 'minimal')]).toEqual([true, true, undefined, undefined]);
    }
  });

  it('leaves the other defaults', () => {
    expect([at(['header', 'show_states'], 'classic'), at(['series', 'show', 'in_chart'], 'classic')]).toEqual([true, true]);
  });
});
