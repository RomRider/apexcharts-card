# `brush` feature

`brush` will allow you to display a small chart on the bottom of the card to select a time frame to display on the main chart.

![brush_image](../images/brush.png)

Things to know:

* You might have some glitches if you are using colums in either the top or the bottom of the chart. There's nothing I can do about it.
* All the features from a normal series can be applied to the brush series.
* You can configure the bottom chart the way you want with another specific `apex_config` also
* It might be compute-heavy and slow with a lot of history data points
* It is not recommended to show too much data on the bottom chart for the sake of visibility

Here is how to use it (this represents the chart above):
```yaml
type: custom:apexcharts-card
graph_span: 2h # This will represent the span of the brush
brush:
  # selection_span: optional
  # defines the default selected span in the brush
  # Defaults to 1/4 of the `graph_span`
  selection_span: 10m
  # apex_config: optional
  apex_config:
    # Any ApexCharts settings you want to apply to the brush
    # Same as the standard apex_config
series:
  - entity: sensor.random0_100
    color: blue
    type: area
    stroke_width: 1
    color_threshold:
      - value: 0
        color: red
      - value: 50
        color: yellow
      - value: 100
        color: green
  - entity: sensor.random0_100
    color: blue
    stroke_width: 1
    float_precision: 0
    show:
      # in_brush: set it to true and the series will show up in the brush
      in_brush: true
      # add this also if you want your series to only show up in the brush
      in_chart: false
```
