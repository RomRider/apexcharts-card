# `chart_type` Options

| Name | Description |
| ---- | ----------- |
| `line` | This is the default and will show the values over time. It works with `series.type` = `line`, `area`, `column`, [`rangeArea`](range-area.md) and [`candlestick`](candlestick.md). With any other `chart_type`, `series.type` is ignored, and `rangeArea` and `candlestick` are refused |
| `scatter` | Displays a cloud of points without a line between the values |
| `pie` | This will display a pie chart with the last value computed for each sensor |
| `donut` | This will display a donut chart with the last value computed of each sensor, the same as pie but with a hole in the center |
| `radialBar` | This will display a radial bar chart with the last value computed for each sensor. Each value is shown as a percentage of its series' `min` (default `0`) to `max` (default `100`): set them for sensors that aren't already in percent |
| `timeline` | Shows the states of each entity over time, one row per entity, like Home Assistant's history graph does for `binary_sensor`s, `light`s, `cover`s, `climate` modes... It works with any entity, even when its states are not numbers. See [timeline](timeline.md) |

![Charts Type](../images/charts_type.png)
