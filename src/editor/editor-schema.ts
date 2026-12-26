// The card's visual editor: Home Assistant's form (`ha-form`), in editor.ts. Every option of
// types-config.ts is in the form, unless NOT_IN_FORM lists it (see editor-schema.test.ts). The form keeps the
// options it doesn't show as they are.
//
// - Sections (`expandable`) edit an object option field by field. A cleared field removes its option.
// - Lists (`object` with `fields` and `multiple`) edit a list of objects in a dialog per entry.
// - Single objects (`object` with `fields`) edit an object option of a dialog in its own dialog. Their delete
//   button sets the option to "": configFromForm removes it.
// - YAML boxes (`object` without `fields`) edit the options that are free-form or take more than one kind of value
//   (`number | number[]`…). Emptied, a box gives `{}`, which configFromForm removes.
// - Text fields: also for the options that take a number or code, a duration or an entity id, which no
//   picker shows. A field marked `numeric` gives a number back as a number (see configFromForm).
// - Selects: `true` and `false` among their options are the booleans of `boolean | 'raw' | …` options.
// - Display fields (`display`) are not options: the form shows what they compute, and the card never gets them.

// The part of Home Assistant's `ha-form` schema the card uses
export interface FormField {
  name: string;
  type?: 'expandable';
  selector?: { object?: { multiple?: boolean; fields?: Record<string, Omit<FormField, 'name'>> }; [kind: string]: unknown };
  required?: boolean;
  // Shown when the option is not set (the card's default); a list writes it into the entries it adds
  default?: unknown;
  schema?: FormField[];
  // The text of the field, in the user's language (see localizedSchema). A field of a dialog has them as `label`
  // and `description`, where Home Assistant reads them.
  label?: string;
  helper?: string;
  description?: string;
  // Only for the editor, which Home Assistant ignores: see configToForm and configFromForm
  numeric?: boolean;
  toForm?: (value: unknown) => unknown;
  fromForm?: (value: unknown) => unknown;
  // A field that only shows something about the object it is in, computed from it and the card's config
  display?: (object: Record<string, unknown>, card: Record<string, unknown>) => string;
}

import en from '../i18n/translations/editor/en.json';
import { isCode } from '../data/eval-hass';
import { isCategoryChart } from '../series/category';

const text = { text: {} };
const multiline = { text: { multiline: true } };
const boolean = { boolean: {} };
// Text for a Home Assistant whose picker takes no other color than its own (see localizedSchema)
const color = { ui_color: {} };
const number = { number: { mode: 'box', step: 'any' } };
const yaml = { object: {} };
const select = (...options: string[]) => ({ select: { mode: 'dropdown', options } });
const byName = (fields: FormField[]) => Object.fromEntries(fields.map(({ name, ...f }) => [name, f]));
const list = (fields: FormField[], label_field: string, description_field?: string) => ({
  object: { multiple: true, label_field, description_field, fields: byName(fields) },
});
const single = (fields: FormField[]) => ({ object: { fields: byName(fields) } });
const section = (name: string, schema: FormField[]): FormField => ({ name, type: 'expandable', schema });
// A list of texts, each a number or an offset (`compare`): one value given back as it is, numbers as numbers. `options`:
// a select that offers them, other values can still be written
// true and false too: `compare: false` keeps a series out of the range_selector's compare control
const numberOrText = (value: unknown) =>
  value === 'true' || value === 'false' ? value === 'true' : typeof value === 'string' && NUMBER.test(value.trim()) ? Number(value) : value;
const compareList = (single: boolean, options?: string[]): Omit<FormField, 'name'> => ({
  selector: options ? { select: { multiple: true, custom_value: true, options } } : { text: { multiple: true } },
  toForm: (value) =>
    value === undefined ? value : (Array.isArray(value) ? value : [value]).map(String),
  fromForm: (value) => {
    if (!Array.isArray(value)) return value;
    const values = value.filter((v) => v !== '').map(numberOrText);
    return !values.length ? undefined : single && values.length === 1 ? values[0] : values;
  },
});

