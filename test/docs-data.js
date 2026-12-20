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

    // Energy: a year and a bit of hourly statistics for sensor.energy_consumption
    const hour = 3600 * 1000;
    // Up to the last complete hour
    const end = Math.floor(Date.now() / hour) * hour;
    const start = end - 400 * 24 * hour;
    let sum = 0;
    let state = 0;
    const stats = [];
    for (let t = start; t < end; t += hour) {
      const d = new Date(t);
      const h = d.getHours();
      const daily = h < 6 ? 0.25 : h < 9 ? 0.9 : h < 17 ? 0.45 : h < 22 ? 1.3 : 0.5;
      const season = 1.25 + 0.45 * Math.cos(((d.getMonth() + 0.5) / 12) * 2 * Math.PI);
      const dayNoise = 0.75 + 0.5 * Math.abs(Math.sin(Math.floor(t / (24 * hour)) * 12.9898));
      const used = daily * season * dayNoise * (0.85 + 0.3 * Math.abs(Math.sin(t / hour * 78.233)));
      sum += used;
      state += used;
      stats.push({ start: new Date(t).toISOString(), state: +state.toFixed(3), sum: +sum.toFixed(3) });
    }
    await hass.callWS({
      type: 'recorder/import_statistics',
      metadata: {
        has_mean: false,
        mean_type: 0,
        has_sum: true,
        name: null,
        source: 'recorder',
        statistic_id: 'sensor.energy_consumption',
        unit_of_measurement: 'kWh',
        unit_class: 'energy',
      },
      stats,
    });
    // No state_class: Home Assistant would compile its own statistics from this fake state
    await setState('sensor.energy_consumption', state.toFixed(1), {
      unit_of_measurement: 'kWh',
      device_class: 'energy',
      friendly_name: 'Energy consumption',
    });
    return { states: backfilled.length + 5, statistics: stats.length };
  });
}
