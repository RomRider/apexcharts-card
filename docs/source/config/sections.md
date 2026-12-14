# Sections Views

In a Home Assistant sections view, the card aligns with the grid of the section: it takes the full width and 6 rows, and the chart fills that height. Since v2.5.0, this is automatic. Before, it needed `section_mode: true`.
You can also define the `grid_options` manually as with any other card and it will change the size of the card in the dashboard.
With `section_mode: false`, the card keeps the height of its content instead, as before v2.5.0.
`grid_options.rows: auto` does the same: the card is as high as its content, so set the chart's height with `apex_config.chart.height`.

```yaml
type: custom:apexcharts-card
grid_options:
  rows: 4 # default is 6
  columns: 6 # default is 12
```

![sections](../images/sections.png)