// What draws a series, under its entity in the list of series: `column · avg 1h`, `statistics: max day`; the entries
// of a series with entities (in YAML), by their name or entity
export function seriesSummary(series: Record<string, unknown>, card: Record<string, unknown> = {}): string {
  const obj = (value: unknown) => (isObject(value) ? value : undefined);
  const groupBy = obj(series.group_by);
  const statistics = obj(series.statistics);
  const entries = Array.isArray(series.entities) ? series.entities.map(obj) : undefined;
  const cycle = obj(series.cycle)?.length ?? series.cycle;
  // A category chart's group_by without a duration is over the whole period, or the slots of its cycle
  const duration = groupBy?.duration ?? (isCategoryChart(card.chart_type as never) ? undefined : '1h');
  return [
    !series.entity && typeof series.name === 'string' ? series.name : undefined,
    entries?.map((entry) => (typeof entry?.name === 'string' ? entry.name : entry?.entity ?? series.entity)).join(', '),
    series.type,
    groupBy?.func && groupBy.func !== 'raw' ? [groupBy.func, duration].filter(Boolean).join(' ') : undefined,
    statistics ? ['statistics:', statistics.type ?? 'mean', statistics.period ?? (cycle || card.chart_type === 'xy' ? undefined : 'hour')].filter(Boolean).join(' ') : undefined,
    cycle ? `cycle: ${cycle}` : undefined,
    series.rows ? `rows: ${series.rows}` : undefined,
    series.x ? `x: ${obj(series.x)?.entity ?? obj(series.x)?.attribute ?? obj(series.x)?.name ?? series.x}` : undefined,
    series.data_generator ? 'data_generator' : undefined,
  ]
    .filter((part) => typeof part === 'string' && part)
    .join(' · ');
}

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

// The stats offered in the editor that are a level of the series (chart_stats draws those)
const LEVEL_STATS = ['min', 'avg', 'time_avg', 'median', 'max', 'first', 'last', 'p5', 'p95'];

const show = single([
  { name: 'in_chart', selector: boolean, default: true },
  { name: 'in_legend', selector: boolean, default: true },
  { name: 'in_tooltip', selector: boolean, default: true },
  { name: 'legend_value', selector: select('true', 'false', 'raw', 'before_now', 'after_now') },
  { name: 'in_header', selector: select('true', 'false', 'raw', 'before_now', 'after_now') },
  { name: 'name_in_header', selector: boolean, default: true },
  { name: 'highlight_on_hover', selector: boolean, default: true },
  { name: 'null_in_header', selector: boolean, default: true },
  { name: 'zero_in_header', selector: boolean, default: true },
  // custom_value: a percentile, `p95`
  {
    name: 'header_stats',
    selector: { select: { multiple: true, custom_value: true, options: [...LEVEL_STATS, 'sum', 'diff', 'diff_pct', 'range'] } },
  },
  { name: 'chart_stats', selector: { select: { multiple: true, custom_value: true, options: LEVEL_STATS } } },
  { name: 'header_stats_color', selector: select('true', 'false', 'inverted') },
  { name: 'header_compare', selector: select('diff_pct', 'diff', 'last', 'false') },
  { name: 'tooltip_compare', selector: select('diff_pct', 'diff', 'false') },
  { name: 'header_color_threshold', selector: boolean },
  { name: 'unit', selector: select('true', 'false', 'before_value') },
  { name: 'as_duration', selector: select('millisecond', 'second', 'minute', 'hour', 'day', 'week', 'month', 'year') },
  { name: 'datalabels', selector: select('true', 'false', 'total', 'percent') },
  { name: 'points', selector: boolean, default: true },
  { name: 'extremas', selector: select('true', 'false', 'time', 'min', 'max', 'min+time', 'max+time') },
  { name: 'hidden_by_default', selector: boolean },
  { name: 'in_brush', selector: boolean },
  { name: 'offset_in_name', selector: boolean, default: true },
]);

