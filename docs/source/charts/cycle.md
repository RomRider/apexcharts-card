# A usual day, week or year

How much power does the house use at 7 pm? Which day of the week uses the most energy? `cycle` shows a typical day, week, month or year. It takes all the data of the chart, puts together the same hours of the day, the same days of the week or the same months, and shows their average. With `cycle: week` over 12 weeks, the chart has 7 columns: the average of the 12 Mondays, of the 12 Tuesdays, and so on.

It is an option of the [series](../config/series.md). It needs a [category chart](category.md): set `chart_type` to `bar`, or to `radar`, `polarArea`, `funnel` or `treemap`. On a [`heatmap`](heatmap.md), the option `rows` adds rows: a usual Monday, a usual Tuesday..., or each day on its own.

| `cycle` | What the chart shows |
| ------- | -------------------- |
| `day` | 24 hours, from midnight |
| `week` | 7 weekdays, from the first day of the week in your Home Assistant profile |
| `month` | The days of the month, 1 to 31 |
| `year` | 12 months |

Each of these hours, days or months is a _slot_ of the chart.

Here the average temperature at each hour of the day, over the last 30 days:

![Average temperature by hour of the day](../images/cycle-temperature.png)

```yaml
type: custom:apexcharts-card
chart_type: bar
# How far back the chart looks
graph_span: 30d
header:
  title: Average temperature
  icon: mdi:thermometer
series:
  - entity: sensor.outside_temperature
    cycle: day
```

Set the `graph_span`: the longer it is, the more days, weeks or years each average counts. Its default is 24 hours, a single day.

An energy meter needs `statistics: {type: change}` too: the chart then shows the energy used in each hour, not the reading of the meter. Here on average, and the highest of the 30 days:

![Energy by hour of the day](../images/examples/cycle-day.png)

<!-- example: cycle-day -->
```yaml
type: custom:apexcharts-card
chart_type: bar
graph_span: 30d
header:
  title: Energy by hour of the day
  icon: mdi:clock-outline
all_series_config:
  entity: sensor.energy_consumption
  # Only for a meter. Remove these two lines for a power or a temperature
  statistics:
    type: change
series:
  - name: Average
    cycle: day
  - name: Highest
    type: line
    cycle:
      length: day
      func: max
```

## Options

