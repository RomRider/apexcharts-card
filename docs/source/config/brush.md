# `brush` Options

The brush is a small chart below the main one. It shows the whole `graph_span`, with a selection you can drag and resize: the main chart shows the period selected.

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `selection_span` | string | a quarter of `graph_span` | v1.8.0 | How long the period selected first is, eg. `1d` or `30min`. It ends at the end of the chart |
| `apex_config` | object | | v1.8.0 | [ApexCharts options](../advanced/apex-config.md) for the brush chart only, the same way as the card's `apex_config` |

A series shows in the brush with `show.in_brush: true`, see [series' `show` options](series.md#series-show-options). Add `in_chart: false` for a series that shows only in the brush. All the options of a series work in the brush too.

See the [feature example](../examples/features.md#zoom-on-a-period-with-the-brush).

Things to know:

* Columns in the main chart or in the brush may not line up well with the selection.
* The brush can be slow with a lot of history points: prefer a `group_by` for long spans.
* Keep the brush simple: a series or two is easier to read than the main chart's full content.
