# `energy_date_selection` Options

With `energy_date_selection: true`, the chart shows the period picked in Home Assistant's energy date picker (the [Energy date selection card](https://www.home-assistant.io/dashboards/energy/)) on the same dashboard: today, a week, a month, a year or any dates, and the arrows to move between them.

![energy_date](../images/energy_date.png)

```yaml
type: vertical-stack
cards:
  - type: energy-date-selection
  - type: custom:apexcharts-card
    energy_date_selection: true
    all_series_config:
      type: column
    series:
      - entity: sensor.energy_consumption
        statistics:
          type: change
```

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `collection_key` | string | | Only when the picker has a `collection_key` of its own (`energy_…`): the same one. `energy_date_selection: { collection_key: energy_garage }` |

* The chart shows the whole period, from its start, in place of its `graph_span` and `span`.
* The series that group their data and don't set their bucket themselves (`statistics` without `period`, `group_by` without `duration`) take the buckets of Home Assistant's energy cards: hours up to 2 days, days beyond, months for whole months over 35 days. Those that set it keep theirs.
* When the picker **compares**, with the previous period or with the same period a year before, the series are drawn again over it, as with [`compare: true`](series.md#comparing-with-previous-periods) on each of them, but as far back as the picker's compared period: `Consumption (-1y)`. A series with a bigger `compare` keeps its own number of periods, each that far back.
* A period that ends later than now: the last value is drawn up to its end, as with any span that ends in the future. `extend_to: now` on the series stops it at now.
* Until the dashboard has a picker, the chart shows its own `graph_span`.
* The picker sets the period: a `range_selector`, or `sync` with `follow`, can't be used with it. Other cards can still share the hover and the zoom with `sync`.
