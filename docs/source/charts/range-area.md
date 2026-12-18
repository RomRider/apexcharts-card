# Range area (`rangeArea`)

A series with `type: rangeArea` draws a band between a low and a high edge. The edges come from one of:

* the min and the max of its [statistics](#from-statistics), like Home Assistant's own statistics graph,
* its [`range`](#the-range-option): other entities or attributes, other series of the card, or the top or bottom of the chart,
* a [`data_generator`](#from-a-data_generator).

For every band (see [Band along other series](#band-along-other-series) for what a band that follows other series can't use):

* The tooltip shows the band as `low - high`.
* `show.extremas` marks the lowest point of the band and its highest one.
* `invert`, `color_threshold`, `transform` (applied to both edges, not with a `data_generator`), `fill_raw` and the brush all work with a band.
* The band has no edge lines by default: set `stroke_width` to draw them.
* A `rangeArea` series only works with `chart_type: line` (the default) and not with `stacked: true`.

## From statistics

Draw the mean through the band with a second series:

![rangeArea](../images/range_area.png)

```yaml
type: custom:apexcharts-card
graph_span: 14d
header:
  show: true
  show_states: true
series:
  - entity: sensor.outside_temperature
    name: Min/max
    type: rangeArea
    opacity: 0.3
    statistics:
      period: day
    # The mean below already shows the value
    show:
      in_header: false
      legend_value: false
  - entity: sensor.outside_temperature
    name: Mean
    statistics:
      type: mean
      period: day
```

* Without `range`, the band goes from the `min` to the `max` of the statistics. Its `statistics.type` (`mean` by default) is the value of the series: the header and the legend show it.
* With `group_by`, each bucket goes from the lowest minimum to the highest maximum of the statistics in it.

## The `range` option

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `low` | object or string | | The lower edge of the band. Required with `range` |
| `high` | object or string | | The upper edge of the band. Required with `range` |

An edge is one of:

* an object: an entity or an attribute, see the table below and [Band from two entities or attributes](#band-from-two-entities-or-attributes),
* the `id` of another series of the card: the band follows its line, see [Band along other series](#band-along-other-series),
* `bottom` or `top`: the ends of the y-axis, see [Up to the top or bottom of the chart](#up-to-the-top-or-bottom-of-the-chart).

A string is never an entity: write `low: { entity: sensor.outside_temperature_min }`, not `low: sensor.outside_temperature_min`.

The options of an edge object:

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `entity` | string | the series' `entity` | The entity of this edge |
| `attribute` | string | | Read this attribute of the entity instead of its state. An edge never uses the series' `attribute` |
| `statistics` | object | the series' `statistics` | Draw this edge from [statistics](../config/statistics.md), instead of the series' `statistics`: they are not merged, so repeat the `period`. Their `type` is `min` for `low` and `max` for `high` by default. Not with `attribute`: Home Assistant keeps no statistics of attributes |
| `group_by` | object | the series' `group_by` | Group this edge differently: its `duration`, `func`, `fill` and `start_with_last` replace the series' ones, see [group_by](../config/group-by.md). `align` is always the series' one |

## Band from two entities or attributes

`range` takes the low and the high edges of the band from other entities or attributes, for example a min and a max sensor, or the `templow` and `temperature` of a forecast:

!!! tip "Edges that are already lines of the chart"
    When the chart already draws the edges as lines, give these lines an `id` and use the ids as the edges instead, see [Band along other series](#band-along-other-series). The band then follows the lines exactly as they are drawn, with their `curve`, `group_by`, `transform` and `offset`, and their history is only fetched once. Entity edges are for a band on its own (no lines to add and hide with `show.in_chart: false`), or with `invert`, `compare`, `show.extremas` or `show.chart_stats`, which a band along other series can't use.

```yaml
type: custom:apexcharts-card
series:
  # The series' entity can be left out: the band then has no value of its own
  - type: rangeArea
    name: Min/max
    range:
      low:
        entity: sensor.outside_temperature_min
      high:
        entity: sensor.outside_temperature_max
  - entity: weather.home
    attribute: temperature
    type: rangeArea
    range:
      low:
        attribute: templow
      high:
        attribute: temperature
```

* The series' `entity` is the value shown in the header and the legend. Without it (both edges need an `entity` then), the band has no value: the header and the legend only show its name by default, and its name, unit and tap action come from the `low` entity.
* When the edges change at different times, each edge keeps its value between its own changes with `curve: stepline`, and is drawn in a straight line between them with the other curves. An edge starts at its first state, and keeps its last state until the end of the band.
* `transform`, `fill_raw` and `group_by` apply to both edges. With `group_by: {func: last, duration: 1d}`, the band goes from the last low to the last high of each day, like the line series of the same entities would. For a band from the lowest low to the highest high of each bucket instead, give each edge its own `func`:

    ```yaml
    - type: rangeArea
      group_by:
        duration: 1d
      range:
        low:
          entity: sensor.outside_temperature
          group_by:
            func: min
        high:
          entity: sensor.outside_temperature
          group_by:
            func: max
    ```
* An edge can come from statistics and the other one from the history, or both from statistics of different periods.
* Not with a `data_generator`, which already returns the band.

## Band along other series

An edge of `range` can also be the `id` of another series of the card: the band follows the line of that series as the chart draws it, with its `group_by`, `offset` and `invert`. Here, the gap between the room and its setpoint while the heating runs:

![range_area_series](../images/range_area_series.png)

```yaml
type: custom:apexcharts-card
graph_span: 24h
header:
  show: true
  title: Living room
  show_states: true
series:
  - entity: sensor.living_room_temperature
    id: room
    name: Room
  - entity: climate.living_room
    attribute: temperature
    id: setpoint
    name: Setpoint
    curve: stepline
  - entity: climate.living_room
    attribute: hvac_action
    name: Heating
    type: rangeArea
    opacity: 0.5
    state_map:
      heating: { value: 1, label: 'On' }
      idle: { value: 0, label: 'Off' }
    range:
      low: room
      high: setpoint
```

* A band of [states](../config/series.md#on-off-and-other-states) (`on`/`off`, or the `hvac_action` of a thermostat with a `state_map` like above) is only drawn while its state isn't `0`: it starts and ends exactly when the state changes. The header, the legend and the tooltip show the state.
* A band of a number is drawn all along, and so is a band whose two edges are entities, or that comes from a `data_generator`, even of states.
* A band that follows a series, or goes to `top` or `bottom`, needs its own `entity`: its states say when it is drawn. For a band drawn all along between two lines, use an entity whose state is a number.
* One edge can be an entity and the other one a series.
* The band is drawn with the `curve` of the series it follows, unless it has its own: its edge then matches the line.
* It can only follow a `line` or an `area` of its own y-axis. That series can be left out of the chart with `show.in_chart: false`: the band still follows it. With several y-axes in `apex_config.yaxis`, use the card's [`yaxis`](../config/yaxis.md) option instead: it says which series is on which axis.
* `invert`, `compare`, `show.extremas` and `show.chart_stats` can't be used on a band that follows another series: they would be drawn at the values of its states. Invert the series it follows instead.
* An `offset` of the band must be written exactly like the one of the series it follows (`-1d` and `-24h` don't match): its states would be at other times than the line.

### Up to the top or bottom of the chart

An edge can also be `bottom` or `top`, the ends of the y-axis of the band. Here the heating fills the chart up to the room temperature while it runs, and the open window hangs from the top down to it:

![range_area_sides](../images/range_area_sides.png)

```yaml
type: custom:apexcharts-card
graph_span: 24h
header:
  show: true
  title: Living room
  show_states: true
series:
  - entity: sensor.living_room_temperature
    id: room
    name: Room
  - entity: climate.living_room
    attribute: hvac_action
    name: Heating
    type: rangeArea
    color: deep-orange
    opacity: 0.4
    state_map:
      heating: { value: 1, label: 'On' }
      idle: { value: 0, label: 'Off' }
    range:
      low: bottom
      high: room
  - entity: binary_sensor.living_room_window
    name: Window
    type: rangeArea
    color: light-blue
    opacity: 0.4
    range:
      low: room
      high: top
```

* With `low: bottom` and `high: top`, the band covers the whole height of the chart while its series is on.
* So that `top` and `bottom` don't push the y-axis further, the card sets its range itself: without a `yaxis` option, as if it were `yaxis: [{ apex_config: { forceNiceScale: true } }]`, with what `apex_config.yaxis` sets. Its ends can then be a little different from those ApexCharts would choose. With several y-axes in `apex_config.yaxis`, use the card's [`yaxis`](../config/yaxis.md) option instead.
* In the brush, the band goes up to the top and down to the bottom of the chart above.

## From a `data_generator`

A [`data_generator`](../advanced/data-generator.md) can return the band itself, for example a forecast with a low and a high. Each point is `[timestamp, [low, high], value]`: `value`, optional, is the value the header and the legend show. A `null` low or high leaves a gap in the band.

```yaml
type: custom:apexcharts-card
graph_span: 2d
span:
  start: day
series:
  - entity: sensor.solcast_forecast_today
    name: Forecast
    type: rangeArea
    data_generator: |
      return entity.attributes.detailedForecast.map((item) => {
        return [
          new Date(item.period_start).getTime(),
          [item.pv_estimate10, item.pv_estimate90],
          item.pv_estimate,
        ];
      });
```
