# Timeline chart

With `chart_type: timeline`, each series is a row, and each state is a bar that lasts until the next change. The state names are the ones Home Assistant shows (`Open`/`Closed` for a door, `Heating` for a thermostat's `hvac_action`...). Hover a bar to see when the state started and ended, and for how long.

![Timeline](../images/timeline.png)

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
| `color` | string | The color of the state's bars, and of the state in the header with `colorize_states`. A Home Assistant color name like `light-green`, or any CSS color, including theme variables like `var(--state-active-color)`. See [Colors](../config/series.md#colors) |
| `label` | string | The text shown for the state, instead of Home Assistant's |

A `value` in `state_map` is for line, area and column series, see [On, off and other states](../config/series.md#on-off-and-other-states): a timeline doesn't use it.

Unquoted `on`, `off`, `yes` and `no` keys work too: Home Assistant's YAML reads them as `true` and `false`, which the card matches to `on`/`yes` and `off`/`no`.

`unavailable` and `unknown` use the same colors as Home Assistant's history graph (`--history-unavailable-color`, which is transparent by default, and `--history-unknown-color`), so they follow your theme. Their bars still show a tooltip. To see them, give them a color in `state_map`:

```yaml
    state_map:
      unavailable:
        color: grey
```

## Schedules and future states

A [`data_generator`](../advanced/data-generator.md) gives a row its states instead of the entity's history, for example from a schedule in an attribute. They can be in the future.

![Timeline with a data_generator](../images/timeline_generator.png)

```yaml
type: custom:apexcharts-card
chart_type: timeline
graph_span: 24h
span:
  start: day
now:
  show: true
header:
  show: true
  show_states: true
  colorize_states: true
all_series_config:
  show:
    datalabels: true
    # The state in effect now, not the last one of the day
    in_header: before_now
series:
  # tariffs: [{ start: '2026-12-16T00:00:00', name: 'cheap' }, ...]
  - entity: sensor.electricity_tariff
    name: Tariff
    extend_to: end
    data_generator: |
      return entity.attributes.tariffs.map((tariff) => [new Date(tariff.start), tariff.name]);
    state_map:
      cheap:
        color: '#2ecc71'
        label: Cheap
      expensive:
        color: '#e74c3c'
        label: Expensive
  # runs: [{ start: '2026-12-16T06:00:00', end: '2026-12-16T08:00:00' }, ...]
  - entity: sensor.irrigation_lawn
    name: Lawn
    data_generator: |
      return entity.attributes.runs.flatMap((run) => [
        [new Date(run.start), 'watering'],
        [new Date(run.end), null],
      ]);
    state_map:
      watering:
        color: '#3498db'
        label: Watering
  # Flower beds: the same as Lawn, with its own entity
```

* Return `[timestamp, state]` points. Each state lasts until the next point, and `null` leaves a gap: end a run with a `null` point.
* A last state that starts in the future has no end, so it isn't drawn. Add a `null` point where it ends, or set `extend_to: end` to draw it until the end of the chart.
* Without a `label` in `state_map`, a state is written the way Home Assistant writes the states of the entity.

## Other things to know

* The header shows the last state of each series. Choose another one with [`in_header`](../config/series.md#series-show-options): `before_now` for the state in effect now, `after_now` for the next one, or `raw` for the entity's own state.
* With `show: { datalabels: true }` on a series, its state is written on each bar that is wide enough, in black or white depending on the bar's color. To get the same choice as in Home Assistant's history graph, set [`ha_label_contrast: true`](../config/main.md) on the card.
* A last state in the past lasts until now, not until the end of the chart: with `span: end: day`, the rest of the day stays empty. Use `extend_to: end` to change that, or `extend_to: false` to stop at the last change.
* `transform` can return any value (it becomes the state's text) or `null` to hide that period.
* Outside a sections view, the chart is as tall as its rows (36px each, plus the time axis): change it with `apex_config: { chart: { height: 300 } }`. In a sections view, it fills its cell: change it with `grid_options.rows`. Change the bar thickness with `apex_config: { plotOptions: { bar: { barHeight: '50%' } } }`.
* `group_by` (other than `raw`), `statistics`, `color_threshold`, `invert`, `series.type`, `stacked`, `yaxis`, `compare`, `show.header_stats`, `show.chart_stats` and the brush are not available with `timeline`.
