# `chart_type` Options

| Name | Description |
| ---- | ----------- |
| `line` | This is the default and will show the values over time. It works with `series.type` = `line`, `area`, `column`, [`rangeArea`](range-area.md) and [`candlestick`](candlestick.md). A `bar` chart takes `column`, `line`, `area` and `scatter`, an [`xy`](xy.md) chart `scatter`, `line` and `area`, and the other [category charts](category.md) refuse `series.type`. The other chart types ignore `line`, `area` and `column`, and refuse `rangeArea`, `candlestick` and `scatter` |
| `scatter` | Displays a cloud of points over time, without a line between the values. For a sensor against another, see `xy` below |
| `pie` | This will display a pie chart with the last value computed for each sensor |
| `donut` | This will display a donut chart with the last value computed of each sensor, the same as pie but with a hole in the center |
| `radialBar` | This will display a radial bar chart with the last value computed for each sensor. Each value is shown as a percentage of its series' `min` (default `0`) to `max` (default `100`): set them for sensors that aren't already in percent |
| `bar` | Values side by side in named slots (rooms, devices...) instead of over time, one value each, as columns, lines, areas or points. See [category charts](category.md), and [A usual day, week or year](cycle.md) for the average of each hour of the day or day of the week. For columns over time, like the energy of each day, keep the default `line` chart with `type: column` on the series |
| `radar` | Each slot is an axis and each series a shape. See [radar](category.md#radar) |
| `polarArea` | One value per slice, each slice as long as its value. See [polar area](category.md#polar-area-and-funnel) |
| `funnel` | One value per stage, each stage as wide as its value. See [funnel](category.md#polar-area-and-funnel) |
| `treemap` | One tile per value, as large as its value, in a group per series. See [treemap](category.md#treemap) |
| `heatmap` | A table of cells colored by their value, eg. the hours of the day against the days of the week. See [heatmap](heatmap.md) |
| `xy` | A sensor against another instead of over time, eg. the energy of the heating against the outdoor temperature. The `type` of a series can be `scatter` (the default), `line` or `area`. See [A sensor against another](xy.md) |
| `timeline` | Shows the states of each entity over time, one row per entity, like Home Assistant's history graph does for `binary_sensor`s, `light`s, `cover`s, `climate` modes... It works with any entity, even when its states are not numbers. See [timeline](timeline.md) |

![Charts Type](../images/charts_type.png)

![The category charts: bar, heatmap, radar, polarArea, funnel and treemap](../images/charts_type_category.png)

![An xy chart: energy against temperature, with its trend line](../images/xy-heating.png)
