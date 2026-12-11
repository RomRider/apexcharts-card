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

Some options in ApexCharts can take a javascript function as an argument. To make this possible, you'll have to prefix your function with `EVAL:`.

:warning: While using this `EVAL:` feature, there is no safeguard so use at your own risk.

Here is an example:

```yaml
apex_config:
  yaxis:
    labels:
      formatter: |
        EVAL:function(value) {
          return "42";
        }
```

The code after `EVAL:` can use `hass` to read the state of any entity, like in `transform`. In a function, `hass` always holds the current states, each time ApexCharts calls the function.

For example, to show a percentage of the day length as a duration in a `radialBar`:

```yaml
apex_config:
  plotOptions:
    radialBar:
      dataLabels:
        value:
          formatter: |
            EVAL:function(percentage) {
              const daylight = parseFloat(hass.states['sensor.daylight'].state);
              const hours = percentage / 100 * daylight;
              return `${Math.floor(hours)}h${Math.round((hours % 1) * 60)}m`;
            }
```

- The card follows the entities your functions read with `hass.states['...']`: when one of them changes, it draws the chart again, so that the text shows its new state.
- `EVAL:` code that isn't a function runs once, when the card loads, and Home Assistant may not have passed the states to the card yet: there, `hass.states` is `undefined`. Use `hass` inside a function.
