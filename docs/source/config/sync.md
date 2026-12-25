# `sync` Options

Cards in the same `sync` group work together:

* hovering one card shows the same time on the others: their crosshair, highlighted points and tooltip
* picking a [`range_selector`](range-selector.md) preset or moving with its arrows does the same on the others
* zooming, panning or resetting the zoom of one chart does the same on the others

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| :white_check_mark: `group` | string | | Any name. Every card with the same `group` on the page is synchronized |
| `tooltip` | boolean | `true` | `false`: the other cards show only the crosshair and the highlighted points, without their tooltip |
| `follow` | boolean | `false` | The card takes the `range_selector` preset, arrows and zoom of the other cards, but its own changes stay on it. Its hover is still shared, and its zoom too with a [range bar](#a-range-bar). See [One main card](#one-main-card) |

```yaml
type: vertical-stack
cards:
  - type: custom:apexcharts-card
    graph_span: 24h
    sync:
      group: energy
    series:
      - entity: sensor.power
  - type: custom:apexcharts-card
    graph_span: 24h
    sync:
      group: energy
    series:
      - entity: sensor.temperature
```

The cards are matched by time, not by position: they can have different widths, y-axes, chart types or spans. A card whose chart doesn't show the hovered time shows nothing, nor does an [xy chart](../charts/xy.md), which only follows the `range_selector`.

A card that shows up later (another view, a pop-up, a conditional card) starts with the group's current preset, arrows and zoom. When the page loads, the group starts on the preset of the first card to load that has a `range_selector` and doesn't `follow` the group.

## One main card

To drive every chart from one card, give the `range_selector` to that card only, and `follow: true` to the others:

```yaml
type: vertical-stack
cards:
  - type: custom:apexcharts-card
    sync:
      group: energy
    range_selector:
      navigation: true
      presets: [today, this_week, this_month]
    series:
      - entity: sensor.power
  - type: custom:apexcharts-card
    sync:
      group: energy
      follow: true
    series:
      - entity: sensor.temperature
```

A follower takes the time window of the main card's preset: its `graph_span` and `span`, and, for a built-in preset with `adapt_period`, the bucket size of the series that group their data (on a [category chart](../charts/category.md#over-a-period), only of the `statistics`, and not of a series with a [`cycle`](../charts/cycle.md) nor of an [xy chart](../charts/xy.md)). The dates and the sampling picked in a [calendar](range-selector.md#calendar) pop-up go to the followers too. The rest of the preset's `config` (title, series...) stays on the main card. A follower with its own preset of the same `name` uses that one instead, so it can, for example, group its data differently for a period. A follower doesn't show its `range_selector`: only the main card's controls move the group. Its arrows move by the main card's steps.

### A range bar

The main card doesn't need a chart: a card with a `range_selector` and no `series` is only its bar of presets and arrows, to place anywhere in your dashboard. It drives the cards of its group, which `follow` it.

![range_bar](../images/range_bar.png)

```yaml
type: vertical-stack
cards:
  - type: custom:apexcharts-card
    sync:
      group: energy
    range_selector:
      navigation: true
      layout:
        top:
          center: [navigation, presets]
      presets: [today, this_week, this_month, calendar]
  - type: custom:apexcharts-card
    sync:
      group: energy
      follow: true
    series:
      - entity: sensor.energy_consumption
```

* A range bar needs a `sync` `group`, and can't `follow` it.
* Every chart of its group shares its zoom, also the ones that `follow` it: zooming, panning or resetting the zoom of one does the same on the others.
* Its presets only set the period: their `config` takes `graph_span` and `span`, nothing else. What a period looks like on each chart goes in that chart's own preset of the same `name`.
* The sampling of its [calendar](range-selector.md#calendar) pop-up shows even though the bar has no series (unless the calendar sets `sampling: false`). It applies to the series of the cards it drives.
* It shows its `header` `title` if it has one, takes one row in a sections view (two with a title), and [`show: { background: false }`](main.md#main-show-options) blends it into the dashboard.

Things to know:

* Without `follow`, a `range_selector` preset is only picked on the cards that have a preset with the same `name`, and the arrows move each card that has `navigation` by its own steps. A card without `navigation` stays on the period of its preset. The periods picked in the [compare control](range-selector.md#comparing) apply to these cards too, even without a `compare` control of their own.
* Zooming needs [`zoom`](main.md), on by default with the `modern` layout. Cards with a [brush](brush.md) don't share their zoom.
* Showing another period, with a preset, the arrows or the [energy date picker](energy-date.md), resets the zoom of every chart of the group, also of those that stay on their own period. A comparison keeps it.
* Your own `chart.events.zoomed`, `scrolled` or `beforeResetZoom` in `apex_config` replace the card's, and that card's zoom isn't shared any more.
