# `header` Options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `show` | boolean | `true` | v1.0.0 | Show or hide the header. `false` by default before NEXT_VERSION |
| `title` | string | | v1.1.0 | The title of the chart you want to display |
| `icon` | string | | NEXT_VERSION | An icon shown before the title (eg. `mdi:flash`). Not shown with `standard_format: true` |
| `title_actions` | object | v2.0.0 | Actions to perform while tapping the title of the chart. See [title_actions](#header_actions-or-title_actions-options) |
| `floating` | boolean | `false` | v1.0.0 | Makes the header float above the graph. Positionning will be supported later |
| `show_states` | boolean | `true` | v1.1.0 | Show or hide the states in the header. `false` by default before NEXT_VERSION |
| `colorize_states` | boolean | `true` | v1.1.0 | Colorize the states based on the color of the series. `false` by default before NEXT_VERSION |
| `states_align` | string | `spread` | NEXT_VERSION | Where the states sit in the header: `start`, `center`, `end`, `spread` or `axis`. See [states_align](#states_align) |
| `standard_format` | boolean | `false` | v1.8.0 | Display the title using the standard Home-Assistant card format |
| `disable_actions` | boolean | `false` | v1.10.0 | If `true`, disable all header actions |

## `states_align`

How the states of the series are placed in the header, with `show_states: true`.

| Value | Placement |
| ----- | --------- |
| `spread` | The default. The states are spread over the whole width: the first one on the left, the last one on the right |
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

## `header_actions` or `title_actions` options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `tap_action` | object | | v1.10.0 | Action to perform on tap. See [action options](actions.md) |
| `hold_action` | object | | v1.10.0 | Action to perform on hold. See [action options](actions.md) |
| `double_tap_action` | object | | v1.10.0 | Action to perform on double tap. See [action options](actions.md) |
