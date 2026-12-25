# `statistics` options

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `type` | string | `mean` | Type of long term statistic to pull. Can be one of `min`, `max`, `mean`, `sum`, `state` or `change`, see [Which `type`](#which-type). With `type: rangeArea`, the value shown in the header and the legend, see [Range area](../charts/range-area.md) |
| `period` | string | `hour`, that of the slots with a [`cycle`](../charts/cycle.md) and of the points on an [xy chart](../charts/xy.md#what-a-point-is) | Period of statistics to pull. Can be one of `5minute`, `hour`, `day`, `week` or `month` |
| `align` | string | `middle` | Align the data points to the `start`, `end` or `middle` of the period of the statistics |

## Which `type`

| `type` | Use it for |
| ------ | ---------- |
| `mean`, `min`, `max` | Measurements, like a temperature or a power (`state_class: measurement`): the average, the lowest or the highest value of each period. A meter has none of them |
| `change` | Meters, like an energy meter (`state_class: total` or `total_increasing`): how much the meter went up in each period, eg. the energy used per day |
| `state` | Meters: the reading of the meter at the end of each period |
| `sum` | Meters: the running total since Home Assistant started the statistic. It keeps going up when the meter resets |

## With `group_by` and `attribute`

With a [`group_by`](group-by.md), the statistics are grouped into its buckets like states: pick a `duration` longer than the `period`, eg. 5-minute statistics in 15-minute buckets.

`attribute` is ignored: Home Assistant keeps statistics only for the state of an entity.

## When the chart updates

Home Assistant computes statistics at its own pace, not when a state changes: every 5 minutes for `period: 5minute`, and every hour for the other periods. The chart updates when they are ready. Set [`update_interval`](main.md) to update at another pace.

## Older than the history

You don't need `statistics` to go far back. Home Assistant deletes the history of your entities after 10 days by default ([`purge_keep_days`](https://www.home-assistant.io/integrations/recorder/#purge_keep_days)), but keeps their hourly statistics forever. When a chart starts before the history does, the card shows the hourly statistics up to there, like Home Assistant's History page: with a `graph_span` of 30 days, with an `offset`, with `compare`, or when you go back with the arrows of the [range selector](range-selector.md).

That part of the chart shows one value per hour: the average of the hour, or the reading of a meter. With a [`group_by`](group-by.md), `min`, `max` and `delta` use the lowest and the highest value of each hour.

It stays empty for what has no statistics:

* the entities without a `state_class`, like most binary sensors, and the [timeline](../charts/timeline.md) charts
* the series with an `attribute`
* a `group_by` with `delta`, `diff` or `increase` over less than an hour, and with `func: sum`, which adds up every state: it shows `0` there
* the columns and the `type: change` series with `statistics` and `period: 5minute`, which can't mix hours and 5 minutes. When the [range selector](range-selector.md) picked that period, their whole chart switches to hourly statistics instead

The 5-minute statistics are deleted along with the history. A line, an area or a range area with `period: 5minute` shows the hourly statistics up to where they start, and the 5-minute ones after that. You keep the detail of the recent days without loading the whole history of a sensor that changes every few seconds.

## Statistics without an entity

Some integrations import their data straight into Home Assistant's long-term statistics, without an entity: utility providers that publish yesterday's consumption (Opower, Gazpar, MyElectricalData, ...) are the usual case. Their statistics have ids with a colon in them, like `opower:elec_consumption`. Put that id in `entity`:

```yaml
type: custom:apexcharts-card
graph_span: 7d
span:
  end: day
header:
  show: true
  show_states: true
series:
  - entity: gazpar:gazpar_thuis_consumption
    type: column
    statistics:
      type: change
      period: day
```

To find the id of a statistic, open **Developer tools > Statistics** in Home Assistant. The same works for the statistics of an entity you've removed, when Home Assistant kept them.

The series is named after the statistic and uses its unit, unless you set `name` and `unit`. Since there is no entity:

* nothing tells the card when new statistics are imported, so it refreshes every 5 minutes. Set `update_interval` to refresh at another pace.
* tapping the series in the header does nothing, unless you set its `header_actions`.
* `in_header: raw` and `legend_value: raw` have no state to show: use the default, `before_now` or `after_now`.
* `statistics` is required: without it, the card says the entity is not available.
