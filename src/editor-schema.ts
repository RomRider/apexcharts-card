// The card's visual editor: a form that Home Assistant draws itself (`getConfigForm`). Every option of
// types-config.ts is in the form, unless NOT_IN_FORM lists it (see editor-schema.test.ts). The form keeps the
// options it doesn't show as they are.
//
// - Sections (`expandable`) edit an object option field by field. A cleared field removes its option.
// - Lists (`object` with `fields` and `multiple`) edit a list of objects in a dialog per entry.
// - Single objects (`object` with `fields`) edit an object option of a dialog in its own dialog. Their delete
//   button sets the option to "": the editor (editor.ts) removes it, see cleanEditorConfig.
// - YAML boxes (`object` without `fields`) edit the options that are free-form or take more than one kind of value
//   (`number | number[]`…). Emptied, a box gives `{}`.
// - Text fields: also for the options that take a number or `EVAL:`, a duration, an entity id or a CSS colour,
//   which no picker shows. The card reads a number in text as that number.

// The part of Home Assistant's `ha-form` schema the card uses
export interface FormField {
  name: string;
  type?: 'expandable';
  selector?: { object?: { multiple?: boolean; fields?: Record<string, Omit<FormField, 'name'>> }; [kind: string]: unknown };
  required?: boolean;
  // Shown when the option is not set (the card's default); a list writes it into the entries it adds
  default?: unknown;
  schema?: FormField[];
}

const text = { text: {} };
const multiline = { text: { multiline: true } };
const boolean = { boolean: {} };
const number = { number: { mode: 'box', step: 'any' } };
const yaml = { object: {} };
const select = (...options: string[]) => ({ select: { mode: 'dropdown', options } });
const byName = (fields: FormField[]) => Object.fromEntries(fields.map(({ name, ...f }) => [name, f]));
const list = (fields: FormField[], label_field: string) => ({ object: { multiple: true, label_field, fields: byName(fields) } });
const single = (fields: FormField[]) => ({ object: { fields: byName(fields) } });
const section = (name: string, schema: FormField[]): FormField => ({ name, type: 'expandable', schema });

const startEnd = select('minute', 'hour', 'day', 'week', 'month', 'year', 'isoWeek');

const groupBy = [
  { name: 'duration', selector: text },
  {
    name: 'func',
    selector: select('raw', 'avg', 'min', 'max', 'last', 'first', 'sum', 'median', 'delta', 'diff', 'increase', 'time_avg'),
  },
  { name: 'fill', selector: select('null', 'last', 'zero') },
  { name: 'start_with_last', selector: boolean },
];

const statistics = single([
  { name: 'type', selector: select('mean', 'max', 'min', 'sum', 'state', 'change') },
  { name: 'period', selector: select('5minute', 'hour', 'day', 'week', 'month') },
  { name: 'align', selector: select('start', 'end', 'middle') },
]);

// An edge of the band of a rangeArea series: its group_by has no align, the series' places the whole band
const rangeEdge = single([
  { name: 'entity', selector: { entity: {} } },
  { name: 'attribute', selector: text },
  { name: 'statistics', selector: statistics },
  { name: 'group_by', selector: single(groupBy) },
]);

const actions = single([
  { name: 'tap_action', selector: { ui_action: {} } },
  { name: 'hold_action', selector: { ui_action: {} } },
  { name: 'double_tap_action', selector: { ui_action: {} } },
  { name: 'entity', selector: { entity: {} } },
]);

// `boolean | 'raw' | …` options are YAML boxes: a select only gives text
const show = single([
  { name: 'in_chart', selector: boolean, default: true },
  { name: 'in_legend', selector: boolean, default: true },
  { name: 'legend_value', selector: yaml },
  { name: 'in_header', selector: yaml },
  { name: 'name_in_header', selector: boolean, default: true },
  { name: 'null_in_header', selector: boolean, default: true },
  { name: 'zero_in_header', selector: boolean, default: true },
  { name: 'header_color_threshold', selector: boolean },
  { name: 'unit', selector: yaml },
  { name: 'as_duration', selector: select('millisecond', 'second', 'minute', 'hour', 'day', 'week', 'month', 'year') },
  { name: 'datalabels', selector: yaml },
  { name: 'extremas', selector: yaml },
  { name: 'hidden_by_default', selector: boolean },
  { name: 'in_brush', selector: boolean },
  { name: 'offset_in_name', selector: boolean, default: true },
]);

// The options of a series, and of all_series_config
const seriesFields: FormField[] = [
  { name: 'entity', selector: { entity: {} } },
  { name: 'attribute', selector: text },
  { name: 'name', selector: { entity_name: {} } },
  { name: 'type', selector: select('line', 'column', 'area', 'rangeArea', 'candlestick') },
  { name: 'color', selector: text },
  { name: 'opacity', selector: { number: { mode: 'box', min: 0, max: 1, step: 0.05 } } },
  { name: 'curve', selector: select('smooth', 'straight', 'stepline', 'monotoneCubic') },
  { name: 'stroke_width', selector: number },
  { name: 'stroke_dash', selector: yaml },
  // `false` stays in the YAML: a select only gives text
  { name: 'extend_to', selector: select('end', 'now') },
  { name: 'unit', selector: text },
  { name: 'float_precision', selector: number },
  { name: 'invert', selector: boolean },
  { name: 'stack_group', selector: text },
  { name: 'yaxis_id', selector: text },
  { name: 'min', selector: number },
  { name: 'max', selector: number },
  { name: 'offset', selector: text },
  { name: 'time_delta', selector: text },
  { name: 'fill_raw', selector: select('null', 'last', 'zero') },
  { name: 'group_by', selector: single([...groupBy, { name: 'align', selector: select('start', 'middle', 'end') }]) },
  { name: 'statistics', selector: statistics },
  { name: 'range', selector: single([{ name: 'low', selector: rangeEdge }, { name: 'high', selector: rangeEdge }]) },
  { name: 'show', selector: show },
  {
    name: 'color_threshold',
    selector: list(
      [
        { name: 'value', required: true, selector: text },
        { name: 'color', selector: text },
        { name: 'opacity', selector: { number: { mode: 'box', min: 0, max: 1, step: 0.05 } } },
      ],
      'value',
    ),
  },
  { name: 'state_map', selector: yaml },
  { name: 'header_actions', selector: actions },
  { name: 'data_generator', selector: multiline },
  { name: 'transform', selector: multiline },
];

