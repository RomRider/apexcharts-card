# `range_selector` Options

Adds buttons (or a dropdown) to the card to switch the chart between presets, like _Today_, _Week_, _Month_ and _Year_, and arrows to show the period before or after. Without `series`, the card is a [range bar](sync.md#a-range-bar) driving other cards.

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

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| :white_check_mark: `presets` | array | | The presets to choose from: the name of a [built-in preset](#built-in-presets), or a [preset](#presets) of your own |
| `type` | string | `buttons` | `buttons` or `dropdown` |
| `layout` | object | arrows on the left, presets and compare on the right, above the chart | Where the arrows, the presets and the compare control are, each on its own. See [Layout](#layout) |
| `default` | string | the first preset | The name of the preset the card shows first |
| `adapt_period` | boolean | `true` | With the built-in presets, series that group their data get a bucket size that suits the period shown. See [Built-in presets](#built-in-presets) |
| `navigation` | boolean or object | | `true` to show arrows that move the chart back and forth in time. See [Navigation](#navigation) |
| `compare` | boolean, number, list or object | | A control to compare the series with their previous periods, or with last year, several at once. See [Comparing](#comparing) |

When you pick another preset, the chart and the header keep showing the previous period, with the loading spinner, until the new one is loaded. The card opens on the `default` preset again when the page is reloaded.

With a single preset, its button isn't shown: only the arrows, if `navigation` is on. A card in a [`sync`](sync.md) group with `follow: true` shows no range_selector: its presets are only used when the main card picks one of the same `name`.

## Layout

`layout` places each piece of the range selector on its own: the arrows (`navigation`), the presets (`presets`) and the [compare control](#comparing) (`compare`). For each place, give a side of it, then the pieces in the order you want them:

```yaml
range_selector:
  navigation: true
  compare: true
  layout:
    header:
      end: [navigation]
    bottom:
      center: [presets, compare]
  presets: [this_week, this_month, this_year]
```

=== "Arrows beside the states"

    ![layout: the arrows beside the states, the presets under the chart](../images/range_layout.png)

=== "States on a side"

    ![layout: the arrows above the states, compare at the bottom of their column](../images/range_layout_side.png)

The places:

| Place | Where |
| ----- | ----- |
| `title` | On the line of the [header](header.md)'s title |
| `header` | With the header states, wherever [`header.position`](header.md#position) puts them. On a line, `start` is before the states, `center` and `end` after them. In a column beside the chart (`position: left` or `right`), `start` is above the states, `center` under them and `end` at the bottom of the column |
| `top` | Above the chart |
| `bottom` | Under the chart |

Each place has three sides: `start`, `center` and `end`. Pieces on the same side are shown in the order of their list. On a narrow card, what doesn't fit on a line goes on the next one.

* A piece you don't place isn't shown, even when it is turned on (`navigation: true`, `compare: true`).
* A piece can only be placed once.
* `header` without header states goes to `title`. `title` and `header` without a header go to `top`.
* States on a side that the pieces of their column leave too little room go on top, as states too wide for their column do. In a [section](sections.md), that is when they are too high for the cell; elsewhere the card grows for them.

`position`, `align` and the `position` of [`navigation`](#navigation) are deprecated: they still work when there is no `layout`, which replaces them. They are the same as these layouts:

| Deprecated | `layout` |
| ---------- | -------- |
| (none: the default) | `top: { start: [navigation], end: [presets, compare] }` |
| `position: header` | `title: { start: [navigation], end: [presets, compare] }` |
| `position: bottom` | `bottom: { start: [navigation], end: [presets, compare] }` |
| `align: start` | `top: { start: [navigation, presets, compare] }` |
| `align: center` | `top: { center: [navigation, presets, compare] }` |
| `navigation: { position: end }` | `top: { end: [presets, compare, navigation] }` |
| `align: start` and `navigation: { position: end }` | `top: { start: [presets, compare], end: [navigation] }` |

## Built-in presets

| Name | Button | Shows |
| ---- | :----: | ----- |
| `today` | Today | the current day, from midnight to midnight |
| `yesterday` | Yesterday | the day before |
| `this_week` | Week | the current week, from the first day of the week of your Home Assistant profile. To always start on Monday, use `{ name: this_week, config: { span: { start: isoWeek } } }` |
| `last_week` | Last week | the week before |
| `this_month` | Month | the current month |
| `last_month` | Last month | the month before |
| `this_year` | Year | the current year |
| `last_year` | Last year | the year before |
| `last_` and a duration | the duration | the period of that length that ends now: `last_24h`, `last_7d`, `last_30d`, `last_1y`... (any value `graph_span` accepts) |
| `calendar` | a calendar icon | a pop-up to pick any period, its sampling, or one of a list of ranges. See [Calendar](#calendar) |

The days, weeks, months and years always show in full: the days still to come show empty. A built-in preset replaces the card's `graph_span` and `span` (`offset` included).

With `adapt_period: true` (the default), the built-in presets also set the bucket size of the series that group their data, so that a year doesn't show 8,760 hourly columns. Only the bucket size changes, and only for the series that already group their data: the series with [`statistics`](statistics.md) get this `period`, and those with a [`group_by`](group-by.md) `func` other than `raw` get this `duration` (their `func` stays). Series without grouping are left as they are.

| Period shown | `statistics` `period` | `group_by` `duration` |
| ------------ | :-------------------: | :-------------------: |
| up to 6 hours | `5minute` | `5min` |
| up to 2 days | `hour` | `1h` |
| up to about 2 months | `day` | `1d` |
| longer | `month` | `1month` |

A preset's own `config` can set another bucket size (see below). To keep the series' own bucket sizes on every preset, set `range_selector.adapt_period: false`.

On a [category chart](../charts/category.md#over-a-period), a `group_by` keeps its own `duration`, by default the whole period: only the `statistics` `period` changes. A series with a [`cycle`](../charts/cycle.md) keeps both, and so do those of an [xy chart](../charts/xy.md#what-a-point-is).

Going back further than Home Assistant's history, the series show their hourly statistics, also where the table above says `5minute`, see [Older than the history](statistics.md#older-than-the-history).

## Presets

A preset is the name of a built-in preset, or an object:

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| :white_check_mark: `name` | string | | The name of the preset. With the name of a built-in preset, the preset starts from it, and the rest of the options below change it |
| `label` | string | the built-in preset's (eg. _Week_ for `this_week`), else the `name` (`calendar`: _Custom_) | The text of its button or of its line in the dropdown |
| `icon` | string | none (`calendar`: `mdi:calendar`) | An icon for the button, shown instead of the text, eg. `mdi:calendar-month`. The dropdown shows the `label` |
| `range_label` | string | | The text between the arrows (see [Navigation](#navigation)) for this preset: a [moment.js format](https://momentjs.com/docs/#/displaying/format/) of the start of the period (eg. `YYYY`, or `[Week] W`; for weeks that start on Sunday, `[Week] w`), or [`[[[ ]]]` code](../advanced/javascript.md) with the `start` and the `end` of the period (two `Date`; `end` is its last moment, eg. 23:59:59.999 for a day) and `hass`, eg. `[[[ return start.toLocaleDateString(); ]]]` |
| `step` | string | see [Navigation](#navigation) | How far the arrows move this preset, eg. `1d` |
| `max` | number | `0` | How many steps the arrows can go past now, into the future (eg. for forecasts) |
| `skip` | string | | [`[[[ ]]]` code](../advanced/javascript.md) with the `start` and the `end` of a period (two `Date`; `end` is its last moment) and `hass`, which returns `true` for a period the arrows pass over. See [Skipping periods](#skipping-periods) |
| `config` | object | | The card options this preset changes |
| `sampling` | boolean | `true` | `calendar` only: `false` hides the sampling choice of its pop-up |
| `ranges` | array or `false` | see [Calendar](#calendar) | `calendar` only: the presets listed in its pop-up, or `false` for none |

`config` takes the card's display and data options (`graph_span`, `span`, `header`, `all_series_config`, `apex_config`, `yaxis`, `now`, `show`, `stacked`, `chart_type`, `layout`, `zoom`, `brush`...), and `series` to change the series (see below). It doesn't take `type`, `config_templates`, `variables`, `section_mode`, `experimental`, `range_selector`, `sync`, `energy_date_selection`, `chart_id`, nor card-level keys like `card_mod` or `grid_options`. Objects are merged into the card's options (eg. `header: { title: Year }` keeps the rest of the `header`), arrays and `span` replace them.

A preset can change an option but not remove it. To switch between a line chart and a [heatmap](../charts/heatmap.md), or another chart with a [`cycle`](../charts/cycle.md), keep the line chart as the card and set `cycle` and `rows` in the preset only: `{name: Heatmap, config: {chart_type: heatmap, graph_span: 8w, all_series_config: {cycle: day, rows: weekday}}}`. The same for an [xy chart](../charts/xy.md), with its `x`: `{name: last_90d, label: By temperature, config: {chart_type: xy, all_series_config: {x: sensor.outside_temperature, group_by: {duration: 1d}}}}`. In the same way, set `type: column` in the presets that draw columns, not on the series.

To change the series:

* `all_series_config` in a preset applies to every series, **over** the series' own options (unlike the card's `all_series_config`, which only gives defaults).
* `series` changes one series: each item picks a series with its [`id`](series.md), with `entity` (and `attribute` if two series have the same entity) or with `index` (`0` is the first series), and takes the [series options](series.md) to change. Unlike `index`, `id` keeps working when you reorder the series. A series with [`entities`](../charts/category.md#series-with-entities) is picked by its `id` or `index`, and `entities` in a preset replaces its whole list. A preset can't add or remove series: hide one with `show: { in_chart: false }`.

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

## Calendar

The `calendar` preset is a button (a line _Custom…_ in the dropdown) that opens a pop-up to pick the period to show:

![range_calendar_popup](../images/range_calendar_popup.png)

* **From** and **To** dates, past or future, with optional hours: without hours, the period runs from the start of the first day to the end of the last one. They are shown and typed in the date and time format of your Home Assistant profile; `hours_12` wins over it for the hours.
* **Sampling**: _Auto_, or a bucket size (_5 min_, _Hour_, _Day_, _Week_, _Month_) for the series that group their data. _Auto_ keeps what the config gives them, or the bucket size [`adapt_period`](#built-in-presets) picks for the length of the period. A bucket size that would draw more than 1,000 buckets can't be picked. The choice only shows when a series groups its data, and not on a [category chart](../charts/category.md#over-a-period) nor an [xy chart](../charts/xy.md).
* **Ranges**: a list of presets. Clicking one shows its dates in the fields; **Apply** then shows that preset, which follows now like the presets of the bar. Editing a date afterwards gives those dates instead.

**Apply** shows what the pop-up holds; **Cancel** (or <kbd>Esc</kbd>) changes nothing. Clicking the calendar again opens the pop-up on the period shown, and clicking the text between the arrows goes back to the `default` preset.

![range_calendar](../images/range_calendar.png)

```yaml
range_selector:
  navigation: true
  presets:
    - today
    - this_week
    - this_month
    - name: calendar
      # For the dates picked in the pop-up
      config:
        all_series_config:
          type: line
      ranges:
        - yesterday
        - last_month
        - last_30d
        - name: heating_season
          label: Heating season
          max: 1
          config:
            graph_span: 6month
            span:
              start: year
              offset: +9month
            all_series_config:
              group_by:
                func: avg
                duration: 1w
```

* The dates picked use the calendar preset's own `config`, like any preset's. The `ranges` are presets like the others, with their own `config`, `step`, `max`, `skip`...: they take nothing from the calendar preset.
* Without `ranges`, the pop-up lists `yesterday`, `last_week`, `last_month`, `last_year`, `last_24h`, `last_7d` and `last_30d`, less those the bar already has.
* The arrows move a period picked in the pop-up by its own length, into the future too. The calendar preset takes no `step` nor `max`.
* A range can be the `default`, the calendar preset can't: it has no dates before one is picked. Without `default`, a card whose first preset is the calendar starts on the next preset, or on the first range.
* The pop-up's sampling applies to what it shows (dates or a range) only, over the bucket size of every series that groups its data, wherever it was set. The other presets always use their own.

## Comparing

With `compare`, the range_selector gets a control that draws the series again over other periods, the same way as the series option [`compare`](series.md#comparing-with-previous-periods): the previous ones, or the same period last year. Several can be ticked at once. A polar area, a funnel, a treemap and a heatmap [refuse it](../charts/category.md#comparing-with-previous-periods).

![range_compare](../images/range_compare.png)

```yaml
type: custom:apexcharts-card
header:
  show: true
  title: Energy
  show_states: true
series:
  - entity: sensor.energy_consumption
    type: column
    statistics:
      type: change
      period: day
range_selector:
  navigation: true
  compare:
    choices: [1, 2, -1y]
    default: [1, -1y]
  presets:
    - this_week
    - this_month
```

`compare: true` is a toggle button for the previous period: once on, it shows that period beside its icon (`-1w` on a week). A number, a list or an object is a button that opens a menu of periods to tick: beside its icon, it shows the period ticked, or how many are. A number `N` offers each of the `N` previous periods, a list is the `choices` alone:

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `choices` | list | `[1]` | The periods that can be ticked: a number `N` is the `N`th previous period (`1` the previous one, `2` the one before), an offset is the period that far back, like the series [`compare`](series.md#same-period-last-year) (`-1y`). With a single choice, the button is a toggle |
| `default` | number, string or list | | The choices ticked when the card opens. None by default |

To compare with the previous week, the same week last year, or both:

```yaml
range_selector:
  compare: [1, -1y]
  presets:
    - this_week
```

Each period is one period of the chart further back: the last weeks on a week, the last days on today. The periods ticked stay while you switch presets, move with the arrows or pick dates in the calendar. Each series can set how they are drawn, with [`compare_styles`](series.md#look-of-the-compared-periods). A series with a `compare` of its own keeps it (`compare: false` leaves it out), and so does a series that a preset gives one. In a [`sync`](sync.md) group, the main card's comparison also applies to the cards that follow it, so a range bar can compare the charts of a whole dashboard.

## Navigation

With `navigation: true`, arrows on each side of a text that says what the chart shows (eg. _Today_, _Yesterday_, _Dec 7 – 13_, _December 2026_, _Last 24 hours_) move the chart one period back or forward. A week goes to the week before, a month to the month before (whatever its length), the last 24 hours to the 24 hours before. A period shorter than the unit it starts or ends at moves by that unit: `graph_span: 8h` with `span: { start: day }` moves one day. A preset's `step` sets its own (eg. `1w` on a month). Clicking the active preset again, or picking another preset, brings the chart back to now. So does clicking the text between the arrows.

The arrows stay in place from one period to the next, so you can click several times in a row: the text between them keeps the room of the longest one for the preset shown. Its room only grows once, when you go back to another year, as the text then has a year too (in January, it has this room from the start). When the dates don't fit beside the presets, they go on two lines.

`navigation` can also be an object:

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `show_range` | boolean | `true` | Show the text between the arrows |

Where the arrows are: see [Layout](#layout).

While the chart shows another period:

* The header and the legend follow [`in_header`](series.md#series-show-options) and `legend_value`: `true` shows the last value of the period shown, `raw` the current state of the entity, `before_now` and `after_now` the value at the same moment of that period (eg. last week at this time).
* The `now` line only shows if now is in the period shown.
* A period that has ended isn't updated any more (`update_interval` and state changes), and the cache isn't used.

The text between the arrows is in the card's language. A preset's `range_label` replaces it.

### Skipping periods

A preset's `skip` passes over the periods it returns `true` for. Its `end` is the last moment of the period (eg. 23:59:59.999 for a day), so `end.getDate()` is still the period's last day. The arrows go on to the next period that isn't skipped, and when the period of now is skipped, the chart shows the last one before it. For example, the US stock market session in Paris time, one session per click, without the weekends nor a session that hasn't started yet:

```yaml
range_selector:
  navigation: true
  presets:
    - name: session
      label: Day
      skip: |
        [[[ return start.getDay() === 0 || start.getDay() === 6 || start > new Date(); ]]]
      config:
        graph_span: 8h
        span:
          start: day
          offset: +15h
```

Other examples: `[[[ return start.getHours() === 20; ]]]` on an hourly chart passes over 8pm, and a list of dates passes over holidays: `[[[ return ['2026-12-25', '2027-01-01'].includes(start.toISOString().slice(0, 10)); ]]]`.
