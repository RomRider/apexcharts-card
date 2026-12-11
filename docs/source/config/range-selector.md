# `range_selector` Options

Adds buttons (or a dropdown) to the card to switch the chart between presets, like _Today_, _Week_, _Month_ and _Year_, and arrows to show the period before or after.

![range_selector](../images/range_selector.png)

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
| `position` | string | `top` | v2.4.0 | `top` (above the chart), `header` (next to the title) or `bottom` (below the chart). `header` needs the [header](header.md) to be shown, else the presets show above the chart |
| `align` | string | `end` | v2.4.0 | `start`, `center` or `end`. With `end`, the arrows are on the left and the presets on the right |
| `default` | string | the first preset | v2.4.0 | The name of the preset the card shows first |
| `adapt_period` | boolean | `true` | v2.4.0 | With the built-in presets, series that group their data get a bucket size that suits the period shown. See [Built-in presets](#built-in-presets) |
| `navigation` | boolean or object | | v2.4.0 | `true` to show arrows that move the chart back and forth in time. See [Navigation](#navigation) |

The card opens on the `default` preset again when the page is reloaded.

With a single preset, its button isn't shown (since NEXT_VERSION): only the arrows, if `navigation` is on. A card in a [`sync`](sync.md) group with `follow: true` shows no range_selector: its presets are only used when the main card picks one of the same `name`.

## Built-in presets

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

With `adapt_period: true` (the default), the built-in presets also set the bucket size of the series that group their data, so that a year doesn't show 8,760 hourly columns. Only the bucket size changes, and only for the series that already group their data: the series with [`statistics`](statistics.md) get this `period`, and those with a [`group_by`](group-by.md) `func` other than `raw` get this `duration` (their `func` stays). Series without grouping are left as they are.

| Period shown | `statistics` `period` | `group_by` `duration` |
| ------------ | :-------------------: | :-------------------: |
| up to 6 hours | `5minute` | `5min` |
| up to 2 days | `hour` | `1h` |
| up to about 2 months | `day` | `1d` |
| longer | `month` | `1month` |

A preset's own `config` can set another bucket size (see below), or set `adapt_period: false` to keep the series' own everywhere.

## Presets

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
* `series` changes one series: each item picks a series with `entity` (and `attribute` if two series have the same entity) or with `index` (`0` is the first series), and takes the [series options](series.md) to change. A preset can't add or remove series: hide one with `show: { in_chart: false }`.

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

## Navigation

With `navigation: true`, arrows on each side of a text that says what the chart shows (eg. _Today_, _Yesterday_, _Dec 7 – 13, 2026_, _December 2026_, _Last 24 hours_) move the chart one period back or forward. A week goes to the week before, a month to the month before (whatever its length), the last 24 hours to the 24 hours before. Clicking the active preset again, or picking another preset, brings the chart back to now. So does clicking the text between the arrows (since NEXT_VERSION).

`navigation` can also be an object:

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `step` | string | the `graph_span` | v2.4.0 | How far the arrows move the chart, eg. `1d` |
| `show_range` | boolean | `true` | v2.4.0 | Show the text between the arrows |
| `max` | number | `0` | v2.4.0 | How many steps the chart can go past now, into the future (eg. for forecasts) |

While the chart shows another period:

* The header and the legend follow [`in_header`](series.md#series-show-options) and `legend_value`: `true` shows the last value of the period shown, `raw` the current state of the entity, `before_now` and `after_now` the value at the same moment of that period (eg. last week at this time).
* The `now` line only shows if now is in the period shown.
* A period that has ended isn't updated any more (`update_interval` and state changes), and the cache isn't used.

The text between the arrows is in the card's language, except _Last…_ for a period that ends now, which is in English. A preset's `range_label` replaces it.