// The options of a series, and of all_series_config
const seriesFields: FormField[] = [
  { name: 'entity', selector: { entity: {} } },
  { name: 'attribute', selector: text },
  { name: 'name', selector: { entity_name: {} } },
  { name: 'type', selector: select('line', 'column', 'area', 'rangeArea', 'candlestick', 'scatter') },
  { name: 'color', selector: color },
  { name: 'opacity', selector: { number: { mode: 'box', min: 0, max: 1, step: 0.05 } } },
  { name: 'fade', selector: boolean, default: true },
  { name: 'curve', selector: select('smooth', 'straight', 'stepline', 'monotoneCubic') },
  { name: 'stroke_width', selector: number },
  { name: 'stroke_dash', selector: yaml },
  { name: 'extend_to', selector: select('end', 'now', 'false') },
  { name: 'unit', selector: text },
  { name: 'float_precision', selector: number },
  { name: 'invert', selector: boolean },
  { name: 'stack_group', selector: text },
  { name: 'z_index', selector: number },
  { name: 'yaxis_id', selector: text },
  { name: 'min', selector: number },
  { name: 'max', selector: number },
  { name: 'offset', selector: text },
  { name: 'compare', ...compareList(true, ['-1span', '-2span', '-1y']) },
  {
    name: 'compare_styles',
    selector: list(
      [
        { name: 'offset', selector: text },
        { name: 'color', selector: color },
        { name: 'opacity', selector: { number: { mode: 'box', min: 0, max: 1, step: 0.05 } } },
        { name: 'stroke_width', selector: number },
        { name: 'stroke_dash', selector: yaml },
      ],
      'offset',
      'color',
    ),
  },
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
        { name: 'value', required: true, selector: text, numeric: true },
        { name: 'color', selector: color },
        { name: 'opacity', selector: { number: { mode: 'box', min: 0, max: 1, step: 0.05 } } },
      ],
      'value',
    ),
  },
  { name: 'state_map', selector: yaml },
  { name: 'header_actions', selector: actions },
  {
    name: 'data_action',
    selector: single([
      { name: 'action', required: true, selector: text },
      { name: 'target', selector: yaml },
      { name: 'data', selector: yaml },
    ]),
  },
  { name: 'data_generator', selector: multiline },
  { name: 'transform', selector: multiline },
];

