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

The card can't be made smaller than what it shows around the chart needs, so the chart keeps some height: 2 rows for a chart alone, 3 with a title or a line of states, 4 with Home Assistant's title (`standard_format`) and the states, 5 with a `range_selector` too. A table of states adds rows with the series, and a brush asks for at least 6 rows. A card set smaller in `grid_options.rows` gets that minimum.

![sections](../images/sections.png)
