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

## JavaScript code: `[[[ ]]]`

Some options in ApexCharts take a javascript function. Write JavaScript code between `[[[` and `]]]`: what it returns becomes the value of the option, so return a function. It can read `hass`, `states` and `user`, see [JavaScript code](javascript.md).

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

- The card follows the entities your functions read with `states['...']`: when one of them changes, it draws the chart again, so that the text shows its new state.
- The code runs once, when the card loads, and Home Assistant may not have passed the states to the card yet: read `states` inside the function it returns.
- `EVAL:` followed by a JavaScript expression still works, but is deprecated: see [From `EVAL:` to `[[[ ]]]`](eval-migration.md).
