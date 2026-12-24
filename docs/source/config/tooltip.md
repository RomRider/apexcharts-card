# `modern_tooltip` Options

The tooltip of a chart over time shows every series at the time under the mouse (see [below](#which-series-show)), and highlights the points it lists: the column or the candle, a dot on each line or area, and a line at that time. Charts over time are line and scatter charts: no `chart_type`, or `chart_type: line` or `scatter` (not `timeline`). On an [xy chart](../charts/xy.md), it shows the two values of the point under the mouse, and its hour, day or month. It is on with every `layout`, `classic` and `minimal` too: set `enabled: false` for ApexCharts' own tooltip.

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `enabled` | boolean | | If undefined, charts over time show it unless `apex_config` sets `tooltip.custom` or `tooltip.x.format`, and [category charts](../charts/category.md) and [xy charts](../charts/xy.md) unless it sets `tooltip.custom`. `false` keeps ApexCharts' own tooltip. `true` shows it even with `tooltip.x.format` in `apex_config`, which it then doesn't follow: use `time_format` instead. `tooltip.custom` in `apex_config` always wins, even with `true` |
| `time_format` | string | | The time at the top of the tooltip. Either a [moment.js format](https://momentjs.com/docs/#/displaying/format/), eg. `ddd D MMM, HH:mm`, or [`[[[ ]]]` code](../advanced/javascript.md) that returns the text, with `time` (a `Date`) and `hass`, eg. `[[[ return time.toLocaleTimeString(); ]]]`. Without it, the time is shown like on the rest of the card, following `locale` and `hours_12`. Not used on category charts, whose tooltip shows the slot's name, nor on xy charts |
| `custom` | string | | [`[[[ ]]]` code](../advanced/javascript.md) that returns the tooltip's HTML, see [below](#custom-tooltip). If it returns nothing, or fails, the tooltip is the usual one |

## Which series show

The tooltip of a chart over time shows every series at the time under the mouse: for each, its point the nearest to that time. Over a column, it shows the column's value even when another series is drawn in front of it, and series with points at different times (eg. different `group_by` durations) show together. A series without a value at that time is left out, and so is a column or a candle away from the mouse, in a hole of its data: it shows only within half the spacing of its points. Lines and areas, drawn across holes, show their nearest point. With no value at all, there is no tooltip. With `tooltip.custom` in `apex_config`, with `tooltip.x.format` (unless `enabled: true`), or with `modern_tooltip.enabled: false`, the chart keeps ApexCharts' own tooltip (see the options above).

```yaml
type: custom:apexcharts-card
modern_tooltip:
  time_format: ddd D MMM, HH:mm
series:
  - entity: sensor.temperature
```

## Custom tooltip

`custom` replaces the content of the tooltip with your own HTML, while the card keeps finding the series at the time under the mouse, highlighting them and placing the tooltip. To only change how values are written, `apex_config`'s `tooltip.y.formatter` is enough: the tooltip uses it.

The function gets one object with:

| Name | Description |
| ---- | ----------- |
| `title` | The time at the top of the tooltip, formatted (see `time_format`). On a [category chart](../charts/category.md), the same as `category`. On an [xy chart](../charts/xy.md), the hour, the day or the month of the point |
| `time` | That time, a `Date`: the time of the point nearest the mouse. Not set on a category chart, nor for a point of an xy chart that its `data_generator` returned as `[x, y]` |
| `category` | On a category chart, the name of the slot under the mouse. On a [heatmap](../charts/heatmap.md) with several rows for a series, the row and the column: `Mon · 14:00` |
| `x` | On an [xy chart](../charts/xy.md), what the point is drawn against: its `name`, its `value` (a number), its `text` (with the unit) and its `html` (its row in the default tooltip) |
| `rows` | The series the tooltip lists, in their order. On an xy chart, only that of the point under the mouse |
| `points` | Every visible series at that time, those with `show.in_tooltip: false` too: use it to show a series inside another one's row, or to compute something from several series. On an xy chart, the same as `rows` |
| `hass` | Home Assistant's `hass`, eg. `hass.states['sensor.voltage'].state` (its state now, not at that time) |
| `w` | ApexCharts' chart object. On a polar area, a funnel, a treemap and a heatmap, it only has `globals.seriesNames` and `globals.colors` |

Each entry of `rows` and `points` has:

| Name | Description |
| ---- | ----------- |
| `seriesIndex` | The series' index in the chart (series with `show.in_chart: false` don't count). `0` on a polar area, a funnel, a treemap and a heatmap |
| `dataPointIndex` | The point's index in the series |
| `name`, `color` | The series' name and color. On a [heatmap](../charts/heatmap.md), the color of the cell |
| `value` | The value, a number. `[low, high]` for a range band |
| `text` | The value as the tooltip writes it, with the unit when the series shows it |
| `point` | The point as the card gave it to ApexCharts, eg. `[time, value, { label: 'Peak' }]` with what a [`data_generator`](../advanced/data-generator.md) put after the value |
| `html` | The default HTML of the row |

The default tooltip is `` `<div class="apexcharts-tooltip-title">${title}</div>` + rows.map((r) => r.html).join('') ``: start from it to change only a part. On an xy chart, add `x.html` after the rows. With [`compare`](series.md#comparing-with-previous-periods), the default tooltip draws each previous period under its series, with its offset and the change (see [`show.tooltip_compare`](series.md#series-show-options)). `r.html` is the plain row: a custom tooltip shows those periods like other series, named `Name (-1d)`. A line with the class `tooltip-sub` shows under a row, smaller and lined up with the names. To style the rest, add inline styles, a `<style>` element in the HTML (it only applies to this card), or use card-mod. The card places the tooltip itself: CSS changing its `position`, `top`, `left` or `transform` has no effect.

A line under a series' row, from a series left out of the tooltip:

```yaml
type: custom:apexcharts-card
graph_span: 12h
series:
  - entity: sensor.living_room_temperature
    name: Living room
    group_by:
      func: avg
      duration: 30min
  - entity: sensor.bedroom_temperature
    name: Bedroom
    group_by:
      func: avg
      duration: 30min
    show:
      in_tooltip: false
modern_tooltip:
  custom: |
    [[[
      const bedroom = points.find((p) => p.seriesIndex === 1);
      return `<div class="apexcharts-tooltip-title">${title}</div>` +
        rows.map((r) => r.html + (r.seriesIndex === 0 && bedroom
          ? `<div class="tooltip-sub">Bedroom ${bedroom.text}</div>` : '')).join('');
    ]]]
```

![A line under a series](../images/tooltip_sub_line.png)

For the change against the previous period, [`compare`](series.md#comparing-with-previous-periods) does it out of the box. With your own text, the change from yesterday:

```yaml
type: custom:apexcharts-card
graph_span: 1d
span:
  start: day
all_series_config:
  type: column
  float_precision: 2
  statistics:
    type: change
    period: hour
series:
  - entity: sensor.energy_consumption
    name: Today
  - entity: sensor.energy_consumption
    name: Yesterday
    offset: -1d
modern_tooltip:
  custom: |
    [[[
      const [now, before] = [0, 1].map((i) => points.find((p) => p.seriesIndex === i)?.value);
      const change = now != null && before ? ((now - before) / Math.abs(before)) * 100 : undefined;
      return `<div class="apexcharts-tooltip-title">${title}</div>` + rows.map((r) => r.html).join('') +
        (change === undefined ? '' :
          `<div class="tooltip-sub">${change >= 0 ? '▲' : '▼'} ${change.toFixed(1)} % from yesterday</div>`);
    ]]]
```

![The change from yesterday](../images/tooltip_change.png)

With different `group_by` durations, the nearest points of two series cover periods of different lengths: give both the same `group_by` to compare them.