export const configForm = {
  schema: [
    { name: 'chart_type', selector: select('line', 'scatter', 'pie', 'donut', 'radialBar', 'timeline') },
    { name: 'graph_span', selector: text, default: '24h' },
    section('span', [
      { name: 'start', selector: startEnd },
      { name: 'end', selector: startEnd },
      { name: 'offset', selector: text },
    ]),
    section('header', [
      { name: 'show', selector: boolean },
      { name: 'title', selector: text },
      { name: 'show_states', selector: boolean },
      { name: 'colorize_states', selector: boolean },
      { name: 'floating', selector: boolean },
      { name: 'standard_format', selector: boolean },
      { name: 'disable_actions', selector: boolean },
      { name: 'title_actions', selector: actions },
    ]),
    { name: 'series', required: true, selector: list(seriesFields, 'entity') },
    section('all_series_config', seriesFields),
    {
      name: 'yaxis',
      selector: list(
        [
          { name: 'id', selector: text },
          { name: 'show', selector: boolean, default: true },
          { name: 'opposite', selector: boolean },
          { name: 'min', selector: text },
          { name: 'max', selector: text },
          { name: 'decimals', selector: number },
          { name: 'align_to', selector: number },
          { name: 'apex_config', selector: yaml },
        ],
        'id',
      ),
    },
    section('range_selector', [
      { name: 'type', selector: select('buttons', 'dropdown') },
      { name: 'position', selector: select('top', 'header', 'bottom') },
      { name: 'align', selector: select('start', 'center', 'end') },
      { name: 'default', selector: text },
      { name: 'adapt_period', selector: boolean, default: true },
      { name: 'navigation', selector: yaml },
      { name: 'presets', selector: yaml },
    ]),
    section('now', [
      { name: 'show', selector: boolean },
      { name: 'color', selector: text },
      { name: 'label', selector: text },
    ]),
    section('brush', [
      { name: 'selection_span', selector: text },
      { name: 'apex_config', selector: yaml },
    ]),
    { name: 'stacked', selector: boolean },
    { name: 'color_list', selector: { text: { multiple: true } } },
    { name: 'layout', selector: select('minimal') },
    { name: 'locale', selector: text },
    { name: 'hours_12', selector: boolean },
    { name: 'update_interval', selector: text },
    { name: 'update_delay', selector: text },
    { name: 'cache', selector: boolean, default: true },
    { name: 'section_mode', selector: boolean },
    section('show', [
      { name: 'loading', selector: boolean, default: true },
      { name: 'last_updated', selector: boolean },
      { name: 'version', selector: boolean },
    ]),
    { name: 'config_templates', selector: yaml },
    section('experimental', [
      { name: 'color_threshold', selector: boolean },
      { name: 'brush', selector: boolean },
      { name: 'hidden_by_default', selector: boolean },
      { name: 'disable_config_validation', selector: boolean },
    ]),
    // Where `EVAL:` works as in the card's YAML
    { name: 'apex_config', selector: yaml },
  ] as FormField[],
  // The names of the YAML, which the README uses
  computeLabel: (field: FormField) => field.name,
};

export const NOT_IN_FORM = [
  // Home Assistant's, and the keys of other cards or integrations
  'type',
  'style',
  'card_mod',
  'view_layout',
  'visibility',
  'grid_options',
  'disabled',
  'uix',
  'll_template',
  'll_context',
  'll_key',
  'll_priority',
  'index',
  'view_index',
];

// The fields of a section, of the dialog of a list, or of a single object; undefined for a field that edits its
// whole value
export function subFields(field: FormField): FormField[] | undefined {
  if (field.schema) return field.schema;
  const fields = field.selector?.object?.fields;
  return fields && Object.entries(fields).map(([name, f]) => ({ name, ...f }));
}

// The config the editor gives the card: without the "" that the delete button of a single object leaves.
// A "" in any other option is the user's, and stays.
export function cleanEditorConfig<T>(config: T, fields: FormField[] = configForm.schema): T {
  if (typeof config !== 'object' || config === null || Array.isArray(config)) return config;
  const result = { ...(config as Record<string, unknown>) };
  for (const field of fields) {
    const value = result[field.name];
    const sub = subFields(field);
    if (!sub || value === undefined) continue;
    if (value === '' && !field.schema && !field.selector?.object?.multiple) delete result[field.name];
    else if (Array.isArray(value)) result[field.name] = value.map((item) => cleanEditorConfig(item, sub));
    else result[field.name] = cleanEditorConfig(value, sub);
  }
  return result as T;
}
