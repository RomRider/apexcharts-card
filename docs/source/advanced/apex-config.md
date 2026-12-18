# Apex Charts Options Example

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

A key with nothing under it (`null` in YAML) is left out: it doesn't replace the card's or ApexCharts' value.

Other options take an `apex_config` of their own, written the same way:

* [`brush`](../config/brush.md): for the brush chart only
* [`yaxis`](../config/yaxis.md): for each y-axis
* the `config` of a [`range_selector` preset](../config/range-selector.md): an `apex_config` there applies while the preset is picked

With [`compare`](../config/series.md#with-apex_config), options with one value per series also apply to the compared periods.

## JavaScript code: `[[[ ]]]`

Some options in ApexCharts take a javascript function. Write JavaScript code between `[[[` and `]]]`: what it returns becomes the value of the option, so return a function. It can read `hass`, `states`, `user`, `variables` and the card as `this`, see [JavaScript code](javascript.md).

:warning: There is no safeguard around this code, so use it at your own risk.

For example, to show a percentage of the day length as a duration in a `radialBar`:

```yaml
apex_config:
  plotOptions:
    radialBar:
      dataLabels:
        value:
          formatter: |
            [[[
              return (percentage) => {
                const daylight = parseFloat(states['sensor.daylight'].state);
                const hours = percentage / 100 * daylight;
                return `${Math.floor(hours)}h${Math.round((hours % 1) * 60)}m`;
              };
            ]]]
```

- An entity read when the code runs: when it changes, the code runs again and the chart is drawn anew with its new result.
- An entity read inside the function you return (like `sensor.daylight` here): when it changes, the chart is only drawn again, and the function reads its new state.
- `EVAL:` followed by a JavaScript expression still works, but is deprecated: see [From `EVAL:` to `[[[ ]]]`](../v3/migration.md#from-eval-to).
