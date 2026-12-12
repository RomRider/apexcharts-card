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

Some options in ApexCharts can take a javascript function as an argument. Write JavaScript code between `[[[` and `]]]`, like in [button-card](https://github.com/custom-cards/button-card#javascript-templates): what the code returns with `return` becomes the value of the option, so a function option gets a function.

:warning: There is no safeguard around this code, so use it at your own risk.

Here is an example:

```yaml
apex_config:
  yaxis:
    labels:
      formatter: |
        [[[
          return (value) => "42";
        ]]]
```

The code can use `hass` to read the state of any entity, like in `transform`. In a function, `hass` always holds the current states, each time ApexCharts calls the function.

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
                const daylight = parseFloat(hass.states['sensor.daylight'].state);
                const hours = percentage / 100 * daylight;
                return `${Math.floor(hours)}h${Math.round((hours % 1) * 60)}m`;
              };
            ]]]
```

- The card follows the entities your functions read with `hass.states['...']`: when one of them changes, it draws the chart again, so that the text shows its new state.
- In `apex_config`, the code runs once, when the card loads, and Home Assistant may not have passed the states to the card yet: there, `hass.states` is `undefined`. Use `hass` inside the function it returns.
- The card's own options that take code (`yaxis` `min`/`max`, `color_threshold`, `now`, `modern_tooltip`, `range_selector`) call it each time with their arguments, named in their page: there, the code is the body of that function, eg. `max: "[[[ return Math.min(value, 200); ]]]"`.

### `EVAL:` (deprecated)

`EVAL:` followed by a JavaScript expression still works everywhere `[[[ ]]]` does, but is deprecated: the card says so in the browser's console. `EVAL:function (value) { ... }` becomes `[[[ ... ]]]` in the card's own options, and `[[[ return function (value) { ... }; ]]]` in `apex_config`.
