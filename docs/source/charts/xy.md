# A sensor against another

The other charts show values over time. An `xy` chart (a scatter plot) shows a value against another one, to see whether they go together: the energy of the heating against the outdoor temperature, the power of the solar panels against the clouds, the temperature of a room against that of the next one.

Here each point is a day of the last 3 months. The colder the day, the more the heat pump used:

![Energy of the heat pump by outdoor temperature](../images/xy-heating.png)

```yaml
type: custom:apexcharts-card
chart_type: xy
# How far back the chart looks
graph_span: 90d
header:
  title: Heating by outdoor temperature
  icon: mdi:heat-pump
series:
  # Up the side: the energy used each day
  - entity: sensor.heat_pump_energy
    name: Heat pump
    statistics:
      type: change
    # A point for each day
    group_by:
      duration: 1d
    # Along the bottom: the average temperature of the same day
    x:
      entity: sensor.outside_temperature
      name: Outdoor temperature
      statistics:
        type: mean
    # The line through the points
    trend: true
```

The axes take the names and the units of the two entities. Hover a point to see its day and its two values.

For other sensors, change the two `entity` lines, and the `type` of their `statistics`: `change` for an energy or gas meter, `mean` for a temperature, a power or a humidity. See [What a point is](#what-a-point-is).

## The `x` option

`x` is an option of the [series](../config/series.md). `x: sensor.outside_temperature` is short for `x: {entity: sensor.outside_temperature}`. The long form has more options:

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `entity` | string | the series' `entity` | The entity along the bottom |
| `attribute` | string | | An attribute of the entity, instead of its state, eg. the `temperature` of a `weather` entity. Not with `statistics`: Home Assistant keeps none for attributes, so only the last 10 days have points. To go further back, make a template sensor of it with `state_class: measurement` |
| `statistics` | object | | Reads the long-term [statistics](../config/statistics.md) of the entity, faster over weeks or months. Its `type` is `mean` for a temperature or a power, `change` for a meter |
| `func` | string | the average over the time | What to take from the values of the hour or the day, eg. `max` for the highest temperature: a [`group_by` `func`](../config/group-by.md). With `statistics`, set their `type` instead: `max`, `min`... |
| `transform` | string | | Changes each value, see [transform](../advanced/transform.md) |
| `name` | string | the name of the entity | Its name, on the axis and in the tooltip |
| `unit` | string | the unit of the entity | Its unit |
| `float_precision` | number | up to 1 decimal | The number of decimals in the tooltip |

To draw several sensors against the same one, set `x` once, in `all_series_config`:

```yaml
type: custom:apexcharts-card
chart_type: xy
graph_span: 7d
all_series_config:
  x: sensor.outside_temperature
series:
  - entity: sensor.living_room_temperature
  - entity: sensor.bedroom_temperature
```

## What a point is

A point is an hour by default. `group_by.duration` on the series sets another length: `1d` for a day, `1month` for a month, or a part of a day like `15min` or `6h`. Set the chart's `graph_span` to match, eg. `90d` for points of a day: its default is 24 hours, which holds no whole day.

* **A power, a temperature, a humidity...**: the point is their average over the hour or the day. For another value, set `func`: in `group_by` for the series, in `x` for the other one. With `statistics`, set their `type` instead, eg. `statistics: {type: max}`.
* **An energy meter**: add `statistics: {type: change}`, for what was used in the hour or the day instead of the reading of the meter. If Home Assistant has no statistics for it, use `group_by: {func: increase, start_with_last: true}`, or `func: increase` in `x`.
* **An on/off entity**: the share of the time it was on, from 0 to 1. For hours, in points of a day, add `unit: h` and `transform: "return x === 'on' ? 24 : 0;"`.
* **A [`data_generator`](../advanced/data-generator.md) with an `x` entity**: it returns `[timestamp, value]`, and each value counts until the next one, like a state. When a value is that of its whole hour or day, eg. the energy of the day, set `func: avg` and `fill: 'null'` in `group_by`: the days it doesn't give then have no point.

An hour or a day only has a point once it is over, and when both sensors have a value.

Home Assistant keeps the states of the last 10 days only, unless you changed it. For the days before, the card reads the long-term [statistics](../config/statistics.md) by itself, when the sensor has some. Setting `statistics` on the series and on its `x` loads much faster. Leave them out for an attribute and for most on/off entities, which have none, and for a temperature or a power in points shorter than an hour, where they only cover about the last 10 days.

## Trend line

`trend: true` draws the straight line closest to the points of the series (a linear regression), thin and dashed. The closer they are to it, the more the two values go together. It has no name of its own, and hides with its series.

With few points, or all at about the same `x`, the line doesn't tell much: take a period with warm and cold days.

With hundreds of points, the line gets lost among them, as it has their color. Set `opacity: 0.1` on the series: the points get lighter, not the line. Or draw fewer points, with a longer `group_by.duration`.

## This winter against the last

Did the new insulation help? The energy used in two winters doesn't tell: one may have been warmer. Against the temperature, they can be compared. With [`compare`](../config/series.md#comparing-with-previous-periods), the points of the period before are fainter, with a trend line of their own. Here at 0 °C, the heat pump uses about 8 kWh a day less than a year before:

![This winter against the last one](../images/xy-compare.png)

```yaml
type: custom:apexcharts-card
chart_type: xy
graph_span: 90d
header:
  title: Since the new insulation
  icon: mdi:home-thermometer
series:
  - entity: sensor.heat_pump_energy
    name: Heat pump
    trend: true
    # The same 90 days, a year before
    compare: -1y
    # No change in the header: it compares two days, one of them maybe warmer
    show:
      header_compare: false
    statistics:
      type: change
    group_by:
      duration: 1d
    x:
      entity: sensor.outside_temperature
      name: Outdoor temperature
      statistics:
        type: mean
```

Both sensors need statistics of the year before.

## A track

With `type: line` or `type: area`, the points are joined in the order of time, not from left to right: the line can go back. It draws a track, like the way of the sun across the sky:

![The way of the sun today](../images/xy-sun.png)

```yaml
type: custom:apexcharts-card
chart_type: xy
# Today
graph_span: 1d
span:
  start: day
header:
  title: The sun today
  icon: mdi:weather-sunny
series:
  - entity: sensor.sun_solar_elevation
    name: Elevation
    type: area
    color: orange
    group_by:
      duration: 10min
    # Only while the sun is up. In this code, `x` is the state of the sensor, here the elevation
    transform: 'return x > 0 ? x : null;'
    x:
      entity: sensor.sun_solar_azimuth
      name: Azimuth
      # South of the equator, where the sun is in the north at noon, remove the # of the next line:
      # the azimuth then goes from -180 to 180, not from 0 to 360
      # transform: 'return x > 180 ? x - 360 : x;'
```

These two sensors come with Home Assistant's [Sun integration](https://www.home-assistant.io/integrations/sun/), but are disabled: enable them in its entities first. The chart fills in from then on. The `azimuth` and `elevation` attributes of `sun.sun` can't be used, as Home Assistant doesn't keep their history.

For the moon or the planets, add a series for each, with its own `x`: the line stops where one sets, and starts again where it rises. With few points, the default curve makes small dents where a track turns back: set `curve: straight`.

## Your own points

Without `x`, a series needs a [`data_generator`](../advanced/data-generator.md) that returns `[x, y]` for each point. Next to the points of two sensors, it draws a line to compare them with. Here the flow temperature of a boiler, each hour of the last 7 days, over the heating curve set in the boiler:

![Flow temperature over the heating curve](../images/xy-curve.png)

```yaml
type: custom:apexcharts-card
chart_type: xy
graph_span: 7d
header:
  title: Heating curve
  icon: mdi:radiator
series:
  - entity: sensor.flow_temperature
    name: Flow temperature
    opacity: 0.5
    # Only while the heating runs: below 28 °C, the water is cooling down. Set the limit of your heating
    transform: 'return x > 28 ? x : null;'
    x:
      entity: sensor.outside_temperature
      name: Outdoor temperature
  - entity: sensor.flow_temperature
    name: Curve
    type: line
    # In front of the points
    z_index: 1
    # At -15 °C outside, 48 °C in the heating. At 20 °C, 25 °C
    data_generator: |
      return [[-15, 48], [0, 38], [20, 25]];
```

The points can also come from an attribute, eg. of a template or a REST sensor. Here one with the days of the season, and one with the curve computed from them. `x` then only names the axis:

```yaml
type: custom:apexcharts-card
chart_type: xy
header:
  title: Heat pump
series:
  - entity: sensor.heat_pump_forecast
    name: Days
    unit: kWh
    x:
      name: Outdoor temperature
      unit: °C
    # The attribute `points`: [['2026-12-01', 4.1, 18.2], ['2026-12-02', 2.8, 20.5], ...]
    data_generator: |
      return entity.attributes.points.map(([day, temperature, energy]) => [temperature, energy]);
  - entity: sensor.heat_pump_forecast
    name: Curve
    unit: kWh
    type: line
    # The attribute `curve`: [[-10, 38.5], [-5, 31], [0, 24.8], ...]
    data_generator: |
      return entity.attributes.curve;
```

A line of such points can have any `curve`, eg. `curve: stepline`. Its tooltip shows on its points, which aren't drawn: to see them, add `apex_config: {markers: {fillOpacity: 1}}`. When some series have an `x` entity and others return their own points, set `x` on each of the first ones, not in `all_series_config`.

## The axes

The bottom axis has round numbers around the points. With several sensors, an axis shows their unit when it is the same, and no name. To set the bottom axis yourself, use the `xaxis` of [`apex_config`](../advanced/apex-config.md):

```yaml
apex_config:
  xaxis:
    min: 0
    max: 360
    # The number of steps
    tickAmount: 4
    labels:
      # 0 is the north, 90 the east...
      formatter: |
        [[[ return (value) => ['N', 'E', 'S', 'W', 'N'][value / 90]; ]]]
```

The side axis is that of the other charts, see [yaxis](../config/yaxis.md). With several series of different units, give each its own with `yaxis_id`.

A name too long for the chart is cut: set a shorter `name` on the series or on its `x`. For no title at all, or one of your own, set its text:

```yaml
# Along the bottom
apex_config:
  xaxis:
    title:
      text: ''
# Up the side
yaxis:
  - min: 0
    apex_config:
      title:
        text: ''
```

## Good to know

* The header shows the value of the last point. A series with [its own points](#your-own-points) only has its name there, or on the side axis when it is the only series. To show its last value, set `show: {in_header: true}`.
* The header is the legend: tap a series there to hide or show it. For the legend of the chart too, set `apex_config: {legend: {show: true}}`. The `classic` and `minimal` [layouts](../config/layouts.md) have it.
* A [`range_selector`](../config/range-selector.md) and the [energy date picker](../config/energy-date.md) change the period, not the length of a point: a day stays a point, over a week or a year.
* In a [`modern_tooltip.custom`](../config/tooltip.md#custom-tooltip), `x.text` is the value along the bottom, with its unit.
* The visual editor doesn't have `x` and `trend`: set them in YAML.
* The `scatter` chart is another one: points over time.
* `brush`, `zoom`, `stacked`, `now`, `downsample`, `color_threshold` and the `column`, `rangeArea` and `candlestick` types don't apply: the card refuses them.
