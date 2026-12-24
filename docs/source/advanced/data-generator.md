# `data_generator` Option

Before we start, to learn javascript, google is your friend or ask for help on the [forum](https://community.home-assistant.io/t/apexcharts-card-a-highly-customizable-graph-card/272877) :slightly_smiling_face:

`data_generator` is an advanced feature. It enables you to build your own data out of the last state of a sensor. It completely bypasses the history retrieval and caching mechanism.

You'll need to write a javascript function which returns a list of points. Their format depends on the series:

| Series | Return | Good to know |
| ------ | ------ | ------------ |
| `line`, `area`, `column`, and [`scatter`](../charts/chart-type.md) charts | `[timestamp, value][]` | `null` leaves a gap |
| [`rangeArea`](../charts/range-area.md#from-a-data_generator) | `[timestamp, [low, high], value][]` | `value` is optional: the header and the legend show it. A `null` low or high leaves a gap |
| [`candlestick`](../charts/candlestick.md) | `[timestamp, [open, high, low, close]][]` | `group_by` is optional and merges the candles of a period |
| [`timeline`](../charts/timeline.md#schedules-and-future-states) charts | `[timestamp, state][]` | `state` is a text and lasts until the next point. `null` leaves a gap |
| [`pie`, `donut` and `radialBar`](../charts/chart-type.md) charts | `[timestamp, value][]` | Only the last point counts: `return [[Date.now(), 42]];` |
| [Category charts](../charts/category.md) (`bar`, `radar`...) | `[timestamp, value][]` or `[name, value][]` | Only the last point counts, the value of the slot, unless the series has a [`cycle`](../charts/cycle.md). With text first, a slot per name, see [Slots from a data_generator](../charts/category.md#slots-from-a-data_generator). A series with `entities` can't have one: give it to its entries |
| [`heatmap`](../charts/heatmap.md#your-own-rows-and-columns) charts | `[row, column, value][]`, `[column, value][]`, or `[timestamp, value][]` with a [`cycle`](../charts/cycle.md) | `row` and `column` are names, as text: each point is a cell. A `timestamp` can't be text here: write `new Date(item.start)` |
| [`xy`](../charts/xy.md#your-own-points) charts | `[x, y][]`, or `[timestamp, value][]` for a series with an [`x`](../charts/xy.md#the-x-option) entity | `x` and `y` are numbers. A point without one of them is left out |

* `timestamp` is the time of the point: a number of ms, a `Date`, or a date string like `'2021-01-27T03:43:00'` (on a category chart, only in the entries of a series: in a series without `entities`, text [names a slot](../charts/category.md#slots-from-a-data_generator))
* `value` is the value of the data as a number or a float. A number written as text is read as a number. Other text is a state, drawn like those of an entity: `on` at `1`, `off` at `0`, the others at their `state_map` value, see [On, off and other states](../config/series.md#on-off-and-other-states)

On charts over time, the points of `line`, `area`, `column` and `scatter` can also carry options of their own, unless a `group_by` function merges the points:

* anything you add after the value, like `[timestamp, value, { label: 'Peak' }]`, reaches ApexCharts as part of the point. A custom tooltip or formatter in `apex_config` can read it from `w.config.series[seriesIndex].data[dataPointIndex]`
* a point can be an object, ApexCharts' format for options like the colour of a single column: `{ x: timestamp, y: value, fillColor: '#2ecc71' }`. The card reads `x` and `y` like `timestamp` and `value`, and passes the other options on to ApexCharts

Inside your javascript code, you'll have access to those variables:

* `entity`: the entity object
* `start` (Date object): the start Date object of the graph currently displayed
* `end` (Date object): the end Date object of the graph currently displayed
* `hass`: the complete `hass` object
* `moment`: the [Moment.JS](https://momentjs.com/) object to help you manipulate time and dates
* `variables`: the card's [`variables`](javascript.md#variables)
* `response`: the answer of the series' `data_action`, only when it has one: see [Data from a Home Assistant action](#data-from-a-home-assistant-action)

The code runs as an `async` function: you can `await` (eg. `await hass.callWS({...})`). Returning nothing draws no points.

Without `update_interval`, the code runs again when the entity of a series of the card changes. If it reads other entities through `hass.states`, set `update_interval`: the code then runs at that interval instead.

Let's take this example:

* My sensor (`sensor.test`) has these attributes:

    ```yaml
    FirstPeak: High
    PeakTimes:
      - '2021-01-27 03:43:00'
      - '2021-01-27 10:24:00'
      - '2021-01-27 16:02:00'
      - '2021-01-27 22:38:00'
      - '2021-01-28 04:21:00'
      - '2021-01-28 11:06:00'
      - '2021-01-28 16:40:00'
      - '2021-01-28 23:18:00'
      - '2021-01-29 05:00:00'
      - '2021-01-29 11:45:00'
      - '2021-01-29 17:19:00'
      - '2021-01-29 23:58:00'
      - '2021-01-30 05:39:00'
      - '2021-01-30 12:25:00'
      - '2021-01-30 17:59:00'
    PeakHeights:
      - 4.99
      - 1.41
      - 4.96
      - 1.33
      - 5.22
      - 1.19
      - 5.15
      - 1.14
      - 5.42
      - 1.01
      - 5.3
      - 0.99
      - 5.57
      - 0.87
      - 5.39
    unit_of_measurement: m
    friendly_name: Tides
    ```
* This is data in the future, but I want to display them so I need to build them myself using `data_generator`:

    ```yaml
    type: custom:apexcharts-card
    graph_span: 4d # I have 4 days worth of data in the future in the attributes
    span:
      start: hour # I want to display from the start of the current hours 4 days into the future
    series:
      - entity: sensor.test
        data_generator: | # This is what builds the data
          return entity.attributes.PeakTimes.map((peak, index) => {
            return [new Date(peak).getTime(), entity.attributes.PeakHeights[index]];
          });
    ```
    The result of this function call would be something like: <br/>
    `[[1611718980000, 4.99], [1611743040000, 1.41], [1611763320000, 4.96], ...]`

* The header shows the last point, here the last future tide. Use `show: { in_header: before_now }` (or `after_now`) to show the value around now.
* And this is all you need :tada:

## Data from a Home Assistant action

Some data isn't in the state or the attributes of an entity: Home Assistant only gives it as the answer of an action. The forecast of a weather entity comes from `weather.get_forecasts`, the events of a calendar from `calendar.get_events`. With `data_action`, the card performs the action itself and gives the answer to the `data_generator`, as `response`. No template sensor needed:

```yaml
type: custom:apexcharts-card
graph_span: 7d
span:
  start: day
series:
  - entity: weather.home
    name: Temperature
    data_action:
      action: weather.get_forecasts
      data:
        type: daily
    data_generator: |
      return response[entity.entity_id].forecast.map((day) => [day.datetime, day.temperature]);
```

| Name | Type | Default | Description |
| ---- | ---- | ------- | ----------- |
| `action` | string | **Required** | The action, eg. `weather.get_forecasts`. Only an action that returns data works: Home Assistant refuses the others, like `light.turn_on`, without performing them |
| `target` | object | the series' `entity` | What the action is for, like `entity_id: weather.home`. An action that takes no target gets none by default |
| `data` | object | | The options of the action |

Try the action in Home Assistant first, in **Developer tools** > **Actions**: its YAML mode shows the `action`, `target` and `data` to copy into the card, and you see the answer that `response` holds.

* The action is performed each time the series updates: when an entity of the card's series changes, or at each [`update_interval`](../config/main.md). Set an `update_interval`, like `30min`, for an action that is slow, limited or paid.
* Series that ask for the same thing share one call. To write it once for all the series, put `data_action` in [`all_series_config`](../config/main.md), like in the [weather forecast recipe](../examples/recipes.md#weather-forecast).
* When the action fails, the card shows the message of Home Assistant above the chart until the action works again. The other series are still drawn.

### The period of the chart

`[[[ ]]]` code in `data_action` gets `start` and `end`, the period the series shows, beside [the usual names](javascript.md#in-every). With the arrows of a [range selector](../config/range-selector.md), the card asks again for the period you move to. Here, the events of a calendar as the bars of a [timeline](../charts/timeline.md):

```yaml
type: custom:apexcharts-card
chart_type: timeline
graph_span: 7d
span:
  start: day
header:
  show_states: false
series:
  - entity: calendar.family
    data_action:
      action: calendar.get_events
      data:
        start_date_time: "[[[ return start; ]]]"
        end_date_time: "[[[ return end; ]]]"
    # Each event from its start to its end, then nothing until the next one
    data_generator: |
      return response[entity.entity_id].events.flatMap((event) => [
        [event.start, event.summary],
        [event.end, null],
      ]);
```

This code runs each time the action is performed. A change of another entity it reads counts from the next update on.
