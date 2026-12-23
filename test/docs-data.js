// Live states and statistics for the "Docs screenshots" views (test/views/docs*.yaml).
// Run test/docs-data.py first. Then, with the Playwright MCP logged in to the devcontainer HA:
//   browser_run_code_unsafe with filename: test/docs-data.js
// The states it creates are not real entities: they are gone when Home Assistant restarts.
async (page) => {
  if (!page.url().startsWith('http://localhost:8123/')) {
    await page.goto('http://localhost:8123/lovelace-worktree/docs');
    await page.waitForTimeout(4000);
  }
  return await page.evaluate(async () => {
    const hass = document.querySelector('home-assistant').hass;
    const setState = (entity, state, attributes) =>
      hass.callApi('POST', `states/${entity}`, { state: String(state), attributes });

    // The current state of the entities test/docs-data.py wrote a history for: their last state
    const backfilled = [
      'sensor.living_room_temperature',
      'sensor.bedroom_temperature',
      'sensor.office_temperature',
      'climate.living_room',
      'binary_sensor.front_door',
      'binary_sensor.living_room_window',
      'sensor.washing_machine',
    ];
    const history = await hass.callWS({
      type: 'history/history_during_period',
      start_time: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      entity_ids: backfilled,
      minimal_response: false,
      no_attributes: false,
    });
    for (const entity of backfilled) {
      const states = history[entity] || [];
      if (!states.length) throw new Error(`No history for ${entity}: run test/docs-data.py first`);
      // Full states carry attributes; minimal ones carry only s
      const last = [...states].reverse().find((s) => s.a) || states.at(-1);
      await setState(entity, last.s, last.a || {});
    }

    // Electricity prices, Nord Pool style: raw_today and raw_tomorrow, hourly
    const day = (offset) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() + offset);
      return d;
    };
    const prices = (offset) =>
      Array.from({ length: 24 }, (_, h) => {
        const start = new Date(day(offset).getTime() + h * 3600 * 1000);
        const morning = Math.exp(-((h - 8) ** 2) / 3);
        const evening = Math.exp(-((h - 18.5) ** 2) / 4);
        const solar = Math.exp(-((h - 13) ** 2) / 6);
        const noise = Math.sin(h * 12.9898 + offset * 78.233) * 0.015;
        const value = 0.11 + 0.13 * morning + 0.19 * evening - 0.06 * solar + noise + offset * 0.02;
        return { start: start.toISOString(), end: new Date(start.getTime() + 3600 * 1000).toISOString(), value: +value.toFixed(3) };
      });
    const today = prices(0);
    await setState('sensor.nordpool', today[new Date().getHours()].value, {
      unit_of_measurement: 'EUR/kWh',
      device_class: 'monetary',
      friendly_name: 'Electricity price',
      raw_today: today,
      raw_tomorrow: prices(1),
      tomorrow_valid: true,
    });
    await setState('input_number.cheap_hours', '4.0', { min: 1, max: 12, step: 1, mode: 'slider', friendly_name: 'Cheap hours' });

    // The daily forecast of a weather entity, which only its action gives
    const forecast = Array.from({ length: 7 }, (_, i) => {
      const high = 7 + 4 * Math.sin(i / 1.3) + (i % 3) * 0.8;
      return {
        datetime: day(i).toISOString(),
        temperature: +high.toFixed(1),
        templow: +(high - 5 - (i % 2) * 1.5).toFixed(1),
        precipitation: +[0, 2.4, 6.1, 0.8, 0, 0, 3.2][i].toFixed(1),
        condition: ['sunny', 'rainy', 'pouring', 'cloudy', 'partlycloudy', 'sunny', 'rainy'][i],
      };
    });
    await setState('weather.home', forecast[0].condition, { friendly_name: 'Home', temperature: forecast[0].temperature, supported_features: 1 });
    // Home Assistant has no such entity: its answer is made here, for this page only
    const { callWS } = hass;
    hass.callWS = (msg) =>
      msg.service === 'get_forecasts' && msg.target.entity_id === 'weather.home'
        ? Promise.resolve({ response: { 'weather.home': { forecast } } })
        : callWS(msg);

    // Hourly statistics of an energy sensor, `used(t)` kWh in the hour that starts at t, and its current state
    const hour = 3600 * 1000;
    // Up to the last complete hour
    const end = Math.floor(Date.now() / hour) * hour;
    const importEnergy = async (entity, name, days, used) => {
      let sum = 0;
      const stats = [];
      for (let t = end - days * 24 * hour; t < end; t += hour) {
        sum += used(t);
        stats.push({ start: new Date(t).toISOString(), state: +sum.toFixed(3), sum: +sum.toFixed(3) });
      }
      await hass.callWS({
        type: 'recorder/import_statistics',
        metadata: {
          has_mean: false,
          mean_type: 0,
          has_sum: true,
          name: null,
          source: 'recorder',
          statistic_id: entity,
          unit_of_measurement: 'kWh',
          unit_class: 'energy',
        },
        stats,
      });
      // No state_class: Home Assistant would compile its own statistics from this fake state
      await setState(entity, sum.toFixed(1), { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: name });
      return stats.length;
    };
    // A number from 0 to 1 that changes from day to day, the same each time
    const dayNoise = (t, seed = 0) => Math.abs(Math.sin((Math.floor(t / (24 * hour)) + seed) * 12.9898));

    // Energy: a year and a bit of hourly statistics for sensor.energy_consumption
    let statistics = await importEnergy('sensor.energy_consumption', 'Energy consumption', 400, (t) => {
      const d = new Date(t);
      const h = d.getHours();
      const daily = h < 6 ? 0.25 : h < 9 ? 0.9 : h < 17 ? 0.45 : h < 22 ? 1.3 : 0.5;
      const season = 1.25 + 0.45 * Math.cos(((d.getMonth() + 0.5) / 12) * 2 * Math.PI);
      return daily * season * (0.75 + 0.5 * dayNoise(t)) * (0.85 + 0.3 * Math.abs(Math.sin((t / hour) * 78.233)));
    });

    // Category charts (docs/source/charts/category.md): the energy of devices and of the solar panels, two months
    const at = (t) => new Date(t).getHours();
    const devices = {
      'sensor.heat_pump_energy': ['Heat pump', (t) => (at(t) < 6 ? 0.7 : at(t) < 22 ? 1.1 : 0.8) * (0.8 + 0.4 * dayNoise(t, 1))],
      'sensor.water_heater_energy': ['Water heater', (t) => ([6, 7, 19, 20].includes(at(t)) ? 1.2 * (0.8 + 0.4 * dayNoise(t, 2)) : 0.05)],
      'sensor.car_charger_energy': ['Car charger', (t) => (at(t) < 5 && dayNoise(t, 3) > 0.4 ? 2.3 : 0)],
      'sensor.oven_energy': ['Oven', (t) => (at(t) === 18 && dayNoise(t, 4) > 0.3 ? 1.1 : 0)],
      'sensor.dishwasher_energy': ['Dishwasher', (t) => (at(t) === 21 && dayNoise(t, 5) > 0.5 ? 0.9 : 0)],
      'sensor.fridge_energy': ['Fridge', () => 0.04],
      'sensor.washing_machine_energy': ['Washing machine', (t) => (at(t) === 10 && dayNoise(t, 6) > 0.55 ? 0.7 : 0)],
      'sensor.dryer_energy': ['Dryer', (t) => (at(t) === 12 && dayNoise(t, 7) > 0.7 ? 1.5 : 0)],
      'sensor.lights_energy': ['Lights', (t) => (at(t) >= 17 && at(t) < 23 ? 0.12 : at(t) === 7 ? 0.08 : 0)],
    };
    // December sun: from 9 to 16, a share of it used at home, a share of that stored in the battery
    const solar = (t) => Math.max(0, Math.sin(((at(t) - 8.5) / 8) * Math.PI)) * 0.9 * (0.4 + 0.6 * dayNoise(t, 8));
    Object.assign(devices, {
      'sensor.solar_production': ['Solar production', solar],
      'sensor.solar_self_consumption': ['Solar self-consumption', (t) => solar(t) * 0.72],
      'sensor.battery_charge_energy': ['Battery charge', (t) => solar(t) * 0.31],
    });
    for (const [entity, [name, used]] of Object.entries(devices)) statistics += await importEnergy(entity, name, 70, used);

    // Live states of the category charts' examples
    for (const [room, value] of [['kitchen', 20.6], ['bathroom', 19.4]]) {
      await setState(`sensor.${room}_temperature`, value, {
        state_class: 'measurement', unit_of_measurement: '°C', device_class: 'temperature',
        friendly_name: `${room[0].toUpperCase() + room.slice(1)} temperature`,
      });
    }
    for (const [room, target] of [['bedroom', 18], ['bathroom', 22], ['office', 20.5]]) {
      await setState(`climate.${room}`, 'heat', {
        hvac_modes: ['off', 'heat'], min_temp: 7, max_temp: 35, target_temp_step: 0.5, temperature: target,
        current_temperature: Number(hass.states[`sensor.${room}_temperature`]?.state), hvac_action: 'idle',
        friendly_name: room[0].toUpperCase() + room.slice(1), supported_features: 385,
      });
    }
    const batteries = {
      front_door_lock: ['Front door lock', 64], smoke_detector: ['Smoke detector', 88], living_room_remote: ['Remote', 12],
      garden_sensor: ['Garden sensor', 35], hallway_motion: ['Hallway motion', 92], bedroom_window: ['Bedroom window', 18],
      water_leak: ['Water leak sensor', 76],
    };
    for (const [id, [name, level]] of Object.entries(batteries)) {
      await setState(`sensor.${id}_battery`, level, {
        state_class: 'measurement', unit_of_measurement: '%', device_class: 'battery', friendly_name: `${name} battery`,
      });
    }
    const air = {
      living_room: { co2: 820, pm25: 9, voc: 180, humidity: 47 },
      bedroom: { co2: 1150, pm25: 4, voc: 90, humidity: 58 },
    };
    const units = { co2: ['ppm', 'carbon_dioxide'], pm25: ['µg/m³', 'pm25'], voc: ['ppb', 'volatile_organic_compounds_parts'], humidity: ['%', 'humidity'] };
    for (const [room, values] of Object.entries(air)) {
      for (const [kind, value] of Object.entries(values)) {
        await setState(`sensor.${room}_${kind}`, value, {
          state_class: 'measurement', unit_of_measurement: units[kind][0], device_class: units[kind][1], friendly_name: `${room} ${kind}`,
        });
      }
    }
    // history_stats sensors: how long each device was on today
    const runTimes = { heating: ['Heating', 6.4], tv: ['TV', 2.1], computer: ['Computer', 4.8], dehumidifier: ['Dehumidifier', 3.2], washing_machine: ['Washing machine', 1.6] };
    for (const [id, [name, hours]] of Object.entries(runTimes)) {
      await setState(`sensor.${id}_on_today`, hours, { state_class: 'measurement', unit_of_measurement: 'h', friendly_name: `${name} on today` });
    }
    return { states: backfilled.length + 5, statistics };
  });
}
