# Basic examples

## Simple graph

```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.temperature
```

## Multiple Types of Graphs

![multi-graph](../images/multi-graph.png)

```yaml
type: custom:apexcharts-card
graph_span: 6h
header:
  show: false
series:
  - entity: sensor.humidity
    type: line
    name: Outside Humidity
    group_by:
      func: avg
      duration: 30min
  - entity: sensor.random0_100
    type: column
    name: Office Humidity
    group_by:
      func: avg
      duration: 30min
```

## Aggregating data

![aggregating_data](../images/aggregate_func.png)

```yaml
type: custom:apexcharts-card
graph_span: 1h
header:
  show: false
series:
  - entity: sensor.random0_100
    name: AVG
    curve: smooth
    type: line
    group_by:
      duration: 10min
      func: avg
  - entity: sensor.random0_100
    curve: smooth
    name: MIN
    type: line
    group_by:
      duration: 10min
      func: min
  - entity: sensor.random0_100
    curve: smooth
    name: MAX
    type: line
    group_by:
      duration: 10min
      func: max
  - entity: sensor.random0_100
    curve: smooth
    name: LAST
    type: line
    group_by:
      duration: 10min
      func: last
  - entity: sensor.random0_100
    curve: smooth
    name: FIRST
    type: line
    group_by:
      duration: 10min
      func: first
```

## Compare data from today with yesterday

The series' `compare` option draws yesterday's line over today's, and adds the change to the header and the tooltip. See [Comparing with previous periods](../config/series.md#comparing-with-previous-periods).

```yaml
type: custom:apexcharts-card
graph_span: 1d
span:
  start: day
series:
  - entity: sensor.temperature
    compare: -1d
```

For full control, add the series a second time with an `offset`: it is a series of its own, with its own name and options.

```yaml
type: custom:apexcharts-card
graph_span: 1d
span:
  start: day
series:
  # data from today
  - entity: sensor.temperature
  # data from yesterday offset to be displayed today
  - entity: sensor.temperature
    name: Yesterday
    offset: -1d
```

## Change the line thickness

* Change all lines' thickness

    ```yaml
    type: custom:apexcharts-card
    graph_span: 1d
    all_series_config:
      stroke_width: 2
    series:
      - entity: sensor.temperature
      - entity: sensor.humidity
    ```

* Selective line thickness modification

    ```yaml
    type: custom:apexcharts-card
    graph_span: 1d
    series:
      - entity: sensor.temperature
        stroke_width: 2
      - entity: sensor.humidity
        stroke_width: 6
    ```

## Use apexcharts-card with auto-entities

This requires the [auto-entities card](https://github.com/thomasloven/lovelace-auto-entities)

```yaml
type: custom:auto-entities
# auto-entities fills the card's `series` with the entities found
card_param: series
filter:
  include:
    - entity_id: sensor.temperature*
      options:
        entity: this.entity_id
card:
  type: custom:apexcharts-card
```

## Change the height of the graph

This is described in the ApexCharts.js documentation [here](https://apexcharts.com/docs/options/chart/height/) where you can find way more options.

In a sections view, the chart fills the card's rows: set `grid_options.rows` instead, or add `grid_options: {rows: auto}` for `chart.height` to set the height (see [Sections Views](../config/sections.md)).

```yaml
type: custom:apexcharts-card
grid_options:
  rows: auto
apex_config:
  chart:
    height: 250px
series:
  - entity: sensor.temperature
```
