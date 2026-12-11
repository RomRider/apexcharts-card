# `statistics` options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `type` | string | `mean` | v2.0.0 | Type of long term statistic to pull. Can be one of `min`, `max`, `mean`, `sum` `state` or `change`. With `type: rangeArea`, the value shown in the header and the legend, see [Min/max band](../charts/range-area.md) |
| `period` | string | `hour` | v2.0.0 | Period of statistics to pull. Can be one of `5minute`, `hour`, `day`, `week` or `month` |
| `align` | string | `middle` | v2.0.0 | Align the data points to the `start`, `end` or `middle` of the period of the statistics |

## Statistics without an entity

Some integrations import their data straight into Home Assistant's long-term statistics, without an entity: utility providers that publish yesterday's consumption (Opower, Gazpar, MyElectricalData, ...) are the usual case. Their statistics have ids with a colon in them, like `opower:elec_consumption`. Since v2.4.0, put that id in `entity`:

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
