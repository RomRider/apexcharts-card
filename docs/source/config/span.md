# `span` Options

| Name | Description |
| ---- | ----------- |
| `start` | Display the graph from the beginning of the `minute`, `day`, `hour`, `week`, `month`, `year`, `isoWeek`. `week` starts on the first day of the week of your Home Assistant profile, `isoWeek` always on Monday |
| `end` | Display the graph from the end of the `minute`, `day`, `hour`, `week`, `month`, `year`, `isoWeek`. `week` ends the day before the first day of the week of your Home Assistant profile, `isoWeek` always on Sunday |
| `offset` | Offset the graph by an amount of time. Start with `-` to offset in the past, or `+` in the future. Eg. of valid values: `-1day`, `-12h`, `+12h`, `+30min`, `-1month`, `-1y`, ... A whole number of days, weeks, months or years follows the calendar: `span: { end: month }` with `offset: -1month` shows last month. |

Span enables you to:

* Offset the graph by an amount of time
* `start`: Display the graph from the beginning of the `minute`, `day`, `hour`, `week`, `month`, `year`. In this case, `graph_span` should be in most cases `<=` to 1 unit of the unit defined in start.
* `end`: Display the graph from the end of the `minute`, `day`, `hour`, `week`, `month`, `year`
* Combined with `group_by` in a series, the group will begin at the tick of the `start` unit (+/- `offset` if defined)
* Only one of `start` or `end` is supported at the same time
* With the Home Assistant setting on _Auto_, the first day of the week comes from the language of your profile: Sunday for English, Monday for English (GB) or French...
* Home Assistant's weekly statistics (`statistics: { period: week }`) always run from Monday to Sunday: use `isoWeek` with them, or `period: day`

```yaml
graph_span: If start is defined, it should be <= to 1 unit of the one defined in `start`
span:
  start: minute, day, hour, week, month or year
  end: minute, day, hour, week, month or year
  offset: To offset in the past, prefix with `-` Timerange like 1day, 12h, 10min, -12h, -1d, ...
```

Eg:

* Display 24h from the start of the current day (00:00 -> 23:59)

    ```yaml
    type: custom:apexcharts-card
    graph_span: 24h
    span:
      start: day
    ```
* Display 24 hours from the start of the previous day (00:00 -> 23:59, -1 day)

    ```yaml
    type: custom:apexcharts-card
    graph_span: 24h
    span:
      start: day
      offset: -1d
    ```
* Display 12h between 06:00 and 18:00 of the current day

    ```yaml
    type: custom:apexcharts-card
    graph_span: 12h
    span:
      start: day
      offset: +6h
    ```
* Display the last 7 days, the end of the graph is the end of the current day

    ```yaml
    type: custom:apexcharts-card
    graph_span: 7d
    span:
      end: day
    ```
