# `now` Options

The position of the marker will only update when the card updates (state change or `update_interval`).

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `show` | boolean | `false` | Shows a vertical marker for the current time on the graph. Only useful if displaying data from the future |
| `color` | string | `var(--primary-color)` | Color of the marker. The color of the text is computed automatically. |
| `label` | string | | Text to display on the label. No label if not defined |

![now_marker](../images/now-marker.png)
