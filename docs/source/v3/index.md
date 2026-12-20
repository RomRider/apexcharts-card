# What's new in version 3

Version 3 gives the card a new look that matches Home Assistant's own charts, new ways to explore your data, and JavaScript code in any option. This page shows the highlights. Each one links to its full documentation.

![The modern layout](../images/modern.png)

## A new look

### The `modern` layout, on by default

Cards now look like Home Assistant's own charts: thin lines, areas that fade out, and a header that names the series and shows their states in their colors. Hover a series in the header to fade the others. The title looks like the title of Home Assistant's Heading card, and [`header.icon`](../config/header.md) puts an icon before it.

Prefer the old look? `layout: classic` keeps it, see [Layouts](../config/layouts.md).

### A new tooltip

The tooltip shows every series at the time under the mouse, with the day when the chart covers more than one. Leave a series out with `show.in_tooltip: false`, or write your own tooltip with [`modern_tooltip.custom`](../config/tooltip.md#custom-tooltip).

![The tooltip](../images/tooltip_change.png)

### Header states where you want them

Put the states above, under, left or right of the chart, as large values, a compact line or a table, in three sizes, and align them as you like. See [`position`, `mode`, `size`](../config/header.md#position) and [`states_align`](../config/header.md#states_align).

![Header states in a table](../images/header_mode_table.png)

### A card without a background

`show.background: false` removes the card's background, border and shadow, so the chart sits straight on the dashboard or on a picture. See [Main `show` options](../config/main.md#main-show-options).

## Exploring your data

### Zoom

Drag over the chart to zoom into that time. On a phone, hold your finger still, then drag. On by default with the `modern` layout, unless the card has a brush, see [`zoom`](../config/main.md).

### Pick any period with the calendar

The `calendar` preset of the [range selector](../config/range-selector.md#calendar) opens a pop-up to pick any period, its sampling, or one of a list of ranges. Each preset can also set how far its arrows move, and which periods they skip, like weekends.

![The calendar pop-up](../images/range_calendar_popup.png)

### Compare with previous periods

[`compare`](../config/series.md#comparing-with-previous-periods) draws a series again over the previous day, week or year, or over the same period last year (`compare: -1y`). The range selector can add a [compare control](../config/range-selector.md#comparing), so you tick what to compare with from the dashboard: last week, last year, or both.

![Compare with previous periods](../images/range_compare.png)

### Cards that move together

Cards in the same [`sync`](../config/sync.md) group share the hovered time, the range selector and the zoom. A card without series becomes a range bar that drives the whole group.

![A range bar](../images/range_bar.png)

### Home Assistant's energy date picker

With [`energy_date_selection`](../config/energy-date.md), charts follow the date picker of your energy dashboard, including its compare option.

![The energy date picker](../images/energy_date.png)

## More from your data

### Charts that go further back

A chart that starts before Home Assistant keeps its history (10 days by default) used to be empty until there. It now fills that part with the hourly statistics of the entity. See [Older than the history](../config/statistics.md#older-than-the-history).

### Stats in the header and in the chart

[`header_stats`](../config/series.md#series-show-options) adds a line of stats under a state, like the minimum, the average or the change in percent (`diff_pct`), with ups and downs in green and red if you like (`header_stats_color`). [`chart_stats`](../config/series.md#series-show-options) draws those stats as lines across the chart.

![Header stats and an average line](../images/examples/header-stats.png)

### On, off and other states without code

A `binary_sensor`, an `input_boolean` or any series of `on`/`off` states draws without a `transform`, and shows "On" and "Off" in the header, the tooltip and on its y-axis. `state_map` draws other states and names them, and gives names to numbers. See [On, off and other states](../config/series.md#on-off-and-other-states).

![A boiler drawn from its on/off states](../images/states.png)

### Long series that stay fast

[`downsample`](../config/downsample.md) draws fewer points for a series with many of them, and shows the detail again when you zoom in.

## Make it yours

### JavaScript code in any option

Write JavaScript code between `[[[` and `]]]` in any option, like in button-card. `hass`, `states`, `user`, your own `variables` and the card as `this` are always there. See [JavaScript code](../advanced/javascript.md). The old `EVAL:` still works but is deprecated: see [From `EVAL:` to `[[[ ]]]`](migration.md#from-eval-to).

### Show and hide series from buttons

A tap on a series in the header can show only that series (`isolate-series`). Buttons in other cards, like a button-card or a tile card, can hide, show or isolate series in any chart. See [Hide or show series from another card](../config/actions.md#hide-or-show-series-from-another-card).

![Series from buttons](../images/examples/series-buttons.png)

### In your language

The card's own texts, like the range selector, the calendar and the visual editor, follow your Home Assistant language. Most translations are automatic: corrections are welcome on [GitHub](https://github.com/RomRider/apexcharts-card).

## Updating from v2

Most cards keep working as they are, they just look different. A few options were renamed or removed. [Migrating from v2](migration.md) lists every change and gives you a template to keep the v2 look.
