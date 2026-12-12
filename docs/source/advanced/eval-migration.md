# From `EVAL:` to `[[[ ]]]`

JavaScript code in the card's options is now written between `[[[` and `]]]`, like in [button-card](https://github.com/custom-cards/button-card#javascript-templates). `EVAL:` still works, but it is deprecated: the card says so in the browser's console, and it will be removed in a future version.

`transform` and `data_generator` don't change: they were never `EVAL:` code.

## The rules

- **Use `return`.** `EVAL:` took an expression; `[[[ ]]]` is a block of code, and what it gives back is what follows `return`.
- **In the card's own options, write only the body of the function.** The card calls it with its arguments, under fixed names (see the table below).
- **`hass`, `states` and `user` are always there**, in every `[[[ ]]]`: `states['sensor.x']` is shorter than `hass.states['sensor.x']`. See [JavaScript code](javascript.md) for everything each option gives.
- **In `apex_config`, return the value of the option.** For an option that takes a function, return the function.

## The card's own options

| Option | Names you can use | Before | After |
|--------|-------------------|--------|-------|
| [`yaxis`](../config/yaxis.md) `min` / `max` | `value` | `EVAL:function(max) { return Math.min(max, 200); }` | `[[[ return Math.min(value, 200); ]]]` |
| [`color_threshold`](../config/color-threshold.md) `value` | `min`, `max` | `EVAL:function (min, max) { return (min + max) / 2; }` | `[[[ return (min + max) / 2; ]]]` |
| [`now`](../config/now.md) `label` / `color` | `now` | `` EVAL:(now, hass) => `Now ${now.getHours()}h` `` | `` [[[ return `Now ${now.getHours()}h`; ]]] `` |
| [`modern_tooltip`](../config/tooltip.md) `time_format` | `time` | `EVAL:(time) => time.toLocaleTimeString()` | `[[[ return time.toLocaleTimeString(); ]]]` |
| [`modern_tooltip`](../config/tooltip.md) `custom` | `title`, `rows`, `points`, `time`, `w` | `EVAL:({ title, rows }) => title + rows.length` | `[[[ return title + rows.length; ]]]` |
| [`range_selector`](../config/range-selector.md) `skip` / `range_label` | `start`, `end` | `EVAL:(start) => start.getDay() === 0` | `[[[ return start.getDay() === 0; ]]]` |

The names are fixed: if your function called its argument something else, like `function(max)` for a y-axis `max`, use `value` in its place.

A value that never changes works too: `value: 'EVAL:20 * 1.8 + 32'` becomes `value: '[[[ return 20 * 1.8 + 32; ]]]'`.

Code over several lines:

=== "Before"

    ```yaml
    now:
      show: true
      color: |
        EVAL:(now, hass) => {
          const price = Number(hass.states['sensor.electricity_price'].state);
          return price > 100 ? 'red' : 'green';
        }
    ```

=== "After"

    ```yaml
    now:
      show: true
      color: |
        [[[
          const price = Number(hass.states['sensor.electricity_price'].state);
          return price > 100 ? 'red' : 'green';
        ]]]
    ```

## `apex_config`

Keep your function, and put `return` before it:

=== "Before"

    ```yaml
    apex_config:
      yaxis:
        labels:
          formatter: |
            EVAL:function(value) {
              return value.toFixed(1) + ' kWh';
            }
    ```

=== "After"

    ```yaml
    apex_config:
      yaxis:
        labels:
          formatter: |
            [[[
              return function (value) {
                return value.toFixed(1) + ' kWh';
              };
            ]]]
    ```

A value that isn't a function: `max: 'EVAL:100 * 2'` becomes `max: '[[[ return 100 * 2; ]]]'`.
