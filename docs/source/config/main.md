# Main Options

:warning: Since this card is in its debut, you should expect breaking changes moving forward. :warning:

The card strictly validates all the options available (but not for the `apex_config` object). If there is an error in your configuration, it will tell you where and display a red error card.

:white_check_mark: **means required**.

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| :white_check_mark: `type` | string | | v1.0.0 | `custom:apexcharts-card` |
| :white_check_mark: `series` | array | | v1.0.0 | See [series](series.md) |
| `section_mode` | boolean | `true` in a sections view, else `false` | v2.2.0 | The chart fills the height of its cell (sets CSS height to `100%`). Automatic in a sections view since v2.5.0. See [Sections Views](sections.md) |
| `config_templates` | array | | v1.6.0 | Define a configuration once and reuse it multiple times. See [config_templates](../advanced/templates.md) |
| `color_list` | array | | v1.6.0 | Define the array of colors applied to the series. Will be overridden by each series's color if defined. Useful for `config_templates` mainly. |
| `all_series_config` | object | | v1.6.0 | If something is defined here it will apply this config to all the series. It accepts the same options as a series minus `entity`. It is useful to avoid repetition but the same thing can be achieved in each series individually. See [series](series.md) and [all_series_config](../advanced/templates.md#all_series_config-options) for an example |
| `chart_type` | string | `line` | v1.4.0 | See [chart_type](../charts/chart-type.md) |
| `update_interval` | string | | v1.1.0 | By default the card updates on every state change. Setting this overrides the behaviour. Valid values are any time string, eg: `1h`, `12min`, `1d`, `1h25`, `10sec`, ... |
| `update_delay` | string | `1500ms` | v1.4.0 | If the chart doesn't display the last state but the one before, you'll want to increase this value, don't go over `10s`, it's not necessary. You'll also want to increase this value if you are using `attribute` in the `series`. Valid values are any time strings. This is because of how Home-Assistant works with history, see [here](https://www.home-assistant.io/integrations/recorder/#commit_interval) |
| `graph_span` | string | `24h` | v1.1.0 | The span of the graph as a time interval. Valid values are any time string, eg: `1h`, `12min`, `1d`, `1h25`, `10sec`, `1month`, `1y`, ...<br/>A whole number of days, weeks, months or years (eg. `1d`, `1w`, `1month`, `3month`, `1y`) follows the calendar: with [`span`](span.md) `end: month`, `graph_span: 1month` shows exactly the current month, whatever its length. |
| `span` | object | | v1.2.0 | See [span](span.md) |
| `range_selector` | object | | v2.4.0 | Buttons or a dropdown to switch the chart between periods (today, this week, the last 7 days...), and arrows to go back and forth in time. See [range_selector](range-selector.md) |
| `show` | object | | v1.0.0 | See [show](#main-show-options) |
| `hours_12` | boolean | | v1.8.0 | If undefined, it will follow Home-Assistant's user time format. If `true`, it will force time to be displayed in 12h format. If `false` it will force the time to be displayed in 24h format. |
| `cache` | boolean | `true` | v1.0.0 | Use in-browser data caching to reduce the load on Home Assistant's server |
| `stacked` | boolean | `false` | v1.0.0 | Enable if you want the data to be stacked on the graph. Each series type stacks on its own: columns with columns, areas with areas and lines with lines. Values only stack when they share the same timestamp, so use the same [`group_by`](group-by.md) on every series. When you mix types, the Y axis is sized for the sum of all the series: set the Y axis `max` (see [yaxis](yaxis.md)) if it's too high. With `yaxis`, the series of the same Y axis stack together, and an automatic `min`/`max` makes room for the whole stack |
| `layout` | string | `modern` | v1.0.0 | See [layouts](layouts.md). The default was the `classic` look before NEXT_VERSION |
| `modern_tooltip` | object | | NEXT_VERSION | See [modern_tooltip](tooltip.md) |
| `header` | object | | v1.0.0 | See [header](header.md) |
| `now` | object | | v1.5.0 | See [now](now.md) |
| ~~`y_axis_precision`~~ | ~~number~~ | ~~`1`~~ | ~~v1.2.0~~ | **DEPRECATED since v1.10.0** ~~The float precision used to display numbers on the Y axis. Only works if `yaxis` is undefined.~~ |
| `yaxis` | array | | v1.9.0 | See [yaxis](yaxis.md) |
| `apex_config`| object | | v1.0.0 | Apexcharts API 1:1 mapping. You can see all the options [here](https://apexcharts.com/docs/installation/) --> `Options (Reference)` in the Menu. See [Apex Charts](../advanced/apex-config.md) |
| `experimental` | object | | v1.6.0 | See [experimental](#experimental-options) |
| `locale` | string | | v1.7.0 | Default is to inherit from Home-Assistant's user configuration. This overrides it and forces the locale. Eg: `en`, or `fr`. Reverts to `en` if the locale is unknown. Since v2.4.0, Home Assistant languages with a region or script (eg. `pt-BR`, `de-CH`, `zh-Hans`) use the matching chart language instead of falling back to English. |
| `brush` | object | | v1.8.0 | See [brush](brush.md) |
| `zoom` | boolean | `true` with the `modern` layout | NEXT_VERSION | Drag over the chart to zoom into that time window. On a phone, a sweep shows the tooltip: hold your finger still for half a second first, then drag. The button at the top right of the chart (or <kbd>Esc</kbd>) zooms back out. Off by default with a [brush](brush.md), which already zooms the chart, and can't be `true` with it. Not for `chart_type: timeline` |
| `sync` | object | | NEXT_VERSION | Cards of the same group share the hovered time, the range selector and the zoom. See [sync](sync.md) |

## Main `show` Options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `loading` | boolean | `true` | v1.0.0 | Displays a spinning icon while the data is loading/updating |
| `last_updated` | boolean | `false` | v1.10.0 | Show the last time the chart was updated on the bottom right |
| `version` | boolean | `false` | v2.2.0 | Show the card version on the bottom left (useful for debug) |

## Experimental options

:warning: You enter the danger zone :warning:

Before NEXT_VERSION, [`color_threshold`](color-threshold.md), [`hidden_by_default`](series.md#series-show-options) and [`brush`](brush.md) needed an `experimental` flag. They now work without it, and the flag is ignored.

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `disable_config_validation` | boolean | `false` | v1.6.0 | If `true`, will disable the config validation. Useful if you have cards adding parameters to this one. Use at your own risk. |
