# `sync` Options

Cards in the same `sync` group work together:

* hovering one card shows the same time on the others: their crosshair, highlighted points and tooltip
* picking a [`range_selector`](range-selector.md) preset or moving with its arrows does the same on the others
* zooming, panning or resetting the zoom of one chart does the same on the others

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `group` | string | | NEXT_VERSION | Any name. Every card with the same `group` on the page is synchronized |
| `tooltip` | boolean | `true` | NEXT_VERSION | `false`: the other cards show only the crosshair and the highlighted points, without their tooltip |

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

The cards are matched by time, not by position: they can have different widths, y-axes, chart types or spans. A card whose chart doesn't show the hovered time shows nothing.

Things to know:

* A `range_selector` preset is only picked on the cards that have a preset with the same `name`.
* Zooming needs `chart.zoom.enabled: true` in [`apex_config`](../advanced/apex-config.md). Cards with a [brush](brush.md) don't share their zoom.
* Your own `chart.events.zoomed`, `scrolled` or `beforeResetZoom` in `apex_config` replace the card's, and that card's zoom isn't shared any more.
