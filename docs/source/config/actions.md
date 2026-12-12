# `*_action` options

Since v2.5.0, the card hands its actions to Home Assistant, which performs them the same way as for its own cards: any of [Home Assistant's actions](https://www.home-assistant.io/dashboards/actions/) works, with all its options, including `confirmation`. You can also set them up in the visual editor.

When an action needs an entity and doesn't set one, like `more-info` or `toggle`, it uses the series' entity in `header_actions`.

The card has actions of its own for `header_actions`: `toggle-series` hides the series in the chart, or shows it again, like a click on its name in the legend. The header then shows the hidden series dimmed. With the [`modern` layout](layouts.md), it is what a tap on a series in the header does by default, and a hold opens its more-info dialog.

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

`isolate-series` shows only that series in the chart and hides all the others. A second tap on the same series, while it's the only one shown, shows every series again. A tap on another series shows only that one instead.

A series drawn again over its previous periods (with [`compare`](series.md#comparing-with-previous-periods), or when the [energy date picker](energy-date.md) compares) takes them along: `toggle-series` hides or shows them with it, `isolate-series` keeps them with it, and hovering it keeps them highlighted.

```yaml
type: custom:apexcharts-card
header:
  show: true
  show_states: true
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
