# `color_threshold` Options

`color_threshold` colors a series by its values: a list of thresholds, each with a `value` and a `color`. A line or an area blends from the color of one threshold to the next; a column takes the color of the threshold below its value. For a hard break instead of a blend, give two thresholds the same `value`, see [Hard color breaks](../examples/features.md#hard-color-breaks).

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
| `value` | number or string | | Where the color starts. See below for the values it accepts |
| `color` | string | the color of the series | Any CSS color: `blue`, `'#0000ff'`, `rgb(0, 0, 255)` or `var(--color-variable)` |
| `opacity` | number | `1` for `line`, `0.7` for `area` | From `0` to `1`. Only for `line` and `area` |


When a series of the card has a `color_threshold`:

* the tooltip might show the wrong series color in some cases (series with data points not aligned mostly)
* the card sets the chart's fill itself: `apex_config.fill` options don't apply

It works with:

* `chart_type`: `radialBar`, `line`, `pie`, `donut`
* `series`'s `type`: `column`, `area`, `line`

Some notes:

* For `series`'s `type: column`, the full bar will be of the color defined. A gradient is not possible
* For `series`'s `type: area`:
    * Only the filled area will be displayed with the gradient. It is not possible to do so for the line.
    * It works better with `stroke_width: 1` or `stroke_width: 0`
* If using `invert: true`, the values in `color_threshold` should stay the same as with `invert: false`.

`value` can be:

* a number: `value: 25`
* a percentage, `value: 80%`: 0% is the lowest value of the series over the graph span, 100% its highest (after `transform` and `group_by`). Useful for prices that change every day: green for the cheapest hours, red for the most expensive ones, whatever the prices are today. Below 0% and above 100% are allowed.
* an entity id, `value: sensor.average_price`: the state of the entity, followed live. Use an `EVAL:` function to read an attribute.
* `EVAL:` followed by JavaScript code, as in [`apex_config`](../advanced/apex-config.md):
    * code that gives a number: that number, e.g. `value: 'EVAL:20 * 1.8 + 32'`
    * code that gives a function: the function is called every time the chart is drawn, and the number it returns is the threshold. It gets two arguments:
        * `min`: the lowest value of this series over the graph span, the same value as `0%`
        * `max`: the highest value of this series over the graph span, the same value as `100%`

        Both are `undefined` while the series has no data. The function can also read the state of any entity with `hass`, and the chart is drawn again when one of the entities it reads changes.

    ```yaml
    color_threshold:
      # halfway between the lowest and the highest value of the series (the same as 50%)
      - value: 'EVAL:function (min, max) { return (min + max) / 2; }'
        color: orange
      # 10% above the value of another entity (min and max are not needed)
      - value: 'EVAL:function () { return Number(hass.states["sensor.price_30d_average"].state) * 1.1; }'
        color: red
      # an attribute of an entity
      - value: 'EVAL:function () { return hass.states["sensor.nordpool"].attributes.average; }'
        color: yellow
    ```

A threshold whose value can't be found (no data yet, an entity that isn't a number, a function that throws or gives no number) is left out until it has a value again.

![color_threshold](../images/color_threshold.png)

See the [feature examples](../examples/features.md#colors-by-value) for a gradient and for hard breaks between colors.