export const configForm = {
  schema: [
    {
      name: 'chart_type',
      selector: select('line', 'scatter', 'pie', 'donut', 'radialBar', 'timeline', 'bar', 'radar', 'polarArea', 'treemap', 'funnel', 'heatmap', 'xy'),
    },
    { name: 'horizontal', selector: boolean },
    {
      name: 'categories',
      selector: { text: { multiple: true } },
      // The list's Add leaves an empty one, which would be an empty slot
      fromForm: (value) => {
        if (!Array.isArray(value)) return value;
        const kept = value.filter((category) => category !== '');
        return kept.length ? kept : undefined;
      },
    },
    { name: 'graph_span', selector: text, default: '24h' },
    section('span', [
      { name: 'start', selector: startEnd },
      { name: 'end', selector: startEnd },
      { name: 'offset', selector: text },
    ]),
    section('header', [
      { name: 'show', selector: boolean, default: true },
      { name: 'title', selector: text },
      { name: 'icon', selector: { icon: {} } },
      { name: 'show_states', selector: boolean, default: true },
      { name: 'colorize_states', selector: boolean, default: true },
      { name: 'show_dots', selector: boolean, default: true },
      { name: 'states_align', selector: select('start', 'center', 'end', 'spread', 'axis'), default: 'spread' },
      { name: 'position', selector: select('top', 'bottom', 'left', 'right'), default: 'top' },
      { name: 'mode', selector: select('stacked', 'compact', 'table'), default: 'stacked' },
      { name: 'size', selector: select('small', 'medium', 'large'), default: 'medium' },
      { name: 'floating', selector: boolean },
      { name: 'standard_format', selector: boolean },
      { name: 'disable_actions', selector: boolean },
      { name: 'title_actions', selector: actions },
    ]),
    {
      name: 'series',
      required: true,
      selector: list(
        // A field without a label that shows nothing in the dialog, for the second line of the entry in the list
        [
          { name: 'summary', selector: { constant: { value: '', label: '' } }, display: seriesSummary },
          ...seriesFields,
          // Not in all_series_config: every series would get the same
          { name: 'id', selector: text },
        ],
        'entity',
        'summary',
      ),
    },
    section('all_series_config', seriesFields),
    {
      name: 'yaxis',
      selector: list(
        [
          { name: 'id', selector: text },
          { name: 'show', selector: boolean, default: true },
          { name: 'opposite', selector: boolean },
          { name: 'min', selector: text, numeric: true },
          { name: 'max', selector: text, numeric: true },
          { name: 'decimals', selector: number },
          { name: 'align_to', selector: number },
          { name: 'apex_config', selector: yaml },
        ],
        'id',
      ),
    },
    section('range_selector', [
      { name: 'type', selector: select('buttons', 'dropdown') },
      { name: 'layout', selector: yaml },
      { name: 'default', selector: text },
      { name: 'adapt_period', selector: boolean, default: true },
      {
        name: 'navigation',
        selector: single([
          { name: 'show_range', selector: boolean, default: true },
        ]),
        // `true` is the arrows with their default options
        toForm: (value) => (value === true ? {} : value),
        fromForm: (value) => (isObject(value) && !Object.keys(value).length ? true : value),
      },
      {
        name: 'compare',
        selector: single([
          { name: 'choices', ...compareList(false, ['1', '2', '3', '-1y']) },
          { name: 'default', ...compareList(true, ['1', '2', '3', '-1y']) },
        ]),
        // `true` is the previous period, a number N each of the N previous periods, a list the choices
        toForm: (value) =>
          value === true
            ? {}
            : typeof value === 'number'
            ? { choices: Array.from({ length: value }, (_, i) => i + 1) }
            : Array.isArray(value)
            ? { choices: value }
            : value,
        fromForm: (value) => {
          if (!isObject(value)) return value;
          const keys = Object.keys(value);
          if (!keys.length) return true;
          return keys.length === 1 && keys[0] === 'choices' ? value.choices : value;
        },
      },
      {
        name: 'presets',
        selector: list(
          [
            { name: 'name', required: true, selector: text },
            { name: 'label', selector: text },
            { name: 'icon', selector: { icon: {} } },
            { name: 'range_label', selector: text },
            { name: 'step', selector: text },
            { name: 'skip', selector: text },
            { name: 'max', selector: { number: { mode: 'box', min: 0, step: 1 } } },
            { name: 'config', selector: yaml },
            { name: 'sampling', selector: boolean, default: true },
            { name: 'ranges', selector: yaml },
          ],
          'name',
        ),
        // A built-in preset is its name alone
        toForm: (value) => (Array.isArray(value) ? value.map((p) => (typeof p === 'string' ? { name: p } : p)) : value),
        fromForm: (value) =>
          Array.isArray(value)
            ? value.map((p) => (isObject(p) && Object.keys(p).length === 1 && typeof p.name === 'string' ? p.name : p))
            : value,
      },
    ]),
    section('now', [
      { name: 'show', selector: boolean },
      { name: 'color', selector: color },
      { name: 'label', selector: text },
    ]),
    section('brush', [
      { name: 'selection_span', selector: text },
      {
        name: 'selection_position',
        selector: select('start', 'end', 'before_now', 'around_now', 'after_now'),
        default: 'end',
      },
      { name: 'apex_config', selector: yaml },
    ]),
    { name: 'zoom', selector: boolean },
    {
      name: 'downsample',
      selector: single([
        { name: 'threshold', selector: text, numeric: true },
        { name: 'points', selector: text, numeric: true },
      ]),
      // `true` is the default threshold and points
      toForm: (value) => (value === true ? {} : value),
      fromForm: (value) => (isObject(value) && !Object.keys(value).length ? true : value),
    },
    {
      name: 'energy_date_selection',
      selector: single([
        { name: 'collection_key', selector: text },
        { name: 'today', selector: select('period', 'graph_span') },
      ]),
      // `true` is the dashboard's own picker
      toForm: (value) => (value === true ? {} : value),
      fromForm: (value) => (isObject(value) && !Object.keys(value).length ? true : value),
    },
    section('sync', [
      { name: 'group', selector: text },
      { name: 'tooltip', selector: boolean, default: true },
      { name: 'follow', selector: boolean },
    ]),
    { name: 'chart_id', selector: text },
    { name: 'stacked', selector: boolean },
    { name: 'color_list', selector: { text: { multiple: true } } },
    { name: 'ha_label_contrast', selector: boolean },
    { name: 'layout', selector: select('modern', 'classic', 'minimal') },
    { name: 'locale', selector: text },
    { name: 'hours_12', selector: boolean },
    section('modern_tooltip', [
      { name: 'enabled', selector: boolean },
      { name: 'time_format', selector: text },
      { name: 'custom', selector: multiline },
    ]),
    { name: 'update_interval', selector: text },
    { name: 'cache', selector: boolean, default: true },
    { name: 'section_mode', selector: boolean },
    section('show', [
      { name: 'loading', selector: boolean, default: true },
      { name: 'last_updated', selector: boolean },
      { name: 'background', selector: boolean, default: true },
      { name: 'version', selector: boolean },
    ]),
    { name: 'config_templates', selector: yaml },
    { name: 'variables', selector: yaml },
    section('experimental', [{ name: 'disable_config_validation', selector: boolean }]),
    // Where code works as in the card's YAML
    { name: 'apex_config', selector: yaml },
  ] as FormField[],
  computeLabel: (field: FormField) => field.label ?? field.name,
  computeHelper: (field: FormField) => field.helper,
};

