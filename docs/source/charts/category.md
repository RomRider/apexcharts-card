# Bar, radar and other category charts

`chart_type: bar`, `radar`, `polarArea`, `funnel` and `treemap` put things side by side: rooms, devices, sensors. Their axis has named slots, the _categories_, instead of time. Each slot shows one value of each series:

* without `group_by` or `statistics`, the entity's current state
* with a [`group_by`](../config/group-by.md) `func` and no `duration`, one value over the whole period of the chart: the max of the day, the sum of the week...
* with a `duration`, the value of the last bucket
* with [`statistics`](../config/statistics.md), the same from Home Assistant's long-term statistics, eg. the energy used in the period

The period is the chart's [`graph_span`](../config/main.md), with [`span`](../config/span.md) and `offset`. A [`range_selector`](../config/range-selector.md), the [energy date picker](../config/energy-date.md) or a [`sync`](../config/sync.md) group with `follow` change it, like on charts over time.

## Series with entities

A series with `entities` draws one value per entry, each in its slot. An entry is named after its entity unless it has a `name`, and the entries of different series with the same name share a slot. A series without `entities` draws its own value, in a slot named after the series.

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
| `name` | string or object | the entity's name | The label of the slot. Name parts work as in a series' [`name`](../config/series.md#series-names). Two entries of a series can't have the same name |
| `attribute` | string | the series' | An attribute of the entity instead of its state |
| `statistics` | object | the series' | See [statistics](../config/statistics.md) |
| `group_by` | object | the series' | See [group_by](../config/group-by.md) and above |
| `transform` | string | the series' | See [transform](../advanced/transform.md) |
| `offset` | string | the series' | The entry's period moved in time, eg. `-1d` for the day before. An entry with its own `offset` isn't [compared](#comparing-with-previous-periods) |
| `invert` | boolean | the series' | Draws the opposite of the value |
| `state_map` | object | the series' | The value of a state that isn't a number, see [On, off and other states](../config/series.md#on-off-and-other-states) |
| `fill_raw` | string | the series' | See [series options](../config/series.md) |
| `data_generator` | string | | Code that makes the entry's points, see [data_generator](../advanced/data-generator.md). The slot shows the last one. A series with `entities` can't have one: give it to the entries |
| `data_action` | object | | A Home Assistant action whose answer the entry's `data_generator` gets, see [data_generator](../advanced/data-generator.md) |
| `show.in_header` | boolean or string | the series' | `true` or `raw`: shows the entry's value in the header, see [Header and tooltip](#header-and-tooltip) |

The card option `categories` sets the order of the slots, eg. `categories: [Living room, Kitchen]`. A slot in the list is always shown, even when no series has a value for it. Slots not in the list follow, in the order they first appear in `series`.

## Over a period

`group_by` and `statistics` give each slot a value over the chart's period. Here the energy each device used, from hourly statistics, with the week before beside it. The range selector picks the period of every slot.

![Energy per device, this week and the week before](../images/examples/category-energy.png)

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

The series of a bar chart sit side by side in each slot, and the columns of a slot close up when a series has no value there. `stacked: true` stacks them, and [`stack_group`](../config/series.md) stacks only some.

A series' `type` can be `column` (the default), `line`, `area`, or `scatter` for points only. Lines and areas run across the slots, and a line or an area of a single value (a series without `entities`) draws its point.

`horizontal: true` draws the bars sideways, with columns only. [`color_threshold`](../config/color-threshold.md) colors each bar by its value.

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

Each slot is an axis and each series a shape, which fills the card. Values of different units can share a radar once a `transform` puts them on the same scale: here each sensor in percent of its comfort limit. The limit is a series of its own: every entry reads the series' `entity` and draws `100`, as a dashed red line without a fill, without points (`show.points: false`) and behind the rooms (`z_index: -1`).

A slot without a value is drawn at the center. The `modern` layout hides the numbers of the scale, the `classic` one shows them.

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

A polar area and a funnel draw one row of values: either one series with `entities`, each entry a slice or a stage, or series without `entities`, one each. Not both. Each slice takes the next color of `color_list` (or of the default colors), and a series without `entities` can set its own `color`. Their values are written on them: `show.datalabels: false` hides them.

The slices of a polar area are a little transparent: set the series' `opacity` to change it.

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

A treemap draws each value as a tile, as large as its value. A series with `entities` is a group of tiles in its color, lighter for the smaller values. The series without `entities` are tiles of their own color, together in one group. The tiles carry their names and values, so there is no legend: `show.datalabels: false` leaves only the names. `categories` sets the order of the tiles.

![Energy of the last 7 days, by room and device](../images/examples/category-energy-rooms.png)

<!-- example: category-energy-rooms -->
```yaml
type: custom:apexcharts-card
chart_type: treemap
graph_span: 7d
header:
  title: Energy, last 7 days
  icon: mdi:home-lightning-bolt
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

On a bar chart and a radar, [`compare`](../config/series.md#comparing-with-previous-periods) draws the previous periods of a series beside it: lighter columns next to each of its own, or dashed shapes without points on a radar. The header and the tooltip show the change. An entry with its own `offset` isn't compared.

## Header and tooltip

`show.in_header` on a series with `entities` shows the value of each entry in the header, named after both, eg. `Energy · Oven`. Set it on an entry to show only that one. `before_now` and `after_now` don't apply: there is no time axis.

In the `modern` layout, tapping a state in the header hides or shows what it draws: its series on a bar chart or a radar, its slice on a polar area, its group on a treemap. A funnel's stages and a treemap's tiles of their own stay.

Hovering a slot shows the value of every series there, under the slot's name. In a [`modern_tooltip.custom`](../config/tooltip.md#custom-tooltip), `category` is the slot's name, and `time` is not set.

## What doesn't apply

These options need a time axis: a category chart refuses them, with an error that names them:

* `brush`, `now`, `downsample`
* the series' `extend_to`, `time_delta`, `min`, `max`, `range`
* `show.extremas` and `show.chart_stats`

A series' `type`, `stacked` and `stack_group` only work on a bar chart, and `compare` on a bar chart and a radar. `entities` only work on these chart types.

In a [`sync`](../config/sync.md) group, a category chart takes the group's presets and arrows. Hovering or zooming another chart of the group doesn't change it.
