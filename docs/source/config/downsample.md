# `downsample` Options

A series with many points (a long `graph_span` of raw history, a sensor that changes every few seconds) is slow to draw and too dense to read. With `downsample`, the chart only draws enough points to keep the shape of each such series. When you [zoom](main.md) in, it draws the points of the zoomed window again, so the detail comes back.

It changes what's drawn, not the data: the header, the legend, [`chart_stats`](series.md#series-show-options) and the [extrema labels](series.md#series-show-options) still use every point.

`downsample: true` uses the defaults below. It's off by default.

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `threshold` | number | `1000` | Only series with more points than this are downsampled |
| `points` | number | `500` | How many points are drawn for each of those series, in the visible window. About one per pixel on a card of normal width |

```yaml
type: custom:apexcharts-card
graph_span: 7d
downsample: true
series:
  - entity: sensor.power
```

```yaml
downsample:
  threshold: 2000
  points: 300
```

## How points are picked

* A line, area or column series keeps the points that hold its shape: each high or low that stands out is usually kept, small wiggles are dropped.
* A [candlestick](../charts/candlestick.md) series merges neighbouring candles into one: first open, highest high, lowest low, last close.
* A [range area](../charts/range-area.md) band merges neighbouring points into one: lowest low, highest high.

## Limits

Only use it on line and area charts without the cases below. If one of them matters to you, use [`group_by`](group-by.md) instead: it gives fewer points too, and keeps the data exact.

* **`chart_type: timeline`**: never downsampled, even with `downsample` set.
* **Gaps** (unavailable states, missing statistics) are read as `0` when the points are picked. A gap can be bridged by a line, and points around it can be picked badly.
* **`curve: stepline`**: short states (a light on for a minute) can disappear, and the steps left can move.
* **`stacked: true`**: each series is downsampled on its own, so the series no longer share the same times and don't stack properly.
* **Columns** are not evenly spaced anymore, and can get thinner.
* The **tooltip** shows the nearest drawn point, which can be some time away from where you hover.
* An **extrema label** can sit next to the line, when its point wasn't drawn.
* [`show.datalabels`](series.md#series-show-options) only shows on drawn points.
* When you **zoom** in, the y-axis fits the zoomed points, unless [`yaxis`](yaxis.md) is set. Without `downsample`, it doesn't: `apex_config: { chart: { zoom: { autoScaleYaxis: true } } }` makes it.

`downsample` sets ApexCharts' `chart.dataReducer`, so `apex_config` can still change it.
