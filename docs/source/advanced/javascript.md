# JavaScript code

Some options take JavaScript code, written between `[[[` and `]]]` like in [button-card](https://github.com/custom-cards/button-card#javascript-templates). What the code gives back with `return` is the value the option uses.

:warning: There is no safeguard around this code, so use it at your own risk.

```yaml
yaxis:
  - max: |
      [[[
        // never above 200, or 100 when zoom is off
        if (states['input_boolean.zoom'].state === 'off') return 100;
        return Math.min(value, 200);
      ]]]
```

## In every `[[[ ]]]`

| Name | What it is |
|------|------------|
| `hass` | The `hass` object of Home Assistant, with the current states |
| `states` | The states of all the entities, the same as `hass.states`: `states['sensor.power'].state` |
| `user` | The user who looks at the dashboard, the same as `hass.user`: `user.name`, `user.is_admin` |

The card follows the entities the code reads through `states['...']` or `hass.states['...']`: when one of them changes, it runs the code again and draws the chart again.

## Each option's own values

On top of those, each option gives its code the values it works with, under these names:

| Option | Its own values | When the code runs | What it returns |
|--------|----------------|--------------------|-----------------|
| [`yaxis`](../config/yaxis.md) `min` / `max` | `value`: the automatic min or max | each data update | the min or max to use |
| [`color_threshold`](../config/color-threshold.md) `value` | `min`, `max`: the lowest and highest value of the series over the graph span, `undefined` without data | each draw | the threshold |
| [`now`](../config/now.md) `label` / `color` | `now`: the current time (a `Date`) | each update | the text, or the color |
| [`modern_tooltip`](../config/tooltip.md) `time_format` | `time`: the time under the pointer (a `Date`) | each hover | the text at the top of the tooltip |
| [`modern_tooltip`](../config/tooltip.md#custom-tooltip) `custom` | `time`, `title`, `rows`, `points`, `w`: see [Custom tooltip](../config/tooltip.md#custom-tooltip) | each hover | the tooltip's HTML |
| [`range_selector`](../config/range-selector.md#skipping-periods) `skip` | `start`, `end`: the period (two `Date`) | for each period the arrows reach | `true` to pass over the period |
| [`range_selector`](../config/range-selector.md) `range_label` | `start`, `end`: the period shown (two `Date`) | each time the period changes | the text between the arrows |
| [`apex_config`](apex-config.md), any option | none | when the chart is drawn, and again when an entity the code read changes | the value of the option: a function for an option that takes one |

Don't declare a variable of one of these names with `let` or `const` in your code: it already exists.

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

## `EVAL:`

`EVAL:` followed by a JavaScript expression is the old way of writing code. It still works, but it is deprecated: see [From `EVAL:` to `[[[ ]]]`](eval-migration.md).
