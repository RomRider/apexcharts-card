# `*_action` options

The card hands its actions to Home Assistant, which performs them the same way as for its own cards: any of [Home Assistant's actions](https://www.home-assistant.io/dashboards/actions/) works, with all its options, including `confirmation`. You can also set them up in the visual editor.

When an action needs an entity and doesn't set one, like `more-info` or `toggle`, it uses the series' entity in `header_actions`.

The card has actions of its own for `header_actions`, which act on the series in the chart:

* `toggle-series` hides the series, or shows it again, like a click on its name in the legend.
* `isolate-series` shows only that series and hides all the others. A second tap on the same series, while it's the only one shown, shows every series again. A tap on another series shows only that one instead.
* `show-series` always shows the series, however often you tap.
* `hide-series` always hides the series, however often you tap.

Without `header_actions`, with the [`modern` layout](layouts.md), a tap on a series in the header does `toggle-series` and a hold opens its more-info dialog. With the other layouts, and on a [funnel](../charts/category.md#polar-area-and-funnel), whose stages can't be hidden, a tap opens the more-info dialog. A [statistic without an entity](statistics.md#statistics-without-an-entity) has no more-info dialog. Setting `header_actions` replaces these defaults: with the `modern` layout, to only add a hold action, set `tap_action: { action: toggle-series }` again.

The header shows the hidden series dimmed. Buttons of other cards can run them too, see [below](#hide-or-show-series-from-another-card).

```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.indoor_temperature
    header_actions:
      tap_action:
        action: toggle-series
```

A series drawn again over its previous periods (with [`compare`](series.md#comparing-with-previous-periods), or when the [energy date picker](energy-date.md) compares) takes them along: `toggle-series`, `show-series` and `hide-series` hide or show them with it, `isolate-series` keeps them with it, and hovering it keeps them highlighted.

```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.indoor_temperature
    header_actions:
      tap_action:
        action: isolate-series
  - entity: sensor.outdoor_temperature
    header_actions:
      tap_action:
        action: isolate-series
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

## Hide or show series from another card

A button of any other card can hide or show series in the charts, with Home Assistant's `fire-dom-event` action and an `apexcharts_card` part:

```yaml
type: button
name: Indoor
tap_action:
  action: fire-dom-event
  apexcharts_card:
    action: isolate-series
    chart_id: climate
    series:
      - entity: sensor.indoor_temperature
      - entity: sensor.indoor_humidity
```

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `action` | string | | `toggle-series`, `isolate-series`, `show-series` or `hide-series`, see below |
| `chart_id` | string | | The charts with that [`chart_id`](main.md). Without it, every chart on the page |
| `series` | object or list | | The series: each one picked with its [`id`](series.md), with `entity` (and `attribute`), or with `index`, the position in the card's `series` list (`0` is the first; series with `show.in_chart: false` count too, and compared periods follow their series). `entity` picks every series of that entity, `id` picks one, which keeps working when you reorder the series. Not needed by `show-series`, which then shows every series |

A chart acts on the series it has and leaves out the others, so one button can drive series spread over several charts. The charts end up the same, whatever each one showed before:

* `toggle-series` hides all the series picked when one of them is shown in any of the charts, and shows them all otherwise.
* `isolate-series` shows only the series picked in every chart. When every chart already does, it shows every series again.
* `show-series` and `hide-series` always show or always hide them.

On a [category chart](../charts/category.md#header-and-legend), a series with `entities` is picked by its `id` or `index`, an entry by its `entity`. On a bar chart or a radar, picking an entry hides or shows its whole series. A series whose `data_generator` [names the slots](../charts/category.md#slots-from-a-data_generator) is picked by its `id` or `index` too. A button can't hide a funnel's stages, the tiles of a treemap's series of a single value, the rows of a heatmap, nor the slices of a polar area that come from a [`cycle`](../charts/cycle.md) or that a `data_generator` names: tap those slices in the header.

A mistake in the `apexcharts_card` part (an unknown action, a series picked with both `id` and `entity`, ...) is logged in the browser console, and the button does nothing.

The charts remember what is hidden until the page is reloaded. To keep it, or to show it on the button, use a helper instead: this `hidden_by_default` hides the series while the helper is off, see [JavaScript code](../advanced/javascript.md).

```yaml
series:
  - entity: sensor.indoor_temperature
    show:
      hidden_by_default: "[[[ return states['input_boolean.show_indoor'].state === 'off' ]]]"
```

See [the example](../examples/features.md#hide-or-show-series-from-buttons).
