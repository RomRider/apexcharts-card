# Feature examples

## Header statistics and an average line

`header_stats` adds the min, average and max of the period under the state in the header, and `chart_stats` draws the average across the chart. See [series' `show` options](../config/series.md#series-show-options) for all the statistics.

![Header statistics](../images/examples/header-stats.png)

<!-- example: header-stats -->
```yaml
type: custom:apexcharts-card
graph_span: 24h
header:
  title: Living room
series:
  - entity: sensor.living_room_temperature
    name: Temperature
    curve: monotoneCubic
    show:
      header_stats: [min, avg, max]
      chart_stats: [avg]
```

## Show and hide series from the header

With the default [`modern` layout](../config/layouts.md), the header is the legend: tap a series to hide it or show it again, and hover it to fade the others. `hidden_by_default` starts with a series hidden, here _Office_, dimmed in the header.

The line uses `curve: monotoneCubic`: unlike the default `smooth` curve, it never goes above or below the points between two of them.

![Toggle series](../images/examples/toggle-series.png)

<!-- example: toggle-series -->
```yaml
type: custom:apexcharts-card
graph_span: 2d
header:
  title: Temperatures
all_series_config:
  curve: monotoneCubic
  group_by:
    func: avg
    duration: 30min
series:
  - entity: sensor.living_room_temperature
    name: Living room
  - entity: sensor.bedroom_temperature
    name: Bedroom
  - entity: sensor.office_temperature
    name: Office
    show:
      hidden_by_default: true
```
