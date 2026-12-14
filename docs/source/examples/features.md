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

## Hide or show series from buttons

Buttons of other cards can [hide or show series](../config/actions.md#hide-or-show-series-from-another-card) in the charts with a `chart_id`. Here each room button shows only that room, a second tap shows them all again, and _All_ shows every room.

![Series from buttons](../images/examples/series-buttons.png)

<!-- example: series-buttons -->
```yaml
type: vertical-stack
cards:
  - type: grid
    columns: 4
    square: false
    cards:
      - type: button
        name: Living room
        icon: mdi:sofa
        tap_action:
          action: fire-dom-event
          apexcharts_card:
            action: isolate-series
            chart_id: temperatures
            series:
              entity: sensor.living_room_temperature
      - type: button
        name: Bedroom
        icon: mdi:bed
        tap_action:
          action: fire-dom-event
          apexcharts_card:
            action: isolate-series
            chart_id: temperatures
            series:
              entity: sensor.bedroom_temperature
      - type: button
        name: Office
        icon: mdi:desk
        tap_action:
          action: fire-dom-event
          apexcharts_card:
            action: isolate-series
            chart_id: temperatures
            series:
              entity: sensor.office_temperature
      - type: button
        name: All
        icon: mdi:home
        tap_action:
          action: fire-dom-event
          apexcharts_card:
            action: show-series
            chart_id: temperatures
  - type: custom:apexcharts-card
    chart_id: temperatures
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
```

## Colors by value

[`color_threshold`](../config/color-threshold.md) colors a series by its values: here blue when the room is cold, green around the target and red when it's warm, blending in between.

![Colors by value](../images/examples/color-gradient.png)

<!-- example: color-gradient -->
```yaml
type: custom:apexcharts-card
graph_span: 2d
header:
  title: Living room
series:
  - entity: sensor.living_room_temperature
    name: Temperature
    type: area
    curve: monotoneCubic
    # An area colors its fill only: no line on top
    stroke_width: 0
    color_threshold:
      - value: 18
        color: '#1e88e5'
      - value: 19.5
        color: '#43a047'
      - value: 21
        color: '#e53935'
```

## Hard color breaks

Two thresholds with the same `value` switch from one color to the next at that value, without a blend: blue below 18.5 °C, green from 18.5 to 20.5 °C, orange above.

![Hard color breaks](../images/examples/color-breaks.png)

<!-- example: color-breaks -->
```yaml
type: custom:apexcharts-card
graph_span: 2d
header:
  title: Living room
series:
  - entity: sensor.living_room_temperature
    name: Temperature
    curve: monotoneCubic
    stroke_width: 3
    color_threshold:
      # Blue up to 18.5
      - value: 18.5
        color: '#1e88e5'
      # Green from 18.5 to 20.5
      - value: 18.5
        color: '#43a047'
      - value: 20.5
        color: '#43a047'
      # Orange from 20.5
      - value: 20.5
        color: '#fb8c00'
```

## Zoom on a period with the brush

The [brush](../config/brush.md) below the chart shows the whole week. Drag or resize its selection to choose the day the main chart shows.

![Brush](../images/examples/brush.png)

<!-- example: brush -->
```yaml
type: custom:apexcharts-card
graph_span: 7d
header:
  title: Living room
brush:
  selection_span: 1d
series:
  - entity: sensor.living_room_temperature
    name: Temperature
    curve: monotoneCubic
    show:
      in_brush: true
```

## Start the brush selection at the current time

Prices for today and tomorrow: with `selection_position: after_now`, the brush selects the next 12 hours from now. The selection moves with the time until you drag it.

![Brush from now](../images/examples/brush_now.png)

<!-- example: brush_now -->
```yaml
type: custom:apexcharts-card
graph_span: 2d
span:
  start: day
header:
  title: Electricity price
  icon: mdi:flash
now:
  show: true
brush:
  selection_span: 12h
  selection_position: after_now
yaxis:
  - decimals: 2
series:
  - entity: sensor.nordpool
    name: Price
    curve: stepline
    float_precision: 3
    show:
      in_brush: true
    data_generator: |
      return [...entity.attributes.raw_today, ...entity.attributes.raw_tomorrow]
        .map((price) => [new Date(price.start).getTime(), price.value]);
```
