# `now` Options

The position of the marker will only update when the card updates (state change or `update_interval`).

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `show` | boolean | `false` | Shows a vertical marker for the current time on the graph. Only useful if displaying data from the future |
| `color` | string | `var(--primary-color)` | Color of the marker. The color of the text is computed automatically. It can also be `EVAL:` code, see [Dynamic label and color](#dynamic-label-and-color) |
| `label` | string | | Text to display on the label. No label if not defined. It can also be `EVAL:` code, see [Dynamic label and color](#dynamic-label-and-color) |

![now_marker](../images/now-marker.png)

## Dynamic label and color

`label` and `color` can be `EVAL:` code giving a function. It's called with the current time (a `Date`) and `hass`, and returns the text or the color. Return nothing to show no label. The marker changes when an entity the function reads changes.

```yaml
now:
  show: true
  label: "EVAL:(now, hass) => `Now: ${hass.states['sensor.electricity_price'].state} öre/kWh`"
  color: "EVAL:(now, hass) => Number(hass.states['sensor.electricity_price'].state) > 100 ? 'red' : 'green'"
```
