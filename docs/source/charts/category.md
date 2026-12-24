# Bar, radar and other category charts

`chart_type: bar`, `radar`, `polarArea`, `funnel` and `treemap` put things side by side: rooms, devices, sensors. Their axis has named slots, the _categories_, instead of time. Each slot shows one value of each series:

* without `group_by` or `statistics`, the entity's current state
* with a [`group_by`](../config/group-by.md) `func` and no `duration`, one value over the whole period of the chart: the max of the day, the sum of the week...
* with a `duration`, the value of the last bucket
* with a [`cycle`](cycle.md), the average of each hour of the day, day of the week or month of the year, each in its slot
* with [`statistics`](../config/statistics.md), Home Assistant's long-term statistics instead of the states: without `group_by`, the last statistics period, eg. the energy of the last hour with `type: change`; with `group_by: {func: sum}`, the energy of the whole period

The period is the chart's [`graph_span`](../config/main.md), the last 24 hours by default. [`span`](../config/span.md) lines it up with the calendar or moves it back, eg. `graph_span: 1w` with `span: {start: week}` for this week. A [`range_selector`](../config/range-selector.md), the [energy date picker](../config/energy-date.md) or a [`sync`](../config/sync.md) group with `follow` change it, like on charts over time. They give `statistics` their period too, but `group_by` keeps its own: without `duration`, one value over the whole period. A series with a [`cycle`](cycle.md) keeps both. A slot that shows the current state doesn't change with the period.

A [heatmap](heatmap.md) is a category chart too, with a page of its own: its columns are the slots, and each series is a row.

## Series with entities