// The headings of the editor, and the fields under each, in the order shown
export const GROUPS: { id: string; fields: string[] }[] = [
  { id: 'chart', fields: ['chart_type', 'horizontal', 'categories', 'graph_span', 'span', 'downsample'] },
  { id: 'series', fields: ['stacked', 'series', 'all_series_config', 'yaxis'] },
  { id: 'header', fields: ['header', 'range_selector', 'now', 'brush', 'zoom', 'sync', 'energy_date_selection'] },
  { id: 'appearance', fields: ['layout', 'color_list', 'ha_label_contrast', 'show', 'locale', 'hours_12', 'modern_tooltip', 'section_mode'] },
  { id: 'updates', fields: ['update_interval', 'cache'] },
  { id: 'advanced', fields: ['chart_id', 'config_templates', 'variables', 'experimental', 'apex_config'] },
];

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
  // Does nothing any more
  'update_delay',
  // No longer needed since 3.0.0
  'experimental.brush',
  'experimental.color_threshold',
  'experimental.hidden_by_default',
  // Lists of entries: in YAML
  'series.entities',
  // A length or an object: in YAML
  'series.cycle',
  'all_series_config.cycle',
  'series.rows',
  'all_series_config.rows',
  'series.x',
  'all_series_config.x',
  'series.trend',
  'all_series_config.trend',
  // Deprecated: range_selector.layout
  'range_selector.position',
  'range_selector.align',
  'range_selector.navigation.position',
];

