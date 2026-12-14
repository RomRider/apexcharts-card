# `transform` Option

With transform, you can modify raw data coming from Home-Assistant's history using a javascript function.

Some of the things you can do:

* Transform any state into a number (for eg. for binary_sensors)
* Apply a different scale to your data (eg: divide by 1024 to convert bits into Kbits)
* Do anything that javascript allows with the value

Your javascript code will receive:

* `x`: a state or a value of the attribute if you defined one (it can be a `string`, `null` or a `number` depending on the entity type you've assigned)
* `hass`: the full `hass` object (`hass.states['other.entity']` to get the state object of another entity for eg.)
* `entity`: the full state object of the entity from the history entry currently being transformed
* `variables`: the card's [`variables`](javascript.md#variables)

And should return a `number`, a `float` or `null`. With `chart_type: timeline`, it can return any value: it becomes the state's text (see [timeline](../charts/timeline.md)).

Some examples:

* Convert `binary_sensor` to numbers (`1` is `on`, `0` is `off`)

    ```yaml
    type: custom:apexcharts-card
    update_delay: 3s
    update_interval: 1min
    series:
      - entity: binary_sensor.heating
        transform: "return x === 'on' ? 1 : 0;"
    ```

* Scale a sensor:

    ```yaml
    type: custom:apexcharts-card
    update_delay: 3s
    update_interval: 1min
    series:
      - entity: sensor.bandwidth
        transform: "return x / 1024;"
    ```
