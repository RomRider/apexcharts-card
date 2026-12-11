# `modern_tooltip` Options

The tooltip of a chart over time shows every series at the time under the mouse (see [below](#which-series-show)), and highlights the points it lists: the column or the candle, a dot on each line or area, and a line at that time.

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `enabled` | boolean | | NEXT_VERSION | If undefined, charts over time show it unless `apex_config` sets `tooltip.custom` or `tooltip.x.format`. `false` keeps ApexCharts' own tooltip. `true` shows it even with `tooltip.x.format` in `apex_config`, which it then doesn't follow: use `time_format` instead |
| `time_format` | string | | NEXT_VERSION | The time at the top of the tooltip. Either a [moment.js format](https://momentjs.com/docs/#/displaying/format/), eg. `ddd D MMM, HH:mm`, or `EVAL:` code giving a function of the time (a `Date`) and `hass` that returns the text, eg. `EVAL:(time) => time.toLocaleTimeString()`. Without it, the time is shown like on the rest of the card, following `locale` and `hours_12` |

## Which series show

Since NEXT_VERSION, the tooltip of a chart over time shows every series at the time under the mouse: for each, its point the nearest to that time. Over a column, it shows the column's value even when another series is drawn in front of it, and series with points at different times (eg. different `group_by` durations) show together. A series without a value at that time is left out, and so is a column or a candle away from the mouse, in a hole of its data: it shows only within half the spacing of its points. Lines and areas, drawn across holes, show their nearest point. With no value at all, there is no tooltip. With `tooltip.custom` or `tooltip.x.format` in `apex_config`, or with `modern_tooltip.enabled: false`, the chart keeps ApexCharts' own tooltip (see the options above).

```yaml
type: custom:apexcharts-card
modern_tooltip:
  time_format: ddd D MMM, HH:mm
series:
  - entity: sensor.temperature
```
