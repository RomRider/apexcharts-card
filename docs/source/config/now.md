# `now` Options

The position of the marker will only update when the card updates (state change or `update_interval`).

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `show` | boolean | `false` | Shows a vertical marker for the current time on the graph. Useful when the chart shows time after now: a forecast, or a [`span`](span.md) that ends later (eg. `end: day`) |
| `color` | string | `var(--primary-color)` | Color of the marker, see [Colors](series.md#colors). The color of the text is computed automatically. It can also be `[[[ ]]]` code, see [Dynamic label and color](#dynamic-label-and-color) |
| `label` | string | | Text to display on the label. No label if not defined. It can also be `[[[ ]]]` code, see [Dynamic label and color](#dynamic-label-and-color) |

![now_marker](../images/now-marker.png)

## Dynamic label and color

`label` and `color` can be [`[[[ ]]]` code](../advanced/javascript.md). It runs with the current time, `now` (a `Date`), and `hass`, and returns the text or the color. Return nothing to show no label. The marker changes when an entity the code reads changes.

```yaml
now:
  show: true
  label: "[[[ return `Now: ${hass.states['sensor.electricity_price'].state} öre/kWh`; ]]]"
  color: "[[[ return Number(hass.states['sensor.electricity_price'].state) > 100 ? 'red' : 'green'; ]]]"
```
