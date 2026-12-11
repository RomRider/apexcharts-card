[![License](https://img.shields.io/github/license/RomRider/apexcharts-card.svg)](LICENSE)
[![HACS Supported](https://img.shields.io/badge/HACS-Supported-green.svg)](https://github.com/custom-components/hacs)
![Downloads](https://img.shields.io/github/downloads/RomRider/apexcharts-card/total)
![GitHub Activity](https://img.shields.io/github/commit-activity/y/RomRider/apexcharts-card.svg?label=commits)
[![Stable](https://img.shields.io/github/release/RomRider/apexcharts-card.svg)](https://github.com/RomRider/apexcharts-card/releases/latest)
[![Beta](https://img.shields.io/github/package-json/v/RomRider/apexcharts-card/dev?label=release%40dev)](https://github.com/RomRider/apexcharts-card/releases)
[![Community Forum](https://img.shields.io/badge/community-forum-brightgreen.svg)](https://community.home-assistant.io/t/apexcharts-card-a-highly-customizable-graph-card/272877)

# ApexCharts Card by [@RomRider](https://github.com/RomRider) <!-- omit in toc -->

![Header](https://github.com/RomRider/apexcharts-card/raw/master/docs/Header.png)

This is a highly customizable graph card for [Home-Assistant](https://www.home-assistant.io)'s Lovelace UI.<br/>

It is based on [ApexCharts.js](https://apexcharts.com) and offers most of the features of the library.

It is also inspired by the great [`mini-graph-card`](https://github.com/kalkih/mini-graph-card) by [@kalkih](https://github.com/kalkih)


However, some things might be broken :grin:

## Table of Content <!-- omit in toc -->

- [Installation](#installation)
  - [HACS (recommended)](#hacs-recommended)
  - [Manual install](#manual-install)
  - [CLI install](#cli-install)
  - [Add resource reference](#add-resource-reference)
- [Data processing steps](#data-processing-steps)
- [Using the card](#using-the-card)
  - [Main Options](#main-options)
  - [`series` Options](#series-options)
  - [series' `show` Options](#series-show-options)
  - [`header_actions` or `title_actions` options](#header_actions-or-title_actions-options)
  - [`*_action` options](#_action-options)
  - [`statistics` options](#statistics-options)
  - [Candlestick series](#candlestick-series)
  - [Main `show` Options](#main-show-options)
  - [`header` Options](#header-options)
  - [`now` Options](#now-options)
  - [`modern_tooltip` Options](#modern_tooltip-options)
  - [`group_by` Options](#group_by-options)
  - [`func` Options](#func-options)
  - [`chart_type` Options](#chart_type-options)
  - [Timeline chart](#timeline-chart)
  - [`span` Options](#span-options)
  - [`range_selector` Options](#range_selector-options)
    - [Built-in presets](#built-in-presets)
    - [Presets](#presets)
    - [Navigation](#navigation)
  - [`transform` Option](#transform-option)
  - [`data_generator` Option](#data_generator-option)
  - [`yaxis` Options. Multi-Y axis](#yaxis-options-multi-y-axis)
    - [Min/Max Format](#minmax-format)
    - [Examples](#examples)
  - [Apex Charts Options Example](#apex-charts-options-example)
  - [Sections Views](#sections-views)
  - [Layouts](#layouts)
  - [Configuration Templates](#configuration-templates)
    - [General](#general)
    - [`all_series_config` options](#all_series_config-options)
- [More features](#more-features)
  - [`color_threshold` feature](#color_threshold-feature)
  - [`hidden_by_default` feature](#hidden_by_default-feature)
  - [`brush` feature](#brush-feature)
- [Experimental features](#experimental-features)
  - [Configuration options](#configuration-options)
- [Examples](#examples-1)
  - [Simple graph](#simple-graph)
  - [Multiple Types of Graphs](#multiple-types-of-graphs)
  - [Aggregating data](#aggregating-data)
  - [Compare data from today with yesterday](#compare-data-from-today-with-yesterday)
  - [Change the line thickness](#change-the-line-thickness)
  - [Use apexcharts-card with auto-entities](#use-apexcharts-card-with-auto-entities)
  - [Change the height of the graph](#change-the-height-of-the-graph)
- [Licence](#licence)

## Installation

### HACS (recommended)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=RomRider&repository=apexcharts-card&category=Dashboard)

This card is available in [HACS](https://hacs.xyz/) (Home Assistant Community Store).
<small>_HACS is a third-party community store and is not included in Home Assistant out of the box._</small>

### Manual install

1. Download and copy `apexcharts-card.js` from the [latest release](https://github.com/RomRider/apexcharts-card/releases/latest) into your `config/www` directory.

2. Add the resource reference as described below.

### CLI install

1. Move into your `config/www` directory.

2. Grab `apexcharts-card.js`:

```
$ wget https://github.com/RomRider/apexcharts-card/releases/download/v2.5.1/apexcharts-card.js
```

3. Add the resource reference as described below.

### Add resource reference

If you configure Lovelace via YAML, add a reference to `apexcharts-card.js` inside your `configuration.yaml`:

```yaml
resources:
  - url: /local/apexcharts-card.js?v=2.5.1
    type: module
```

Else, if you prefer the graphical editor, use the menu to add the resource:

1. Make sure, advanced mode is enabled in your user profile (click on your user name to get there)
2. Navigate to Dashboard --> Edit Dashboard --> Manage resources. Click the '+ Add Resource' icon in bottom-right.
3. Enter URL `/local/apexcharts-card.js` and select type "JavaScript Module".
4. Restart Home Assistant.

## Data processing steps

This diagram shows how your data goes through all the steps allowed by this card:

![data_processing_steps](docs/data_processing_chart.png)

## Using the card

### Main Options

:warning: Since this card is in its debut, you should expect breaking changes moving forward. :warning:

The card strictly validates all the options available (but not for the `apex_config` object). If there is an error in your configuration, it will tell you where and display a red error card.


:white_check_mark: **means required**.

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| :white_check_mark: `type` | string | | v1.0.0 | `custom:apexcharts-card` |
| :white_check_mark: `series` | array | | v1.0.0 | See [series](#series-options) |
| `section_mode` | boolean | `true` in a sections view, else `false` | v2.2.0 | The chart fills the height of its cell (sets CSS height to `100%`). Automatic in a sections view since v2.5.0. See [Sections Views](#sections-views) |
| `config_templates` | array | | v1.6.0 | Define a configuration once and reuse it multiple times. See [config_templates](#configuration-templates) |
| `color_list` | array | | v1.6.0 | Define the array of colors applied to the series. Will be overridden by each series's color if defined. Useful for `config_templates` mainly. |
| `all_series_config` | object | | v1.6.0 | If something is defined here it will apply this config to all the series. It accepts the same options as a series minus `entity`. It is useful to avoid repetition but the same thing can be achieved in each series individually. See [series](#series-options) and [all_series_config](#all_series_config-options) for an example |
| `chart_type` | string | `line` | v1.4.0 | See [chart_type](#chart_type-options) |
| `update_interval` | string | | v1.1.0 | By default the card updates on every state change. Setting this overrides the behaviour. Valid values are any time string, eg: `1h`, `12min`, `1d`, `1h25`, `10sec`, ... |
| `update_delay` | string | `1500ms` | v1.4.0 | If the chart doesn't display the last state but the one before, you'll want to increase this value, don't go over `10s`, it's not necessary. You'll also want to increase this value if you are using `attribute` in the `series`. Valid values are any time strings. This is because of how Home-Assistant works with history, see [here](https://www.home-assistant.io/integrations/recorder/#commit_interval) |
| `graph_span` | string | `24h` | v1.1.0 | The span of the graph as a time interval. Valid values are any time string, eg: `1h`, `12min`, `1d`, `1h25`, `10sec`, `1month`, `1y`, ...<br/>A whole number of days, weeks, months or years (eg. `1d`, `1w`, `1month`, `3month`, `1y`) follows the calendar: with [`span`](#span-options) `end: month`, `graph_span: 1month` shows exactly the current month, whatever its length. |
| `span` | object | | v1.2.0 | See [span](#span-options) |
| `range_selector` | object | | v2.4.0 | Buttons or a dropdown to switch the chart between periods (today, this week, the last 7 days...), and arrows to go back and forth in time. See [range_selector](#range_selector-options) |
| `show` | object | | v1.0.0 | See [show](#main-show-options) |
| `hours_12` | boolean | | v1.8.0 | If undefined, it will follow Home-Assistant's user time format. If `true`, it will force time to be displayed in 12h format. If `false` it will force the time to be displayed in 24h format. |
| `cache` | boolean | `true` | v1.0.0 | Use in-browser data caching to reduce the load on Home Assistant's server |
| `stacked` | boolean | `false` | v1.0.0 | Enable if you want the data to be stacked on the graph. Each series type stacks on its own: columns with columns, areas with areas and lines with lines. Values only stack when they share the same timestamp, so use the same [`group_by`](#group_by-options) on every series. When you mix types, the Y axis is sized for the sum of all the series: set the Y axis `max` (see [yaxis](#yaxis-options-multi-y-axis)) if it's too high. With `yaxis`, the series of the same Y axis stack together, and an automatic `min`/`max` makes room for the whole stack |
| `layout` | string | `modern` | v1.0.0 | See [layouts](#layouts). The default was the `classic` look before NEXT_VERSION |
| `modern_tooltip` | object | | NEXT_VERSION | See [modern_tooltip](#modern_tooltip-options) |
| `header` | object | | v1.0.0 | See [header](#header-options) |
| `now` | object | | v1.5.0 | See [now](#now-options) |
| ~~`y_axis_precision`~~ | ~~number~~ | ~~`1`~~ | ~~v1.2.0~~ | **DEPRECATED since v1.10.0** ~~The float precision used to display numbers on the Y axis. Only works if `yaxis` is undefined.~~ |
| `yaxis` | array | | v1.9.0 | See [yaxis](#yaxis-options-multi-y-axis) |
| `apex_config`| object | | v1.0.0 | Apexcharts API 1:1 mapping. You can see all the options [here](https://apexcharts.com/docs/installation/) --> `Options (Reference)` in the Menu. See [Apex Charts](#apex-charts-options-example) |
| `experimental` | object | | v1.6.0 | See [experimental](#experimental-features) |
| `locale` | string | | v1.7.0 | Default is to inherit from Home-Assistant's user configuration. This overrides it and forces the locale. Eg: `en`, or `fr`. Reverts to `en` if the locale is unknown. Since v2.4.0, Home Assistant languages with a region or script (eg. `pt-BR`, `de-CH`, `zh-Hans`) use the matching chart language instead of falling back to English. |
| `brush` | object | | v1.8.0 | See [brush](#brush-feature) |



### `series` Options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| :white_check_mark: `entity` | string | | v1.0.0 | The `entity_id` of the sensor to display. With [`statistics`](#statistics-options), it can also be the id of a statistic that has no entity (since v2.4.0). Optional for a `rangeArea` series whose [`range`](#band-from-two-entities-or-attributes) gives both edges an entity (since v2.4.0) |
| `attribute` | string | | v1.4.0 | Instead of retrieving the state, it will retrieve an `attribute` of the entity. Make sure you increase `update_delay` if the chart doesn't reflect the last value of the attribute |
| `name` | string or list | | v1.0.0 | Override the name of the entity. Since v2.4.0, it defaults to the name the Home Assistant cards show, and it can be built from the entity, device, area or floor names, see [Series names](#series-names) |
| `stack_group` | string | | v2.1.0 | When `stacked` is `true`, groups the different series with the name `stack_group` together. Only works for `type: column`. |
| `z_index` | number | `0` | NEXT_VERSION | Which series is drawn in front of the others: a higher `z_index` in front of a lower one, whatever their `type`. Without it, the chart draws the areas at the back, then the columns, the `rangeArea` bands, the lines and the candlesticks on top, and series of the same type in the order of `series`. Series with the same `z_index` keep that order. Eg. `z_index: 1` on an area draws it in front of the columns |
| `color` | string | | v1.1.0 | Color of the serie. Supported formats: `yellow`, `#aabbcc`, `rgb(128, 128, 128)` or `var(--css-color-variable)` |
| `opacity` | number | `0.7` for `area` and `rangeArea`<br/>else `1` | v1.6.0 | The opacity of the line or filled area, between `0` and `1` |
| `stroke_width` | number | `5` for `line` and `area`<br/>else `0` | v1.6.0 | Change the width of the line. Only works for `area`, `line` and `rangeArea` (the edges of the band) |
| `stroke_dash` | number or array | `0` | v2.1.0 | Creates a dashed line. The higher the number, the bigger the dash. An array can be used to specify more complex patterns. |
| `type` | string | `line` | v1.0.0 | `line`, `area` or `column` are supported for now. Since v2.4.0, `rangeArea` draws a band from the min to the max of [statistics](#minmax-band-rangearea), or between two entities or attributes, and `candlestick` draws [candles](#candlestick-series) |
| `curve` | string | `smooth` | v1.0.0 | `smooth` (nice curve),  `straight` (direct line between points) or `stepline` (flat line until next point then straight up or down), `monotoneCubic` (create a monotone cubic spline) |
| ~~`extend_to_end`~~ | ~~boolean~~ | ~~`true`~~ | ~~v1.0.0~~ | **DEPRECATED since v2.0.0** ~~If the last data is older than the end time displayed on the graph, setting to true will extend the value until the end of the timeline. Only works for `line` and `area` types.~~ |
| `extend_to` | boolean or string | `end` | v2.0.0 | If the value is `end`, it will extend the line/area to the end of the chart. With `now`, it will extend it to the current time (usefull for chart showing current and future data). If `false` it will not do anything. Only available for `line` and `area` types, and for [timeline](#timeline-chart) charts, where the default is `now`. |
| `unit` | string | | v1.0.0 | Override the unit of the sensor |
| `float_precision` | number | `1` | v1.2.0 | The number of decimals used to display data in the legend and the tooltip. It doesn't impact how the data is displayed on the graph |
| `fill_raw` | string | `'null'` | v1.5.0 | If there is any missing value in the history, `last` will replace them with the last non-empty state, `zero` will fill missing values with `0`, `'null'` will fill missing values with `null`. This is applied before `group_by` options. Since v2.5.0, it also applies to `statistics`: a period without statistics (the entity was unavailable all along) is a missing value |
| `group_by` | object | | v1.0.0 | See [group_by](#group_by-options) |
| `invert` | boolean | `false` | v1.2.0 | Negates the data (`1` -> `-1`). Useful to display opposite values like network in (standard)/out (inverted) |
| `transform` | string | | v1.5.0 | Transform your raw data in any way you like. See [transform](#transform-option) |
| `data_generator` | string | | v1.2.0 | See [data_generator](#data_generator-option) |
| `statistics` | object | | v2.0.0 | Use HA statistical data (long-term). See [statistics](#statistics-options) |
| `offset` | string | | v1.3.0 | This is different from the main `offset` parameter. This is at the series level. It is only useful if you want to display data from for eg. yesterday on top of the data from today for the same sensor and compare the data. The time displayed in the tooltip will be wrong as will the x-axis information, unless you also set `time_delta` to the same value. Valid values are any time string starting with `-` or `+`, eg: `-1h`, `-12min`, `-1d`, `-1h25`, `-10sec`, `-1month`, `-1y`, `+15min`, ... Combined with `group_by`, it also shifts where this series' buckets start, see [group_by](#group_by-options).<br/>With a whole number of days, weeks, months or years, each point keeps its date: with `-1y`, last year's 1 March is drawn on this year's 1 March, and with `-1month` the 15th of last month on the 15th of this one. A date the graph doesn't have is left out (since v2.5.0): 29 February drawn in a year without one, or 29 to 31 January drawn in February. Monthly and yearly `group_by` buckets always start on the 1st, so they are never left out: 29 February counts in last year's February. |
| `time_delta` | string | | v2.0.0 | This applies a time delta to all the data points of your chart **after** fetching them. You can cumulate it with `offset`. Valid values are any time strings starting with `+` or `-`, eg: `-30min`, `+2h`, `-2d`, ... |
| `min` | number | `0` | v1.4.0 | Only used when `chart_type = radialBar`, see [chart_type](#chart_type-options). Used to convert the value into a percentage. Minimum value of the sensor |
| `max` | number | `100` | v1.4.0 | Only used when `chart_type = radialBar`, see [chart_type](#chart_type-options). Used to convert the value into a percentage. Maximum value of the sensor |
| `color_threshold` | object | | v1.6.0 | See [color_threshold](#color_threshold-feature). Since v2.4.0, a `value` can be a percentage of the series range, an entity or `EVAL:` code, see [color_threshold](#color_threshold-feature) |
| `state_map` | object | | v2.4.0 | With `chart_type: timeline`, the color and text of each state. See [timeline](#timeline-chart) |
| `yaxis_id` | string | | v1.9.0 | The identification name of the y-axis to which this series should be associated. See [yaxis](#yaxis-options-multi-y-axis) |
| `show` | object | | v1.3.0 | See [serie's show options](#series-show-options) |
| `header_actions` | object | | v1.10.0 | See [header_actions](#header_actions-or-title_actions-options) |

#### Series names

Since NEXT_VERSION, the tooltip of a chart over time shows every series at the time under the mouse: for each, its point the nearest to that time. Over a column, it shows the column's value even when another series is drawn in front of it, and series with points at different times (eg. different `group_by` durations) show together. A series without a value at that time is left out, and so is a column or a candle away from the mouse, in a hole of its data: it shows only within half the spacing of its points. Lines and areas, drawn across holes, show their nearest point. With no value at all, there is no tooltip. With `tooltip.custom` or `tooltip.x.format` in `apex_config`, or with `modern_tooltip.enabled: false`, the chart keeps ApexCharts' own tooltip (see [modern_tooltip](#modern_tooltip-options)).

Since v2.4.0, when you don't set a `name`, a series is named the same way as in the Home Assistant cards (tile card, history graph, ...): from your entity, device and area names. The name follows them when you rename any of them. This shows in the header, the legend and the tooltip.

> [!NOTE]
> This requires Home Assistant 2025.11 or later. On older versions, the card uses the entity's `friendly_name`.

Instead of a fixed text, `name` can be a list of parts. Each part is replaced by the matching name from Home Assistant, and the parts are joined with a space. Parts that don't exist for this entity are skipped.

| Part | Shows |
| ---- | ----- |
| `entity` | The name of the entity |
| `device` | The name of the device the entity belongs to |
| `parent_device` | The name of the parent device, for entities of a sub-device (for example the power strip of an outlet) |
| `area` | The name of the area |
| `floor` | The name of the floor |
| `text` | Your own text, set with `text:` |

```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.living_room_temperature
    name:
      - type: area
      - type: entity
  - entity: sensor.bedroom_temperature
    name:
      - type: text
        text: Temperature in
      - type: area
  - entity: sensor.outside_temperature
    name:
      type: device
```

This is the same format the Home Assistant card editor uses for names, so you can copy a `name` from the YAML of another card. In `all_series_config`, it gives every series a name built the same way, from its own entity:

```yaml
type: custom:apexcharts-card
all_series_config:
  name:
    - type: area
series:
  - entity: sensor.living_room_temperature
  - entity: sensor.bedroom_temperature
  - entity: sensor.outside_temperature
    name: Outside
```

A `name` in a series replaces the one from `all_series_config`.

### series' `show` Options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `legend_value` | boolean or string | `true` | v1.3.0 | Show/Hide the state in the legend. Will still display the name. With `true`, the legend shows the last value of the series. Like `in_header` (introduced in v2.4.0): `raw` shows the latest state of the entity, bypassing any grouping/transformation done by the card, and if the graph spans into the future (using `data_generator`), `before_now` shows the value just before the current time and `after_now` the value just after it |
| `as_duration` | string | | v1.3.0 | Will pretty print the states as durations. Doesn't affect the graph, only the tooltip/legend/header display. You provide the source unit of your sensor. Valid values are `millisecond`, `second`, `minute`, `hour`, `day`, `week`, `month`, `year`.<br/>Eg: if the state is `345` and `as_duration` is set to `minute` then it would display `5h 45m` |
| `in_header` | boolean or string | `true` | v1.4.0 | If `show_states` is enabled, this would show/hide this specific series in the header. If set to `raw` (introduced in v1.7.0), it would display the latest raw state of the entity in the header bypassing any grouping/transformation done by the card. If the graph spans into the future (using `data_generator`): `before_now` would display the value just before the current time and `after_now` would display the value just after the current time (Introduced in v1.8.0) |
| `name_in_header` | boolean | `true` | v1.8.0 | Only valid if `in_header: true`. If `false`, it will hide the name of the series under its state in the header |
| `highlight_on_hover` | boolean | `true` | NEXT_VERSION | Only with the [`modern` layout](#layouts) and `in_header` enabled. Hovering the series in the header fades the other series of the chart. If `false`, hovering it doesn't |
| `null_in_header` | boolean | `true` | v2.2.0 | Only valid if `in_header: true`. If `false`, it will hide the name of the series in the header if the value is null |
| `zero_in_header` | boolean | `true` | v2.2.0 | Only valid if `in_header: true`. If `false`, it will hide the name of the series in the header if the value is zero |
| `header_stats` | array | | NEXT_VERSION | Only valid if `in_header` is enabled. Stats shown in a small line under the state in the header, in the order of the list. They are computed over the points the chart shows: after `group_by` and `transform`, between the start and the end of the chart. Eg. `header_stats: [min, avg, max]`. Each stat:<ul><li>`min` (↓), `max` (↑)</li><li>`avg` (⌀): the mean of the points</li><li>`time_avg` (⌀ₜ): the average weighted by how long each value held, until the next point (the last one until the end of the chart). Better than `avg` for a sensor that reports more often at some times than others</li><li>`median` (x̃)</li><li>`first` (⇤), `last` (⇥): the first and the last value the chart shows</li><li>`sum` (Σ)</li><li>`diff` (Δ): the last value minus the first</li><li>`range` (↕): the max minus the min</li><li>`p<N>` (P<N>): the Nth percentile, from `p0` to `p100`, decimals allowed. Eg. `p95` is the value 95% of the points are below</li></ul> |
| `chart_stats` | array | | NEXT_VERSION | Draws a dashed line across the chart in the color of the series at each stat of the list, with its value on the right. The same stats as `header_stats`, except `sum`, `diff` and `range` which are not a level of the series. Eg. `chart_stats: [avg]` for an average line, `chart_stats: [p5, p95]` for the band most values stay in. Lines of a series hidden from the legend or the header are hidden too. Not with `stacked: true` nor `chart_type: timeline` |
| `header_color_threshold` | boolean | `false` | v1.7.0 | If `true` and the series has a `color_threshold`, it will colorize the header's state based on the threshold (ignoring opacity). |
| `in_chart` | boolean | `true` | v1.4.0 | If `false`, hides the series from the chart |
| `in_tooltip` | boolean | `true` | NEXT_VERSION | If `false`, leaves the series out of the tooltip: it gets no row and no highlight there. Only on time charts (`line`, `scatter`), not with `chart_type: timeline`. With ApexCharts' own tooltip (`layout: classic` or `modern_tooltip.enabled: false`) and `shared: false`, hovering a point of that series shows no tooltip |
| `datalabels` | boolean or string | `false` | v1.5.0 | If `true` will show the value of each point for this series directly in the chart. Don't use it if you have a lot of points displayed, it will be a mess. If you set it to `total` (introduced in v1.7.0), it will display the stacked total value (only works when `stacked: true`). If you set it to `percent`, it will display the percentage of the series instead of the value in the case of a `pie` or `donut` chart. With `chart_type: timeline`, it writes the state on each bar that is wide enough (see [timeline](#timeline-chart)). |
| `hidden_by_default` | boolean | `false` | v1.6.0 | See [hidden_by_default](#hidden_by_default-feature) |
| `extremas` | boolean or string | `false` | v1.7.0 | If `true`, will show the min and the max of the series in the chart.  If the value is `time`, it will display also the time of the min/max value next to the value. From v2.0.0, `min` or `max` will display the min or the max only and `min+time` or `max+time` will display the time of the min or the max. Displaying the time doesn't work with `stacked: true`. Since v2.4.0, the labels of the min are shown below the line and those of the max above it, so they don't cover the line, while the labels of a column stay past the end of its bar. Labels that would not fit inside the chart on their side are shown on the other side, and the chart leaves a little more room above the plot when the time is shown. |
| `in_brush` | boolean | `false` | v1.8.0 | See [brush](#brush-feature) |
| `offset_in_name` | boolean | `true` | v1.8.0 | If `true`, it appends the offset information to the name of the series. If `false`, it doesn't |
| `unit` | boolean or string | `true` | v2.3.0 | If `false`, the unit won't be displayed. If set to `before_value`, the unit will be displayed in front of the value. Does nothing when `as_duration` is set to `true` |

### `header_actions` or `title_actions` options


| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `tap_action` | object | | v1.10.0 | Action to perform on tap. See [action options](#_action-options) |
| `hold_action` | object | | v1.10.0 | Action to perform on hold. See [action options](#_action-options) |
| `double_tap_action` | object | | v1.10.0 | Action to perform on double tap. See [action options](#_action-options) |

### `*_action` options

Since v2.5.0, the card hands its actions to Home Assistant, which performs them the same way as for its own cards: any of [Home Assistant's actions](https://www.home-assistant.io/dashboards/actions/) works, with all its options, including `confirmation`. You can also set them up in the visual editor.

When an action needs an entity and doesn't set one, like `more-info` or `toggle`, it uses the series' entity in `header_actions`.

Since NEXT_VERSION, the card has one action of its own for `header_actions`: `toggle-series` hides the series in the chart, or shows it again, like a click on its name in the legend. The header then shows the hidden series dimmed. With the [`modern` layout](#layouts), it is what a tap on a series in the header does by default, and a hold opens its more-info dialog.

```yaml
type: custom:apexcharts-card
header:
  show: true
  show_states: true
series:
  - entity: sensor.indoor_temperature
    header_actions:
      tap_action:
        action: toggle-series
```

Example:
```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.indoor_temperature
    header_actions:
      tap_action:
        action: perform-action
        perform_action: climate.turn_on
        target:
          entity_id: climate.heater
        confirmation:
          text: Are you sure?
          exemptions:
            - user: befc8496799848bda1824f2a8111e30a
```

### `statistics` options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `type` | string | `mean` | v2.0.0 | Type of long term statistic to pull. Can be one of `min`, `max`, `mean`, `sum` `state` or `change`. With `type: rangeArea`, the value shown in the header and the legend, see [Min/max band](#minmax-band-rangearea) |
| `period` | string | `hour` | v2.0.0 | Period of statistics to pull. Can be one of `5minute`, `hour`, `day`, `week` or `month` |
| `align` | string | `middle` | v2.0.0 | Align the data points to the `start`, `end` or `middle` of the period of the statistics |

#### Min/max band (`rangeArea`)

Since v2.4.0, a series with `type: rangeArea` draws a band from the minimum to the maximum of each period of its statistics, like Home Assistant's own statistics graph. Draw the mean through it with a second series:

![rangeArea](docs/range_area.png)

```yaml
type: custom:apexcharts-card
graph_span: 14d
header:
  show: true
  show_states: true
series:
  - entity: sensor.outside_temperature
    name: Min/max
    type: rangeArea
    opacity: 0.3
    statistics:
      period: day
    # The mean below already shows the value
    show:
      in_header: false
      legend_value: false
  - entity: sensor.outside_temperature
    name: Mean
    statistics:
      type: mean
      period: day
```

* The band always goes from the `min` to the `max` of the statistics. Its `statistics.type` (`mean` by default) is the value of the series: the header and the legend show it.
* The tooltip shows the band as `min - max`.
* `show.extremas` marks the lowest point of the band and its highest one.
* With `group_by`, each bucket goes from the lowest minimum to the highest maximum of the statistics in it.
* `invert`, `color_threshold`, `transform` (applied to both edges), `fill_raw` and the brush all work with a band.
* The band has no edge lines by default: set `stroke_width` to draw them.
* A `rangeArea` series needs `statistics`, a [`range`](#band-from-two-entities-or-attributes) or a [`data_generator`](#data_generator-option), only works with `chart_type: line` (the default) and not with `stacked: true`.

##### Band from two entities or attributes

Since v2.4.0, `range` takes the low and the high edges of the band from other entities or attributes, for example a min and a max sensor, or the `templow` and `temperature` of a forecast:

```yaml
type: custom:apexcharts-card
series:
  # The series' entity can be left out: the band then has no value of its own
  - type: rangeArea
    name: Min/max
    range:
      low:
        entity: sensor.outside_temperature_min
      high:
        entity: sensor.outside_temperature_max
  - entity: weather.home
    attribute: temperature
    type: rangeArea
    range:
      low:
        attribute: templow
      high:
        attribute: temperature
```

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `entity` | string | the series' `entity` | The entity of this edge |
| `attribute` | string | | Read this attribute of the entity instead of its state. An edge never uses the series' `attribute` |
| `statistics` | object | the series' `statistics` | Draw this edge from [statistics](#statistics-options). Their `type` is `min` for `low` and `max` for `high` by default. Not with `attribute`: Home Assistant keeps no statistics of attributes |
| `group_by` | object | the series' `group_by` | Since v2.5.0. Group this edge differently: its `duration`, `func`, `fill` and `start_with_last` replace the series' ones, see [group_by](#group_by-options). `align` is always the series' one |

* The series' `entity` is the value shown in the header and the legend. Without it (both edges need an `entity` then), the band has no value: the header and the legend only show its name by default, and its name, unit and tap action come from the `low` entity.
* When the edges change at different times, each edge is drawn in a straight line between its own changes. An edge starts at its first state, and keeps its last state until the end of the band.
* `transform`, `fill_raw` and `group_by` apply to both edges. With `group_by: {func: last, duration: 1d}`, the band goes from the last low to the last high of each day, like the line series of the same entities would. Since v2.5.0, for a band from the lowest low to the highest high of each bucket instead, give each edge its own `func`:

  ```yaml
  - type: rangeArea
    group_by:
      duration: 1d
    range:
      low:
        entity: sensor.outside_temperature
        group_by:
          func: min
      high:
        entity: sensor.outside_temperature
        group_by:
          func: max
  ```
* An edge can come from statistics and the other one from the history, or both from statistics of different periods.
* Not with a `data_generator`, which already returns the band.

A band can also come from a `data_generator`, for example a forecast with a low and a high. Each point is `[timestamp, [low, high], value]`: `value`, optional, is the value the header and the legend show. A `null` low or high leaves a gap in the band.

```yaml
type: custom:apexcharts-card
graph_span: 2d
span:
  start: day
series:
  - entity: sensor.solcast_forecast_today
    name: Forecast
    type: rangeArea
    data_generator: |
      return entity.attributes.detailedForecast.map((item) => {
        return [
          new Date(item.period_start).getTime(),
          [item.pv_estimate10, item.pv_estimate90],
          item.pv_estimate,
        ];
      });
```

#### Statistics without an entity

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

### Candlestick series

Since v2.4.0, a series with `type: candlestick` draws a candle for each [`group_by`](#group_by-options) period: it opens on the first value of the period, closes on the last one, and its wick goes from the lowest to the highest value. A candle is drawn in the "up" color when it closes higher than it opened, in the "down" color otherwise. It can share the chart with line, area and column series.

![candlestick](docs/candlestick.png)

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
* its [`statistics`](#statistics-options): the period opens on the `statistics.type` (`mean` by default) of its first statistic and closes on the one of its last, from the lowest `min` to the highest `max`. Pick a `group_by.duration` longer than `statistics.period`, for example daily candles from hourly statistics.
* a [`data_generator`](#data_generator-option) that returns `[timestamp, [open, high, low, close]]` points. `group_by` is then optional; with it, the generated candles of a period are merged into one.

The tooltip lists the open, high, low and close of the candle, and the header and the legend show the close of the last candle. In a chart that mixes candles with lines, the tooltip shows every series at the time under the mouse (see [series](#series-options)).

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

### Main `show` Options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `loading` | boolean | `true` | v1.0.0 | Displays a spinning icon while the data is loading/updating |
| `last_updated` | boolean | `false` | v1.10.0 | Show the last time the chart was updated on the bottom right |
| `version` | boolean | `false` | v2.2.0 | Show the card version on the bottom left (useful for debug) |

### `header` Options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `show` | boolean | `true` | v1.0.0 | Show or hide the header. `false` by default before NEXT_VERSION |
| `title` | string | | v1.1.0 | The title of the chart you want to display |
| `icon` | string | | NEXT_VERSION | An icon shown before the title (eg. `mdi:flash`). Not shown with `standard_format: true` |
| `title_actions` | object | v2.0.0 | Actions to perform while tapping the title of the chart. See [title_actions](#header_actions-or-title_actions-options) |
| `floating` | boolean | `false` | v1.0.0 | Makes the header float above the graph. Positionning will be supported later |
| `show_states` | boolean | `true` | v1.1.0 | Show or hide the states in the header. `false` by default before NEXT_VERSION |
| `colorize_states` | boolean | `true` | v1.1.0 | Colorize the states based on the color of the series. `false` by default before NEXT_VERSION |
| `standard_format` | boolean | `false` | v1.8.0 | Display the title using the standard Home-Assistant card format |
| `disable_actions` | boolean | `false` | v1.10.0 | If `true`, disable all header actions |

### `now` Options

The position of the marker will only update when the card updates (state change or `update_interval`).

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `show` | boolean | `false` | v1.5.0 | Shows a vertical marker for the current time on the graph. Only useful if displaying data from the future |
| `color` | string | `var(--primary-color)` | v1.5.0 | Color of the marker. The color of the text is computed automatically. |
| `label` | string | | v1.5.0 | Text to display on the label. No label if not defined |

![now_marker](docs/now-marker.png)

### `modern_tooltip` Options

The tooltip of a chart over time shows every series at the time under the mouse (see [series](#series-options)), and highlights the points it lists: the column or the candle, a dot on each line or area, and a line at that time.

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `enabled` | boolean | | NEXT_VERSION | If undefined, charts over time show it unless `apex_config` sets `tooltip.custom` or `tooltip.x.format`. `false` keeps ApexCharts' own tooltip. `true` shows it even with `tooltip.x.format` in `apex_config`, which it then doesn't follow: use `time_format` instead |
| `time_format` | string | | NEXT_VERSION | The time at the top of the tooltip. Either a [moment.js format](https://momentjs.com/docs/#/displaying/format/), eg. `ddd D MMM, HH:mm`, or `EVAL:` code giving a function of the time (a `Date`) and `hass` that returns the text, eg. `EVAL:(time) => time.toLocaleTimeString()`. Without it, the time is shown like on the rest of the card, following `locale` and `hours_12` |

```yaml
type: custom:apexcharts-card
modern_tooltip:
  time_format: ddd D MMM, HH:mm
series:
  - entity: sensor.temperature
```

### `group_by` Options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `func` | string | `raw` | v1.0.0 | See [func](#func-options) |
| `duration` | string | `1h` | v1.0.0 | If `func` is **not** `raw` only. It builds buckets of states over a `duration`. Eg of valid values: `2h`, `1d`, `10s`, `25min`, `1h30`, `1month`, `1y`, ...<br/>A whole number of days, weeks, months or years (eg. `1d`, `2w`, `1month`, `3mo`, `1y`) follows the calendar: each month bucket is as long as its month, and day buckets stay aligned when daylight saving time changes. Buckets are counted back from the end of the graph, so use [`span`](#span-options) to start them on the first of the month, eg. `span: { end: month }` with `graph_span: 1y` gives one bucket per month of the year.<br/>To shift the buckets (eg. 30min buckets from hh:15 to hh:45 instead of hh:00 to hh:30), move the end of the graph with `span: { end: hour, offset: +15min }`. For a single series, set its own `offset: +15min` with the same `time_delta: +15min`, so that its points are drawn at their real time. |
| `fill` | string | `last` | v1.0.0 | If `func` is **not** `raw` only. What a bucket without a value shows. `last` carries the last state over: a bucket without data keeps the value of the one before (the entity didn't change), and the entity stays a gap while it's unavailable (`fill_raw: last` bridges that). `zero` shows `0` in a bucket without data or with only unavailable states (the latter since v2.5.1). `'null'` leaves them empty (a gap) |
| `start_with_last` | boolean | `false` | v1.8.0 | If `true`, each bucket of data will start with the last state before it, even when a state falls exactly on the bucket start. Empty buckets keep their `fill` value. Mostly useful only with `func: diff` and `func: increase`. With [long-term statistics](#statistics-options), use `statistics.type: change` instead: Home Assistant computes the change of each period itself, resets included |
| `align` | string | `start` | v2.4.0 | Where each bucket is drawn: at the `start`, the `middle` or the `end` of its period. Columns are centred on their point, so with `start` an hourly column for 14:00 is drawn from 13:30 to 14:30. With `middle`, it covers 14:00 to 15:00, and a monthly column covers its own month. The tooltip then shows the middle of the period (14:30). For raw data without `group_by`, use [`time_delta`](#series-options) to move the columns the same way (eg. `time_delta: +30m` for hourly values). |

### `func` Options

| Name | Since | Description |
| ---- | :---: | ----------- |
| `raw` | v1.0.0 | Displays all the state history as known by Home Assistant |
| `avg` | v1.0.0 | Will return the average of all the states in each bucket |
| `min` | v1.0.0 | Will return the smallest state of each bucket |
| `max` | v1.0.0 | Will return the biggest state of each bucket |
| `last` | v1.0.0 | Will return the last state of each bucket |
| `first` | v1.0.0 | Will return the first state of each bucket |
| `sum` | v1.0.0 | Will return the sum of all the states in each bucket |
| `median` | v1.0.0 | Will return the median of all the states in each bucket |
| `delta` | v1.0.0 | Will return the delta between the biggest and smallest state in each bucket |
| `diff` | v1.4.0 | Will return the difference between the last and the first entry in the bucket |
| `increase` | v2.4.0 | For counters that go back to 0 (eg. a daily energy meter): will return how much the counter increased in the bucket, counting what it added after each reset. Like Home Assistant, a drop of more than 10% is a reset. Use it with `start_with_last: true` to also count what happened between two buckets |
| `time_avg` | v2.4.0 | Will return the average of the states weighted by how long each one lasted in the bucket, like Home Assistant's long-term statistics mean: a state that held for 55 minutes counts 11 times more than one that held for 5. Each bucket starts with the state it holds, so an empty bucket gets that state instead of its `fill` value. The time a state is unavailable is left out, and the current bucket stops at the current time |

### `chart_type` Options

| Name | Since | Description |
| ---- | :---: | ----------- |
| `line` | v1.0.0 | This is the default and will show the values over time. It is compatible with `series.type` = `column`, `line` and `area` |
| `scatter` | v1.4.0 | Displays a cloud of points without a line between the values |
| `pie` | v1.4.0 | This will display a pie chart with the last value computed for each sensor |
| `donut` | v1.4.0 | This will display a donut chart with the last value computed of each sensor, the same as pie but with a hole in the center |
| `radialBar` | v1.4.0 | This will display a radial bar chart with the last value computed for each sensor. The value is represented in percentage only. It is required to provide `min` and `max` for each series displayed as it requires converting the value into a percentage. The default value for `min` is `0` and for `max` it is `100`. This graph works well if you want to display sensors natively in percentages |
| `timeline` | v2.4.0 | Shows the states of each entity over time, one row per entity, like Home Assistant's history graph does for `binary_sensor`s, `light`s, `cover`s, `climate` modes... It works with any entity, even when its states are not numbers. See [timeline](#timeline-chart) |

![Charts Type](docs/charts_type.png)

### Timeline chart

With `chart_type: timeline`, each series is a row, and each state is a bar that lasts until the next change. The state names are the ones Home Assistant shows (`Open`/`Closed` for a door, `Heating` for a thermostat's `hvac_action`...). Hover a bar to see when the state started and ended, and for how long.

![Timeline](docs/timeline.png)

```yaml
type: custom:apexcharts-card
chart_type: timeline
graph_span: 24h
header:
  show: true
  show_states: true
  colorize_states: true
all_series_config:
  show:
    # Writes the state on each bar that is wide enough
    datalabels: true
series:
  - entity: binary_sensor.front_door
    state_map:
      on:
        color: '#e74c3c'
        label: Open for too long
      off:
        color: '#2ecc71'
  - entity: climate.living_room
    attribute: hvac_action
  - entity: binary_sensor.window
    # Inverted: on is shown as off, and the other way around
    transform: "return x === 'on' ? 'off' : x === 'off' ? 'on' : x;"
```

Each state gets a color from `color_list` (or the default colors), and keeps it on every row. Use `state_map` to choose the color and the text of a state:

| Name | Type | Description |
| ---- | :--: | ----------- |
| `color` | string | The color of the state's bars, and of the state in the header with `colorize_states`. Any CSS color, including theme variables like `var(--state-active-color)` |
| `label` | string | The text shown for the state, instead of Home Assistant's |

Unquoted `on`, `off`, `yes` and `no` keys work too: Home Assistant's YAML reads them as `true` and `false`, which the card matches to `on`/`yes` and `off`/`no`.

`unavailable` and `unknown` use the same colors as Home Assistant's history graph (`--history-unavailable-color`, which is transparent by default, and `--history-unknown-color`), so they follow your theme. Their bars still show a tooltip. To see them, give them a color in `state_map`:

```yaml
    state_map:
      unavailable:
        color: grey
```

Other things to know:
* The header shows the current state of each series.
* With `show: { datalabels: true }` on a series, its state is written on each bar that is wide enough, in black or white depending on the bar's color.
* The last state lasts until now, not until the end of the chart: with `span: end: day`, the rest of the day stays empty. Use `extend_to: end` to change that, or `extend_to: false` to stop at the last change.
* `transform` can return any value (it becomes the state's text) or `null` to hide that period.
* The chart is as tall as its rows. Change it with `apex_config: { chart: { height: 300 } }`, and the bar thickness with `apex_config: { plotOptions: { bar: { barHeight: '50%' } } }`.
* `group_by` (other than `raw`), `statistics`, `data_generator`, `color_threshold`, `invert`, `series.type`, `stacked`, `yaxis` and the brush are not available with `timeline`.

### `span` Options

| Name | Since | Description |
| ---- | :---: | ----------- |
| `start` | v1.2.0 | Display the graph from the beginning of the `minute`, `day`, `hour`, `week`, `month`, `year`, `isoWeek`. `isoWeek` is the start of the week according to ISO 8601 |
| `end` | v1.2.0 | Display the graph from the end of the `minute`, `day`, `hour`, `week`, `month`, `year`, `isoWeek`. `isoWeek` is the end of the week according to ISO 8601 |
| `offset` | v1.2.0 | Offset the graph by an amount of time. Start with `-` to offset in the past, or `+` in the future. Eg. of valid values: `-1day`, `-12h`, `+12h`, `+30min`, `-1month`, `-1y`, ... A whole number of days, weeks, months or years follows the calendar: `span: { end: month }` with `offset: -1month` shows last month. |

Span enables you to:
* Offset the graph by an amount of time
* `start`: Display the graph from the beginning of the `minute`, `day`, `hour`, `week`, `month`, `year`. In this case, `graph_span` should be in most cases `<=` to 1 unit of the unit defined in start.
* `end`: Display the graph from the end of the `minute`, `day`, `hour`, `week`, `month`, `year`
* Combined with `group_by` in a series, the group will begin at the tick of the `start` unit (+/- `offset` if defined)
* Only one of `start` or `end` is supported at the same time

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

### `range_selector` Options

Adds buttons (or a dropdown) to the card to switch the chart between presets, like _Today_, _Week_, _Month_ and _Year_, and arrows to show the period before or after.

![range_selector](docs/range_selector.png)

```yaml
type: custom:apexcharts-card
header:
  show: true
  title: Energy
  show_states: true
all_series_config:
  type: column
  statistics:
    type: change
series:
  - entity: sensor.energy_consumption
range_selector:
  default: this_week
  navigation: true
  presets:
    - today
    - this_week
    - name: this_month
      icon: mdi:calendar-month
    - name: this_year
      config:
        header:
          title: Energy this year
```

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| :white_check_mark: `presets` | array | | v2.4.0 | The presets to choose from: the name of a [built-in preset](#built-in-presets), or a [preset](#presets) of your own |
| `type` | string | `buttons` | v2.4.0 | `buttons` or `dropdown` |
| `position` | string | `top` | v2.4.0 | `top` (above the chart), `header` (next to the title) or `bottom` (below the chart). `header` needs the [header](#header-options) to be shown, else the presets show above the chart |
| `align` | string | `end` | v2.4.0 | `start`, `center` or `end`. With `end`, the arrows are on the left and the presets on the right |
| `default` | string | the first preset | v2.4.0 | The name of the preset the card shows first |
| `adapt_period` | boolean | `true` | v2.4.0 | With the built-in presets, series that group their data get a bucket size that suits the period shown. See [Built-in presets](#built-in-presets) |
| `navigation` | boolean or object | | v2.4.0 | `true` to show arrows that move the chart back and forth in time. See [Navigation](#navigation) |

The card opens on the `default` preset again when the page is reloaded.

#### Built-in presets

| Name | Button | Shows |
| ---- | :----: | ----- |
| `today` | Today | the current day, from midnight to midnight |
| `yesterday` | Yesterday | the day before |
| `this_week` | Week | the current week, from Monday to Sunday |
| `last_week` | Last week | the week before |
| `this_month` | Month | the current month |
| `last_month` | Last month | the month before |
| `this_year` | Year | the current year |
| `last_year` | Last year | the year before |
| `last_` and a duration | the duration | the period of that length that ends now: `last_24h`, `last_7d`, `last_30d`, `last_1y`... (any value `graph_span` accepts) |

The days, weeks, months and years always show in full: the days still to come show empty. A built-in preset replaces the card's `graph_span` and `span` (`offset` included).

With `adapt_period: true` (the default), the built-in presets also set the bucket size of the series that group their data, so that a year doesn't show 8,760 hourly columns. Only the bucket size changes, and only for the series that already group their data: the series with [`statistics`](#statistics-options) get this `period`, and those with a [`group_by`](#group_by-options) `func` other than `raw` get this `duration` (their `func` stays). Series without grouping are left as they are.

| Period shown | `statistics` `period` | `group_by` `duration` |
| ------------ | :-------------------: | :-------------------: |
| up to 6 hours | `5minute` | `5min` |
| up to 2 days | `hour` | `1h` |
| up to about 2 months | `day` | `1d` |
| longer | `month` | `1month` |

A preset's own `config` can set another bucket size (see below), or set `adapt_period: false` to keep the series' own everywhere.

#### Presets

A preset is the name of a built-in preset, or an object:

| Name | Type | Since | Description |
| ---- | :--: | :---: | ----------- |
| :white_check_mark: `name` | string | v2.4.0 | The name of the preset. With the name of a built-in preset, the preset starts from it, and the rest of the options below change it |
| `label` | string | v2.4.0 | The text of its button or of its line in the dropdown. Default: the built-in preset's (eg. _Week_ for `this_week`), else the `name` |
| `icon` | string | v2.4.0 | An icon for the button, shown instead of the text, eg. `mdi:calendar-month`. The dropdown shows the `label` |
| `range_label` | string | v2.4.0 | The text between the arrows (see [Navigation](#navigation)) for this preset: a [moment.js format](https://momentjs.com/docs/#/displaying/format/) of the start of the period (eg. `YYYY`, or `[Week] W`), or `EVAL:` code giving a function of the start and the end of the period (two `Date`) and `hass`, eg. `EVAL:(start, end) => start.toLocaleDateString()` |
| `config` | object | v2.4.0 | The card options this preset changes |

`config` takes any option of the card except `type`, `series`, `config_templates`, `section_mode`, `experimental` and `range_selector`. Objects are merged into the card's options (eg. `header: { title: Year }` keeps the rest of the `header`), arrays and `span` replace them.

To change the series:
* `all_series_config` in a preset applies to every series, **over** the series' own options (unlike the card's `all_series_config`, which only gives defaults).
* `series` changes one series: each item picks a series with `entity` (and `attribute` if two series have the same entity) or with `index` (`0` is the first series), and takes the [series options](#series-options) to change. A preset can't add or remove series: hide one with `show: { in_chart: false }`.

The series' options apply in this order, each over the one before: the series' own options, the card's `all_series_config`, the bucket size of a built-in preset (`adapt_period`), the preset's `all_series_config`, the preset's `series`.

```yaml
range_selector:
  presets:
    # The card's own config, as it is
    - name: Live
    - last_7d
    - name: this_year
      label: '12 months'
      range_label: YYYY
      config:
        header:
          title: Energy this year
        all_series_config:
          type: column
        series:
          - entity: sensor.energy_consumption
            color: '#ff9800'
          - index: 1
            show:
              in_chart: false
```

#### Navigation

With `navigation: true`, arrows on each side of a text that says what the chart shows (eg. _Today_, _Yesterday_, _Dec 7 – 13, 2026_, _December 2026_, _Last 24 hours_) move the chart one period back or forward. A week goes to the week before, a month to the month before (whatever its length), the last 24 hours to the 24 hours before. Clicking the active preset again, or picking another preset, brings the chart back to now.

`navigation` can also be an object:

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `step` | string | the `graph_span` | v2.4.0 | How far the arrows move the chart, eg. `1d` |
| `show_range` | boolean | `true` | v2.4.0 | Show the text between the arrows |
| `max` | number | `0` | v2.4.0 | How many steps the chart can go past now, into the future (eg. for forecasts) |

While the chart shows another period:
* The header and the legend follow [`in_header`](#series-show-options) and `legend_value`: `true` shows the last value of the period shown, `raw` the current state of the entity, `before_now` and `after_now` the value at the same moment of that period (eg. last week at this time).
* The `now` line only shows if now is in the period shown.
* A period that has ended isn't updated any more (`update_interval` and state changes), and the cache isn't used.

The text between the arrows is in the card's language, except _Last…_ for a period that ends now, which is in English. A preset's `range_label` replaces it.

### `transform` Option

With transform, you can modify raw data coming from Home-Assistant's history using a javascript function.

Some of the things you can do:
* Transform any state into a number (for eg. for binary_sensors)
* Apply a different scale to your data (eg: divide by 1024 to convert bits into Kbits)
* Do anything that javascript allows with the value

Your javascript code will receive:
* `x`: a state or a value of the attribute if you defined one (it can be a `string`, `null` or a `number` depending on the entity type you've assigned)
* `hass`: the full `hass` object (`hass.states['other.entity']` to get the state object of another entity for eg.)
* `entity`: the full state object of the entity from the history entry currently being transformed

And should return a `number`, a `float` or `null`. With `chart_type: timeline`, it can return any value: it becomes the state's text (see [timeline](#timeline-chart)).

Some examples:
* Convert `binary_sensor` to numbers (`1` is `on`, `0` is `off`)
  ```yaml
  type: custom:apexcharts-card
  update_delay: 3s
  update_interval: 1min
  series:
    - entity: binary_sensor.heating
      transform: "return x === 'on' ? 1 : 0;"
  ```

* Scale a sensor:
  ```yaml
  type: custom:apexcharts-card
  update_delay: 3s
  update_interval: 1min
  series:
    - entity: sensor.bandwidth
      transform: "return x / 1024;"
  ```

### `data_generator` Option

Before we start, to learn javascript, google is your friend or ask for help on the [forum](https://community.home-assistant.io/t/apexcharts-card-a-highly-customizable-graph-card/272877) :slightly_smiling_face:

`data_generator` is an advanced feature. It enables you to build your own data out of the last state of a sensor. It completely bypasses the history retrieval and caching mechanism.

You'll need to write a javascript function which returns a `[timestamp, value][]`:
* `timestamp` is the timestamp of the data in ms
* `value` is the value of the data as a number or a float, make sure you parse it if it's a string.
* for a [`rangeArea`](#minmax-band-rangearea) series (since v2.4.0), return `[timestamp, [low, high], value][]` instead, `value` being optional
* anything you add after the value, like `[timestamp, value, { label: 'Peak' }]`, is kept and reaches ApexCharts as part of the point (since NEXT_VERSION), unless a `group_by` function merges the points. A custom tooltip or formatter in `apex_config` can read it from `w.config.series[seriesIndex].data[dataPointIndex]`
* a point can also be an object, ApexCharts' format for options of its own, like the colour of a single column: `{ x: timestamp, y: value, fillColor: '#2ecc71' }` (since NEXT_VERSION, not for `rangeArea` and `candlestick`). The card reads `x` and `y` like `timestamp` and `value`, and passes the other options on to ApexCharts, unless a `group_by` function merges the points

Inside your javascript code, you'll have access to those variables:
* `entity`: the entity object
* `start` (Date object): the start Date object of the graph currently displayed
* `end` (Date object): the end Date object of the graph currently displayed
* `hass`: the complete `hass` object
* `moment`: the [Moment.JS](https://momentjs.com/) object to help you manipulate time and dates

Let's take this example:
* My sensor (`sensor.test`) has this state as its last state:
  ```yaml
  FirstPeak: High
  PeakTimes:
    - '2021-01-27 03:43:00'
    - '2021-01-27 10:24:00'
    - '2021-01-27 16:02:00'
    - '2021-01-27 22:38:00'
    - '2021-01-28 04:21:00'
    - '2021-01-28 11:06:00'
    - '2021-01-28 16:40:00'
    - '2021-01-28 23:18:00'
    - '2021-01-29 05:00:00'
    - '2021-01-29 11:45:00'
    - '2021-01-29 17:19:00'
    - '2021-01-29 23:58:00'
    - '2021-01-30 05:39:00'
    - '2021-01-30 12:25:00'
    - '2021-01-30 17:59:00'
  PeakHeights:
    - 4.99
    - 1.41
    - 4.96
    - 1.33
    - 5.22
    - 1.19
    - 5.15
    - 1.14
    - 5.42
    - 1.01
    - 5.3
    - 0.99
    - 5.57
    - 0.87
    - 5.39
  unit_of_measurement: m
  friendly_name: Tides
  ```
* This is data in the future, but I want to display them so I need to build them myself using `data_generator`:
  ```yaml
  type: custom:apexcharts-card
  graph_span: 4d # I have 4 days worth of data in the future in the attributes
  span:
    start: hour # I want to display from the start of the current hours 4 days into the future
  series:
    - entity: sensor.test
      data_generator: | # This is what builds the data
        return entity.attributes.PeakTimes.map((peak, index) => {
          return [new Date(peak).getTime(), entity.attributes.PeakHeights[index]];
        });
  ```
  The result of this function call would be something like: <br/>
  `[[1611718980000, 4.99], [1611743040000, 1.41], [1611763320000, 4.96], ...]`

* And this is all you need :tada:

### `yaxis` Options. Multi-Y axis

:warning: If this option is used, you can't define `yaxis` in the main `apex_config` option as it will be overridden.

You can have as many y-axis as there are series defined in your configuration or less.

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
|`id` | string | | v1.9.0 | **Required** if you define multiple yaxis. The identification name of the y-axis used to map it to a series. Needs to be unique. |
| `show` | boolean | `true` | v1.9.0 | Whether to show or not the axis on the chart |
| `opposite` | boolean | `false` | v1.9.0 | If `true`, the axis will be shown on the right side of the chart |
| `min` | `auto`, number or string | `auto` | v1.9.0 | If undefined or `auto`, the `min` of the y-axis will be automatically calculated based on the min value of all the visible series associated with this axis (a series hidden from the legend doesn't count). See [below](#minmax-format) for other formats. |
| `max` | `auto`, number or string | `auto` | v1.9.0 | If undefined or `auto`, the `max` of the y-axis will be automatically calculated based on the max value of all the visible series associated with this axis (a series hidden from the legend doesn't count). See [below](#minmax-format) for other formats. |
| `decimals` | number | `1` | v1.10.0 | Number of decimals to show on this y-axis |
| `apex_config` | object | | v1.9.0 | Any configuration from https://apexcharts.com/docs/options/yaxis/, except `min`, `max`, `show` and `opposite`. With `forceNiceScale: true`, the automatic `min` and `max` are rounded out to nice values (for example `18.3`/`24.7` becomes `18`/`26`), after `~`, `\| \|` and functions are applied. A fixed `min` or `max`, or one set by an entity, stays as it is. With several y-axes, they all get the same number of ticks as the first one, so the grid lines match every axis. |
| `align_to` | number | | v1.10.0 | Aligns the yaxis extremas to the closest multiple of `align_to`. Only valid if `min` or `max` are not fixed values. |

#### Min/Max Format

`min` and `max` support multiple types of format:
* not set or `auto` (this is the default): if it is set to `auto`, the min or max will be automatically calculated
* any number: if a number is set, the min or max will be fixed on the y-axis
* `~90`: if the format is `~` followed by a number, the min or max will be defined as a soft bounds
  * `min: ~90` and the min of the data in the series is `120`: the y-axis min value will be `90`
  * `min: ~90` and the min of the data in the series is `60`: the y-axis min value will be `60`
* `'|+20|'` or `'|-20|'`: This will add/remove the value between `| |` from the min/max
  * `min: '|-20|'`: The min of the data in the series is `32`, then the y-axis min will be `12` (= `32 - 20`)
  * `max: '|+10|'`: The max of the data in the series is `32`, then the y-axis max will be `42` (= `32 + 10`)
* an entity id, like `input_number.chart_max`: the state of the entity, which must be a number. The y-axis follows it when it changes. While the state isn't a number (for example `unavailable`), the automatic value is used.
* `~` and `| |` also take an entity id, with or without a sign, in place of the number: the state of the entity is used the same way.
  * `max: ~input_number.chart_max`: at least up to the state of `input_number.chart_max`, further if the data goes further
  * `min: '|-input_number.margin|'`: the min of the data, minus the state of `input_number.margin`
* `EVAL:function(value) { ... }`: a javascript function (see [`EVAL:`](#apex-charts-options-example)) which gets the automatic min or max as `value` and returns the min or max to use. It can read the state of any entity with `hass`, and the card updates the y-axis when an entity it reads changes. If the function returns something that isn't a number, the automatic value is used.
  * `max: 'EVAL:function(max) { return Math.min(max, 200); }'`: automatic, but never above `200`
  * `min: 'EVAL:function(min) { return Math.min(min, 0); }'`: always shows `0`, even when all the values are above it
  * `max: "EVAL:function(max) { return hass.states['input_boolean.zoom'].state === 'on' ? max : 100; }"`: automatic, or `100` depending on another entity

#### Examples

* Simple example with one y-axis:

  ```yaml
  type: custom:apexcharts-card
  header:
    show: true
    title: Max Soft Bounds + Min Fixed Bound
  graph_span: 20min
  series:
    - entity: sensor.random0_100
  yaxis: # only 1 y-axis, no need for id or yaxis_id
    - min: 0
      # If the sensor doesn't go above 50, the max of the axis will be 50
      # else the max will be the maximum value of the sensor
      max: ~50
      decimals: 0
      apex_config:
        tickAmount: 4
  ```

* In this example, we have 2 sensors:
  * `sensor.random0_100`: goes from `0` to `100`
  * `sensor.random_0_1000`: goes from `0` to `1000`

  The `min` and `max` of both y-axis are auto-calculated based on the spread of the data associated with each axis.

  ![multi_y_axis](docs/multi_y_axis.png)

  ```yaml
  type: custom:apexcharts-card
  graph_span: 20min
  yaxis:
    - id: first # identification name of the first y-axis
      decimals: 0
      apex_config:
        tickAmount: 4
    - id: second # identification name of the second y-axis
      opposite: true # Make it show on the right side
      decimals: 0
      apex_config:
        tickAmount: 4
  all_series_config:
    stroke_width: 2
  series:
    - entity: sensor.random0_100
      yaxis_id: first # This series will be associated with the 'id: first' axis.
    - entity: sensor.random_0_1000
      yaxis_id: second # This series will be associated with the 'id: second' axis.
    - entity: sensor.random0_100
      yaxis_id: first # This series will be associated with the 'id: first' axis.
      transform: 'return Number(x) + 30;' # We make it go from 30 to 130
    - entity: sensor.random0_100
      yaxis_id: first # This series will be associated with the 'id: first' axis.
      transform: 'return Number(x) - 30;' # We make it go from -30 to 70
  ```

### Apex Charts Options Example

This is how you could change some options from ApexCharts as described on the [`Options (Reference)` menu entry](https://apexcharts.com/docs/installation/).

Hundreds of options are available and it is not possible to describe them all here so check over there and ask on the [forum](https://community.home-assistant.io/t/apexcharts-card-a-highly-customizable-graph-card/272877) if you need help with using them.

* :warning: Some options might not work in the context of this card.
* :warning: Everything which is available through the default config of this card shouldn't be defined in `apex_config`. If you do, it might break.

```yaml
type: custom:apexcharts-card
series:
  - ...
apex_config:
  dataLabels:
    enabled: true
    dropShadow:
      enabled: true
```

Some options in ApexCharts can take a javascript function as an argument. To make this possible, you'll have to prefix your function with `EVAL:`.

:warning: While using this `EVAL:` feature, there is no safeguard so use at your own risk.

Here is an example:

```yaml
apex_config:
  yaxis:
    labels:
      formatter: |
        EVAL:function(value) {
          return "42";
        }
```

The code after `EVAL:` can use `hass` to read the state of any entity, like in `transform`. In a function, `hass` always holds the current states, each time ApexCharts calls the function.

For example, to show a percentage of the day length as a duration in a `radialBar`:

```yaml
apex_config:
  plotOptions:
    radialBar:
      dataLabels:
        value:
          formatter: |
            EVAL:function(percentage) {
              const daylight = parseFloat(hass.states['sensor.daylight'].state);
              const hours = percentage / 100 * daylight;
              return `${Math.floor(hours)}h${Math.round((hours % 1) * 60)}m`;
            }
```

- The card follows the entities your functions read with `hass.states['...']`: when one of them changes, it draws the chart again, so that the text shows its new state.
- `EVAL:` code that isn't a function runs once, when the card loads, and Home Assistant may not have passed the states to the card yet: there, `hass.states` is `undefined`. Use `hass` inside a function.

### Sections Views

In a Home Assistant sections view, the card aligns with the grid of the section: it takes the full width and 6 rows, and the chart fills that height. Since v2.5.0, this is automatic. Before, it needed `section_mode: true`.
You can also define the `grid_options` manually as with any other card and it will change the size of the card in the dashboard.
With `section_mode: false`, the card keeps the height of its content instead, as before v2.5.0.

```yaml
type: custom:apexcharts-card
grid_options:
  rows: 4 # default is 6
  columns: 6 # default is 12
```

![sections](docs/sections.png)


### Layouts

A layout changes the look of the chart. You can still change anything with `apex_config`.

* `modern` (since NEXT_VERSION, the default): the look of Home Assistant's own charts. Thin lines, areas that fade out towards the bottom, rounded columns, faint horizontal grid lines and axes without borders or ticks, the legend at the top. When the header shows the state of every series of the chart, the header is the legend: each name gets a dot of the series' color, and a tap on a series hides or shows it in the chart (see [`toggle-series`](#_action-options)), and hovering it fades the other series (see [`highlight_on_hover`](#series-show-options)). A series' own `stroke_width` and `opacity` still apply: with `opacity`, an area fades out from it.

  ![modern](docs/modern.png)

* `classic`: the look of the card before NEXT_VERSION, with ApexCharts' own styles and the legend at the bottom. `layout: default` gives it too.

* `minimal`: removes the grid and the axes, and shows the legend at the top.

  ![minimal](docs/minimal.png)

For code junkies, you'll find the default options I use in [`src/apex-layouts.ts`](src/apex-layouts.ts)

### Configuration Templates

#### General

- Define your config template in the main Lovelace configuration and then use it in your cards. This will avoid a lot of repetitions! It's basically YAML anchors, but without using YAML anchors and is very useful if you split your config into multiple files 😄
- You can overload any parameter with a new one
- Arrays will be merged by matching the index
- You can also inherit another template from within a template.
- You can inherit multiple templates at once by making it an array. In this case, the templates will be merged with the current configuration in the order they are defined. This happens recursively.

  ```yaml
  type: custom:apexcharts-card
  config_templates:
    - template1
    - template2
  # or
  type: custom:apexcharts-card
  config_templates: template1
  ```

The card templates will be applied in the order they are defined: `template2` will be merged with `template1` and then the local config will be merged with the result. You can still chain templates together (ie. define template in a apexcharts-card template. It will follow the path recursively).

Make sure which type of Lovelace dashboard you are using before changing the main Lovelace configuration:
  * **`managed`** changes are managed by Lovelace UI - add the template configuration to the configuration in the raw editor
      * go to your dashboard
      * click three dots and the `Edit dashboard` button
      * click three dots again and click the `Raw configuration editor` button
  * **`yaml`** - add template configuration to your dashboard file (`ui-lovelace.yaml` for eg.)

**Note:** Templates have to be defined in all dashboards, they are not shared.

To give you an idea of where to put those (in your dashboard file/RAW editor):
```yaml
apexcharts_card_templates:
  default:
    color_list: ['red', 'green', 'blue']

  bandwidth_chart:
    graph_span: 24h
    config_templates: default
    header:
      show: true
      show_states: true
      colorize_states: true
    all_series_config:
      stroke_width: 2
      opacity: 0.3
      type: area

views:
  - title: Main
    panel: true
    cards:
      [...]
```

And then where you define your card, you can consume those templates, and/or overload it:

```yaml
- type: custom:apexcharts-card
  config_templates: bandwidth_chart
  header:
    title: WAN Bandwidth
  series:
    - entity: sensor.wan_download
    - entity: sensor.wan_upload
      invert: true
```

In the end, this would produce the same result but it's shorter and you can reuse that template elsewhere:
```yaml
- type: custom:apexcharts-card
  graph_span: 24h
  header:
    title: WAN Bandwidth
    show: true
    show_states: true
    colorize_states: true
  all_series_config:
    stroke_width: 2
    opacity: 0.3
    type: area
  color_list: ['red', 'green', 'blue']
  series:
    - entity: sensor.wan_download
    - entity: sensor.wan_upload
      invert: true
```

#### `all_series_config` options

This will allow you to apply some settings to all the series avoiding repetition. It's just syntactic sugar and doesn't add more features.

Eg:
```yaml
- type: custom:apexcharts-card
  graph_span: 24h
  all_series_config:
    stroke_width: 2
    type: area
    transform: return x / 1024;
    unit: Mb/s
  series:
    - entity: sensor.wan_download
    - entity: sensor.wan_upload
      invert: true
```

Generates the same result as repeating the configuration in each series:
```yaml
- type: custom:apexcharts-card
  graph_span: 24h
  series:
    - entity: sensor.wan_download
      stroke_width: 2
      type: area
      transform: return x / 1024;
      unit: Mb/s
    - entity: sensor.wan_upload
      invert: true
      stroke_width: 2
      type: area
      transform: return x / 1024;
      unit: Mb/s
```

## More features

Before NEXT_VERSION, these needed an `experimental` flag. They now work without it, and the flag is ignored.

### `color_threshold` feature

When a series of the card has a `color_threshold`:
* the tooltip might show the wrong series color in some cases (series with data points not aligned mostly)
* the card sets the chart's fill itself: `apex_config.fill` options don't apply

It works with:
* `chart_type`: `radialBar`, `line`, `pie`, `donut`
* `series`'s `type`: `column`, `area`, `line`

Some notes:
* For `series`'s `type: column`, the full bar will be of the color defined. A gradient is not possible
* For `series`'s `type: area`:
  * Only the filled area will be displayed with the gradient. It is not possible to do so for the line.
  * It works better with `stroke_width: 1` or `stroke_width: 0`
* If using `invert: true`, the values in `color_threshold` should stay the same as with `invert: false`.

`value` can be:
* a number: `value: 25`
* a percentage, `value: 80%`: 0% is the lowest value of the series over the graph span, 100% its highest (after `transform` and `group_by`). Useful for prices that change every day: green for the cheapest hours, red for the most expensive ones, whatever the prices are today. Below 0% and above 100% are allowed.
* an entity id, `value: sensor.average_price`: the state of the entity, followed live. Use an `EVAL:` function to read an attribute.
* `EVAL:` followed by JavaScript code, as in [`apex_config`](#apex-charts-options-example):
  * code that gives a number: that number, e.g. `value: 'EVAL:20 * 1.8 + 32'`
  * code that gives a function: the function is called every time the chart is drawn, and the number it returns is the threshold. It gets two arguments:
    * `min`: the lowest value of this series over the graph span, the same value as `0%`
    * `max`: the highest value of this series over the graph span, the same value as `100%`

    Both are `undefined` while the series has no data. The function can also read the state of any entity with `hass`, and the chart is drawn again when one of the entities it reads changes.
  ```yaml
  color_threshold:
    # halfway between the lowest and the highest value of the series (the same as 50%)
    - value: 'EVAL:function (min, max) { return (min + max) / 2; }'
      color: orange
    # 10% above the value of another entity (min and max are not needed)
    - value: 'EVAL:function () { return Number(hass.states["sensor.price_30d_average"].state) * 1.1; }'
      color: red
    # an attribute of an entity
    - value: 'EVAL:function () { return hass.states["sensor.nordpool"].attributes.average; }'
      color: yellow
  ```

A threshold whose value can't be found (no data yet, an entity that isn't a number, a function that throws or gives no number) is left out until it has a value again.


And this is how to use it:
```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.temperature
    color_threshold:
      - value: -10
        # color can be a color name, rgb(r, g, b), '#0000ff' or var(--color-variable)
        # default is: the default color of the series
        color: blue
        # optional opacity, value from 0 to 1.
        # only for line and area
        # Default is 1 for 'type: line' and 0.7 for `type: area`
        opacity: 1
      - value: 0
        color: cyan
      - value: 15
        color: green
      - value: 25
        color: orange
  - entity: sensor.electricity_price
    type: column
    color_threshold:
      # the cheapest prices of the graph span
      - value: 0%
        color: green
      - value: 50%
        color: orange
      # from the price set in an input_number
      - value: input_number.expensive_price
        color: red
```

![color_threshold](docs/color_threshold.png)

### `hidden_by_default` feature

It only works if all the series have a unique name.

This option is useful if you want to hide a series from the chart by default when it's loaded as if you had clicked on the legend to disable this series.

This is how to use it:
```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.temperature
    show:
      hidden_by_default: true
  - entity: sensor.temperature_office
```

### `brush` feature

`brush` will allow you to display a small chart on the bottom of the card to select a time frame to display on the main chart.

![brush_image](docs/brush.png)

Things to know:
* You might have some glitches if you are using colums in either the top or the bottom of the chart. There's nothing I can do about it.
* All the features from a normal series can be applied to the brush series.
* You can configure the bottom chart the way you want with another specific `apex_config` also
* It might be compute-heavy and slow with a lot of history data points
* It is not recommended to show too much data on the bottom chart for the sake of visibility

Here is how to use it (this represents the chart above):
```yaml
type: custom:apexcharts-card
graph_span: 2h # This will represent the span of the brush
brush:
  # selection_span: optional
  # defines the default selected span in the brush
  # Defaults to 1/4 of the `graph_span`
  selection_span: 10m
  # apex_config: optional
  apex_config:
    # Any ApexCharts settings you want to apply to the brush
    # Same as the standard apex_config
series:
  - entity: sensor.random0_100
    color: blue
    type: area
    stroke_width: 1
    color_threshold:
      - value: 0
        color: red
      - value: 50
        color: yellow
      - value: 100
        color: green
  - entity: sensor.random0_100
    color: blue
    stroke_width: 1
    float_precision: 0
    show:
      # in_brush: set it to true and the series will show up in the brush
      in_brush: true
      # add this also if you want your series to only show up in the brush
      in_chart: false
```

## Experimental features

:warning: You enter the danger zone :warning:

### Configuration options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `disable_config_validation` | boolean | `false` | v1.6.0 | If `true`, will disable the config validation. Useful if you have cards adding parameters to this one. Use at your own risk. |

## Examples

### Simple graph

```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.temperature
```

### Multiple Types of Graphs

![multi-graph](docs/multi-graph.png)

```yaml
type: custom:apexcharts-card
graph_span: 6h
header:
  show: false
series:
  - entity: sensor.humidity
    type: line
    name: Outside Humidity
    group_by:
      func: avg
      duration: 30min
  - entity: sensor.random0_100
    type: column
    name: Office Humidity
    group_by:
      func: avg
      duration: 30min
```

### Aggregating data

![aggregating_data](docs/aggregate_func.png)

```yaml
type: custom:apexcharts-card
graph_span: 1h
header:
  show: false
series:
  - entity: sensor.random0_100
    name: AVG
    curve: smooth
    type: line
    group_by:
      duration: 10min
      func: avg
  - entity: sensor.random0_100
    curve: smooth
    name: MIN
    type: line
    group_by:
      duration: 10min
      func: min
  - entity: sensor.random0_100
    curve: smooth
    name: MAX
    type: line
    group_by:
      duration: 10min
      func: max
  - entity: sensor.random0_100
    curve: smooth
    name: LAST
    type: line
    group_by:
      duration: 10min
      func: last
  - entity: sensor.random0_100
    curve: smooth
    name: FIRST
    type: line
    group_by:
      duration: 10min
      func: first
```

### Compare data from today with yesterday

```yaml
type: custom:apexcharts-card
graph_span: 1d
span:
  start: day
header:
  show: false
series:
  # data from today
  - entity: sensor.temperature
  # data from yesterday offset to be displayed today
  - entity: sensor.temperature
    offset: -1d
```

### Change the line thickness

* Change all lines' thickness

  ```yaml
  type: custom:apexcharts-card
  graph_span: 1d
  all_series_config:
    stroke_width: 2
  series:
    - entity: sensor.temperature
    - entity: sensor.humidity
  ```

* Selective line thickness modification

  ```yaml
  type: custom:apexcharts-card
  graph_span: 1d
  series:
    - entity: sensor.temperature
      stroke_width: 2
    - entity: sensor.humidity
      stroke_width: 6
  ```

### Use apexcharts-card with auto-entities

This requires the [auto-entities card](https://github.com/thomasloven/lovelace-auto-entities)

```yaml
type: custom:auto-entities
filter:
  include:
    - entity_id: sensor.temperature*
      options:
        entity: this.entity_id
card:
  type: custom:apexcharts-card
```

### Change the height of the graph

This is described in the ApexCharts.js documentation [here](https://apexcharts.com/docs/options/chart/height/) where you can find way more options.

```yaml
type: custom:apexchart-card
apex_config:
  chart:
    height: 250px
series:
  - entity: sensor.temperature
```

## Licence

This card is free and open source, released under the [MIT licence](LICENSE).

It includes [ApexCharts.js](https://github.com/apexcharts/apexcharts.js), which is **not** covered by the MIT licence: it has its own licence, [the ApexCharts licence](https://apexcharts.com/license/). Free open-source projects like this card are allowed to include ApexCharts and let you configure your own charts at no cost.

For your own use of the card:

- Using it at home, as an individual, or in an organization with less than $2M USD in annual revenue (or budget or funding) is free.
- Larger organizations, or anyone selling or hosting the card as part of a commercial product or service, need a licence from ApexCharts. See [the ApexCharts licence](https://apexcharts.com/license/) for the details.
