# `header` Options

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `show` | boolean | `true` | Show or hide the header. `false` by default before 3.0.0 |
| `title` | string | | The title of the chart you want to display. It looks like the title of Home Assistant's Heading card, and themes style it with the same `ha-heading-card-title-*` variables |
| `icon` | string | | An icon shown before the title (eg. `mdi:flash`). Not shown with `standard_format: true` |
| `title_actions` | object | | Actions on tap, hold or double tap of the title. See [title_actions](#header_actions-or-title_actions-options) |
| `floating` | boolean | `false` | Makes the header float above the graph. The states then stay in it, whatever `position` |
| `show_states` | boolean | `true` | Show or hide the states in the header. `false` by default before 3.0.0 |
| `colorize_states` | boolean | `true` | Colorize the states based on the color of the series. `false` by default before 3.0.0 |
| `show_dots` | boolean | `true` | Show a dot of the series' color before each name. The dots only show in the `modern` [layout](layouts.md), when the header has the state of every series of the chart, and always on a [bar chart, a radar, a polar area or a funnel](../charts/category.md#header-and-legend) and an [xy chart](../charts/xy.md) |
| `states_align` | string | `spread`, or `start` when the header is a [legend](#when-the-header-is-a-legend) | Where the states sit in the header: `start`, `center`, `end`, `spread` or `axis`. See [states_align](#states_align) |
| `position` | string | `top` | Where the states are: `top` (in the header), `bottom` (under the chart), `left` or `right` (beside the chart). The title stays on top. See [position](#position) |
| `mode` | string | `stacked`, or `compact` when the header is a [legend](#when-the-header-is-a-legend) | How the states look: `stacked`, `compact` or `table`. See [mode](#mode) |
| `size` | string | `medium` | The size of the title and the states: `small`, `medium` or `large`. See [size](#size) |
| `standard_format` | boolean | `false` | Show the title as Home Assistant's own card title, even with `show: false`. That title has no `icon` and no `title_actions` |
| `disable_actions` | boolean | `false` | If `true`, disable all header actions |

## When the header is a legend

In the `modern` layout, the header of these charts lists names, small and side by side from the left (`mode: compact` and `states_align: start`), unless you set these options:

* a [bar chart, a radar](../charts/category.md#header-and-legend) or an [xy chart](../charts/xy.md#good-to-know) with the name of a series that has no value of its own
* a [polar area or a funnel](../charts/category.md#header-and-legend) whose slices or stages come from one series

## `states_align`

How the states of the series are placed in the header, with `show_states: true`.

| Value | Placement |
| ----- | --------- |
| `spread` | The default, [except for a legend](#when-the-header-is-a-legend). The states are spread over the whole width: the first one on the left, the last one on the right |
| `start` | All the states on the left |
| `center` | All the states in the middle |
| `end` | All the states on the right |
| `axis` | The states of the series on an `opposite: true` y-axis on the right, the others on the left: each state is on the side of its axis |

```yaml
type: custom:apexcharts-card
header:
  title: 'states_align: axis'
  states_align: axis
yaxis:
  - id: temp
  - id: hum
    opposite: true
series:
  - entity: sensor.temperature
    yaxis_id: temp
  - entity: sensor.dew_point
    yaxis_id: temp
  - entity: sensor.humidity
    yaxis_id: hum
```

=== "spread"

    ![states_align: spread](../images/header_states_spread.png)

=== "start"

    ![states_align: start](../images/header_states_start.png)

=== "center"

    ![states_align: center](../images/header_states_center.png)

=== "end"

    ![states_align: end](../images/header_states_end.png)

=== "axis"

    ![states_align: axis](../images/header_states_axis.png)

With the states on the `left` or the `right` of the chart, they are stacked from top to bottom: `start` (the default there), `center`, `end` and `spread` place them vertically, and `axis` is the same as `start`.

## `position`

Where the states of the series are, with `show_states: true`. The title stays on top of the card.

| Value | Placement |
| ----- | --------- |
| `top` | The default. In the header, above the chart |
| `bottom` | Under the chart, like a legend. Above a `range_selector` at the `bottom` |
| `left` | On the left of the chart, one under the other. As wide as the states, up to 40% of the card; longer names are cut |
| `right` | The same, on the right of the chart |

On a card too narrow for states beside the chart, they go on top, and come back beside the chart when the card is wider again.

```yaml
type: custom:apexcharts-card
header:
  title: 'position: right'
  position: right
series:
  - entity: sensor.temperature
  - entity: sensor.humidity
```

=== "bottom"

    ![position: bottom](../images/header_position_bottom.png)

=== "left"

    ![position: left](../images/header_position_left.png)

=== "right"

    ![position: right](../images/header_position_right.png)

## `mode`

How the state of each series looks.

| Value | Look |
| ----- | ---- |
| `stacked` | The default, [except for a legend](#when-the-header-is-a-legend). The value in large, the name under it, then the [`header_stats`](series.md#series-show-options) |
| `compact` | The name, the value and the stats on one line |
| `table` | A row per series: its name, its value, and a column for each stat any series shows in `header_stats`. A series without that stat leaves its cell empty. With [`compare`](series.md#comparing-with-previous-periods), a last column shows what [`show.header_compare`](series.md#series-show-options) sets, against the first compared period (`vs -1d`). Beside the chart (`position: left` or `right`), the table takes half the card |

Tapping or hovering a row of the table does what tapping or hovering the state does in the other modes.

```yaml
type: custom:apexcharts-card
header:
  title: 'mode: table'
  mode: table
series:
  - entity: sensor.temperature
    show:
      header_stats: [min, avg, max]
  - entity: sensor.humidity
    show:
      header_stats: [min, max, diff]
```

=== "compact"

    ![mode: compact](../images/header_mode_compact.png)

=== "table"

    ![mode: table](../images/header_mode_table.png)

=== "table, position: bottom"

    ![mode: table, position: bottom](../images/header_mode_table_bottom.png)

## `size`

The size of the title, its icon and the states: `small`, `medium` (the default) or `large`.

=== "small"

    ![size: small](../images/header_size_small.png)

=== "large"

    ![size: large](../images/header_size_large.png)

For finer control, set these CSS variables in your theme or with card-mod. They win over `size`:

| Variable | Default | What it sizes |
| -------- | :-----: | ------------- |
| `--apexcharts-card-header-title-font-size` | `16px` | The title (and its icon) |
| `--apexcharts-card-header-font-size` | `1em` | All the states: the sizes below are relative to it |
| `--apexcharts-card-header-state-font-size` | `1.8em` | The value (`1.15em` with `mode: compact`, `1em` with `mode: table`) |
| `--apexcharts-card-header-name-font-size` | `0.8em` | The name of the series (`1em` with `mode: compact` and `table`) |
| `--apexcharts-card-header-stats-font-size` | `0.75em` | The `header_stats` (`0.9em` with `mode: table`) |

```yaml
# In a theme
my-theme:
  apexcharts-card-header-font-size: 0.9em
  apexcharts-card-header-state-font-size: 2.4em
```

## `header_actions` or `title_actions` options

`header_actions` is set on each [series](series.md) and acts on the series' state in the header. The card's own `toggle-series`, `isolate-series`, `show-series` and `hide-series` only work there.

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `tap_action` | object | | Action to perform on tap. See [action options](actions.md) |
| `hold_action` | object | | Action to perform on hold. See [action options](actions.md) |
| `double_tap_action` | object | | Action to perform on double tap. See [action options](actions.md) |
