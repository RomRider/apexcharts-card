# `series` Options

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| :white_check_mark: `entity` | string | | The `entity_id` of the sensor to display. With [`statistics`](statistics.md), it can also be the id of a statistic that has no entity. Optional for a `rangeArea` series whose [`range`](../charts/range-area.md#the-range-option) gives both edges an entity, and for a series with `entities` |
| `attribute` | string | | Instead of retrieving the state, it will retrieve an `attribute` of the entity. |
| `entities` | array | | With a [category chart](../charts/category.md) (`bar`, `radar`...): one slot per entry, each with its own `entity`, `name` and data options. See [Series with entities](../charts/category.md#series-with-entities) |
| `cycle` | string or object | | With a [category chart](../charts/category.md): shows a typical `day`, `week`, `month` or `year`, eg. the average power at each hour of the day with `cycle: day`. A meter needs `statistics: {type: change}` too. See [A usual day, week or year](../charts/cycle.md) |
| `rows` | string | | With a [heatmap](../charts/heatmap.md#rows) and a `cycle`: a row for each day of the week with `weekday`, averaged, or for each `day`, `week`, `month` or `year` of the chart |
| `x` | string or object | | With an [xy chart](../charts/xy.md): the entity its points are drawn against, eg. `x: sensor.outside_temperature`. See [The `x` option](../charts/xy.md#the-x-option) |
| `trend` | boolean | `false` | With an [xy chart](../charts/xy.md#trend-line): draws the straight line closest to the points of the series |
| `name` | string, object or list | | Override the name of the entity. It defaults to the name the Home Assistant cards show, and it can be built from the entity, device, area or floor names, see [Series names](#series-names) |
| `stack_group` | string | | When `stacked` is `true`, groups the different series with the name `stack_group` together. Only works for `type: column`. |
| `z_index` | number | `0` | Which series is drawn in front of the others: a higher `z_index` in front of a lower one, whatever their `type`. Without it, the chart draws the areas at the back, then the columns, the `rangeArea` bands, the lines and the candlesticks on top, and series of the same type in the order of `series`. Series with the same `z_index` keep that order. Eg. `z_index: 1` on an area draws it in front of the columns |
| `color` | string | | Color of the series: a Home Assistant color name like `light-green`, or any CSS color. See [Colors](#colors) |
| `opacity` | number | `0.5` for an `area` that fades (`modern` layout), `0.7` for other `area`s, `rangeArea` and a polar area's slices, `0.2` for a radar's fill, else `1` | The opacity of the line or filled area, between `0` and `1` |
| `fade` | boolean | `true` | With the `modern` layout, an `area` fades out towards zero, upwards when it's below zero. With `false`, it's drawn flat at its `opacity`, like in the `classic` layout. See [Layouts](layouts.md) |
| `stroke_width` | number | `2` for `line` and `area` (`5` with the `classic` and `minimal` layouts) and on a radar, `1` for `candlestick`, else `0` | Change the width of the line. Only works for `area`, `line`, `rangeArea` (the edges of the band), `candlestick` (the wick) and the outline of a radar's shape |
| `stroke_dash` | number or array | `0` | Creates a dashed line. The higher the number, the bigger the dash. An array can be used to specify more complex patterns. |
| `type` | string | `line` (`column` with `chart_type: bar`, `scatter` with `chart_type: xy`) | `line`, `area` or `column`. `rangeArea` draws a band between a low and a high edge, see [Range area](../charts/range-area.md), and `candlestick` draws [candles](../charts/candlestick.md). `scatter` draws points only, in a [`bar` chart](../charts/category.md#bar-charts) or an [xy chart](../charts/xy.md) |
| `curve` | string | `monotoneCubic` (`straight` in a `bar` chart) | `monotoneCubic` (a curve through the points that never goes above or below them), `smooth` (a curve that flattens at each point), `straight` (direct line between points) or `stepline` (flat line until next point then straight up or down) |
| `extend_to` | boolean or string | `end` | If the value is `end`, it will extend the line/area to the end of the chart. With `now`, it will extend it to the current time (usefull for chart showing current and future data). If `false` it will not do anything: the line ends at its last point in the chart, also with [`statistics`](statistics.md), whose line otherwise goes on towards the next period in a chart that ends in the past. Only for `line`, `area` and `rangeArea` series (not `column` nor `candlestick`), and for [timeline](../charts/timeline.md) charts, where the default is `now`. |
| `unit` | string | | Override the unit of the sensor |
| `float_precision` | number | up to 1 decimal | The number of decimals shown in the header, the legend and the tooltip. Without it, values show up to 1 decimal, without trailing zeros. It doesn't change what is drawn |
| `fill_raw` | string | `'null'` | If there is any missing value in the history, `last` will replace them with the last non-empty state, `zero` will fill missing values with `0`, `'null'` will fill missing values with `null`. This is applied before `group_by` options. It also applies to `statistics`: a period without statistics (the entity was unavailable all along) is a missing value |
| `group_by` | object | | See [group_by](group-by.md) |
| `invert` | boolean | `false` | Negates the data (`1` -> `-1`). Useful to display opposite values like network in (standard)/out (inverted) |
| `transform` | string | | Transform your raw data in any way you like. See [transform](../advanced/transform.md) |
| `data_generator` | string | | See [data_generator](../advanced/data-generator.md) |
| `data_action` | object | | A Home Assistant action that returns data, like `weather.get_forecasts`: the `data_generator` gets its answer. See [Data from a Home Assistant action](../advanced/data-generator.md#data-from-a-home-assistant-action) |
| `statistics` | object | | Use HA statistical data (long-term). See [statistics](statistics.md) |
| `offset` | string | | This is different from the main `offset` parameter. This is at the series level. It is only useful if you want to display data from for eg. yesterday on top of the data from today for the same sensor and compare the data. The time displayed in the tooltip will be wrong as will the x-axis information, unless you also set `time_delta` to the same value. Valid values are any time string starting with `-` or `+`, eg: `-1h`, `-12min`, `-1d`, `-1h25`, `-10sec`, `-1month`, `-1y`, `+15min`, ... Combined with `group_by`, it also shifts where this series' buckets start, see [group_by](group-by.md).<br/>`-1span`, `+2span`... is a number of `graph_span`s: with `graph_span: 1w`, `-1span` is `-1w`. It follows the `graph_span` shown, so with a [range selector](range-selector.md) the series always shows the period before the one on screen.<br/>With a whole number of days, weeks, months or years, each point keeps its date: with `-1y`, last year's 1 March is drawn on this year's 1 March, and with `-1month` the 15th of last month on the 15th of this one. A date the graph doesn't have is left out: 29 February drawn in a year without one, or 29 to 31 January drawn in February. Monthly and yearly `group_by` buckets always start on the 1st, so they are never left out: 29 February counts in last year's February. |
| `compare` | boolean, number, string or list | | `true`: the series is drawn again over the previous period, one `graph_span` back. A number: over that many previous periods. An offset, or a list of them (`-1y`, `[-1span, -1y]`): over the period that far back, like a series `offset`. See [Comparing with previous periods](#comparing-with-previous-periods) |
| `compare_styles` | list | | The color, opacity and line of the compared periods, instead of those the card picks. See [Look of the compared periods](#look-of-the-compared-periods) |
| `time_delta` | string | | This applies a time delta to all the data points of your chart **after** fetching them. You can cumulate it with `offset`. Valid values are any time strings starting with `+` or `-`, eg: `-30min`, `+2h`, `-2d`, ...<br/>It only moves what is drawn: `before_now` and `after_now` ([`in_header`](#series-show-options), `legend_value`) take the points at their own time, before `time_delta`. |
| `min` | number | `0` | Only used when `chart_type = radialBar`, see [chart_type](../charts/chart-type.md). Used to convert the value into a percentage. Minimum value of the sensor |
| `max` | number | `100` | Only used when `chart_type = radialBar`, see [chart_type](../charts/chart-type.md). Used to convert the value into a percentage. Maximum value of the sensor |
| `color_threshold` | object | | See [color_threshold](color-threshold.md). A `value` can be a percentage of the series range, an entity or `[[[ ]]]` code, see [color_threshold](color-threshold.md) |
| `state_map` | object | | The number and the text of each state that isn't a number, see [On, off and other states](#on-off-and-other-states). With `chart_type: timeline`, the color and text of each state, see [timeline](../charts/timeline.md) |
| `range` | object | | The `low` and `high` edges of a `rangeArea` band: entities or attributes, other series, or the `top` or `bottom` of the chart. See [The `range` option](../charts/range-area.md#the-range-option) |
| `id` | string | | Names the series, for [range selector presets](range-selector.md), [buttons of other cards](actions.md#hide-or-show-series-from-another-card) and the [bands that follow it](../charts/range-area.md#band-along-other-series). Two series of the card can't have the same `id`. Not in `all_series_config` |
| `yaxis_id` | string | | The identification name of the y-axis to which this series should be associated. See [yaxis](yaxis.md) |
| `show` | object | | See [the series' `show` options](#series-show-options) |
| `header_actions` | object | | See [header_actions](header.md#header_actions-or-title_actions-options) |

## Colors

The colors of the card's own options (a series, [`compare_styles`](#look-of-the-compared-periods), `color_list`, [`color_threshold`](color-threshold.md), [`state_map`](../charts/timeline.md), [`now`](now.md)) take the color names of Home Assistant's cards:

`primary`, `accent`, `red`, `pink`, `purple`, `deep-purple`, `indigo`, `blue`, `light-blue`, `cyan`, `teal`, `green`, `light-green`, `lime`, `yellow`, `amber`, `orange`, `deep-orange`, `brown`, `light-grey`, `grey`, `dark-grey`, `blue-grey`, `black`, `white`, `primary-text`, `secondary-text` and `disabled`.

They follow your theme: `red` is the red of your theme (`var(--red-color)`), not the CSS one. For the pure CSS red, write `'#ff0000'`.

Any other color is a CSS color: `tomato`, `'#aabbcc'` (with quotes, or YAML reads it as a comment), `rgb(128, 128, 128)` or `var(--css-color-variable)`.

```yaml
series:
  - entity: sensor.temperature
    color: deep-orange
  - entity: sensor.humidity
    color: light-blue
```

In [`apex_config`](../advanced/apex-config.md), colors go straight to ApexCharts, which doesn't know the Home Assistant names.

## On, off and other states

A series draws states that aren't numbers without a [`transform`](../advanced/transform.md): `on` at `1` and `off` at `0`, like those of a `binary_sensor`, an `input_boolean` or a `switch`. Wherever the card shows a value of the series, it shows the state instead, in Home Assistant's words ("On", "Off", "Detected" for a motion sensor...): in the header, the legend, the tooltip, the data labels, and the [`header_stats` and `chart_stats`](#series-show-options) that are values of the series (`min`, `max`, `first`, `last`, `median` and percentiles). A y-axis whose series all draw states shows the states too, from the lowest to the highest.

![A boiler drawn from its on/off states](../images/states.png)

```yaml
type: custom:apexcharts-card
header:
  show: true
  title: Living room
  show_states: true
yaxis:
  - id: temperature
  - id: boiler
    opposite: true
series:
  - entity: sensor.living_room_temperature
    yaxis_id: temperature
  - entity: binary_sensor.boiler
    yaxis_id: boiler
    type: area
    curve: stepline
    stroke_width: 0
    opacity: 0.3
```

`state_map` draws other states, and gives any state its own text:

```yaml
series:
  - entity: climate.living_room
    attribute: hvac_action
    curve: stepline
    state_map:
      heating:
        value: 2
        label: Heating
      idle:
        value: 1
      'off':
        value: 0
```

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `value` | number | `1` for `on`, `0` for `off` | The number the state is drawn at. A state without one isn't drawn, unless it is a number |
| `label` | string | Home Assistant's text of the state | The text shown for the state |
| `color` | string | | Only with `chart_type: timeline`, see [timeline](../charts/timeline.md) |

A number can have a name too. A number shows as a number, unless `state_map` has a `label` for it:

```yaml
series:
  - entity: sensor.heat_pump_mode # reports 0, 1 or 2
    curve: stepline
    state_map:
      0:
        label: Idle
      1:
        label: Heating
      2:
        label: Boost
```

The card then shows "Heating" instead of `1` in the same places as the states above. This works for the numbers of a sensor, a [`transform`](../advanced/transform.md) or a [`data_generator`](../advanced/data-generator.md). A number is always drawn at itself: a `value` does nothing there.

Unquoted `on` and `off` keys work too: Home Assistant's YAML reads them as `true` and `false`, which the card matches to `on` and `off`.

* A value that isn't the number of a state shows as a number: a [`group_by`](group-by.md) bucket where the boiler was on for 20 minutes of the hour is `0.33`. So do the stats that aren't values of the series: `avg`, `sum`, `diff`... `time_avg` is the share of the time the state was `on`.
* When every number a series draws has a name, its y-axis only shows the names, from the lowest to the highest. Otherwise it shows a name where there is one, and numbers elsewhere.
* A y-axis shared with a series of numbers keeps its numbers, and so does one whose `apex_config` sets its own `labels.formatter`. When the series of a y-axis draw different states at the same number, the axis names them all: "On / Eco".
* `in_header: raw` and `legend_value: raw` show the entity's state.
* The numbers a [`transform`](../advanced/transform.md) returns show as numbers: with `return x === 'on' ? 1 : 0;`, the card shows `1` and `0`. Remove the transform to see "On" and "Off", or name the numbers in `state_map`. That transform also draws `unavailable` at `0`, where the line has a gap without it: `fill_raw: zero` fills the gap. To draw `on` at another number, use a `value` in `state_map` instead of a transform.
* A [`data_generator`](../advanced/data-generator.md) can return states as text: `[[timestamp, 'on'], [timestamp, 'off']]`. The numbers it returns show as numbers, also when its entity is on or off, unless `state_map` names them.

## Comparing with previous periods

With `compare`, a series is drawn again over its previous periods, each one `graph_span` further back: yesterday and the day before on a chart of today, the last weeks on a chart of this week. Set it in `all_series_config` to compare every series.

![compare](../images/compare.png)

```yaml
type: custom:apexcharts-card
graph_span: 1w
span:
  start: isoWeek
series:
  - entity: sensor.energy_consumption
    type: column
    compare: 2
    statistics:
      type: change
      period: day
```

* Unless [`compare_styles`](#look-of-the-compared-periods) says otherwise, each previous period is in the series' colour, fainter the further back it is: a lighter column, or a thinner line, dashed, then dotted, then dash-dot. With an `opacity` on the series, the previous periods fade from it. They have their own dashes, not the `stroke_dash` of the series. Its name says how far back it is: `Consumption (-1w)`. It isn't in the header.
* Beside the series' value, the header shows the change against the same moment of the first compared period: `▼ 2.3% vs -1d`. [`show.header_compare`](#series-show-options) shows the change in the series' unit instead (`diff`: `▼ 0.5 °C vs -1d`), the compared value (`last`: `-1d: 20.8 °C`), or nothing (`false`). In a `table` header (`header.mode: table`), it's a `vs -1d` column. [`show.header_stats_color`](#series-show-options) colours the change. The moment is the one of the value shown: now, or a later point when the header shows one, like the last point of a forecast (`data_generator`) or the next point with `in_header: after_now`.
* A series whose buckets add up (`statistics: { type: change }` by day, week or month, or a `group_by` with `sum`, `delta`, `diff` or `increase`) shows in the header a bucket still filling up: today so far. Its compared bucket is then counted up to the same moment too, today until 14:37 against yesterday until 14:37, not against the whole of yesterday. This is only while the chart shows now: in a past period, whole buckets are compared. Statistics are counted in whole hours, like the bucket of today, which Home Assistant fills hour by hour: until 14:00 at 14:37, and nothing yet in the first hour of the period. The chart and the tooltip still show whole buckets.
* In the tooltip, the previous periods are listed under their series, with how far back they are, the change of the series' value against them, and a sample of their line or column: `-1w +12.4%  29.2 kWh`. [`show.tooltip_compare`](#series-show-options) shows the change in the series' unit instead (`diff`), or nothing (`false`). [`show.header_stats_color`](#series-show-options) colours the change too. When the series itself has no value at that time, they keep their full name.
* With a [`range_selector`](range-selector.md), the periods follow the preset shown: the days before on `today`, the weeks before on `this_week`.
* With `stacked: true`, the columns of each previous period have their own stack, beside the current one. Lines and areas aren't compared in a stacked chart: their previous period would be stacked on the current one.
* A series with an `offset` of its own isn't compared, and series are only compared with the default `chart_type` (`line`), on `bar` and `radar` [category charts](../charts/category.md#comparing-with-previous-periods), and on [xy charts](../charts/xy.md#this-winter-against-the-last), where the header compares the last points and the tooltip shows no change: not in `scatter`, `timeline`, `pie`, `donut`, `radialBar`, `polarArea`, `funnel`, `treemap` or `heatmap` charts.

![compare_tooltip](../images/compare_tooltip.png)

### Same period last year

Give `compare` an offset instead of a number of periods, and the series is drawn again that far back: `-1y` is the same period last year, whatever the `graph_span` or [range selector](range-selector.md) preset shown. A list draws several, in its order: the header's change is against the first one.

![compare_yoy](../images/compare_yoy.png)

```yaml
series:
  - entity: sensor.energy_consumption
    type: column
    # the previous period, and the same period last year
    compare: [-1span, -1y]
    statistics:
      type: change
      period: day
```

* Offsets are written like a series `offset`: `-1y`, `-2y`, `-6month`... `-1span` is one `graph_span` back, so `compare: [-1span, -2span]` is the same as `compare: 2`.
* `-1y` keeps the dates: on a chart of a week, last year's week starts on another day. `-52w` keeps the days of the week instead.
* Home Assistant purges the history after 10 days (`purge_keep_days`). Older periods are drawn from its hourly long-term statistics, for entities that have a `state_class`. Without one, there's nothing to draw a year back.

### Look of the compared periods

With `compare_styles`, you choose how the compared periods of a series are drawn. For example, today's temperature against a solid grey line for yesterday and a dotted purple one for last week:

![compare_styles](../images/compare_styles.png)

```yaml
graph_span: 1d
span:
  start: day
series:
  - entity: sensor.temperature
    # today's line stops at the current time
    extend_to: now
    compare: [-1d, -1w]
    compare_styles:
      - offset: -1d
        color: grey
        stroke_dash: 0
      - offset: -1w
        color: purple
        opacity: 0.6
        stroke_width: 2
```

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `offset` | string | any period | The period this look is for, written like the offsets of `compare`: `-1span` is the previous period, `-1y` the same period last year |
| `color` | string | the series' | The color of the period, see [Colors](#colors). It also replaces the series' [`color_threshold`](color-threshold.md) |
| `opacity` | number | fainter for each period back. For an `area` without an `opacity`, the series' | From `0` to `1`. It is used as it is: it doesn't fade with the periods further back. On an area, it is the opacity of the fill. A `color_threshold` with an `opacity` of its own keeps it |
| `stroke_width` | number | thinner than the series' | The width of the line |
| `stroke_dash` | number or array | a pattern for each period | The dashes of the line, like the series' `stroke_dash`: `0` is a solid line |

* The first look of the list that fits a period is used. To give all the periods the same one, leave `offset` out: `compare_styles: [{ color: grey }]`.
* `compare_styles` only sets the look, not which periods are drawn: these are the ones of `compare`, those ticked in the [range selector](range-selector.md#comparing), or the one the [energy date picker](energy-date.md) compares with.
* `-1span` follows the [range selector](range-selector.md): it is yesterday on `today`, and last week on `this_week`. `-1d` is always one day back.
* `stroke_width` and `stroke_dash` are for lines, and for the lines around areas, bands (`rangeArea`) and candles. Without them, those of bands and candles are neither thinner nor dashed.
* The [trend line](../charts/xy.md) of an xy chart only takes the `color`. Candles don't take it: they keep [their colors](../charts/candlestick.md).
* With `compare_styles` both on a series and in `all_series_config`, the two lists are [merged entry by entry](../advanced/templates.md#lists-in-templates): the series' first look changes the first one of `all_series_config`, and so on. Set them in one place only.

### With `apex_config`

Write your `apex_config` as if there was no `compare`. When an option has one value per series, each previous period uses the value of its associated series. What [`compare_styles`](#look-of-the-compared-periods) sets for a period comes first:

```yaml
graph_span: 1d
series:
  - entity: sensor.consumption
    compare: true
  - entity: sensor.production
    compare: true
apex_config:
  stroke:
    # smooth for consumption and its previous day, stepline for production and its previous day
    curve: [smooth, stepline]
```

If you use `seriesIndex` in a function, the previous periods are numbered after all your series. Here:

| `seriesIndex` | Series |
|---|---|
| `0` | Consumption |
| `1` | Production |
| `2` | Consumption (-1d) |
| `3` | Production (-1d) |

So `0` and `1` are always your own series, even when comparing is turned on or off from the [`range_selector`](range-selector.md#comparing).

## Series names

When you don't set a `name`, a series is named the same way as in the Home Assistant cards (tile card, history graph, ...): from your entity, device and area names. The name follows them when you rename any of them. This shows in the header, the legend and the tooltip.

!!! note

    This requires Home Assistant 2025.11 or later. On older versions, the card uses the entity's `friendly_name`.

Instead of a fixed text, `name` can be a list of parts. Each part is replaced by the matching name from Home Assistant, and the parts are joined with a space. Parts that don't exist for this entity are skipped.

| Part | Shows |
| ---- | ----- |
| `entity` | The name of the entity |
| `device` | The name of the device the entity belongs to |
| `parent_device` | The name of the parent device, for entities of a sub-device (for example the power strip of an outlet) |
| `area` | The name of the area |
| `floor` | The name of the floor |
| `text` | Your own text, set with `text:` |

```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.living_room_temperature
    name:
      - type: area
      - type: entity
  - entity: sensor.bedroom_temperature
    name:
      - type: text
        text: Temperature in
      - type: area
  - entity: sensor.outside_temperature
    name:
      type: device
```

This is the same format the Home Assistant card editor uses for names, so you can copy a `name` from the YAML of another card. In `all_series_config`, it gives every series a name built the same way, from its own entity:

```yaml
type: custom:apexcharts-card
all_series_config:
  name:
    - type: area
series:
  - entity: sensor.living_room_temperature
  - entity: sensor.bedroom_temperature
  - entity: sensor.outside_temperature
    name: Outside
```

A `name` in a series replaces the one from `all_series_config`.

## series' `show` Options

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `legend_value` | boolean or string | `true` | Show/Hide the state in the legend. Will still display the name. With `true`, the legend shows the last value of the series. Like `in_header`: `raw` shows the latest state of the entity, bypassing any grouping/transformation done by the card, and if the graph spans into the future (using `data_generator`), `before_now` shows the value just before the current time and `after_now` the value just after it |
| `in_legend` | boolean | `true` | If `false`, hides the series from the legend: no name, no value, no marker. The series is still drawn in the chart |
| `as_duration` | string | | Will pretty print the states as durations. Doesn't affect the graph, only the tooltip/legend/header display. You provide the source unit of your sensor. Valid values are `millisecond`, `second`, `minute`, `hour`, `day`, `week`, `month`, `year`.<br/>Eg: if the state is `345` and `as_duration` is set to `minute` then it would display `5h 45m` |
| `in_header` | boolean or string | `true` (`false` for the [entries](../charts/category.md#series-with-entities) of `entities`, except on a `polarArea` and a `funnel` in the `modern` layout) | If `show_states` is enabled, this would show/hide this specific series in the header. If set to `raw`, it would display the latest raw state of the entity in the header bypassing any grouping/transformation done by the card. If the graph spans into the future (using `data_generator`): `before_now` would display the value just before the current time and `after_now` would display the value just after the current time. On a bar chart or a radar, `false` also hides the name of a [series with several slots](../charts/category.md#header-and-legend), and on a `polarArea` or a `funnel` its slices or stages |
| `name_in_header` | boolean | `true` | Only valid if `in_header: true`. If `false`, it will hide the name of the series under its state in the header |
| `highlight_on_hover` | boolean | `true` with the `modern` layout | Only valid if `in_header` is enabled. Hovering the series in the header fades the other series of the chart. `false` by default with the other [layouts](layouts.md) |
| `null_in_header` | boolean | `true` | Only valid if `in_header: true`. If `false`, it will hide the name of the series in the header if the value is null |
| `zero_in_header` | boolean | `true` | Only valid if `in_header: true`. If `false`, it will hide the name of the series in the header if the value is zero |
| `header_stats` | array | | Only valid if `in_header` is enabled. Stats shown in a small line under the state in the header, in the order of the list. They are computed over the points the chart shows: after `group_by` and `transform`, between the start and the end of the chart. Eg. `header_stats: [min, avg, max]`. Each stat:<ul><li>`min` (↓), `max` (↑)</li><li>`avg` (⌀): the mean of the points</li><li>`time_avg` (⌀ₜ): the average weighted by how long each value held, until the next point (the last one until the end of the chart). Better than `avg` for a sensor that reports more often at some times than others</li><li>`median` (x̃)</li><li>`first` (⇤), `last` (⇥): the first and the last value the chart shows</li><li>`sum` (Σ)</li><li>`diff` (Δ): the last value minus the first, with a `+` when it went up</li><li>`diff_pct` (Δ%): `diff` in percent of the first value, eg. `+25%` from 4 to 5, with a `+` when it went up. Nothing when the first value is 0</li><li>`range` (↕): the max minus the min</li><li>`p<N>` (P with N in subscript, eg. P₉₅): the Nth percentile, from `p0` to `p100`, decimals allowed. Eg. `p95` is the value 95% of the points are below</li></ul> |
| `header_stats_color` | boolean \| `inverted` | `false` | If `true`, the values of `diff` and `diff_pct` in `header_stats` are written in green when the series went up and red when it went down, in the theme's `success-color` and `error-color`. `inverted`: red when it went up and green when it went down, for a series where less is better (eg. energy use) |
| `header_compare` | `diff_pct` \| `diff` \| `last` \| boolean | `diff_pct` | With [`compare`](#comparing-with-previous-periods), what the header shows beside the value, against the same moment of the first compared period: `diff_pct` the change in percent (`▼ 2.3% vs -1d`), `diff` the change in the series' unit (`▼ 0.5 °C vs -1d`), `last` the compared period's value (`-1d: 20.8 °C`). `false` shows nothing, `true` is `diff_pct`. The tooltip has its own [`tooltip_compare`](#series-show-options) |
| `tooltip_compare` | `diff_pct` \| `diff` \| boolean | `diff_pct` | With [`compare`](#comparing-with-previous-periods), what each compared row of the tooltip shows beside the compared value: `diff_pct` the change of the series' value in percent (`-1w +12.4%  29.2 kWh`), `diff` the change in the series' unit (`-1w +3.2 kWh  29.2 kWh`). `false` shows nothing, `true` is `diff_pct` |
| `chart_stats` | array | | Draws a dashed line across the chart in the color of the series at each stat of the list, with its value on the right. The same stats as `header_stats`, except `sum`, `diff`, `diff_pct` and `range` which are not a level of the series. Eg. `chart_stats: [avg]` for an average line, `chart_stats: [p5, p95]` for the band most values stay in. Lines of a series hidden from the legend or the header are hidden too. Not with `stacked: true` nor `chart_type: timeline` |
| `header_color_threshold` | boolean | `false` | If `true` and the series has a `color_threshold`, it will colorize the header's state based on the threshold (ignoring opacity). |
| `in_chart` | boolean | `true` | If `false`, hides the series from the chart |
| `in_tooltip` | boolean | `true` | If `false`, leaves the series out of the tooltip: it gets no row and no highlight there. Only on time charts (`line`, `scatter`) and on `bar`, `radar` and [`xy`](../charts/xy.md) charts, not with `chart_type: timeline`. With ApexCharts' own tooltip (`modern_tooltip.enabled: false`) and `shared: false`, hovering a point of that series shows no tooltip |
| `datalabels` | boolean or string | `false`, `true` on a `polarArea`, `funnel` and `treemap` | If `true` will show the value of each point for this series directly in the chart. Don't use it if you have a lot of points displayed, it will be a mess. If you set it to `total`, it will display the stacked total value (only works when `stacked: true`). If you set it to `percent`, it will display the percentage of the series instead of the value in the case of a `pie` or `donut` chart. With `chart_type: timeline`, it writes the state on each bar that is wide enough (see [timeline](../charts/timeline.md)). On a `polarArea`, a `funnel` and a `treemap`, `false` hides the values written on the slices or tiles, and the names and the values on the stages. On a [`heatmap`](../charts/heatmap.md), `true` writes them in the cells |
| `points` | boolean | `true` | In [category charts](../charts/category.md): the points at each corner of a radar's shape, the points of a `scatter` series in a `bar` chart, and the single point a `line` or `area` series with one value is drawn as. If `false`, hides them, eg. for a reference line on a radar |
| `hidden_by_default` | boolean | `false` | If `true`, the series starts hidden, as if you had clicked its name in the legend. Click it, or tap it in the header, to show it. Not on `polarArea`, `funnel`, `treemap` or `heatmap` charts. See [the example](../examples/features.md#show-and-hide-series-from-the-header) |
| `extremas` | boolean or string | `false` | If `true`, will show the min and the max of the series in the chart.  If the value is `time`, it will display also the time of the min/max value next to the value. `min` or `max` will display the min or the max only and `min+time` or `max+time` will display the time of the min or the max. Displaying the time doesn't work with `stacked: true`. The labels of the min are shown below the line and those of the max above it, so they don't cover the line, while the labels of a column stay past the end of its bar. Labels that would not fit inside the chart on their side are shown on the other side, and the chart leaves a little more room above the plot when the time is shown. |
| `in_brush` | boolean | `false` | See [brush](brush.md) |
| `offset_in_name` | boolean | `true` | If `true`, it appends the offset information to the name of the series. If `false`, it doesn't |
| `unit` | boolean or string | `true` | If `false`, the unit won't be displayed. If set to `before_value`, the unit will be displayed in front of the value. Does nothing when `as_duration` is set |
