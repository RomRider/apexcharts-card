# `yaxis` Options. Multi-Y axis

:warning: If this option is used, you can't define `yaxis` in the main `apex_config` option as it will be overridden.

You can have as many y-axis as there are series defined in your configuration or less.

| Name | Type | Default | Description |
| ---- | :--: | :-----: | ----------- |
|`id` | string | | **Required** with several y-axes, then each series of the chart needs a [`yaxis_id`](series.md) naming one of them. The identification name of the y-axis used to map it to a series. Needs to be unique. |
| `show` | boolean | `true` | Whether to show or not the axis on the chart |
| `opposite` | boolean | `false` | If `true`, the axis will be shown on the right side of the chart |
| `min` | `auto`, number or string | `auto` | If undefined or `auto`, the `min` of the y-axis will be automatically calculated based on the min value of all the visible series associated with this axis (a series hidden in the chart, from the header, the legend or `hidden_by_default`, doesn't count). See [below](#minmax-format) for other formats. |
| `max` | `auto`, number or string | `auto` | If undefined or `auto`, the `max` of the y-axis will be automatically calculated based on the max value of all the visible series associated with this axis (a series hidden in the chart, from the header, the legend or `hidden_by_default`, doesn't count). See [below](#minmax-format) for other formats. |
| `decimals` | number | auto | Number of decimals to show on this y-axis. By default one (none when the values are whole numbers), more when the labels need them: `0.05`, `0.10`, `0.15`... or labels that would otherwise be the same. The labels use the number format of your Home Assistant profile (decimal comma, grouping) |
| `apex_config` | object | | Any configuration from https://apexcharts.com/docs/options/yaxis/, except `min`, `max`, `show` and `opposite`. With `forceNiceScale: true`, the automatic `min` and `max` are rounded out to nice values (for example `18.3`/`24.7` becomes `18`/`26`), after `~`, `\| \|` and functions are applied. A fixed `min` or `max`, or one set by an entity, stays as it is. With several y-axes, they all get the same number of ticks as the first one, so the grid lines match every axis. |
| `align_to` | number | | Aligns the yaxis extremas to the closest multiple of `align_to`. Only valid if `min` or `max` are not fixed values. It rounds the data's min/max before `~`, `\| \|` and code are applied. |

## Min/Max Format

`min` and `max` support multiple types of format:

* not set or `auto` (this is the default): if it is set to `auto`, the min or max will be automatically calculated
* any number: if a number is set, the min or max will be fixed on the y-axis
* `~90`: if the format is `~` followed by a number, the min or max will be defined as a soft bounds
    * `min: ~90` and the min of the data in the series is `120`: the y-axis min value will be `90`
    * `min: ~90` and the min of the data in the series is `60`: the y-axis min value will be `60`
* `'|+20|'` or `'|-20|'`: This will add/remove the value between `| |` from the min/max
    * `min: '|-20|'`: The min of the data in the series is `32`, then the y-axis min will be `12` (= `32 - 20`)
    * `max: '|+10|'`: The max of the data in the series is `32`, then the y-axis max will be `42` (= `32 + 10`)
* an entity id, like `input_number.chart_max`: the state of the entity, which must be a number. The y-axis follows it when it changes. While the state isn't a number (for example `unavailable`), the automatic value is used.
* `~` and `| |` also take an entity id, with or without a sign, in place of the number: the state of the entity is used the same way.
    * `max: ~input_number.chart_max`: at least up to the state of `input_number.chart_max`, further if the data goes further
    * `min: '|-input_number.margin|'`: the min of the data, minus the state of `input_number.margin`
* After `~` and between `| |`, anything else than a number or an entity id is an error, a unit too (`~5%`, `~5kWh`).
* `[[[ ... ]]]`: [`[[[ ]]]` code](../advanced/javascript.md) which gets the automatic min or max as `value` and returns the min or max to use. It can read the state of any entity with `hass`, and the card updates the y-axis when an entity it reads changes. If the code returns something that isn't a number, the automatic value is used.
    * `max: '[[[ return Math.min(value, 200); ]]]'`: automatic, but never above `200`
    * `min: '[[[ return Math.min(value, 0); ]]]'`: always shows `0`, even when all the values are above it
    * `max: "[[[ return hass.states['input_boolean.zoom'].state === 'on' ? value : 100; ]]]"`: automatic, or `100` depending on another entity

## Examples

* Simple example with one y-axis:

    ```yaml
    type: custom:apexcharts-card
    header:
      show: true
      title: Max Soft Bounds + Min Fixed Bound
    graph_span: 20min
    series:
      - entity: sensor.random0_100
    yaxis: # only 1 y-axis, no need for id or yaxis_id
      - min: 0
        # If the sensor doesn't go above 50, the max of the axis will be 50
        # else the max will be the maximum value of the sensor
        max: ~50
        decimals: 0
        apex_config:
          tickAmount: 4
    ```

* In this example, we have 2 sensors:
    * `sensor.random0_100`: goes from `0` to `100`
    * `sensor.random_0_1000`: goes from `0` to `1000`

    The `min` and `max` of both y-axis are auto-calculated based on the spread of the data associated with each axis.

    ![multi_y_axis](../images/multi_y_axis.png)

    ```yaml
    type: custom:apexcharts-card
    graph_span: 20min
    yaxis:
      - id: first # identification name of the first y-axis
        decimals: 0
        apex_config:
          tickAmount: 4
      - id: second # identification name of the second y-axis
        opposite: true # Make it show on the right side
        decimals: 0
        apex_config:
          tickAmount: 4
    all_series_config:
      stroke_width: 2
    series:
      - entity: sensor.random0_100
        yaxis_id: first # This series will be associated with the 'id: first' axis.
      - entity: sensor.random_0_1000
        yaxis_id: second # This series will be associated with the 'id: second' axis.
      - entity: sensor.random0_100
        yaxis_id: first # This series will be associated with the 'id: first' axis.
        transform: 'return Number(x) + 30;' # We make it go from 30 to 130
      - entity: sensor.random0_100
        yaxis_id: first # This series will be associated with the 'id: first' axis.
        transform: 'return Number(x) - 30;' # We make it go from -30 to 70
    ```
