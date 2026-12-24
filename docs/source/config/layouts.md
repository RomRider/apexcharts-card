# Layouts

A layout changes the look of the chart. You can still change anything with `apex_config`.

* `modern` (the default): the look of Home Assistant's own charts. Thin lines, areas that fade out towards zero, rounded columns, faint horizontal grid lines and axes without borders or ticks, and no legend: the header names the series (a [polar area or a funnel](../charts/category.md#header-and-tooltip) shows its legend for slices the header can't list, those of a `cycle` or a `data_generator`). To get the legend back, at the top, set `apex_config: {legend: {show: true}}`. When the header shows the state of every series of the chart (or its name, on a [bar chart or a radar](../charts/category.md#header-and-tooltip) and an [xy chart](../charts/xy.md)), the header is the legend: each name gets a dot of the series' color (`show_dots: false` in the [`header`](header.md) hides the dots), and a tap on a series hides or shows it in the chart (see [`toggle-series`](actions.md)), and hovering it fades the other series (see [`highlight_on_hover`](series.md#series-show-options)). A series' own `stroke_width` and `opacity` still apply: with `opacity`, an area fades out from it. An area is strongest at its value furthest from zero and as strong at the same distance on both sides, so one below zero fades upwards. To draw an area flat instead, without leaving the modern layout, set `fade: false` on the series.

    ![modern](../images/modern.png)

    ![An area that fades towards zero on both sides](../images/area_fade_zero.png)

    ```yaml
    series:
      - entity: binary_sensor.dark_outside
        type: area
        fade: false
        opacity: 0.2
    ```

    ![A flat area in the modern layout](../images/area_fade.png)

* `classic`: the look of the card before 3.0.0, with ApexCharts' own styles and the legend at the bottom. `layout: default` gives it too.

* `minimal`: the classic look without the grid and the axes, with the legend at the top. With the [`yaxis`](yaxis.md) option, set `show: false` on the axes to keep them hidden.

    ![minimal](../images/minimal.png)

For code junkies, you'll find the default options I use in [`src/layouts/apex-layouts.ts`](https://github.com/RomRider/apexcharts-card/blob/master/src/layouts/apex-layouts.ts), and the options of each layout in [`modern.ts`](https://github.com/RomRider/apexcharts-card/blob/master/src/layouts/modern.ts) and [`minimal.ts`](https://github.com/RomRider/apexcharts-card/blob/master/src/layouts/minimal.ts)
