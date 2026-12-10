// The card's visual editor: a form that Home Assistant draws itself (`getConfigForm`). Every option of
// types-config.ts is in the form, unless NOT_IN_FORM lists it (see editor-schema.test.ts). The form keeps the
// options it doesn't show as they are.
//
// - Sections (`expandable`) edit an object option field by field. A cleared field removes its option.
// - Lists (`object` with `fields`) edit a list of objects in a dialog per entry. Not used for a single object: its
//   delete button would set the option to "", which the card rejects.
// - YAML boxes (`object` without `fields`) edit an option of the series that is an object, or that takes more
//   than one kind of value (`number | number[]`…). Emptied, a box gives `{}`.
// - Text fields: also for the options that take a number or `EVAL:`, a duration, an entity id or a CSS colour,
//   which no picker shows. The card reads a number in text as that number.

// The part of Home Assistant's `ha-form` schema the card uses
export interface FormField {
  name: string;
  type?: 'expandable';
  selector?: object;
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
const list = (fields: FormField[], label_field?: string) => ({
  object: { multiple: true, label_field, fields: Object.fromEntries(fields.map(({ name, ...f }) => [name, f])) },
});
const section = (name: string, schema: FormField[]): FormField => ({ name, type: 'expandable', schema });

const startEnd = select('minute', 'hour', 'day', 'week', 'month', 'year', 'isoWeek');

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
  { name: 'group_by', selector: yaml },
  { name: 'statistics', selector: yaml },
  { name: 'range', selector: yaml },
  { name: 'show', selector: yaml },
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
  { name: 'header_actions', selector: yaml },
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
      { name: 'title_actions', selector: yaml },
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