A series with `entities` draws one value per entry, each in its slot. An entry is named after its entity unless it has a `name`, and the entries of different series with the same name share a slot. A series without `entities` draws its own value, in a slot named after the series, unless it has a [`cycle`](cycle.md) or its `data_generator` [names the slots](#slots-from-a-data_generator).

Here the rooms' temperatures are columns, and their thermostats' targets a second series drawn as points. The kitchen has no thermostat: its slot has no point.

![Temperatures and targets of the rooms](../images/examples/category-rooms.png)

<!-- example: category-rooms -->
```yaml
type: custom:apexcharts-card
chart_type: bar
header:
  title: Rooms
  icon: mdi:home-thermometer
yaxis:
  - min: 15
    max: 25
series:
  - name: Temperature
    unit: °C
    entities:
      - entity: sensor.living_room_temperature
        name: Living room
      - entity: sensor.bedroom_temperature
        name: Bedroom
      - entity: sensor.bathroom_temperature
        name: Bathroom
      - entity: sensor.office_temperature
        name: Office
      - entity: sensor.kitchen_temperature
        name: Kitchen
  - name: Target
    type: scatter
    unit: °C
    # Every entry reads the thermostat's target
    attribute: temperature
    entities:
      - entity: climate.living_room
        name: Living room
      - entity: climate.bedroom
        name: Bedroom
      - entity: climate.bathroom
        name: Bathroom
      - entity: climate.office
        name: Office
```

A series with `entities` needs a `name`. Each entry takes the options of its series (after `all_series_config`), and its own replace them. How the values are drawn (`type`, `color`, `opacity`, `unit`, `float_precision`, `color_threshold`...) is set on the series, for all its entries. An entry has these options:

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `entity` | string | the series' | The entity of the slot. Leave it out to read the series' `entity`, eg. with a `transform` of the entry's own |
| `name` | string or object | the entity's name | The label of the slot. Name parts work as in a series' [`name`](../config/series.md#series-names). Two entries of a series can't have the same name; two that get the same one from their entities keep a slot each |
| `attribute` | string | the series' | An attribute of the entity instead of its state |
| `statistics` | object | the series' | See [statistics](../config/statistics.md) |
| `group_by` | object | the series' | See [group_by](../config/group-by.md) and above |
| `transform` | string | the series' | See [transform](../advanced/transform.md) |
| `offset` | string | the series' | The entry's period moved in time, eg. `-1d` for the day before, or `-1span` for the period before. The slot keeps the entry's name, without the offset. An entry with its own `offset` isn't [compared](#comparing-with-previous-periods) |
| `invert` | boolean | the series' | Draws the opposite of the value |
| `state_map` | object | the series' | The value of a state that isn't a number, see [On, off and other states](../config/series.md#on-off-and-other-states) |
| `fill_raw` | string | the series' | See [series options](../config/series.md) |
| `data_generator` | string | | Code that makes the entry's points, see [data_generator](../advanced/data-generator.md). The slot shows the last one. A series with `entities` can't have one: give it to the entries, or leave out `entities` to [name the slots in the code](#slots-from-a-data_generator) |
| `data_action` | object | | A Home Assistant action whose answer the entry's `data_generator` gets, see [data_generator](../advanced/data-generator.md) |
| `show.in_header` | boolean or string | `false` (`true` on a polar area and a funnel in the `modern` layout), or the series' if set | `true` or `raw`: shows the entry's value in the header, see [Header and legend](#header-and-legend) |

The card option `categories` sets the order of the slots, eg. `categories: [Living room, Kitchen]`. A slot in the list is always shown, even when no series has a value for it (not on a treemap, which has no tile without a value). Slots not in the list follow, in the order they first appear in `series`.

## Slots from a data_generator

When the slots come from data, like the lists of an action's answer or the keys of an attribute, a [`data_generator`](../advanced/data-generator.md) can name them. A series without `entities` whose code returns `[name, value]` pairs gets a slot for each pair. Here the items to do and done on each to-do list, from the answer of `todo.get_items`, which both series share:

![Items to do and done on each to-do list](../images/category-todo.png)

```yaml
type: custom:apexcharts-card
chart_type: bar
header:
  title: To-do lists
  icon: mdi:clipboard-list
# The code reads several lists: it runs every minute, rather than when the entity below changes
update_interval: 1min
all_series_config:
  # A series needs an entity: any of the lists
  entity: todo.shopping_list
  data_action:
    action: todo.get_items
    target:
      entity_id: [todo.shopping_list, todo.chores, todo.garden]
    data:
      status: [needs_action, completed]
series:
  - name: To do
    data_generator: |
      return Object.entries(response).map(([id, list]) => [
        hass.states[id].attributes.friendly_name,
        list.items.filter((item) => item.status === 'needs_action').length,
      ]);
  - name: Done
    data_generator: |
      return Object.entries(response).map(([id, list]) => [
        hass.states[id].attributes.friendly_name,
        list.items.filter((item) => item.status === 'completed').length,
      ]);
```

When an attribute holds a value per name, like an attribute `rooms` with `{Kitchen: 4.2, Office: 2.4}`, the code is one line: `return Object.entries(entity.attributes.rooms);`.

A name can be a date. Here a slot per day of a forecast, from the answer of `weather.get_forecasts`, with the names of the days in the language of Home Assistant:

```yaml
series:
  - entity: weather.home
    name: High
    data_action:
      action: weather.get_forecasts
      data:
        type: daily
    data_generator: |
      return response['weather.home'].forecast.map((day) => [
        new Date(day.datetime).toLocaleDateString(hass.locale.language, { weekday: 'short', day: 'numeric' }),
        day.temperature,
      ]);
```

* Text in the first place of a point always names a slot, even when it is a date. A number or a `Date` there is a time: `return [[Date.now(), 42]];` draws one slot, named after the series.
* When a name comes twice, its slot shows the last value.
* The slots are shared with the series and entries of the same name, and `categories` orders them, as with `entities`.
* The series has no value to show in the header, [only its name](#header-and-legend), or its slices on a polar area and a funnel. The card only knows that the code names slots once it has run: until then, the header shows `N/A` as its value.
* On a polar area or a funnel, each name gets a color of the palette. Draw the series alone there: next to other series, the card shows a warning above the chart. On a treemap, the series is a group of tiles.
* `compare` runs the code again over the previous period, with its `start` and `end`, and draws it beside each slot.
* `invert` applies to each value. A `group_by` `func` needs times: with names, the card shows a warning above the chart, as it does when names come with times.

## Over a period

A `group_by` `func` without `duration` gives each slot a value over the chart's period, from the states or from `statistics`. Here the energy each device used, the sum of its hourly statistics, with the week before beside it, in a lighter color. The range selector picks the period of every slot.

![Energy per device, last week and the week before](../images/examples/category-energy.png)

<!-- example: category-energy -->
```yaml
type: custom:apexcharts-card
chart_type: bar
header:
  title: Energy per device
  icon: mdi:lightning-bolt
series:
  - name: Energy
    unit: kWh
    float_precision: 0
    compare: true
    statistics:
      type: change
      period: hour
    # No duration: one sum over the whole period
    group_by:
      func: sum
    show:
      datalabels: true
    entities:
      - entity: sensor.heat_pump_energy
        name: Heat pump
      - entity: sensor.car_charger_energy
        name: Car
      - entity: sensor.water_heater_energy
        name: Hot water
      - entity: sensor.oven_energy
        name: Oven
range_selector:
  default: last_week
  presets:
    - yesterday
    - last_week
    - last_month
```

## Bar charts

The series of a bar chart sit side by side in each slot. Where a series has no value, the other columns of the slot close up, without a gap. `stacked: true` piles the columns of all the series into one stack per slot, and with it [`stack_group`](../config/series.md) splits them into several stacks, side by side. Lines, areas and points aren't stacked.

A series' `type` can be `column` (the default), `line`, `area`, or `scatter` for points only. Lines and areas run across the slots. A `line` or `area` series of a single value, without `entities`, is drawn as a point.

All the columns of a series have its `color`. For a color per slot, draw each slot as a series without `entities`, with its own `color`, or color each column by its value with [`color_threshold`](../config/color-threshold.md): on columns only, its percentages are of the values in the series' slots.

`horizontal: true` draws the bars sideways, with columns only and one `yaxis`: its `min`, `max` and `decimals` apply to the values along the bottom.

![Battery levels](../images/examples/category-batteries.png)

<!-- example: category-batteries -->
```yaml
type: custom:apexcharts-card
chart_type: bar
horizontal: true
header:
  title: Batteries
  icon: mdi:battery
yaxis:
  - min: 0
    max: 100
series:
  - name: Battery
    unit: '%'
    show:
      datalabels: true
    color_threshold:
      - value: 0
        color: red
      - value: 20
        color: orange
      - value: 50
        color: green
    entities:
      - entity: sensor.front_door_lock_battery
        name: Front door lock
      - entity: sensor.smoke_detector_battery
        name: Smoke detector
      - entity: sensor.living_room_remote_battery
        name: Remote
      - entity: sensor.garden_sensor_battery
        name: Garden sensor
      - entity: sensor.hallway_motion_battery
        name: Hallway motion
      - entity: sensor.bedroom_window_battery
        name: Bedroom window
      - entity: sensor.water_leak_battery
        name: Water leak sensor
```

## Radar

Each slot is an axis and each series a shape, which fills the card. Values of different units can share a radar once a `transform` puts them on the same scale: here each sensor in percent of its comfort limit. The limit is a series of its own. An entry needs an entity, so its entries read the series' `entity` (any one works: the `transform` replaces its value) and draw `100`, as a dashed red line without a fill, without points (`show.points: false`) and behind the rooms (`z_index: -1`).

A slot without a value is drawn at the center. The `modern` layout hides the numbers of the scale, also with a `yaxis` (`show: true` on it shows them); the `classic` one shows them. The radar fills its plot: `apex_config` `plotOptions.radar.size` sets its size instead, and `offsetY` there leaves that much room above it (under it when negative).

![Air quality of two rooms](../images/examples/category-air-quality.png)

<!-- example: category-air-quality -->
```yaml
type: custom:apexcharts-card
chart_type: radar
header:
  title: Air quality, in % of the comfort limit
  icon: mdi:air-filter
series:
  - name: Living room
    unit: '%'
    float_precision: 0
    entities:
      - entity: sensor.living_room_co2
        name: CO₂
        # 1000 ppm
        transform: return x / 10;
      - entity: sensor.living_room_pm25
        name: PM2.5
        # 25 µg/m³
        transform: return x * 4;
      - entity: sensor.living_room_voc
        name: VOC
        # 500 ppb
        transform: return x / 5;
      - entity: sensor.living_room_humidity
        name: Humidity
        # 60 %
        transform: return x / 0.6;
  - name: Bedroom
    unit: '%'
    float_precision: 0
    entities:
      - entity: sensor.bedroom_co2
        name: CO₂
        transform: return x / 10;
      - entity: sensor.bedroom_pm25
        name: PM2.5
        transform: return x * 4;
      - entity: sensor.bedroom_voc
        name: VOC
        transform: return x / 5;
      - entity: sensor.bedroom_humidity
        name: Humidity
        transform: return x / 0.6;
  - name: Comfort limit
    entity: sensor.living_room_co2
    transform: return 100;
    color: red
    opacity: 0
    stroke_width: 1
    stroke_dash: 6
    z_index: -1
    show:
      points: false
    entities:
      - name: CO₂
      - name: PM2.5
      - name: VOC
      - name: Humidity
```

## Polar area and funnel

A polar area and a funnel take either one series with `entities`, each entry a slice or a stage, or series without `entities`, each a slice or a stage. Not both, but a series in the header only (`show.in_chart: false`) can be added. A series with a [`cycle`](cycle.md), or whose `data_generator` [names the slots](#slots-from-a-data_generator), counts as one with `entities`. Each slice takes the next color of `color_list` (or of the default colors), and a series without `entities` can set its own `color`. The values are written on the slices, and the names and the values on the stages of a funnel: `show.datalabels: false` hides them. In the `modern` layout, the [header](#header-and-legend) lists them too, in place of a legend: `show: {in_header: false}` on the series removes them there.

The slices of a polar area are a little transparent: set the series' `opacity` to change it.

Here, how long each device ran today. Each sensor is a [History stats](https://www.home-assistant.io/integrations/history_stats/) helper of type `time`, which counts the hours a device was on:

![Running time of devices today](../images/examples/category-running-time.png)

<!-- example: category-running-time -->
```yaml
type: custom:apexcharts-card
chart_type: polarArea
header:
  title: Running time today
  icon: mdi:timer-outline
series:
  - name: Today
    unit: h
    entities:
      - entity: sensor.heating_on_today
        name: Heating
      - entity: sensor.computer_on_today
        name: Computer
      - entity: sensor.dehumidifier_on_today
        name: Dehumidifier
      - entity: sensor.tv_on_today
        name: TV
      - entity: sensor.washing_machine_on_today
        name: Washing machine
```

A funnel draws its stages in the order of the entries, each as wide as its value:

![Solar energy today](../images/examples/category-solar.png)

<!-- example: category-solar -->
```yaml
type: custom:apexcharts-card
chart_type: funnel
graph_span: 1d
span:
  start: day
header:
  title: Solar today
  icon: mdi:solar-power
series:
  - name: Solar
    unit: kWh
    float_precision: 1
    statistics:
      type: change
      period: hour
    group_by:
      func: sum
    entities:
      - entity: sensor.solar_production
        name: Produced
      - entity: sensor.solar_self_consumption
        name: Used at home
      - entity: sensor.battery_charge_energy
        name: Stored in the battery
```

## Treemap

A treemap draws each value as a tile, as large as its value. A series with `entities` or a `cycle`, or whose `data_generator` names the slots, is a group of tiles in its color, lighter for the smaller values. The other series are tiles of their own color, together in one group. The tiles carry their names and values, so there is no legend: `show.datalabels: false` leaves only the names. `categories` sets the order of the tiles.

![Energy of the last 7 days, by room and device](../images/examples/category-energy-rooms.png)

<!-- example: category-energy-rooms -->
```yaml
type: custom:apexcharts-card
chart_type: treemap
graph_span: 7d
header:
  title: Energy in kWh, last 7 days
  icon: mdi:home-lightning-bolt
  show_states: false
all_series_config:
  unit: kWh
  float_precision: 1
  statistics:
    type: change
    period: hour
  group_by:
    func: sum
series:
  - name: Kitchen
    entities:
      - entity: sensor.oven_energy
        name: Oven
      - entity: sensor.dishwasher_energy
        name: Dishwasher
      - entity: sensor.fridge_energy
        name: Fridge
  - name: Laundry
    entities:
      - entity: sensor.washing_machine_energy
        name: Washing machine
      - entity: sensor.dryer_energy
        name: Dryer
  - entity: sensor.water_heater_energy
    name: Water heater
  - entity: sensor.lights_energy
    name: Lights
```

## Comparing with previous periods

On a bar chart and a radar, [`compare`](../config/series.md#comparing-with-previous-periods) draws the previous periods of a series beside it: lighter columns next to each of its own, or dashed shapes without points on a radar. The tooltip shows the change, and so does the header for the values it has: `show: {in_header: true}` adds those of the entries. An entry with its own `offset` isn't compared.

A polar area, a funnel, a treemap and a heatmap have no room for a previous period: they refuse `compare` and `range_selector.compare`, and the energy date picker's comparison leaves them as they are.

## Header and legend

In the `modern` layout, the header is the legend of the chart. What it lists depends on the chart:

| Chart | In the header |
| ----- | ------------- |
| Bar chart, radar | The name and the value of each series. A series with several slots (`entities`, a [`cycle`](cycle.md), or slots [named by a `data_generator`](#slots-from-a-data_generator)) has no value of its own: only its name shows, and nothing when it is alone in the chart (the periods of `compare` don't count) |
| Polar area, funnel | The name and the value of each slice or stage |
| Treemap | Only the series of a single value: the tiles carry the names |
| Heatmap | Nothing: the scale of colors is under the chart |

To change it:

| To | Set |
| -- | --- |
| Remove a series, or its slices, from the header | `show: {in_header: false}` on the series, or on an entry for its slice only |
| Show the value of each entry on a bar chart, a radar or a treemap | `show: {in_header: true}` (or `raw`) on the series, or on some of its entries. Each is then named after both, eg. `Energy · Oven`, in place of the series |
| Keep only the title | `show_states: false` in the [`header`](../config/header.md) |
| Hide the dots | `show_dots: false` in the `header` |
| Put the names under the chart | `position: bottom` in the `header` |
| Show large values over the whole width, as on a line chart | `mode: stacked` and `states_align: spread` in the `header` |

ApexCharts' own legend doesn't show in this layout, even without a header, unless you ask for it. Here it is under the chart, with only the title in the header:

```yaml
header:
  title: Running time today
  show_states: false
apex_config:
  legend:
    show: true
    position: bottom # at the top without it
```

The `classic` and `minimal` layouts show this legend by themselves, except on a treemap. For a bar chart or a radar of a single series, it needs `showForSingleSeries: true` too, in every layout.

A tap on a name in the header hides it in the chart, or shows it again:

* on a bar chart and a radar, the series
* on a polar area, the slice
* on a treemap, the whole group of the entry, but not a series of a single value
* on a heatmap, nothing
* on a funnel, whose stages can't be hidden, it opens the more-info dialog instead

A [button on another card](../config/actions.md#hide-or-show-series-from-another-card) hides the same, except the slices of a `cycle` or of a `data_generator`. To start with a series hidden, `show.hidden_by_default` works on bar charts and radars only. `in_header: before_now` and `after_now` don't apply: there is no time axis.

## Tooltip

Hovering a slot shows the value of every series there, under the slot's name. In a [`modern_tooltip.custom`](../config/tooltip.md#custom-tooltip), `category` is the slot's name, and `time` is not set. On a heatmap whose series has several rows, `category` has both names, eg. `Mon · 14:00`. On a polar area, a funnel, a treemap and a heatmap, `w` only has `globals.seriesNames` and `globals.colors`, and `seriesIndex` is `0`.

## What doesn't apply

These options need a time axis: a category chart refuses them, with an error that names them:

* `brush`, `now`, `downsample`, `zoom: true`: a category chart isn't zoomed
* the series' `extend_to`, `time_delta`, `min`, `max`, `range`
* `show.extremas` and `show.chart_stats`

A series' `type`, `stacked` and `stack_group` only work on a bar chart, `color_threshold` only on its columns and on a heatmap, `rows` only on a heatmap, and `compare` on a bar chart and a radar. `entities` and `cycle` only work on these chart types.

In a [`sync`](../config/sync.md) group, a category chart takes the group's presets and arrows. Hovering or zooming another chart of the group doesn't change it.
