# `transform` Option

With transform, you can modify raw data coming from Home-Assistant's history using a javascript function.

It runs on the history and the statistics of the entity, not on the points of a [`data_generator`](data-generator.md): transform those in the generator itself.

Some of the things you can do:

* Transform any state into a number, which the card shows as a number, or with its name if `state_map` has one. To see the state itself ("On", "Off", "Heating"...), don't use a transform: `on` and `off` don't need one, and neither do states with a `value` in `state_map`, see [On, off and other states](../config/series.md#on-off-and-other-states)
* Apply a different scale to your data (eg: divide by 1024 to convert bits into Kbits)
* Do anything that javascript allows with the value

Your javascript code will receive:

* `x`: a state or a value of the attribute if you defined one (it can be a `string`, `null` or a `number` depending on the entity type you've assigned)
* `hass`: the full `hass` object (`hass.states['other.entity']` to get the state object of another entity for eg.)
* `entity`: the full state object of the entity from the history entry currently being transformed
* `variables`: the card's [`variables`](javascript.md#variables)

With [`statistics`](../config/statistics.md), the transform runs on each statistic: `x` is its value (`mean`, `max`..., and the `min` and `max` of a range area or a candlestick) and `entity` is the statistic row (`start`, `end`, `mean`, `min`, `max`, `sum`, `state`, `change`). Where the card shows hourly statistics instead of purged history, `entity.attributes` is empty.

And should return a `number`, a `float` or `null`. With `chart_type: timeline`, it can return any value: it becomes the state's text (see [timeline](../charts/timeline.md)).

Some examples:

* Scale a sensor:

    ```yaml
    type: custom:apexcharts-card
    series:
      - entity: sensor.bandwidth
        transform: "return x / 1024;"
    ```

* Read an attribute through `entity`:

    ```yaml
    type: custom:apexcharts-card
    series:
      - entity: climate.living_room
        transform: "return entity.attributes.current_temperature;"
    ```
