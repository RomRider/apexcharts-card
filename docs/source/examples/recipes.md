# Recipes

Complete cards for common uses, to copy and adapt. Change the entities to yours.

## Electricity prices of the day

The hourly prices of today and tomorrow, colored from the cheapest to the most expensive hours of the day (`0%` is the cheapest price shown, `100%` the most expensive), with the average price and a marker at the current time. The buttons switch between today and tomorrow.

The prices come from the `raw_today` and `raw_tomorrow` attributes of the [Nord Pool custom integration](https://github.com/custom-components/nordpool). Other price integrations store them under other names: adapt the `data_generator` to them.

![Electricity prices](../images/examples/prices.png)

<!-- example: prices -->
```yaml
type: custom:apexcharts-card
graph_span: 1d
span:
  start: day
header:
  title: Electricity price
  icon: mdi:flash
now:
  show: true
  label: Now
series:
  - entity: sensor.nordpool
    name: Price
    type: column
    float_precision: 3
    # Columns from hh:00 to hh+1:00
    time_delta: +30min
    show:
      # The price of the current hour, from the state of the entity
      in_header: raw
      chart_stats: [avg]
    data_generator: |
      return [...entity.attributes.raw_today, ...entity.attributes.raw_tomorrow]
        .map((price) => [new Date(price.start).getTime(), price.value]);
    color_threshold:
      - value: 0%
        color: '#43a047'
      - value: 40%
        color: '#fb8c00'
      - value: 75%
        color: '#e53935'
range_selector:
  presets:
    - today
    - name: tomorrow
      label: Tomorrow
      config:
        span:
          start: day
          offset: +1d
```

## The cheapest hours

The same prices, with the N cheapest hours of the day in green. N is the state of an `input_number`, so you can change it from the dashboard. Each point returned as `{x, y, fillColor}` gets its own color. `update_interval` redraws the chart within a minute when you change the `input_number`.

![Cheapest hours](../images/examples/cheapest-hours.png)

<!-- example: cheapest-hours -->
```yaml
type: custom:apexcharts-card
graph_span: 1d
span:
  start: day
update_interval: 1min
header:
  title: Cheapest hours
series:
  - entity: sensor.nordpool
    name: Price
    type: column
    color: '#90a4ae'
    float_precision: 3
    time_delta: +30min
    show:
      in_header: raw
    data_generator: |
      const count = Number(hass.states['input_number.cheap_hours'].state);
      const prices = entity.attributes.raw_today;
      const cheapest = [...prices].sort((a, b) => a.value - b.value).slice(0, count);
      return prices.map((price) => ({
        x: new Date(price.start).getTime(),
        y: price.value,
        fillColor: cheapest.includes(price) ? '#43a047' : '#90a4ae',
      }));
```

## Weather forecast

The low and high temperatures of the next 7 days as a band, with the rain on a second axis. `z_index` draws the rain in front of the band.

Weather entities don't keep their forecast in their attributes any more: a template sensor stores it, every hour. Add it to your `configuration.yaml`, and change `weather.home` to your weather entity:

<!-- example: forecast-template -->
```yaml
template:
  - trigger:
      - trigger: time_pattern
        hours: /1
      - trigger: homeassistant
        event: start
    action:
      - action: weather.get_forecasts
        target:
          entity_id: weather.home
        data:
          type: daily
        response_variable: daily
    sensor:
      - name: Weather forecast daily
        unique_id: weather_forecast_daily
        state: "{{ daily['weather.home'].forecast[0].condition }}"
        attributes:
          forecast: "{{ daily['weather.home'].forecast }}"
```

Then the card:

![Weather forecast](../images/examples/forecast.png)

<!-- example: forecast -->
```yaml
type: custom:apexcharts-card
graph_span: 7d
span:
  start: day
header:
  title: Next 7 days
  show_states: false
yaxis:
  - id: temperature
    decimals: 0
    apex_config:
      forceNiceScale: true
  - id: rain
    opposite: true
    min: 0
    max: ~12
    decimals: 0
    apex_config:
      tickAmount: 4
apex_config:
  plotOptions:
    bar:
      # Thinner columns: ApexCharts leaves a column's width empty at each end of the chart
      columnWidth: 50%
series:
  - entity: sensor.weather_forecast_daily
    name: Temperature
    type: rangeArea
    unit: °C
    yaxis_id: temperature
    color: '#fb8c00'
    opacity: 0.35
    curve: monotoneCubic
    stroke_width: 2
    show:
      legend_value: false
    # Each day at noon, and the first and last days stretched to the edges of the chart
    data_generator: |
      const days = entity.attributes.forecast.map((day) => [
        new Date(day.datetime).getTime() + 12 * 3600 * 1000,
        [day.templow, day.temperature],
      ]);
      return [[start.getTime(), days[0][1]], ...days, [end.getTime(), days.at(-1)[1]]];
  - entity: sensor.weather_forecast_daily
    name: Rain
    type: column
    unit: mm
    yaxis_id: rain
    color: '#1e88e5'
    opacity: 0.8
    # In front of the band, drawn over columns by default
    z_index: 1
    # Each day in the middle of its column
    time_delta: +12h
    data_generator: |
      return entity.attributes.forecast.map((day) => [
        new Date(day.datetime).getTime(),
        day.precipitation,
      ]);
```

## Heating

The temperature of a room against its thermostat's target, with when the heater ran below. Both come from the attributes of the `climate` entity. A `vertical-stack` keeps the two charts aligned: give them the same `graph_span`.

![Heating](../images/examples/heating.png)

<!-- example: heating -->
```yaml
type: vertical-stack
cards:
  - type: custom:apexcharts-card
    graph_span: 24h
    header:
      title: Living room
    series:
      - entity: climate.living_room
        attribute: current_temperature
        name: Temperature
        unit: °C
        curve: monotoneCubic
      - entity: climate.living_room
        attribute: temperature
        name: Target
        unit: °C
        curve: stepline
        stroke_dash: 4
  - type: custom:apexcharts-card
    chart_type: timeline
    graph_span: 24h
    header:
      show: false
    series:
      - entity: climate.living_room
        attribute: hvac_action
        name: Heater
        state_map:
          heating:
            color: '#fb8c00'
            label: Heating
          idle:
            color: '#cfd8dc'
            label: Idle
```

## Energy consumption

The energy used per hour, day or month, from Home Assistant's long-term statistics: any energy sensor of the Energy dashboard has them. The buttons switch between today, this week, this month and this year, and the bars follow: hourly for a day, daily for a week or a month, monthly for a year. The arrows go back in time, and `header_stats: [sum]` shows the total of the period shown.

![Energy](../images/examples/energy.png)

<!-- example: energy -->
```yaml
type: custom:apexcharts-card
header:
  title: Energy
  icon: mdi:lightning-bolt
series:
  - entity: sensor.energy_consumption
    name: Consumption
    type: column
    float_precision: 1
    statistics:
      type: change
      period: hour
    show:
      # The total of the period shown, under the last value
      header_stats: [sum]
range_selector:
  default: this_week
  navigation: true
  presets:
    - today
    - this_week
    - this_month
    - this_year
```
