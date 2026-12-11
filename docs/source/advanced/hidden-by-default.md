# `hidden_by_default` feature

It only works if all the series have a unique name.

This option is useful if you want to hide a series from the chart by default when it's loaded as if you had clicked on the legend to disable this series.

This is how to use it:
```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.temperature
    show:
      hidden_by_default: true
  - entity: sensor.temperature_office
```
