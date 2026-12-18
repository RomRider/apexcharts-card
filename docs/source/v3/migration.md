# Migrating from v2 to v3

3.0.0 changes the look of every card that doesn't set its own: the `modern` layout, the header with the states of the series, and a new tooltip are now the defaults. A few options changed too. Most cards keep working as they are, they just look different.

This page lists what changes from v2 to the latest 3.x, what to do before and after updating, and how to get the v2 look back.

## Before you update

1. **Read the list of [breaking changes](#breaking-changes)** below and look for the options it names in your cards.
2. **Decide if you want the new look.** If you don't, prepare the [`v2` template](#getting-the-v2-look-back) now: everything in it, except `modern_tooltip`, already works in v2, so your cards look the same before and after the update.
3. **Update the card**, then reload the page with the browser's cache cleared (or restart the app on a phone).
4. **Fix what the card reports.** A removed option shows as a configuration error in the card. `EVAL:` code still works, but the browser's console warns about it: [move it to `[[[ ]]]`](#from-eval-to) when you have time.

## Breaking changes

### The `modern` layout is the default

A card without `layout` uses the new [`modern` layout](../config/layouts.md): the look of Home Assistant's own charts, thin lines, areas that fade out, no ApexCharts legend (the header names the series), and [zoom](../config/main.md) on by default.

To keep the previous look, set `layout: classic`. `layout: default` still works and gives the same look.

### The header is shown, with colored states

[`header`](../config/header.md) `show`, `show_states` and `colorize_states` now default to `true`: every card shows its header, with the state of each series in its color. Set them to `false` to get the previous header (or no header) back:

```yaml
header:
  show: false
```

The title also looks like the title of Home Assistant's Heading card now. Themes style it with the `ha-heading-card-title-*` variables.

### A new tooltip

The tooltip of a chart over time shows every series at the time under the mouse, and replaces ApexCharts' hover marker. ApexCharts' tooltip settings in `apex_config`, like `tooltip.shared` or `tooltip.intersect`, may not apply to it. See [tooltip](../config/tooltip.md).

A chart that sets `tooltip.custom` or `tooltip.x.format` in `apex_config` keeps ApexCharts' tooltip, as before. To keep it on any other chart:

```yaml
modern_tooltip:
  enabled: false
```

`modern_tooltip` doesn't exist in v2: add it after updating, or v2 reports it as an unknown option.

### Color names are Home Assistant's

`red`, `pink`, `purple`, `indigo`, `blue`, `cyan`, `teal`, `green`, `lime`, `yellow`, `orange`, `brown`, `grey`, `black` and `white` are now the colors of your Home Assistant theme, as in its own cards, instead of the CSS colors of the same name: `red` is a softer red. To keep the previous color, write its code, like `color: '#ff0000'` for `red` or `color: '#008000'` for `green`. See [Colors](../config/series.md#colors).

### `experimental` is no longer needed

[`color_threshold`](../config/color-threshold.md), [`brush`](../config/brush.md) and [`hidden_by_default`](../config/series.md#series-show-options) work without their `experimental` flag, which is ignored. You can remove `color_threshold`, `brush` and `hidden_by_default` from the `experimental` block (keep `disable_config_validation` if you use it).

Check the cards that had these options **without** the flag: v2 ignored them, v3 applies them. A series with `color_threshold` gets its colors, a series with `show.in_brush: true` adds a brush to the card, and a series with `show.hidden_by_default: true` starts hidden. Remove the options you don't want.

### `range_selector`: `navigation.step` and `navigation.max` are removed

The arrows now move each preset by its own period (a week for `this_week`), and a preset can set its own `step` and `max`. Move them from `navigation` to the presets that need them: the card reports them as unknown options until you do. See [Navigation](../config/range-selector.md#navigation).

=== "v2"

    ```yaml
    range_selector:
      navigation:
        step: 1d
        max: 2
      presets:
        - today
        - this_week
    ```

=== "v3"

    ```yaml
    range_selector:
      navigation: true
      presets:
        - name: today
          step: 1d
          max: 2
        - name: this_week
          step: 1d
          max: 2
    ```

### Lines use `curve: monotoneCubic`

Lines now default to [`curve: monotoneCubic`](../config/series.md): a curve through the points that never goes above or below them, and that draws gaps and irregular points correctly. Lines look a little different from v2's `smooth` curve. To keep `smooth`, set `curve: smooth` on the series, or in `all_series_config`.

### Weeks start on your profile's first weekday

A `week` in [`span`](../config/span.md) and the `this_week` preset of the [range selector](../config/range-selector.md) now start on the first day of the week of your Home Assistant profile. In v2, `this_week` always started on Monday. To always start on Monday, use `span: { start: isoWeek }`, or `{ name: this_week, config: { span: { start: isoWeek } } }` for the preset.

### Charts go further back than the history

A chart that starts before Home Assistant's history (10 days by default) was empty until there. It now shows the hourly statistics of the entity instead, see [Older than the history](../config/statistics.md#older-than-the-history). The values computed over the whole chart, like the average or the minimum in the header, count that part too. To keep a chart on the history only, shorten its `graph_span`.

### `EVAL:` is deprecated

`EVAL:` still works, but JavaScript code is now written between `[[[` and `]]]`, like in button-card. See [From `EVAL:` to `[[[ ]]]`](#from-eval-to) below.

## Getting the v2 look back

To get the v2 look on all your cards, define a [config template](../advanced/templates.md) in your dashboard (in the raw configuration editor, or in your dashboard's YAML file):

```yaml
apexcharts_card_templates:
  v2:
    layout: classic
    header:
      show: false
      show_states: false
      colorize_states: false
    modern_tooltip:
      enabled: false
```

and use it in each card:

```yaml
type: custom:apexcharts-card
config_templates: v2
series:
  - entity: sensor.temperature
```

The card's own options win over the template's: a card with `header: { show: true }` keeps its header, as in v2 (add `show_states: true` for the uncolored states). Templates are defined per dashboard: add it to each dashboard that has cards.

To prepare before updating, leave `modern_tooltip` out of the template and add it after the update. `layout: classic` already works in v2 (any layout name other than `minimal` gives the v2 look).

To go back for a single card, set the same options in the card itself.

## From `EVAL:` to `[[[ ]]]`

JavaScript code in the card's options is now written between `[[[` and `]]]`, like in [button-card](https://github.com/custom-cards/button-card#javascript-templates). `EVAL:` still works, but it is deprecated: the card says so in the browser's console, and it will be removed in a future version.

`transform` and `data_generator` don't change: they were never `EVAL:` code.

### The rules

- **Use `return`.** `EVAL:` took an expression; `[[[ ]]]` is a block of code, and what it gives back is what follows `return`.
- **In the card's own options, write only the body of the function.** The card calls it with its arguments, under fixed names (see the table below).
- **`hass`, `states` and `user` are always there**, in every `[[[ ]]]`: `states['sensor.x']` is shorter than `hass.states['sensor.x']`. See [JavaScript code](../advanced/javascript.md) for everything each option gives.
- **In `apex_config`, return the value of the option.** For an option that takes a function, return the function.

### The card's own options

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

### `apex_config`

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
