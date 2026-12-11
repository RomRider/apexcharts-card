# `chart_type` Options

| Name | Since | Description |
| ---- | :---: | ----------- |
| `line` | v1.0.0 | This is the default and will show the values over time. It is compatible with `series.type` = `column`, `line` and `area` |
| `scatter` | v1.4.0 | Displays a cloud of points without a line between the values |
| `pie` | v1.4.0 | This will display a pie chart with the last value computed for each sensor |
| `donut` | v1.4.0 | This will display a donut chart with the last value computed of each sensor, the same as pie but with a hole in the center |
| `radialBar` | v1.4.0 | This will display a radial bar chart with the last value computed for each sensor. The value is represented in percentage only. It is required to provide `min` and `max` for each series displayed as it requires converting the value into a percentage. The default value for `min` is `0` and for `max` it is `100`. This graph works well if you want to display sensors natively in percentages |
| `timeline` | v2.4.0 | Shows the states of each entity over time, one row per entity, like Home Assistant's history graph does for `binary_sensor`s, `light`s, `cover`s, `climate` modes... It works with any entity, even when its states are not numbers. See [timeline](timeline.md) |

![Charts Type](../images/charts_type.png)