`cycle: week` is short for `cycle: {length: week}`. The long form has more options:

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| :white_check_mark: `length` | string | | `day`, `week`, `month` or `year` |
| `func` | string | `avg` | What to show of all the Mondays, or of all the values at 2 pm: `avg`, `median`, `min`, `max`, `sum` or `last` |
| `periods` | number | all | Counts only the last days, weeks, months or years, in the unit of `length`. With `length: day`, `1` is today and `28` the last 28 days. With `length: week`, `1` is this week. They are counted back from the end of the chart: in a past period, `1` is its last day or week |
| `include_current` | boolean | `false` for `avg`, `median` and `min`, `true` for the others | Whether the hour, the day or the month in progress counts, see [below](#the-day-in-progress) |

`group_by.duration` sets how long a slot is: by default `1h` for a day, `1d` for a week and a month, `1month` for a year. A shorter one draws a finer curve: `15min` with `cycle: day`, `1h` with `cycle: week` (each hour of the 7 days), `1d` with `cycle: year`. For a day and a week, it has to divide a day in equal parts (`5min`, `1h`, `6h`...).

## Power, temperature or energy meter

The card works in two steps. First, it gets one value for each hour, day or month of the period, eg. the energy of each Monday. Then it shows the average of all the Mondays, or what the `func` of `cycle` says. The first value depends on your sensor:

* **A power, a temperature, a humidity...**: nothing to set. It is the average over the hour or the day, or the highest with `func: max` and the lowest with `func: min`.
* **An energy meter, or another counter**: add `statistics: {type: change}`, as above, for what was used in the hour or the day. If Home Assistant has no statistics for it, use `group_by: {func: increase, start_with_last: true}`.
* **An on/off entity** (a `binary_sensor`, a `switch`...): it is the share of the time it was on, eg. `0.1` for 6 minutes of an hour, on an axis from Off to On. To read it in minutes with `cycle: day`, add `unit: min` and `transform: "return x === 'on' ? 60 : 0;"`. To read it in hours with `cycle: week`, add `unit: h` and use `24` instead of `60`. For a thermostat, set `attribute: hvac_action` and write `'heating'` instead of `'on'`. To count how many times it turned on instead, eg. a door or a motion sensor, use `transform: "return x === 'on' ? 1 : 0;"` and `group_by: {func: sum, fill: zero}`, with a `graph_span` of 10 days at most: the days that Home Assistant no longer has would count as 0.
* **A [`data_generator`](../advanced/data-generator.md)**: each point counts until the next one, like a state. When a point is the value of its whole hour or day, eg. the total of the day given at noon, set `group_by: {func: avg, fill: 'null'}`.

Another [`group_by` `func`](../config/group-by.md) changes this first value, eg. `group_by: {func: max}` with `cycle: day` for the average of the highest value of each hour.

### Further back than 10 days

Home Assistant keeps the states of the last 10 days only, unless you changed it. For the days before, the card reads its [long-term statistics](../config/statistics.md) by itself, when the sensor has some. Most on/off entities have none.

Over months or years, set `statistics` on the series: it loads much faster. Their `type` is then the value of each hour, day or month:

* `mean` for the average of a power or a temperature
* `max` with `func: max` for the highest, eg. the highest temperature of each month. With `mean`, it would be the highest _average_
* `min` with `func: min` for the lowest
* `change` for a meter

Leave out their `period`: it follows the slots. In slots shorter than an hour, `statistics` only count about the last 10 days. For a power or a temperature, leave them out there: the days before then count with the average of each hour.

## Today against a usual day

With `periods: 1`, a series shows today only. Next to a series of all the days, it tells whether today is a good day. Here the power of solar panels, in slots of 30 minutes:

![Solar power: today over a usual day](../images/cycle-solar.png)

```yaml
type: custom:apexcharts-card
chart_type: bar
graph_span: 7d
header:
  title: Solar power
  icon: mdi:solar-power
all_series_config:
  entity: sensor.solar_power
  group_by:
    duration: 30min
series:
  - name: Usual day
    type: area
    color: gray
    cycle: day
  - name: Today
    type: line
    color: orange
    cycle:
      length: day
      periods: 1
```

## The day in progress

In the morning, today has used little energy yet: counting it would make the average too low. So `avg`, `median` and `min` leave out the hour, the day or the month that isn't over. It still shows when it is the only value of its slot, eg. the current month on a chart of the last 12 months. `include_current: true` counts it anyway.

To see it without counting it, add a series with `periods: 1`. Here the points are this week, today so far included, over the average of the last 12 weeks:

![Energy by day of the week](../images/examples/cycle-week.png)

<!-- example: cycle-week -->
```yaml
type: custom:apexcharts-card
chart_type: bar
graph_span: 12w
header:
  title: Energy by day of the week
  icon: mdi:calendar-week
all_series_config:
  entity: sensor.energy_consumption
  statistics:
    type: change
series:
  - name: Usual week
    cycle: week
  - name: This week
    type: scatter
    cycle:
      length: week
      periods: 1
```

## This year against last year

On `bar` and `radar`, [`compare`](../config/series.md#comparing-with-previous-periods) draws the period before beside each slot, lighter. Here in October, each month of this year beside the same month of last year:

![Energy by month, this year and the last](../images/cycle-year.png)

```yaml
type: custom:apexcharts-card
chart_type: bar
graph_span: 1y
# From January. Without it, the chart shows the last 12 months
span:
  start: year
header:
  title: Energy by month
  icon: mdi:calendar
series:
  - entity: sensor.energy_consumption
    name: Energy
    cycle: year
    compare: -1y
    statistics:
      type: change
```

## Good to know

* The period starts at its first whole hour, day or month: with `cycle: week` and `graph_span: 7d` at 9 am, the chart has the last 6 days and today.
* All the slots show, also those without data. A radar draws them at the center, like a 0: for a day or a week in progress (`periods: 1`), use a `bar` chart.
* When all the names don't fit under the axis, it only shows some of them, eg. every 3 hours. The tooltip has them all.
* A [`range_selector`](../config/range-selector.md) and the [energy date picker](../config/energy-date.md) change the period, never the slots.
* All the series with a `cycle` need the same `length` and `group_by.duration`.
* For several sensors, add a series for each: a series with `entities` can't have a `cycle`. A polar area and a funnel draw a single series with a `cycle`.
* The [header](category.md#header-and-legend) shows the names of the series, not a value, and nothing for a single series. On a polar area and a funnel, it lists the slices with their values. With many slots, eg. a day in `15min`, this list gets longer than the chart: `show: {in_header: false}` on the series leaves it out.
* For the current state of the sensor in the header, add a series of the same entity without a `cycle`, with `show: {in_chart: false, in_header: raw}`. On a polar area or a funnel, give it a `color` too, eg. `gray`: the slices take the default colors.
* When a series of the chart has no `cycle`, set `cycle` on each of the others, not in `all_series_config`, which gives it to all of them.
* To draw a target on some days, add a series without a `cycle` whose `data_generator` [names the slots](category.md#slots-from-a-data_generator) exactly as the chart does, in your language: `Mon` in English, `lun.` in French.
