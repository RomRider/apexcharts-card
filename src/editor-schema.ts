// The card's visual editor: a form that Home Assistant draws itself (`getConfigForm`). It shows the common
// options; the others stay in the YAML and the form keeps them as they are. Every option of types-config.ts is
// either in the form or in a NOT_IN_FORM list (see editor-schema.test.ts).

// The part of Home Assistant's `ha-form` schema the card uses
interface FormField {
  name: string;
  type?: 'expandable';
  selector?: object;
  required?: boolean;
  schema?: FormField[];
}

const text = { text: {} };
const boolean = { boolean: {} };
const select = (options: string[]) => ({ select: { mode: 'dropdown', options } });

// `color`, `graph_span`… are text: they also take `EVAL:`, a CSS colour name or a duration, which no picker shows
const seriesFields: Record<string, { selector: object; required?: boolean }> = {
  entity: { selector: { entity: {} } },
  name: { selector: { entity_name: {} } },
  type: { selector: select(['line', 'column', 'area', 'rangeArea', 'candlestick']) },
  color: { selector: text },
  unit: { selector: text },
  yaxis_id: { selector: text },
};

export const configForm = {
  schema: [
    { name: 'chart_type', selector: select(['line', 'scatter', 'pie', 'donut', 'radialBar', 'timeline']) },
    { name: 'graph_span', selector: text },
    { name: 'update_interval', selector: text },
    { name: 'stacked', selector: boolean },
    {
      name: 'header',
      type: 'expandable',
      schema: [
        { name: 'show', selector: boolean },
        { name: 'title', selector: text },
        { name: 'show_states', selector: boolean },
        { name: 'colorize_states', selector: boolean },
      ],
    },
    {
      name: 'series',
      required: true,
      selector: { object: { multiple: true, label_field: 'entity', fields: seriesFields } },
    },
    // A YAML box, where `EVAL:` works as in the card's YAML
    { name: 'apex_config', selector: { object: {} } },
  ] as FormField[],
  // The names of the YAML, which the README uses
  computeLabel: (field: FormField) => field.name,
};

export const NOT_IN_FORM = [
  'type',
  'color_list',
  'locale',
  'hours_12',
  'update_delay',
  'all_series_config',
  'span',
  'now',
  'show',
  'cache',
  'layout',
  'brush',
  'yaxis',
  'config_templates',
  'section_mode',
  'experimental',
  'range_selector',
  // Keys of Home Assistant and of other cards or integrations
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

export const SERIES_NOT_IN_FORM = [
  'attribute',
  'stack_group',
  'opacity',
  'curve',
  'stroke_width',
  'stroke_dash',
  'extend_to',
  'invert',
  'data_generator',
  'statistics',
  'float_precision',
  'min',
  'max',
  'offset',
  'time_delta',
  'fill_raw',
  'show',
  'group_by',
  'transform',
  'color_threshold',
  'state_map',
  'header_actions',
  'range',
];