// The fields of a section, of the dialog of a list, or of a single object; undefined for a field that edits its
// whole value
export function subFields(field: FormField): FormField[] | undefined {
  if (field.schema) return field.schema;
  const fields = field.selector?.object?.fields;
  return fields && Object.entries(fields).map(([name, f]) => ({ name, ...f }));
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i;

// A value of the card's config as the form shows it
function toFormValue(field: FormField, value: unknown): unknown {
  if (field.toForm) return field.toForm(value);
  // Home Assistant's text field shows the number 0 as empty
  if (field.numeric && typeof value === 'number') return String(value);
  return field.selector?.select && typeof value === 'boolean' ? String(value) : value;
}

// A value the form gives, as the card's config has it
function fromFormValue(field: FormField, value: unknown): unknown {
  // The delete button of a single object
  if (value === '' && field.selector?.object?.fields && !field.selector.object.multiple) return undefined;
  // A section whose fields were all cleared, a list whose entries were all deleted: as if never set
  if (field.type === 'expandable' && isObject(value) && Object.values(value).every((v) => v === undefined)) return undefined;
  if (Array.isArray(value) && !value.length && !field.required) return undefined;
  // An emptied YAML box gives {}
  const yamlBox = field.selector?.object && !field.selector.object.fields;
  if (yamlBox && isObject(value) && !Object.keys(value).length) return undefined;
  if (field.fromForm) return field.fromForm(value);
  if ((field.selector?.select || field.selector?.boolean) && (value === 'true' || value === 'false')) return value === 'true';
  // A text field gives text, also for the number it showed or that replaced code (see withCode)
  if ((field.numeric || field.selector?.number) && typeof value === 'string' && NUMBER.test(value.trim())) {
    return Number(value);
  }
  return value;
}

// Whether a field's value is text the user writes, where code fits as it is: a text field, a YAML box
const holdsText = (field: FormField) => !!field.selector?.text || (!!field.selector?.object && !field.selector.object.fields);

// The field with its label and help, as a box for code: YAML where the option is an object, text elsewhere. A plain
// value written in it is given back as the field would have (a number, a boolean).
function codeField(field: FormField): FormField {
  const object = !!field.selector?.object || !!field.selector?.ui_action;
  return {
    name: field.name,
    label: field.label,
    helper: field.helper,
    description: field.description,
    selector: object ? yaml : multiline,
    numeric: field.numeric || !!field.selector?.number,
    fromForm: (value) => (object || isCode(value) ? value : fromFormValue({ ...field, fromForm: undefined }, value)),
  };
}

// A field of the form for its value, with its `[[[ ]]]` code where it can be seen and kept: a field that isn't
// text shows its code as text. In a dialog (a list, a single object), that field changes for all its entries:
// Home Assistant's dialog has one form for all of them. Without code, the field is the same.
function fieldWithCode(field: FormField, value: unknown): FormField {
  if (field.display) return field;
  if (field.schema) {
    const schema = withCode(field.schema, value);
    return schema.every((f, i) => f === field.schema?.[i]) ? field : { ...field, schema };
  }
  if (isCode(value)) return holdsText(field) ? field : codeField(field);
  const object = field.selector?.object;
  // A word in place of an object, like a band edge that is the id of a series: YAML, which shows both. Not the ""
  // the delete button of a dialog leaves
  if (typeof value === 'string' && value !== '' && object?.fields && !object.multiple) return codeField(field);
  if (!object?.fields) return field;
  const entries = (Array.isArray(value) ? value : [value]).filter(isObject);
  let changed = false;
  const fields = Object.fromEntries(
    Object.entries(object.fields).map(([name, f]) => {
      const sub = { name, ...f };
      const shown = entries.map((entry) => fieldWithCode(sub, entry[name])).find((s) => s !== sub);
      if (!shown) return [name, f];
      changed = true;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { name: _, ...rest } = shown;
      return [name, rest];
    }),
  );
  return changed ? { ...field, selector: { ...field.selector, object: { ...object, fields } } } : field;
}

// The fields of the form for this config (see fieldWithCode)
export function withCode(fields: FormField[], config: unknown): FormField[] {
  return fields.map((field) => fieldWithCode(field, isObject(config) ? config[field.name] : undefined));
}

// The options that are on by default with the modern layout only (see headerShowsDots and headerHighlights)
const MODERN_DEFAULTS = ['show_dots', 'highlight_on_hover'];

// The fields of the form with the defaults of this layout. None rather than `false` with the others: a list writes the
// defaults into the entries it adds
export function withLayoutDefaults(fields: FormField[], layout: string | undefined): FormField[] {
  if ((layout || 'modern') === 'modern') return fields;
  return fields.map((field) => {
    if (MODERN_DEFAULTS.includes(field.name)) return { ...field, default: undefined };
    if (field.schema) return { ...field, schema: withLayoutDefaults(field.schema, layout) };
    const object = field.selector?.object;
    if (!object?.fields) return field;
    const sub = withLayoutDefaults(subFields(field) as FormField[], layout);
    return { ...field, selector: { ...field.selector, object: { ...object, fields: byName(sub) } } };
  });
}

function convert<T>(config: T, fields: FormField[], toForm: boolean, card: unknown = config): T {
  if (!isObject(config)) return config;
  const result: Record<string, unknown> = { ...config };
  for (const field of fields) {
    if (field.display) {
      if (toForm) result[field.name] = field.display(config, isObject(card) ? card : {});
      else delete result[field.name];
      continue;
    }
    let value = result[field.name];
    if (value === undefined) continue;
    if (toForm) value = toFormValue(field, value);
    const sub = subFields(field);
    if (sub) value = Array.isArray(value) ? value.map((item) => convert(item, sub, toForm, card)) : convert(value, sub, toForm, card);
    if (!toForm) value = fromFormValue(field, value);
    if (value === undefined) delete result[field.name];
    else result[field.name] = value;
  }
  return result as T;
}

// The card's config as the form shows it
export const configToForm = <T>(config: T): T => convert(config, withCode(configForm.schema, config), true);

// What the form gives, as the card's config. An option the user wrote stays as written.
export const configFromForm = <T>(config: T): T => convert(config, withCode(configForm.schema, config), false);

// The label and help text of each field, by its path in the config: `series.group_by.func`. Every field has an
// English label; a translation can have any part of them, English fills in the rest.
export type EditorStrings = Record<string, { label?: string; helper?: string }>;

const TRANSLATIONS: Record<string, EditorStrings> = { en };

// Fields that are the options of others, and have their strings
const SAME_AS: [string, string][] = [
  ['all_series_config.', 'series.'],
  ['series.range.high.', 'series.range.low.'],
  ['series.range.low.group_by.', 'series.group_by.'],
  ['series.range.low.statistics.', 'series.statistics.'],
  ['header.title_actions.', 'series.header_actions.'],
];

function lookup(strings: EditorStrings, key: string): EditorStrings[string] | undefined {
  if (strings[key]) return strings[key];
  const same = SAME_AS.find(([prefix]) => key.startsWith(prefix));
  return same && lookup(strings, same[1] + key.slice(same[0].length));
}

// The form, with the text of its fields in this language (Home Assistant's `hass.locale.language`). Without
// `colorPicker`, the colors are text fields.
export function localizedSchema(language: string, translations = TRANSLATIONS, colorPicker = true): FormField[] {
  const strings = translations[language] ?? translations[language.split('-')[0]] ?? {};
  const localize = (fields: FormField[], path: string): FormField[] =>
    fields.map((field) => {
      const key = path + field.name;
      if (field.display) return { ...field, label: '' };
      const label = lookup(strings, key)?.label ?? lookup(en, key)?.label;
      const helper = lookup(strings, key)?.helper ?? lookup(en, key)?.helper;
      const result: FormField = { ...field, label, helper, description: helper };
      if (field.schema) result.schema = localize(field.schema, `${key}.`);
      if (!colorPicker && field.selector?.ui_color) result.selector = text;
      const object = field.selector?.object;
      if (object?.fields) {
        const fields = localize(subFields(field) as FormField[], `${key}.`);
        result.selector = { ...field.selector, object: { ...object, fields: byName(fields) } };
      }
      return result;
    });
  return localize(configForm.schema, '');
}

// The groups of the editor, with their title and fields in this language
export function localizedGroups(
  language: string,
  translations = TRANSLATIONS,
  colorPicker = true,
): { title: string; fields: FormField[] }[] {
  const strings = translations[language] ?? translations[language.split('-')[0]] ?? {};
  const fields = localizedSchema(language, translations, colorPicker);
  return GROUPS.map((group) => ({
    title: strings[`group.${group.id}`]?.label ?? en[`group.${group.id}` as keyof typeof en]?.label ?? group.id,
    fields: group.fields.map((name) => fields.find((f) => f.name === name) as FormField),
  }));
}
