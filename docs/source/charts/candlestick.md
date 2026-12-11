# Candlestick series

Since v2.4.0, a series with `type: candlestick` draws a candle for each [`group_by`](../config/group-by.md) period: it opens on the first value of the period, closes on the last one, and its wick goes from the lowest to the highest value. A candle is drawn in the "up" color when it closes higher than it opened, in the "down" color otherwise. It can share the chart with line, area and column series.

![candlestick](../images/candlestick.png)

```yaml
type: custom:apexcharts-card
graph_span: 12h
header:
  show: true
  show_states: true
series:
  - entity: sensor.electricity_price
    type: candlestick
    group_by:
      duration: 1h
      start_with_last: true
```

The candles come from:

* the history of the entity (or of its `attribute`): the first, highest, lowest and last state of each period. With `start_with_last: true`, a period opens on the state it started with, rather than on the first change inside it.
* its [`statistics`](../config/statistics.md): the period opens on the `statistics.type` (`mean` by default) of its first statistic and closes on the one of its last, from the lowest `min` to the highest `max`. Pick a `group_by.duration` longer than `statistics.period`, for example daily candles from hourly statistics.
* a [`data_generator`](../advanced/data-generator.md) that returns `[timestamp, [open, high, low, close]]` points. `group_by` is then optional; with it, the generated candles of a period are merged into one.

The tooltip lists the open, high, low and close of the candle, and since NEXT_VERSION the change from its open to its close in percent (eg. `+40%` from 10 to 14, none when it opens at 0), and the header and the legend show the close of the last candle. In a chart that mixes candles with lines, the tooltip shows every series at the time under the mouse (see [tooltip](../config/tooltip.md#which-series-show)).

The candle colors are ApexCharts' green and red by default. They are the same for all the candlestick series of a chart, and change with `apex_config`:

```yaml
apex_config:
  plotOptions:
    candlestick:
      colors:
        upward: '#2196f3'
        downward: '#ff9800'
```

* `group_by.duration` is required, except with a `data_generator`. `group_by.func` is `last` (the close), and no other one can be set.
* Empty periods follow `group_by.fill`: with `fill: last`, a flat candle at the last close.
* `invert`, `transform`, `group_by.align`, extremas and the brush work with candles. `extend_to` doesn't: copying the last candle would draw a candle that never was. `stroke_width` is the width of the wick (`1` by default).
* A `candlestick` series only works with `chart_type: line` (the default) and not with `stacked: true`.
