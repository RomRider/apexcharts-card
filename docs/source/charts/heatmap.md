# Heatmap

A heatmap is a table of colored cells: the higher the value, the stronger the color. It shows at a glance when something happens: the hours of the day when the house uses the most power, the days of the year when it uses the most energy, the room that gets too warm.

Here the average power at each hour of each day of the week, over the last 8 weeks:

![Power by hour and day of the week](../images/heatmap-week.png)

```yaml
type: custom:apexcharts-card
chart_type: heatmap
# How far back the chart looks
graph_span: 8w
header:
  title: Power
  icon: mdi:flash
series:
  - entity: sensor.power
    # The columns: the 24 hours
    cycle: day
    # The rows: the 7 days of the week
    rows: weekday
```

`cycle` sets the columns: the 24 hours with `day`, the 7 days of the week with `week`, the days 1 to 31 with `month`, the 12 months with `year`. See [A usual day, week or year](cycle.md). `rows` sets the rows, see below.

For another sensor, change the `entity`. An energy meter needs `statistics: {type: change}` too, and an on/off entity shows the share of the time it was on: see [Power, temperature or energy meter](cycle.md#power-temperature-or-energy-meter).

Home Assistant keeps the states of the last 10 days only. For the days before, the card reads the long-term statistics of the sensor, which most power, energy and temperature sensors have. Without them, the older rows stay empty, or only the last 10 days count in the average. See [Further back than 10 days](cycle.md#further-back-than-10-days).

## Rows

`rows` is an option of the [series](../config/series.md):

| `rows` | What each row is |
| ------ | ---------------- |
| `weekday` | A day of the week, from the first one in your Home Assistant profile: the average of all the Mondays, of all the Tuesdays... With `cycle: day` only |
| `day`, `week`, `month` or `year` | One day, week, month or year of the chart, the oldest at the top. Not shorter than the `cycle`: `cycle: month` takes `month` or `year`. A week has the name of its first day |

The usual combinations:

| The chart shows | With |
| --------------- | ---- |
| A usual week, hour by hour | `graph_span: 8w`, `cycle: day`, `rows: weekday` |
| Each of the last days, hour by hour | `graph_span: 14d`, `cycle: day`, `rows: day` |
| The usual day of each month, eg. for solar power | `graph_span: 1y`, `cycle: day`, `rows: month` |
| The last weeks, day by day | `graph_span: 6w`, `cycle: week`, `rows: week` |
| Each day of the last 12 months | `graph_span: 1y`, `cycle: month`, `rows: month` |
| The months of the last years | `graph_span: 5y`, `cycle: year`, `rows: year` |

Over months or years, set `statistics` on the series, it loads much faster: `{type: mean}` for a power or a temperature, `{type: change}` for a meter.

Here a calendar of the energy used, each day of the last 12 months:

![Energy of each day of the year](../images/examples/heatmap-year.png)

<!-- example: heatmap-year -->
```yaml
type: custom:apexcharts-card
chart_type: heatmap
# The last 12 months. For this year, from January, add:
# span: {start: year}
graph_span: 1y
header:
  title: Energy, day by day
  icon: mdi:calendar-month
series:
  - entity: sensor.energy_consumption
    cycle: month
    rows: month
    # For a meter: what was used each day
    statistics:
      type: change
```

`cycle` keeps its other [options](cycle.md#options) here, eg. `cycle: {length: day, func: max}` for the highest power instead of the average. `group_by.duration` sets how long a cell is, eg. `15min` with `cycle: day`.

### Prices of today and tomorrow

A [`data_generator`](../advanced/data-generator.md) works too, also for data to come. Here the electricity prices of today and tomorrow, from the [Nord Pool custom integration](https://github.com/custom-components/nordpool):

![Electricity prices of today and tomorrow](../images/examples/heatmap-prices.png)

<!-- example: heatmap-prices -->
```yaml
type: custom:apexcharts-card
chart_type: heatmap
# Today and tomorrow
graph_span: 2d
span:
  start: day
header:
  title: Electricity price
  icon: mdi:flash
series:
  - entity: sensor.nordpool
    float_precision: 3
    cycle: day
    rows: day
    # Tomorrow stays empty until its prices are known.
    # Without these lines, it repeats the last price of today
    group_by:
      func: avg
      fill: 'null'
    data_generator: |
      return [...entity.attributes.raw_today, ...entity.attributes.raw_tomorrow]
        .map((price) => [new Date(price.start).getTime(), price.value]);
    color_threshold:
      - value: 0%
        color: green
      - value: 50%
        color: orange
      - value: 100%
        color: red
```

## A row for each sensor

Without `rows`, each series is a row, named after it. Here the temperature of each room on each day of this month, in colors of your own:

![Temperature of the rooms this month](../images/heatmap-rooms.png)

```yaml
type: custom:apexcharts-card
chart_type: heatmap
# This month, from the 1st
graph_span: 1month
span:
  start: month
header:
  title: Rooms
  icon: mdi:thermometer
all_series_config:
  cycle: month
  color_threshold:
    - value: 17
      color: blue
    - value: 20
      color: green
    - value: 23
      color: orange
    - value: 25
      color: red
series:
  - entity: sensor.living_room_temperature
    name: Living room
  - entity: sensor.bedroom_temperature
    name: Bedroom
  - entity: sensor.bathroom_temperature
    name: Bathroom
```

## Colors

The scale under the chart goes from its lowest value to its highest. The lowest is almost the color of the card, the highest has the full `color` of the series, eg. `color: teal`. With several series, it is the `color` of the first one.

[`color_threshold`](../config/color-threshold.md) sets other colors, as above. The colors blend from one threshold to the next. For steps instead, write each limit twice, with the color before and the color after. Here blue under 20, green from 20 to 23, red above:

```yaml
color_threshold:
  - value: 20
    color: blue
  - value: 20
    color: green
  - value: 23
    color: green
  - value: 23
    color: red
```

Percentages are of all the values of the chart: `0%` is its lowest, `100%` its highest. All the series share the scale: set `color_threshold` in `all_series_config`.

## Your own rows and columns

A heatmap doesn't need time. With [`entities`](category.md#series-with-entities), each entry is a cell. Entries of the same name share a column:

```yaml
type: custom:apexcharts-card
chart_type: heatmap
header:
  title: Batteries
  icon: mdi:battery
all_series_config:
  color_threshold:
    - value: 0
      color: red
    - value: 30
      color: orange
    - value: 60
      color: green
  show:
    # Writes the values in the cells
    datalabels: true
series:
  - name: Kitchen
    entities:
      - entity: sensor.kitchen_door_battery
        name: Door
      - entity: sensor.kitchen_motion_battery
        name: Motion
  - name: Bedroom
    entities:
      - entity: sensor.bedroom_door_battery
        name: Door
      - entity: sensor.bedroom_motion_battery
        name: Motion
```

When the data comes as a table, from an attribute or the answer of a [`data_action`](../advanced/data-generator.md#data-from-a-home-assistant-action), one series can give the whole chart: its [`data_generator`](../advanced/data-generator.md) returns `[row, column, value]` for each cell. Here the lessons of a school week:

![Lessons of the week](../images/heatmap-lessons.png)

```yaml
type: custom:apexcharts-card
chart_type: heatmap
header:
  title: Lessons
  icon: mdi:school
# The order of the columns
categories: [Mon, Tue, Wed, Thu, Fri]
series:
  - entity: sensor.school
    unit: h
    float_precision: 0
    show:
      datalabels: true
    # The attribute `lessons`: { Maths: { Mon: 2, Thu: 1, Fri: 1 }, English: { Mon: 1, Tue: 2, Fri: 1 }, ... }
    data_generator: |
      return Object.entries(entity.attributes.lessons).flatMap(([lesson, days]) =>
        Object.entries(days).map(([day, hours]) => [lesson, day, hours]),
      );
```

The rows are in the order of the code. A `data_generator` can also return `[column, value]`: its series is then one row.

## Today, the first row and the days to come

* **Today** shows its value so far: the energy of a day in progress is pale until the evening. A cell that is the average of several days leaves it out, see [The day in progress](cycle.md#the-day-in-progress).
* **The days to come** have empty rows when the period goes past today, eg. with `span: {start: month}` or the `this_month` preset of the [`range_selector`](../config/range-selector.md). A cell without a value is empty too: the 31st of a month of 30 days, or a sensor without data.
* **The first row** is left out when it isn't whole and the chart starts during a day: at 9 am, `graph_span: 7d` with `rows: day` has 7 rows, the last 6 days and today. When it starts at midnight, eg. with [`span: {start: month}`](../config/span.md), all the period shows: the first week of a month may start on a Thursday.
* **With the arrows** of the `range_selector`, a `last_...` preset goes back to the current time of day, where its last row stops. To have that row whole, end the period with it: `{name: last_14d, config: {span: {end: day}}}` for rows of days, `{name: last_1y, config: {span: {end: month}}}` for rows of months.

## Good to know

* The values written in the cells (`show.datalabels`) overlap in narrow ones: they suit the 7 days of a week, not the 24 hours of a day unless the card is wide.
* With many rows, some names are left out. Set a height for larger cells: `apex_config: {chart: {height: 500}}`.
* The `minimal` layout shows neither the names nor the scale. `apex_config: {legend: {show: false}}` hides the scale only.
* The header shows no value for a row. For the current state of a sensor, add a series of the same entity without a `cycle`, with `show: {in_chart: false, in_header: raw}`. If `cycle` is in `all_series_config`, as in the rooms above, set it on each of the other series instead.
* One series with `rows` makes the whole chart: for two sensors, use two cards. Each has its own scale: to compare their colors, give both the same `color_threshold`, in numbers, not percentages.
* `compare`, `stacked`, `yaxis` and `invert` don't apply: the card refuses them.
