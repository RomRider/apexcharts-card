# `brush` Options

The brush is a small chart below the main one. It shows the whole `graph_span`, with a selection you can drag and resize: the main chart shows the period selected.

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `selection_span` | string | a quarter of `graph_span` | How long the period selected first is, eg. `1d` or `30min` |
| `selection_position` | string | `end` | Where the selection is first: `start` or `end` of the brush, `before_now` (it ends now), `around_now` (now in its middle) or `after_now` (it starts now). It stays inside the brush. See [below](#where-the-selection-goes) |
| `apex_config` | object | | [ApexCharts options](../advanced/apex-config.md) for the brush chart only, the same way as the card's `apex_config` |

A series shows in the brush with `show.in_brush: true`, see [series' `show` options](series.md#series-show-options). Add `in_chart: false` for a series that shows only in the brush. All the options of a series work in the brush too.

See the feature examples: [zoom on a period](../examples/features.md#zoom-on-a-period-with-the-brush) and [start at the current time](../examples/features.md#start-the-brush-selection-at-the-current-time).

Things to know:

* Columns in the main chart or in the brush may not line up well with the selection.
* The brush can be slow with a lot of history points: prefer a `group_by` for long spans.
* Keep the brush simple: a series or two is easier to read than the main chart's full content.

## Where the selection goes

When the chart refreshes, the selection follows its position: the end or the start of the brush, or the current time with `before_now`, `around_now` and `after_now`. Move or resize it and it stays where you left it, until the period shown changes (range selector, navigation). With `start` and `end`, drag it back to that edge of the brush and it follows it again, keeping the width you gave it: a selection at the end moves forward with the brush as new data comes in. While you drag or resize the selection, the chart waits for a pending update until you let go.

`after_now` suits a forecast, which starts now: the selection starts at the left of the brush instead of the far end.
