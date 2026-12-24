# Main Options

Coming from a 2.x version? See the [migration guide](../v3/migration.md) for the breaking changes.

The card strictly validates all the options available (but not for the `apex_config` object). If there is an error in your configuration, it will tell you where and display a red error card.

Any option, on this page and the others, can also be JavaScript code between `[[[` and `]]]`, which returns its value from the states of Home Assistant: `graph_span: "[[[ return states['input_select.span'].state; ]]]"`. See [JavaScript code](../advanced/javascript.md).

:white_check_mark: **means required**.

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| :white_check_mark: `type` | string | | `custom:apexcharts-card` |
| :white_check_mark: `series` | array | | See [series](series.md) |
| `section_mode` | boolean | `true` in a sections view, else `false` | The chart fills the height of its cell (sets CSS height to `100%`). Automatic in a sections view, unless `grid_options.rows` is `auto`, or `apex_config.chart.height` is in pixels without `grid_options.rows`. See [Sections Views](sections.md) |
| `config_templates` | string or array | | Define a configuration once and reuse it multiple times. One template name, or a list of them. See [config_templates](../advanced/templates.md) |
| `variables` | object | | Values that the card's JavaScript code reads as `variables.name`. A value can be code itself. See [Variables](../advanced/javascript.md#variables) |
| `color_list` | array | | Define the array of [colors](series.md#colors) applied to the series. Will be overridden by each series's color if defined. Useful for `config_templates` mainly. |
| `ha_label_contrast` | boolean | `false` | The labels drawn on a color are written in black or white: the states on the bars of a [timeline](../charts/timeline.md), and the labels of [`now`](now.md), `extremas` and `chart_stats`. By default, the card goes by how bright the color looks. `true` makes the same choice as Home Assistant's history graph: white on more colors, like the grey of `off` |
| `all_series_config` | object | | If something is defined here it will apply this config to all the series. It accepts the same options as a series, except `id`. It is useful to avoid repetition but the same thing can be achieved in each series individually. See [series](series.md) and [all_series_config](../advanced/templates.md#all_series_config-options) for an example |
| `chart_type` | string | `line` | See [chart_type](../charts/chart-type.md) |
| `categories` | array | | Sets the order of the categories in a [category chart](../charts/category.md), eg. `[Living room, Kitchen]`. A category in the list is always shown, even when no series has a value for it (not on a `treemap`, which has no tile without a value). Categories not in the list follow, in the order they first appear in `series` |
| `horizontal` | boolean | `false` | With `chart_type: bar`, draws the bars sideways. Columns only: no `line`, `area` or `scatter` series. Only one [`yaxis`](yaxis.md), whose `min`, `max` and `decimals` apply to the values, now along the bottom |
| `update_interval` | string | | By default the card updates on every state change, and when Home Assistant has new [statistics](statistics.md#when-the-chart-updates) for the series that use them. Setting this overrides the behaviour. Valid values are any time string, eg: `1h`, `12min`, `1d`, `1h25`, `10sec`, ... A chart that isn't on the screen waits: it updates when you scroll to it. |
| `update_delay` | string | | No longer needed: it does nothing, you can remove it. The chart shows the new states and attributes right after they change, without waiting for Home Assistant to save them |
| `graph_span` | string | `24h` | The span of the graph as a time interval. Valid values are any time string, eg: `1h`, `12min`, `1d`, `1h25`, `10sec`, `1month`, `1y`, ...<br/>A whole number of days, weeks, months or years (eg. `1d`, `1w`, `1month`, `3month`, `1y`) follows the calendar: with [`span`](span.md) `end: month`, `graph_span: 1month` shows exactly the current month, whatever its length. |
| `span` | object | | See [span](span.md) |
| `range_selector` | object | | Buttons or a dropdown to switch the chart between periods (today, this week, the last 7 days...), and arrows to go back and forth in time. See [range_selector](range-selector.md) |
| `show` | object | | See [show](#main-show-options) |
| `hours_12` | boolean | | If undefined, it will follow Home-Assistant's user time format. If `true`, it will force time to be displayed in 12h format. If `false` it will force the time to be displayed in 24h format. |
| `cache` | boolean | `true` | Use in-browser data caching to reduce the load on Home Assistant's server |
| `stacked` | boolean | `false` | Enable if you want the data to be stacked on the graph. Each series type stacks on its own: columns with columns, areas with areas and lines with lines. In a `bar` [category chart](../charts/category.md#bar-charts), only the columns stack. Values only stack when they share the same timestamp, so use the same [`group_by`](group-by.md) on every series. When you mix types, the Y axis is sized for the sum of all the series: set the Y axis `max` (see [yaxis](yaxis.md)) if it's too high. With `yaxis`, the series of the same Y axis stack together, and an automatic `min`/`max` makes room for the whole stack |
| `layout` | string | `modern` | `modern`, `classic` or `minimal`. See [layouts](layouts.md). The default was the `classic` look before 3.0.0 |
| `modern_tooltip` | object | | See [modern_tooltip](tooltip.md) |
| `header` | object | | See [header](header.md) |
| `now` | object | | See [now](now.md) |
| `yaxis` | array | | See [yaxis](yaxis.md) |
| `apex_config`| object | | Apexcharts API 1:1 mapping. You can see all the options [here](https://apexcharts.com/docs/installation/) --> `Options (Reference)` in the Menu. See [Apex Charts](../advanced/apex-config.md) |
| `experimental` | object | | See [experimental](#experimental-options) |
| `locale` | string | | Default is to inherit from Home-Assistant's user configuration. This overrides it and forces the locale. Eg: `en`, or `fr`. If the locale is unknown, the chart uses your Home Assistant language, then `en`. Languages with a region or script (eg. `pt-BR`, `de-CH`, `zh-Hans`) use the matching chart language. |
| `brush` | object | | See [brush](brush.md) |
| `zoom` | boolean | `true` with the `modern` layout | Drag over the chart to zoom into that time window. On a phone, a sweep shows the tooltip: hold your finger still for half a second first, then drag. The button at the top right of the chart (or <kbd>Esc</kbd>) zooms back out. Off by default with a [brush](brush.md), which already zooms the chart, and can't be `true` with it. Not for `chart_type: timeline`, [category charts](../charts/category.md) nor [xy charts](../charts/xy.md) |
| `downsample` | boolean or object | `false` | Draws fewer points for series with many of them, and their detail again when you zoom in. See [downsample](downsample.md) |
| `sync` | object | | Cards of the same group share the hovered time, the range selector and the zoom. See [sync](sync.md) |
| `chart_id` | string | | Names the chart for [buttons of other cards](actions.md#hide-or-show-series-from-another-card) that hide or show its series. Several charts can share it |
| `energy_date_selection` | boolean or object | | `true`: the chart shows the period picked in Home Assistant's energy date picker of the dashboard. See [energy_date_selection](energy-date.md) |

## Main `show` Options

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `loading` | boolean | `true` | Displays a spinning icon while the data is loading/updating |
| `last_updated` | boolean | `false` | Show the last time the chart was updated on the bottom right |
| `background` | boolean | `true` | `false` removes the card's background, border and shadow: the chart sits straight on the dashboard, a picture or your own layout. The texts keep your theme's colours: pick a background they read on |
| `version` | boolean | `false` | Show the card version on the bottom left (useful for debug) |

## Experimental options

:warning: You enter the danger zone :warning:

Before 3.0.0, [`color_threshold`](color-threshold.md), [`hidden_by_default`](series.md#series-show-options) and [`brush`](brush.md) needed an `experimental` flag. They now work without it, and the flag is ignored.

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `disable_config_validation` | boolean | `false` | If `true`, will disable the config validation. Useful if you have cards adding parameters to this one. Use at your own risk. |
