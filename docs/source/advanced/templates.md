# Configuration Templates

## General

- Define your config template in the main Lovelace configuration and then use it in your cards. This will avoid a lot of repetitions! It's basically YAML anchors, but without using YAML anchors and is very useful if you split your config into multiple files 😄
- You can overload any parameter with a new one
- Arrays will be merged by matching the index (see [Lists in templates](#lists-in-templates))
- You can also inherit another template from within a template.
- You can inherit multiple templates at once by making it an array. In this case, the templates will be merged with the current configuration in the order they are defined. This happens recursively.

    ```yaml
    type: custom:apexcharts-card
    config_templates:
      - template1
      - template2
    # or
    type: custom:apexcharts-card
    config_templates: template1
    ```

The card templates will be applied in the order they are defined: `template2` will be merged with `template1` and then the local config will be merged with the result.

Templates can hold [JavaScript code](javascript.md) (`[[[ ]]]`): give each card its own values with [`variables`](javascript.md#variables).

Make sure which type of Lovelace dashboard you are using before changing the main Lovelace configuration:

* **`managed`** changes are managed by Lovelace UI - add the template configuration to the configuration in the raw editor
    * open your dashboard and click the pencil at the top right (`Edit dashboard`)
    * open the three-dot menu and click `Raw configuration editor`
* **`yaml`** - add template configuration to your dashboard file (`ui-lovelace.yaml` for eg.)

**Note:** Templates have to be defined in all dashboards, they are not shared.

To give you an idea of where to put those (in your dashboard file/RAW editor):
```yaml
apexcharts_card_templates:
  default:
    color_list: ['red', 'green', 'blue']

  bandwidth_chart:
    graph_span: 24h
    config_templates: default
    header:
      show: true
      show_states: true
      colorize_states: true
    all_series_config:
      stroke_width: 2
      opacity: 0.3
      type: area

views:
  - title: Main
    panel: true
    cards:
      [...]
```

And then where you define your card, you can consume those templates, and/or overload it:

```yaml
- type: custom:apexcharts-card
  config_templates: bandwidth_chart
  header:
    title: WAN Bandwidth
  series:
    - entity: sensor.wan_download
    - entity: sensor.wan_upload
      invert: true
```

In the end, this would produce the same result but it's shorter and you can reuse that template elsewhere:
```yaml
- type: custom:apexcharts-card
  graph_span: 24h
  header:
    title: WAN Bandwidth
    show: true
    show_states: true
    colorize_states: true
  all_series_config:
    stroke_width: 2
    opacity: 0.3
    type: area
  color_list: ['red', 'green', 'blue']
  series:
    - entity: sensor.wan_download
    - entity: sensor.wan_upload
      invert: true
```

## Lists in templates

A card can't remove entries from a list of its template: lists are merged entry by entry. With `color_list: [red, green, blue]` in the template and `color_list: [orange]` in the card, the card gets `[orange, green, blue]`.

The same goes for `series`: a template with 3 series and a card with 2 gives 3 series, and the card's first series gets the options of the template's first series. Keep `series` out of templates and use [`all_series_config`](#all_series_config-options) instead, or give the template and the cards the same number of series.

## `all_series_config` options

This will allow you to apply some settings to all the series avoiding repetition. It's just syntactic sugar and doesn't add more features.

Eg:
```yaml
- type: custom:apexcharts-card
  graph_span: 24h
  all_series_config:
    stroke_width: 2
    type: area
    transform: return x / 1024;
    unit: Mb/s
  series:
    - entity: sensor.wan_download
    - entity: sensor.wan_upload
      invert: true
```

Generates the same result as repeating the configuration in each series:
```yaml
- type: custom:apexcharts-card
  graph_span: 24h
  series:
    - entity: sensor.wan_download
      stroke_width: 2
      type: area
      transform: return x / 1024;
      unit: Mb/s
    - entity: sensor.wan_upload
      invert: true
      stroke_width: 2
      type: area
      transform: return x / 1024;
      unit: Mb/s
```
