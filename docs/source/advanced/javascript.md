# JavaScript code

Any option of the card except `type` and `config_templates` can be JavaScript code, written between `[[[` and `]]]` like in [button-card](https://github.com/custom-cards/button-card#javascript-templates), also in a [config template](templates.md). What the code gives back with `return` is the value the option uses.

:warning: There is no safeguard around this code, so use it at your own risk.

```yaml
type: custom:apexcharts-card
graph_span: "[[[ return states['input_select.chart_span'].state; ]]]"
header:
  show: true
  title: "[[[ return `Power for ${user.name}`; ]]]"
series:
  - entity: sensor.power
    color: "[[[ return states['sun.sun'].state === 'below_horizon' ? 'indigo' : 'orange'; ]]]"
```

* The code gives the value the option takes: a text, a number, `true` or `false`, or a list or an object for an option that takes one. An option whose code returns nothing is not set: the card's default applies.
* The card runs the code before it reads its config, and again when an entity the code read changes, or when the card shows another period: picked in the [range selector](../config/range-selector.md), moved with its arrows, followed from a [synced](../config/sync.md) card or from the [energy date picker](../config/energy-date.md). What happens then depends on the options that changed:
    * Only options of the [`header`](../config/header.md), like its `title`: the chart stays as it is.
    * Only the look of the chart, like a `color`, a `name` or `apex_config`: the chart is drawn anew, at once, with the data it already has. Your zoom and the place you moved to with the arrows stay.
    * An option that changes the data, like `entity`, `graph_span`, `group_by` or the `type` of a series: the card stays as it is while the new history loads, then the chart and the header change together. The chart stays on the period you moved to with the arrows, but a zoom is reset.
* A mistake in the code shows in the card, with the option it is in.
* That includes `entity`: `entity: "[[[ return states['input_select.room'].state; ]]]"` charts the entity picked in `input_select.room`, and the card loads its history again when the pick changes.
* Some options call their code themselves, each time they need it, with values of their own: see [below](#options-that-call-their-code).

## In every `[[[ ]]]`

| Name | What it is |
|------|------------|
| `hass` | The `hass` object of Home Assistant, with the current states |
| `states` | The states of all the entities, the same as `hass.states`: `states['sensor.power'].state` |
| `user` | The user who looks at the dashboard, the same as `hass.user`: `user.name`, `user.is_admin` |
| `variables` | The card's [`variables`](#variables): `variables.unit` |
| `this` | The card itself, eg. `this.offsetWidth`. Its inner workings may change from one version to the next |

The card follows the entities the code reads through `states['...']` or `hass.states['...']`: when one of them changes, it runs the code again, and updates the card when the result is different.

## Variables

`variables` holds values for the code to read, so that you write the code once, in a [config template](templates.md), and each card gives its own values. A variable can be code too: it runs each time the code reads it, and can read the other variables, in any order.

In the dashboard's raw configuration:

```yaml
apexcharts_card_templates:
  power:
    header:
      show: true
      title: "[[[ return `${variables.room}: ${variables.total} W`; ]]]"
    series:
      - entity: "[[[ return `sensor.${variables.room}_power`; ]]]"
```

In the card:

```yaml
type: custom:apexcharts-card
config_templates: power
variables:
  room: kitchen
  total: "[[[ return states[`sensor.${variables.room}_power`].state; ]]]"
```

A card's `variables` are merged with those of its templates: the card's win.

[`transform`](transform.md) and [`data_generator`](data-generator.md) get `variables` too.

## Options that call their code

These options call their code each time they need it, and give it the values they work with, under these names. Except for `apex_config`, the chart isn't drawn anew: the option only takes the new result.

| Option | Its own values | When the code runs | What it returns |
|--------|----------------|--------------------|-----------------|
| [`yaxis`](../config/yaxis.md) `min` / `max` | `value`: the automatic min or max | each data update | the min or max to use |
| [`color_threshold`](../config/color-threshold.md) `value` | `min`, `max`: the lowest and highest value of the series over the graph span, `undefined` without data | each draw | the threshold |
| [`now`](../config/now.md) `label` / `color` | `now`: the current time (a `Date`) | each update | the text, or the color |
| [`modern_tooltip`](../config/tooltip.md) `time_format` | `time`: the time under the pointer (a `Date`) | each hover | the text at the top of the tooltip |
| [`modern_tooltip`](../config/tooltip.md#custom-tooltip) `custom` | `time`, `title`, `rows`, `points`, `w`, `category` on a category chart and `x` on an xy chart: see [Custom tooltip](../config/tooltip.md#custom-tooltip) | each hover | the tooltip's HTML |
| [`range_selector`](../config/range-selector.md#skipping-periods) `skip` | `start`, `end`: the period (two `Date`) | for each period the arrows reach | `true` to pass over the period |
| [`range_selector`](../config/range-selector.md) `range_label` | `start`, `end`: the period shown (two `Date`) | each time the period changes | the text between the arrows |
| [`data_action`](data-generator.md#data-from-a-home-assistant-action), any option | `start`, `end`: the period the series shows (two `Date`) | each time the action is performed | the value of the option |
| [`apex_config`](apex-config.md), any option | none | when the chart is drawn, and again when an entity the code read changes | the value of the option: a function for an option that takes one |

Don't declare a variable of one of these names, or `hass`, `states`, `user` or `variables`, with `let` or `const` in your code: it already exists.

## In `apex_config`

The code gives the value of the option. It runs when the chart is drawn: when an entity it read changes, it runs again and the chart is drawn anew with the new value, eg. `title: { text: "[[[ return 'Price: ' + states['sensor.price'].state; ]]]" }`. For an option that takes a function, like a `formatter`, return a function: ApexCharts calls it with its own arguments, described in the [ApexCharts docs](https://apexcharts.com/docs/options/).

```yaml
apex_config:
  yaxis:
    labels:
      formatter: |
        [[[
          return (value) => `${value.toFixed(1)} ${states['sensor.power'].attributes.unit_of_measurement}`;
        ]]]
```

In the function you return, `states`, `hass` and `user` always hold the current values, each time ApexCharts calls it: when an entity it read changes, the chart is only drawn again, which is lighter than drawing it anew.

## In the visual editor

Write code in the card's code editor, or in any text field of the visual editor. A field that holds code but isn't a text field, like a switch, a number or a list of choices, shows the code as text, so that you can see and edit it. Empty the field to get the switch or the list back.

In a list, like the series, Home Assistant edits every entry with the same form: when one series has code in a field, that field is text in every series. A plain value written there, like `2` or `true`, still goes to the card as a number or a switch.

## `EVAL:`

`EVAL:` followed by a JavaScript expression is the old way of writing code. It still works, but it is deprecated: see [From `EVAL:` to `[[[ ]]]`](../v3/migration.md#from-eval-to).
