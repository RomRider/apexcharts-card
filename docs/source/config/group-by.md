# `group_by` Options

`group_by` cuts the history of a series into buckets of the same `duration` and shows one value per bucket. Hourly averages of a temperature:

```yaml
type: custom:apexcharts-card
graph_span: 24h
series:
  - entity: sensor.outside_temperature
    group_by:
      func: avg
      duration: 1h
```

The energy used each day, from a meter that goes back to 0 every day:

```yaml
type: custom:apexcharts-card
graph_span: 7d
span:
  end: day
series:
  - entity: sensor.daily_energy
    type: column
    group_by:
      func: increase
      duration: 1d
      start_with_last: true
```

With a [range selector](range-selector.md), the built-in presets change the `duration` to suit the period shown, see [`adapt_period`](range-selector.md#built-in-presets). Not on a [category chart](../charts/category.md#over-a-period), where the `duration` stays the whole period unless you set one, or a slot with a [`cycle`](../charts/cycle.md#options).

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `func` | string | `raw`, set for you with a [`cycle`](../charts/cycle.md#power-temperature-or-energy-meter) and on an [xy chart](../charts/xy.md#what-a-point-is) | See [func](#func-options) |
| `duration` | string | `1h`, the whole period on a [category chart](../charts/category.md#over-a-period), `1h`, `1d` or `1month` with a [`cycle`](../charts/cycle.md#options) | If `func` is **not** `raw` only. It builds buckets of states over a `duration`. Eg of valid values: `2h`, `1d`, `10s`, `25min`, `1h30`, `1month`, `1y`, ...<br/>A whole number of days, weeks, months or years (eg. `1d`, `2w`, `1month`, `3mo`, `1y`) follows the calendar: each month bucket is as long as its month, and day buckets stay aligned when daylight saving time changes. Buckets are counted back from the end of the graph, so use [`span`](span.md) to start them on the first of the month, eg. `span: { end: month }` with `graph_span: 1y` gives one bucket per month of the year.<br/>To shift the buckets (eg. 30min buckets from hh:15 to hh:45 instead of hh:00 to hh:30), move the end of the graph with `span: { end: hour, offset: +15min }`. For a single series, set its own `offset: +15min` with the same `time_delta: +15min`, so that its points are drawn at their real time. |
| `fill` | string | `last` | If `func` is **not** `raw` only. What a bucket without a value shows. `last` carries the last state over: a bucket without data keeps the value of the one before (the entity didn't change), and the entity stays a gap while it's unavailable (`fill_raw: last` bridges that). `zero` shows `0` in a bucket without data or with only unavailable states. `'null'` leaves them empty (a gap) |
| `start_with_last` | boolean | `false` | If `true`, each bucket of data will start with the last state before it, even when a state falls exactly on the bucket start. Empty buckets keep their `fill` value. Mostly useful only with `func: diff` and `func: increase`. With [long-term statistics](statistics.md), use `statistics.type: change` instead: Home Assistant computes the change of each period itself, resets included |
| `align` | string | `start` | Where each bucket is drawn: at the `start`, the `middle` or the `end` of its period. Columns are centred on their point, so with `start` an hourly column for 14:00 is drawn from 13:30 to 14:30. With `middle`, it covers 14:00 to 15:00, and a monthly column covers its own month. The tooltip then shows the middle of the period (14:30). For raw data without `group_by`, use [`time_delta`](series.md) to move the columns the same way (eg. `time_delta: +30m` for hourly values). |

## `func` Options

| Name | Description |
| ---- | ----------- |
| `raw` | Displays all the state history as known by Home Assistant |
| `avg` | Will return the average of all the states in each bucket |
| `min` | Will return the smallest state of each bucket |
| `max` | Will return the biggest state of each bucket |
| `last` | Will return the last state of each bucket |
| `first` | Will return the first state of each bucket |
| `sum` | Will return the sum of all the states in each bucket. `unavailable` and `unknown` add nothing |
| `median` | Will return the median of all the states in each bucket |
| `delta` | Will return the delta between the biggest and smallest state in each bucket |
| `diff` | Will return the difference between the last and the first entry in the bucket |
| `increase` | For counters that go back to 0 (eg. a daily energy meter): will return how much the counter increased in the bucket, counting what it added after each reset. Like Home Assistant, a drop of more than 10% is a reset. Use it with `start_with_last: true` to also count what happened between two buckets |
| `time_avg` | Will return the average of the states weighted by how long each one lasted in the bucket, like Home Assistant's long-term statistics mean: a state that held for 55 minutes counts 11 times more than one that held for 5. Each bucket starts with the state it holds, so an empty bucket gets that state instead of its `fill` value. The time a state is unavailable is left out, and the current bucket stops at the current time |
