# `color_threshold` Options

`color_threshold` colors a series by its values: a list of thresholds, each with a `value` and a `color`. A line or an area blends from the color of one threshold to the next; a column takes the color of the threshold below its value. The cells of a [heatmap](../charts/heatmap.md#colors) blend like a line. For a hard break instead of a blend, give two thresholds the same `value`, see [Hard color breaks](../examples/features.md#hard-color-breaks).

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| :white_check_mark: `value` | number or string | | Where the color starts. See below for the values it accepts |
| `color` | string | the color of the series | A Home Assistant color name like `light-blue`, or any CSS color. See [Colors](series.md#colors) |
| `opacity` | number | `1` for `line`, `0.7` for `area` and `rangeArea` | From `0` to `1`. Only for `line`, `area` and `rangeArea` |


When a series of the card has a `color_threshold`:

* the tooltip might show the wrong series color in some cases (series with data points not aligned mostly)
* the card sets the chart's fill itself: `apex_config.fill` options don't apply

It works with:

* `chart_type`: `radialBar`, `line`, `scatter`, `pie`, `donut`, `bar` for its columns only, and [`heatmap`](../charts/heatmap.md#colors): the other [category charts](../charts/category.md) refuse it
* `series`'s `type`: `column`, `area`, `line`, `rangeArea`

Some notes:

* For `series`'s `type: column`, the full bar will be of the color defined. A gradient is not possible
* For `series`'s `type: area`:
    * Only the filled area will be displayed with the gradient. It is not possible to do so for the line.
    * It works better with `stroke_width: 1` or `stroke_width: 0`
* In a `bar` chart, the percentages and `min`/`max` are of the values in the series' slots: those of its [entries](../charts/category.md#series-with-entities), those its `data_generator` [names](../charts/category.md#slots-from-a-data_generator), or those of its [`cycle`](../charts/cycle.md). In a heatmap, they are of all the values of the chart
* For `chart_type: radialBar`, the values are compared with the state of the entity, not with the percentage that its `min` and `max` give
* If using `invert: true`, the values in `color_threshold` should stay the same as with `invert: false`.

`value` can be:

* a number: `value: 25`
* a percentage, `value: 80%`: 0% is the lowest value of the series over the graph span, 100% its highest (after `transform` and `group_by`). Useful for prices that change every day: green for the cheapest hours, red for the most expensive ones, whatever the prices are today. Below 0% and above 100% are allowed.
* an entity id, `value: sensor.average_price`: the state of the entity, followed live. Use `[[[ ]]]` code to read an attribute.
* [`[[[ ]]]` code](../advanced/javascript.md): it runs every time the chart is drawn, and the number it returns is the threshold, e.g. `value: '[[[ return 20 * 1.8 + 32; ]]]'`. It gets two values:
    * `min`: the lowest value of this series over the graph span, the same value as `0%`
    * `max`: the highest value of this series over the graph span, the same value as `100%`

    Both are `undefined` while the series has no data. The code can also read the state of any entity with `hass`, and the chart is drawn again when one of the entities it reads changes.

    ```yaml
    color_threshold:
      # halfway between the lowest and the highest value of the series (the same as 50%)
      - value: '[[[ return (min + max) / 2; ]]]'
        color: orange
      # 10% above the value of another entity (min and max are not needed)
      - value: '[[[ return Number(hass.states["sensor.price_30d_average"].state) * 1.1; ]]]'
        color: red
      # an attribute of an entity
      - value: '[[[ return hass.states["sensor.nordpool"].attributes.average; ]]]'
        color: yellow
    ```

A threshold whose value can't be found (no data yet, an entity that isn't a number, code that throws or gives no number) is left out until it has a value again.

![color_threshold](../images/color_threshold.png)

See the [feature examples](../examples/features.md#colors-by-value) for a gradient and for hard breaks between colors.
