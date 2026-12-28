## [3.3.0-dev.6](https://github.com/RomRider/apexcharts-card/compare/v3.3.0-dev.5...v3.3.0-dev.6) (2026-12-28)

### Bug Fixes

* **brush:** a moved selection stays where the user left it on every refresh ([#1428](https://github.com/RomRider/apexcharts-card/pull/1428)) ([7d951cd](https://github.com/RomRider/apexcharts-card/commit/7d951cd2c540180d528fb5b9f73e7283e2d28b6f))
* **extremas:** the labels of the min and max no longer go missing at random ([#1429](https://github.com/RomRider/apexcharts-card/pull/1429)) ([5a3610b](https://github.com/RomRider/apexcharts-card/commit/5a3610b010ef7ae3f1b31cdd9fa09deb9d0d90a5)), closes [#1427](https://github.com/RomRider/apexcharts-card/issues/1427)

## [3.3.0-dev.5](https://github.com/RomRider/apexcharts-card/compare/v3.3.0-dev.4...v3.3.0-dev.5) (2026-12-26)

### Features

* **compare:** `compare_styles` sets the color, opacity and line of the compared periods ([#1425](https://github.com/RomRider/apexcharts-card/pull/1425)) ([4fb6e5a](https://github.com/RomRider/apexcharts-card/commit/4fb6e5ac66bfe0d90b1da49d38b96a35ec674364)), closes [#1422](https://github.com/RomRider/apexcharts-card/issues/1422)
* **header:** `show_dots` and `highlight_on_hover` work with every layout, and the dots always show with `modern` ([#1424](https://github.com/RomRider/apexcharts-card/pull/1424)) ([cd5ec9c](https://github.com/RomRider/apexcharts-card/commit/cd5ec9c3595bcac758b6772974f99478311a6434)), closes [#1423](https://github.com/RomRider/apexcharts-card/issues/1423)

## [3.3.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v3.3.0-dev.3...v3.3.0-dev.4) (2026-12-25)

### Features

* **charts:** `cycle` shows a usual day, week, month or year ([#1418](https://github.com/RomRider/apexcharts-card/pull/1418)) ([bd4b982](https://github.com/RomRider/apexcharts-card/commit/bd4b9829aa2a655614def82cebebe3187f9d1811))

  The series option `cycle` shows a usual day, week, month or year on a bar, radar or polar area chart: the average power at each hour of the day over the last 30 days, the energy of each day of the week, or today's solar power over a usual day. See [A usual day, week or year](https://romrider.github.io/apexcharts-card/stable/charts/cycle/).

  ![Solar power: today over a usual day](https://github.com/RomRider/apexcharts-card/blob/9c3014dac00170f1e0bdbc39a99df6ea18a58412/docs/source/images/cycle-solar.png?raw=true)

* **charts:** a data_generator can name the slots of a bar, radar, polar area, funnel or treemap chart ([#1417](https://github.com/RomRider/apexcharts-card/pull/1417)) ([e0e3371](https://github.com/RomRider/apexcharts-card/commit/e0e337141ce36c25648f540a5a20239d1447da77))

  A `data_generator` can name the slots of a bar, radar, polar area, funnel or treemap chart: a series whose code returns `[name, value]` pairs gets a slot for each pair. For example a slot per to-do list with its number of items from `todo.get_items`, a slot per day of a forecast, or a slot per key of an attribute. See [Slots from a data_generator](https://romrider.github.io/apexcharts-card/stable/charts/category/#slots-from-a-data_generator).

  ![Items to do and done on each to-do list](https://github.com/RomRider/apexcharts-card/blob/7b12a043c32a3daac99682a09e97179d0ff4b16b/docs/source/images/category-todo.png?raw=true)

* **charts:** bar, radar, polar area, funnel and treemap charts ([#1416](https://github.com/RomRider/apexcharts-card/pull/1416)) ([65958ca](https://github.com/RomRider/apexcharts-card/commit/65958caf2dab09590fb59b85236c8b8995847172)), closes [#598](https://github.com/RomRider/apexcharts-card/issues/598) [#232](https://github.com/RomRider/apexcharts-card/issues/232) [#934](https://github.com/RomRider/apexcharts-card/issues/934) [#995](https://github.com/RomRider/apexcharts-card/issues/995)

  Bar, radar, polar area, funnel and treemap charts put rooms, devices or sensors side by side instead of over time. A series' `entities` gives each of them its slot, with its current state or a value over the period: the max of the day, the energy of the week from statistics, next to the week before with `compare`. See [Bar, radar and more](https://romrider.github.io/apexcharts-card/stable/charts/category/).

  ![Bar, radar, polar area, funnel and treemap charts](https://github.com/RomRider/apexcharts-card/blob/5aa53273500e379648aa0089ec1d9ea49ac3eb92/docs/source/images/charts_type_category.png?raw=true)

  ![Energy per device, last week and the week before](https://github.com/RomRider/apexcharts-card/blob/4962680a3d19c44c9199f1f871f4dd0b26901800/docs/source/images/examples/category-energy.png?raw=true)

* **charts:** heatmap charts ([#1419](https://github.com/RomRider/apexcharts-card/pull/1419)) ([e98b051](https://github.com/RomRider/apexcharts-card/commit/e98b051f6f65e18b3520ecba1724f69394980941)), closes [#415](https://github.com/RomRider/apexcharts-card/issues/415)

  New chart type `heatmap`: a table of cells colored by their value. It shows at a glance the hours of the week when the house uses the most power, the energy of each day of the year, or the temperature of each room day by day. See [Heatmap](https://romrider.github.io/apexcharts-card/stable/charts/heatmap/).

  ![Power by hour and day of the week](https://github.com/RomRider/apexcharts-card/blob/25005c06c1aec3c87d7625f1149d62b40a04f2ec/docs/source/images/heatmap-week.png?raw=true)

* **charts:** the header is the legend of polar areas and funnels too ([#1421](https://github.com/RomRider/apexcharts-card/pull/1421)) ([43f92ce](https://github.com/RomRider/apexcharts-card/commit/43f92cef9015352a364cba05d6b03c6db7afa9e4))
* **charts:** xy charts, a sensor against another ([#1420](https://github.com/RomRider/apexcharts-card/pull/1420)) ([db093fb](https://github.com/RomRider/apexcharts-card/commit/db093fbce045aec000c03a71e1366d8b2e845c14)), closes [#1414](https://github.com/RomRider/apexcharts-card/issues/1414) [#995](https://github.com/RomRider/apexcharts-card/issues/995) [#869](https://github.com/RomRider/apexcharts-card/issues/869)

  New chart type `xy`: a sensor against another instead of over time. It shows how the energy of the heating follows the outdoor temperature, whether this winter uses less than the last one at the same temperatures, or the way of the sun across the sky. `trend: true` draws the line through the points. A `data_generator` can also return its own `[x, y]` points, eg. from an attribute. See [A sensor against another](https://romrider.github.io/apexcharts-card/stable/charts/xy/).

  ![Energy of the heat pump by outdoor temperature](https://github.com/RomRider/apexcharts-card/blob/ab9b3f531e29a9399e4a5c99b44c972112309c05/docs/source/images/xy-heating.png?raw=true)

## [3.3.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v3.3.0-dev.2...v3.3.0-dev.3) (2026-12-21)

### Bug Fixes

* **statistics:** data labels no longer show values from outside the chart ([#1413](https://github.com/RomRider/apexcharts-card/pull/1413)) ([8851141](https://github.com/RomRider/apexcharts-card/commit/88511415d74fe1487d87dadedd2080ed7f877765)), closes [#1412](https://github.com/RomRider/apexcharts-card/issues/1412)

## [3.3.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v3.3.0-dev.1...v3.3.0-dev.2) (2026-12-21)

### Features

* **labels:** `ha_label_contrast` writes labels in black or white like Home Assistant's history graph ([#1410](https://github.com/RomRider/apexcharts-card/pull/1410)) ([de57da8](https://github.com/RomRider/apexcharts-card/commit/de57da8ed37d36edd8d9e20ca1f8a714588b14bf)), closes [#1408](https://github.com/RomRider/apexcharts-card/issues/1408)

### Bug Fixes

* **compare:** previous periods fade with any colour, theme colours included ([#1411](https://github.com/RomRider/apexcharts-card/pull/1411)) ([4c1a419](https://github.com/RomRider/apexcharts-card/commit/4c1a419670ae6e68a109a433387ee4f9b22b1c62))

## [3.3.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v3.2.0...v3.3.0-dev.1) (2026-12-20)

### Features

* **data_generator:** `data_action` charts weather forecasts, calendars... without a template sensor ([#1405](https://github.com/RomRider/apexcharts-card/pull/1405)) ([ac75c04](https://github.com/RomRider/apexcharts-card/commit/ac75c04e41f0b1d5390804ac406075a9df20a3cf))

  Chart a weather forecast or a calendar without a template sensor: `data_action` performs a Home Assistant action, like `weather.get_forecasts`, and your `data_generator` reads its answer as `response`. See [Data from a Home Assistant action](https://romrider.github.io/apexcharts-card/stable/advanced/data-generator/#data-from-a-home-assistant-action).

* **series:** numbers show as numbers instead of On/Off, and `state_map` can name them ([#1407](https://github.com/RomRider/apexcharts-card/pull/1407)) ([841f141](https://github.com/RomRider/apexcharts-card/commit/841f141645147f3266924fe20b961699291ce430))

  A `state_map` gives names to numbers: a sensor that reports `0`, `1` and `2` can show "Idle", "Heating" and
  "Boost" in the header, the tooltip and on the y-axis. A number without a name shows as a number, also from a
  `transform` or a `data_generator` on an entity that is on or off: remove a `transform` like
  `x === 'on' ? 1 : 0` to see "On" and "Off".

* **timeline:** rows from a `data_generator`, with future states, and `in_header` picks the state shown ([#1404](https://github.com/RomRider/apexcharts-card/pull/1404)) ([0ab0dc5](https://github.com/RomRider/apexcharts-card/commit/0ab0dc5ed6b9cb2232ab76eb856f3018407693db)), closes [#137](https://github.com/RomRider/apexcharts-card/issues/137)

  A timeline row can now show a schedule: return `[timestamp, state]` points from a `data_generator`, with `null` where a run ends. `in_header: before_now` shows the state in effect now in the header.

## [3.2.0](https://github.com/RomRider/apexcharts-card/compare/v3.1.0...v3.2.0) (2026-12-19)

### Features

* **series:** a rangeArea band can follow other series, or reach the top or bottom of the chart ([#1390](https://github.com/RomRider/apexcharts-card/pull/1390)) ([0076f41](https://github.com/RomRider/apexcharts-card/commit/0076f416b8b9fb5a84323ebc85fd0af4641886dc))

  A rangeArea band can follow the line of another series, or go up to the top or down
  to the bottom of the chart: for example the heating drawn up to the room temperature
  while it runs, or the gap between the room and its setpoint.

  ![A heating band drawn between a room and its setpoint](https://github.com/RomRider/apexcharts-card/blob/7af538bfa092ab0208cc77c0c54d7188398072e4/docs/source/images/range_area_series.png?raw=true)

* **series:** on/off and other states without a transform ([#1387](https://github.com/RomRider/apexcharts-card/pull/1387)) ([46bd811](https://github.com/RomRider/apexcharts-card/commit/46bd8117a2ec6dfeb7f80c0cbdff52c1cb0dd778)), closes [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386)

  A binary_sensor, an input_boolean or any series of on/off states draws without a transform, and shows "On" and
  "Off" in the header, the tooltip and on its y-axis. `state_map` draws other states and names them.

  ![A boiler drawn from its on/off states](https://github.com/RomRider/apexcharts-card/blob/3fc876edf4f8b4aedd55a02270532129eaf344ac/docs/source/images/states.png?raw=true)


### Bug Fixes

* chart_type: line works like leaving it out ([#1379](https://github.com/RomRider/apexcharts-card/pull/1379)) ([27b6933](https://github.com/RomRider/apexcharts-card/commit/27b69339fd5aa63f0b58d120a5317a9f1eccf430)), closes [#1378](https://github.com/RomRider/apexcharts-card/issues/1378)
* charts load at once when apex_config code fails before the data is there ([#1384](https://github.com/RomRider/apexcharts-card/pull/1384)) ([e4e231a](https://github.com/RomRider/apexcharts-card/commit/e4e231ad168c2f41b8b3987523037917b6389c4f)), closes [#1381](https://github.com/RomRider/apexcharts-card/issues/1381)
* **group_by:** a series whose entity becomes unavailable stops there, also at the end of the chart ([#1397](https://github.com/RomRider/apexcharts-card/pull/1397)) ([c75e99a](https://github.com/RomRider/apexcharts-card/commit/c75e99a0f955fef79dd8c49f2487eb9ce6231932)), closes [#1395](https://github.com/RomRider/apexcharts-card/issues/1395)
* **range-area:** steps of a stepline band between two entities ([#1396](https://github.com/RomRider/apexcharts-card/pull/1396)) ([151c1f7](https://github.com/RomRider/apexcharts-card/commit/151c1f702c1c0cbe6233c87c9134b045197f21b5))
* **sections:** a chart with a height in pixels is as high as its content ([#1400](https://github.com/RomRider/apexcharts-card/pull/1400)) ([f33597d](https://github.com/RomRider/apexcharts-card/commit/f33597d43cd093f6bfec6e19c4a019fff3491c7f)), closes [#1383](https://github.com/RomRider/apexcharts-card/issues/1383)
* **sections:** the card keeps the rows set in grid_options ([#1385](https://github.com/RomRider/apexcharts-card/pull/1385)) ([50acc8c](https://github.com/RomRider/apexcharts-card/commit/50acc8c687b5836fc11ac23c63f3e7bd97c49ea6)), closes [#1383](https://github.com/RomRider/apexcharts-card/issues/1383)
* **yaxis:** stacked lines and areas are two stacks ([#1382](https://github.com/RomRider/apexcharts-card/pull/1382)) ([86faec8](https://github.com/RomRider/apexcharts-card/commit/86faec86bfb5525887805f0e782b39c9ee5d2c73)), closes [#1377](https://github.com/RomRider/apexcharts-card/issues/1377)
* **yaxis:** stacked lines and areas no longer leave empty room on the y-axis ([#1380](https://github.com/RomRider/apexcharts-card/pull/1380)) ([da68286](https://github.com/RomRider/apexcharts-card/commit/da68286ca6e1b77027eca26241939250da1aed4d)), closes [#1377](https://github.com/RomRider/apexcharts-card/issues/1377)
* **yaxis:** y-axis labels follow the number format of the Home Assistant profile ([#1401](https://github.com/RomRider/apexcharts-card/pull/1401)) ([330695b](https://github.com/RomRider/apexcharts-card/commit/330695b7ace474a223e8b51bc53dc9c2321db96b)), closes [#1398](https://github.com/RomRider/apexcharts-card/issues/1398)

### Documentation

* fix errors and fill gaps across the documentation ([#1393](https://github.com/RomRider/apexcharts-card/pull/1393)) ([e5b225b](https://github.com/RomRider/apexcharts-card/commit/e5b225b00f00c87c2680373b50e1014750d5629c))
* fix the installation guide link in the README ([bc683db](https://github.com/RomRider/apexcharts-card/commit/bc683db6828382f0333b6d5440889a204a597638))
* install from the Home Assistant Marketplace instead of HACS ([3ce89e5](https://github.com/RomRider/apexcharts-card/commit/3ce89e527d23270ae6de8bcbd1a1d00b68c63a68))
* **range-area:** rename the page and document the full range option ([#1392](https://github.com/RomRider/apexcharts-card/pull/1392)) ([061173e](https://github.com/RomRider/apexcharts-card/commit/061173e22c2be929e5e039e7eafd05f4bcb62ca3))

## [3.2.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v3.2.0-dev.3...v3.2.0-dev.4) (2026-12-19)

### Bug Fixes

* **sections:** a chart with a height in pixels is as high as its content ([#1400](https://github.com/RomRider/apexcharts-card/pull/1400)) ([f33597d](https://github.com/RomRider/apexcharts-card/commit/f33597d43cd093f6bfec6e19c4a019fff3491c7f)), closes [#1383](https://github.com/RomRider/apexcharts-card/issues/1383)
* **yaxis:** y-axis labels follow the number format of the Home Assistant profile ([#1401](https://github.com/RomRider/apexcharts-card/pull/1401)) ([330695b](https://github.com/RomRider/apexcharts-card/commit/330695b7ace474a223e8b51bc53dc9c2321db96b)), closes [#1398](https://github.com/RomRider/apexcharts-card/issues/1398)

## [3.2.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v3.2.0-dev.2...v3.2.0-dev.3) (2026-12-18)

### Bug Fixes

* **group_by:** a series whose entity becomes unavailable stops there, also at the end of the chart ([#1397](https://github.com/RomRider/apexcharts-card/pull/1397)) ([c75e99a](https://github.com/RomRider/apexcharts-card/commit/c75e99a0f955fef79dd8c49f2487eb9ce6231932)), closes [#1395](https://github.com/RomRider/apexcharts-card/issues/1395)
* **range-area:** steps of a stepline band between two entities ([#1396](https://github.com/RomRider/apexcharts-card/pull/1396)) ([151c1f7](https://github.com/RomRider/apexcharts-card/commit/151c1f702c1c0cbe6233c87c9134b045197f21b5))

### Documentation

* fix errors and fill gaps across the documentation ([#1393](https://github.com/RomRider/apexcharts-card/pull/1393)) ([e5b225b](https://github.com/RomRider/apexcharts-card/commit/e5b225b00f00c87c2680373b50e1014750d5629c))
* **range-area:** rename the page and document the full range option ([#1392](https://github.com/RomRider/apexcharts-card/pull/1392)) ([061173e](https://github.com/RomRider/apexcharts-card/commit/061173e22c2be929e5e039e7eafd05f4bcb62ca3))

## [3.2.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v3.2.0-dev.1...v3.2.0-dev.2) (2026-12-17)

### Features

* **series:** a rangeArea band can follow other series, or reach the top or bottom of the chart ([#1390](https://github.com/RomRider/apexcharts-card/pull/1390)) ([0076f41](https://github.com/RomRider/apexcharts-card/commit/0076f416b8b9fb5a84323ebc85fd0af4641886dc))

  A rangeArea band can follow the line of another series, or go up to the top or down
  to the bottom of the chart: for example the heating drawn up to the room temperature
  while it runs, or the gap between the room and its setpoint.

  ![A heating band drawn between a room and its setpoint](https://github.com/RomRider/apexcharts-card/blob/7af538bfa092ab0208cc77c0c54d7188398072e4/docs/source/images/range_area_series.png?raw=true)

## [3.2.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v3.1.1-dev.2...v3.2.0-dev.1) (2026-12-17)

### Features

* **series:** on/off and other states without a transform ([#1387](https://github.com/RomRider/apexcharts-card/pull/1387)) ([46bd811](https://github.com/RomRider/apexcharts-card/commit/46bd8117a2ec6dfeb7f80c0cbdff52c1cb0dd778)), closes [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386) [#1386](https://github.com/RomRider/apexcharts-card/issues/1386)

  A binary_sensor, an input_boolean or any series of on/off states draws without a transform, and shows "On" and
  "Off" in the header, the tooltip and on its y-axis. `state_map` draws other states and names them.

  ![A boiler drawn from its on/off states](https://github.com/RomRider/apexcharts-card/blob/3fc876edf4f8b4aedd55a02270532129eaf344ac/docs/source/images/states.png?raw=true)

## [3.1.1-dev.2](https://github.com/RomRider/apexcharts-card/compare/v3.1.1-dev.1...v3.1.1-dev.2) (2026-12-17)

### Bug Fixes

* charts load at once when apex_config code fails before the data is there ([#1384](https://github.com/RomRider/apexcharts-card/pull/1384)) ([e4e231a](https://github.com/RomRider/apexcharts-card/commit/e4e231ad168c2f41b8b3987523037917b6389c4f)), closes [#1381](https://github.com/RomRider/apexcharts-card/issues/1381)
* **sections:** the card keeps the rows set in grid_options ([#1385](https://github.com/RomRider/apexcharts-card/pull/1385)) ([50acc8c](https://github.com/RomRider/apexcharts-card/commit/50acc8c687b5836fc11ac23c63f3e7bd97c49ea6)), closes [#1383](https://github.com/RomRider/apexcharts-card/issues/1383)
* **yaxis:** stacked lines and areas are two stacks ([#1382](https://github.com/RomRider/apexcharts-card/pull/1382)) ([86faec8](https://github.com/RomRider/apexcharts-card/commit/86faec86bfb5525887805f0e782b39c9ee5d2c73)), closes [#1377](https://github.com/RomRider/apexcharts-card/issues/1377)

## [3.1.1-dev.1](https://github.com/RomRider/apexcharts-card/compare/v3.1.0...v3.1.1-dev.1) (2026-12-17)

### Bug Fixes

* chart_type: line works like leaving it out ([#1379](https://github.com/RomRider/apexcharts-card/pull/1379)) ([27b6933](https://github.com/RomRider/apexcharts-card/commit/27b69339fd5aa63f0b58d120a5317a9f1eccf430)), closes [#1378](https://github.com/RomRider/apexcharts-card/issues/1378)
* **yaxis:** stacked lines and areas no longer leave empty room on the y-axis ([#1380](https://github.com/RomRider/apexcharts-card/pull/1380)) ([da68286](https://github.com/RomRider/apexcharts-card/commit/da68286ca6e1b77027eca26241939250da1aed4d)), closes [#1377](https://github.com/RomRider/apexcharts-card/issues/1377)

### Documentation

* fix the installation guide link in the README ([bc683db](https://github.com/RomRider/apexcharts-card/commit/bc683db6828382f0333b6d5440889a204a597638))
* install from the Home Assistant Marketplace instead of HACS ([3ce89e5](https://github.com/RomRider/apexcharts-card/commit/3ce89e527d23270ae6de8bcbd1a1d00b68c63a68))

## [3.1.0](https://github.com/RomRider/apexcharts-card/compare/v3.0.0...v3.1.0) (2026-12-16)

### Features

* **brush:** `selection_position` to start the selection at the start of the brush or at the current time ([#1321](https://github.com/RomRider/apexcharts-card/pull/1321)) ([c3608d4](https://github.com/RomRider/apexcharts-card/commit/c3608d41805aa5171a71a4659d2dfa7d7e96358a)), closes [#1316](https://github.com/RomRider/apexcharts-card/issues/1316)
* **energy:** `today: graph_span` to show the card's own graph_span when the energy picker is on today ([#1326](https://github.com/RomRider/apexcharts-card/pull/1326)) ([a5656f7](https://github.com/RomRider/apexcharts-card/commit/a5656f722c042c64fcfee4febb091d959b19accc)), closes [#1323](https://github.com/RomRider/apexcharts-card/issues/1323)
* **header:** `show_dots: false` hides the dots before the names ([#1331](https://github.com/RomRider/apexcharts-card/pull/1331)) ([94b888c](https://github.com/RomRider/apexcharts-card/commit/94b888c013ed445a27a0bae76455a32153706673))
* Home Assistant's color names, like `light-green`, and its color picker in the editor ([#1351](https://github.com/RomRider/apexcharts-card/pull/1351)) ([e5de80e](https://github.com/RomRider/apexcharts-card/commit/e5de80ebab1deb5ed305c2ce36ece8476e130018)), closes [#ff0000](https://github.com/RomRider/apexcharts-card/issues/ff0000) [#1348](https://github.com/RomRider/apexcharts-card/issues/1348)

  The card's colors take the names of Home Assistant's own cards: `light-green`, `deep-orange`, `primary`... They
  follow your theme. The editor has Home Assistant's color picker (from Home Assistant 2026.1).

  Names that are also CSS colors, like `red`, `green` or `blue`, are now the ones of your theme: their shade changes a

  little. To keep the previous one, write its code: `color: '#ff0000'` for `red`.

* **range_selector:** `layout` places the arrows, presets and compare each where you want them ([#1332](https://github.com/RomRider/apexcharts-card/pull/1332)) ([736ff65](https://github.com/RomRider/apexcharts-card/commit/736ff6541211dedb0bcaca96b13d90730d8af33a)), closes [#1328](https://github.com/RomRider/apexcharts-card/issues/1328)

  The range selector's arrows, presets and compare control can each go their own way with `layout`: beside the
  header states, beside the title, above or under the chart, at the start, center or end of the line.

  ```yaml
  range_selector:
    navigation: true
    compare: true
    layout:
      header:
        end: [navigation]
      bottom:
        center: [presets, compare]
    presets: [this_week, this_month, this_year]
  ```

* **series:** `curve: monotoneCubic` is the new default, and draws gaps and irregular points correctly ([#1338](https://github.com/RomRider/apexcharts-card/pull/1338)) ([bfa7b5b](https://github.com/RomRider/apexcharts-card/commit/bfa7b5b8a3eab650669eaa146ffbba867ca2ccab)), closes [#1337](https://github.com/RomRider/apexcharts-card/issues/1337)
* **span:** weeks start on the first day of the week of your Home Assistant profile ([#1350](https://github.com/RomRider/apexcharts-card/pull/1350)) ([fbffb3e](https://github.com/RomRider/apexcharts-card/commit/fbffb3e19f3b4d21681574fc82b51d220e93d17a))
* **templates:** `variables` and `this` in JavaScript code ([#1320](https://github.com/RomRider/apexcharts-card/pull/1320)) ([5721e92](https://github.com/RomRider/apexcharts-card/commit/5721e92f9f91ef0f9e95db03bc573e8342dc0a33)), closes [#1315](https://github.com/RomRider/apexcharts-card/issues/1315)

  Write the code once in a config template, and give each card its own values
  with `variables`. See the JavaScript code page of the docs.


### Bug Fixes

* **card picker:** adding a card no longer freezes the browser when a sensor updates very often ([#1334](https://github.com/RomRider/apexcharts-card/pull/1334)) ([5c0107d](https://github.com/RomRider/apexcharts-card/commit/5c0107d8028603d200ac9994953cbf3d67cca4dc)), closes [#1333](https://github.com/RomRider/apexcharts-card/issues/1333)
* charts no longer clash with another copy of ApexCharts on the page ([#1312](https://github.com/RomRider/apexcharts-card/pull/1312)) ([8d4b1dc](https://github.com/RomRider/apexcharts-card/commit/8d4b1dc520be5417d2fcaf0ddfcdfa5618e9645b)), closes [#1308](https://github.com/RomRider/apexcharts-card/issues/1308)
* charts no longer go blank and load again when the screen is rotated or the sidebar opened ([#1361](https://github.com/RomRider/apexcharts-card/pull/1361)) ([7d5ef60](https://github.com/RomRider/apexcharts-card/commit/7d5ef6078e702a5b6e42e08baad8c0eca81e9500))
* charts with thresholds, stacked comparisons, variables and failed loads ([#1341](https://github.com/RomRider/apexcharts-card/pull/1341)) ([f47a78d](https://github.com/RomRider/apexcharts-card/commit/f47a78da0156f870660dedd3178db5266ae0f111))
* **compare:** columns no longer turn thin when you add a comparison ([#1371](https://github.com/RomRider/apexcharts-card/pull/1371)) ([a3d672f](https://github.com/RomRider/apexcharts-card/commit/a3d672f9aee0ab23962dc1b582d575a1cf6a719f))
* **compare:** the header compares a forecast's value with the same moment of the compared period ([#1311](https://github.com/RomRider/apexcharts-card/pull/1311)) ([d90f800](https://github.com/RomRider/apexcharts-card/commit/d90f8006c80adfdb463196bd0939ea54a2792456))
* **editor:** a threshold at 0 can be edited, and a y-axis `min` or `max` of 0 is shown ([#1352](https://github.com/RomRider/apexcharts-card/pull/1352)) ([e271312](https://github.com/RomRider/apexcharts-card/commit/e2713129301d21f963cf064567142f62971b615a))
* in a section, the chart no longer shrinks just after it is drawn ([#1366](https://github.com/RomRider/apexcharts-card/pull/1366)) ([645fece](https://github.com/RomRider/apexcharts-card/commit/645fecef7ac552ca8b35c832e927e616f3d581b7))
* **layout:** charts take the whole main column again in a sidebar view with an empty sidebar ([#1310](https://github.com/RomRider/apexcharts-card/pull/1310)) ([19220cc](https://github.com/RomRider/apexcharts-card/commit/19220ccf0d4cca1bad2414698aa4c5021240586b)), closes [#1309](https://github.com/RomRider/apexcharts-card/issues/1309)
* **layout:** even spacing under the chart, side states that don't fit, rows for what the card shows ([#1319](https://github.com/RomRider/apexcharts-card/pull/1319)) ([3581c0c](https://github.com/RomRider/apexcharts-card/commit/3581c0c524ceea884be63581745a03e1b49dfd21))
* **layout:** the same space above the states under the chart in every mode ([#1335](https://github.com/RomRider/apexcharts-card/pull/1335)) ([38b06b6](https://github.com/RomRider/apexcharts-card/commit/38b06b65a2890ccda6c7875ed7b502c6283871f7))
* **modern:** areas fade towards zero, also below it ([#1336](https://github.com/RomRider/apexcharts-card/pull/1336)) ([e12bd78](https://github.com/RomRider/apexcharts-card/commit/e12bd785d5d56e0605aa0626afa00a5e4b09763f))
* **modern:** areas no longer disappear next to a color_threshold, and `fade: false` for flat areas ([#1324](https://github.com/RomRider/apexcharts-card/pull/1324)) ([ba1e2a8](https://github.com/RomRider/apexcharts-card/commit/ba1e2a898575ced932480fa1744e447654f1fc80))
* **modern:** the hovered column brightens on iOS and in Safari ([#1330](https://github.com/RomRider/apexcharts-card/pull/1330)) ([aa3dea9](https://github.com/RomRider/apexcharts-card/commit/aa3dea9f0818a80a563fe3f1fae5735642b2acb9)), closes [#1329](https://github.com/RomRider/apexcharts-card/issues/1329)
* range selector dates, axis bounds, candlestick colors and single-point labels ([#1345](https://github.com/RomRider/apexcharts-card/pull/1345)) ([b62e23e](https://github.com/RomRider/apexcharts-card/commit/b62e23ee9e22c939370018d4b4dd9e1d58fba646))
* **range_selector:** the arrows stay in place from one period to the next ([#1346](https://github.com/RomRider/apexcharts-card/pull/1346)) ([812ad48](https://github.com/RomRider/apexcharts-card/commit/812ad4855b1488bcc54309aac5486fddaf472007))
* **sections:** charts fit their cell, rows: auto in Safari, even spacing ([#1318](https://github.com/RomRider/apexcharts-card/pull/1318)) ([14b7080](https://github.com/RomRider/apexcharts-card/commit/14b7080fc4cdfab1c9d0492b8be1736edecdaaba)), closes [#1314](https://github.com/RomRider/apexcharts-card/issues/1314) [#1313](https://github.com/RomRider/apexcharts-card/issues/1313)
* **statistics:** the last column is no longer cut or missing when the chart ends inside a period ([#1373](https://github.com/RomRider/apexcharts-card/pull/1373)) ([53dd6f0](https://github.com/RomRider/apexcharts-card/commit/53dd6f0c46bad5347bcbe2c449f2b2ccee3d218a)), closes [#1355](https://github.com/RomRider/apexcharts-card/issues/1355)
* **sync:** charts that follow a range bar share their zoom ([#1374](https://github.com/RomRider/apexcharts-card/pull/1374)) ([6e47414](https://github.com/RomRider/apexcharts-card/commit/6e474142d15ad9be35063b44ed9ab09b698e4258)), closes [#1372](https://github.com/RomRider/apexcharts-card/issues/1372)
* **sync:** comparing with the previous period no longer freezes the page in a group without `follow` ([#1343](https://github.com/RomRider/apexcharts-card/pull/1343)) ([73d7295](https://github.com/RomRider/apexcharts-card/commit/73d729502e0affaf4028adc71488aa422f86e240)), closes [#1340](https://github.com/RomRider/apexcharts-card/issues/1340)
* **sync:** showing another period resets the zoom of the whole group ([#1370](https://github.com/RomRider/apexcharts-card/pull/1370)) ([0dba355](https://github.com/RomRider/apexcharts-card/commit/0dba3557ab0b87680d3327aea2936bfde8d62f45)), closes [#1356](https://github.com/RomRider/apexcharts-card/issues/1356)
* **templates:** code runs again when the card shows another period ([#1325](https://github.com/RomRider/apexcharts-card/pull/1325)) ([b1d89e9](https://github.com/RomRider/apexcharts-card/commit/b1d89e9fb9abd2f14dee95d26875ee58849ec7bb)), closes [#1317](https://github.com/RomRider/apexcharts-card/issues/1317)
* the cards below no longer jump down when a chart is drawn ([#1363](https://github.com/RomRider/apexcharts-card/pull/1363)) ([58a5290](https://github.com/RomRider/apexcharts-card/commit/58a529092f205826a2283b6bbcce7962b6c016ff))
* the chart shows the last state right after it changes ([#1369](https://github.com/RomRider/apexcharts-card/pull/1369)) ([e089907](https://github.com/RomRider/apexcharts-card/commit/e08990718a5b695ccd344b030c85dc267ffec5c0)), closes [#1354](https://github.com/RomRider/apexcharts-card/issues/1354)
* **yaxis:** labels with the decimals they need, no more missing or repeated values ([#1322](https://github.com/RomRider/apexcharts-card/pull/1322)) ([5f7ef3d](https://github.com/RomRider/apexcharts-card/commit/5f7ef3d05a363352d7c401316486734c4e8f87c0))

### Performance

* **cache:** charts load sooner: old browser cache entries are cleaned up after them, not before ([#1362](https://github.com/RomRider/apexcharts-card/pull/1362)) ([f5f2606](https://github.com/RomRider/apexcharts-card/commit/f5f26061f63ca71e7b673316fe832a942c715def))
* charts that aren't on the screen update once you scroll to them ([#1365](https://github.com/RomRider/apexcharts-card/pull/1365)) ([f3f43dc](https://github.com/RomRider/apexcharts-card/commit/f3f43dc6fc896a3ccdfaca7140b04d929bb86e64))
* charts use less memory, up to 40% less with a lot of points ([#1360](https://github.com/RomRider/apexcharts-card/pull/1360)) ([030b4cd](https://github.com/RomRider/apexcharts-card/commit/030b4cd29cb3d7c616abde713071d386934e8a14))
* columns, range areas and candlesticks update faster: they are no longer drawn twice ([#1359](https://github.com/RomRider/apexcharts-card/pull/1359)) ([92df532](https://github.com/RomRider/apexcharts-card/commit/92df5329c880ac01b8828ca00f532d3953b1c590))
* the card is 30% smaller and loads faster ([#1349](https://github.com/RomRider/apexcharts-card/pull/1349)) ([66a75ac](https://github.com/RomRider/apexcharts-card/commit/66a75ac108964465730eaa2a87deac3f6c5ed231))
* the charts on the screen are drawn first, the others right after ([#1364](https://github.com/RomRider/apexcharts-card/pull/1364)) ([a4ca714](https://github.com/RomRider/apexcharts-card/commit/a4ca7149d3063262b2a0c959af82e62a9026273d))
* the first chart shows sooner in Chrome and Edge, on a first visit and after an update of the card ([#1358](https://github.com/RomRider/apexcharts-card/pull/1358)) ([114af49](https://github.com/RomRider/apexcharts-card/commit/114af49f29d6a4bb00d1c62fce6192e70bc0870e))

### Documentation

* home page picture with every column inside the chart ([#1327](https://github.com/RomRider/apexcharts-card/pull/1327)) ([3961073](https://github.com/RomRider/apexcharts-card/commit/3961073d84776b2cab84a436761d1eb4917ff7a6)), closes [apexcharts/apexcharts.js#5479](https://github.com/apexcharts/apexcharts.js/issues/5479)
* home page picture with more chart types and the new line curve ([#1368](https://github.com/RomRider/apexcharts-card/pull/1368)) ([8326fb1](https://github.com/RomRider/apexcharts-card/commit/8326fb148a5c67664e8f633c3c2651810b1be0b1))

### Chores

* list performance improvements and chores in the release notes ([#1367](https://github.com/RomRider/apexcharts-card/pull/1367)) ([d7126d1](https://github.com/RomRider/apexcharts-card/commit/d7126d16f59cdf4aa64dee90e320c19b9f5929bc))

## [3.1.0-dev.6](https://github.com/RomRider/apexcharts-card/compare/v3.1.0-dev.5...v3.1.0-dev.6) (2026-12-16)

### Bug Fixes

* charts no longer go blank and load again when the screen is rotated or the sidebar opened ([#1361](https://github.com/RomRider/apexcharts-card/pull/1361)) ([7d5ef60](https://github.com/RomRider/apexcharts-card/commit/7d5ef6078e702a5b6e42e08baad8c0eca81e9500))
* **compare:** columns no longer turn thin when you add a comparison ([#1371](https://github.com/RomRider/apexcharts-card/pull/1371)) ([a3d672f](https://github.com/RomRider/apexcharts-card/commit/a3d672f9aee0ab23962dc1b582d575a1cf6a719f))
* in a section, the chart no longer shrinks just after it is drawn ([#1366](https://github.com/RomRider/apexcharts-card/pull/1366)) ([645fece](https://github.com/RomRider/apexcharts-card/commit/645fecef7ac552ca8b35c832e927e616f3d581b7))
* **statistics:** the last column is no longer cut or missing when the chart ends inside a period ([#1373](https://github.com/RomRider/apexcharts-card/pull/1373)) ([53dd6f0](https://github.com/RomRider/apexcharts-card/commit/53dd6f0c46bad5347bcbe2c449f2b2ccee3d218a)), closes [#1355](https://github.com/RomRider/apexcharts-card/issues/1355)
* **sync:** charts that follow a range bar share their zoom ([#1374](https://github.com/RomRider/apexcharts-card/pull/1374)) ([6e47414](https://github.com/RomRider/apexcharts-card/commit/6e474142d15ad9be35063b44ed9ab09b698e4258)), closes [#1372](https://github.com/RomRider/apexcharts-card/issues/1372)
* **sync:** showing another period resets the zoom of the whole group ([#1370](https://github.com/RomRider/apexcharts-card/pull/1370)) ([0dba355](https://github.com/RomRider/apexcharts-card/commit/0dba3557ab0b87680d3327aea2936bfde8d62f45)), closes [#1356](https://github.com/RomRider/apexcharts-card/issues/1356)
* the cards below no longer jump down when a chart is drawn ([#1363](https://github.com/RomRider/apexcharts-card/pull/1363)) ([58a5290](https://github.com/RomRider/apexcharts-card/commit/58a529092f205826a2283b6bbcce7962b6c016ff))
* the chart shows the last state right after it changes ([#1369](https://github.com/RomRider/apexcharts-card/pull/1369)) ([e089907](https://github.com/RomRider/apexcharts-card/commit/e08990718a5b695ccd344b030c85dc267ffec5c0)), closes [#1354](https://github.com/RomRider/apexcharts-card/issues/1354)

### Performance

* **cache:** charts load sooner: old browser cache entries are cleaned up after them, not before ([#1362](https://github.com/RomRider/apexcharts-card/pull/1362)) ([f5f2606](https://github.com/RomRider/apexcharts-card/commit/f5f26061f63ca71e7b673316fe832a942c715def))
* charts that aren't on the screen update once you scroll to them ([#1365](https://github.com/RomRider/apexcharts-card/pull/1365)) ([f3f43dc](https://github.com/RomRider/apexcharts-card/commit/f3f43dc6fc896a3ccdfaca7140b04d929bb86e64))
* charts use less memory, up to 40% less with a lot of points ([#1360](https://github.com/RomRider/apexcharts-card/pull/1360)) ([030b4cd](https://github.com/RomRider/apexcharts-card/commit/030b4cd29cb3d7c616abde713071d386934e8a14))
* columns, range areas and candlesticks update faster: they are no longer drawn twice ([#1359](https://github.com/RomRider/apexcharts-card/pull/1359)) ([92df532](https://github.com/RomRider/apexcharts-card/commit/92df5329c880ac01b8828ca00f532d3953b1c590))
* the charts on the screen are drawn first, the others right after ([#1364](https://github.com/RomRider/apexcharts-card/pull/1364)) ([a4ca714](https://github.com/RomRider/apexcharts-card/commit/a4ca7149d3063262b2a0c959af82e62a9026273d))
* the first chart shows sooner in Chrome and Edge, on a first visit and after an update of the card ([#1358](https://github.com/RomRider/apexcharts-card/pull/1358)) ([114af49](https://github.com/RomRider/apexcharts-card/commit/114af49f29d6a4bb00d1c62fce6192e70bc0870e))

### Documentation

* home page picture with more chart types and the new line curve ([#1368](https://github.com/RomRider/apexcharts-card/pull/1368)) ([8326fb1](https://github.com/RomRider/apexcharts-card/commit/8326fb148a5c67664e8f633c3c2651810b1be0b1))

### Chores

* list performance improvements and chores in the release notes ([#1367](https://github.com/RomRider/apexcharts-card/pull/1367)) ([d7126d1](https://github.com/RomRider/apexcharts-card/commit/d7126d16f59cdf4aa64dee90e320c19b9f5929bc))

## [3.1.0-dev.5](https://github.com/RomRider/apexcharts-card/compare/v3.1.0-dev.4...v3.1.0-dev.5) (2026-12-16)

### Features

* Home Assistant's color names, like `light-green`, and its color picker in the editor ([#1351](https://github.com/RomRider/apexcharts-card/pull/1351)) ([e5de80e](https://github.com/RomRider/apexcharts-card/commit/e5de80ebab1deb5ed305c2ce36ece8476e130018)), closes [#ff0000](https://github.com/RomRider/apexcharts-card/issues/ff0000) [#1348](https://github.com/RomRider/apexcharts-card/issues/1348)

  The card's colors take the names of Home Assistant's own cards: `light-green`, `deep-orange`, `primary`... They
  follow your theme. The editor has Home Assistant's color picker (from Home Assistant 2026.1).

  Names that are also CSS colors, like `red`, `green` or `blue`, are now the ones of your theme: their shade changes a

  little. To keep the previous one, write its code: `color: '#ff0000'` for `red`.

* **span:** weeks start on the first day of the week of your Home Assistant profile ([#1350](https://github.com/RomRider/apexcharts-card/pull/1350)) ([fbffb3e](https://github.com/RomRider/apexcharts-card/commit/fbffb3e19f3b4d21681574fc82b51d220e93d17a))

### Bug Fixes

* **editor:** a threshold at 0 can be edited, and a y-axis `min` or `max` of 0 is shown ([#1352](https://github.com/RomRider/apexcharts-card/pull/1352)) ([e271312](https://github.com/RomRider/apexcharts-card/commit/e2713129301d21f963cf064567142f62971b615a))

## [3.1.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v3.1.0-dev.3...v3.1.0-dev.4) (2026-12-15)

### Bug Fixes

* charts with thresholds, stacked comparisons, variables and failed loads ([#1341](https://github.com/RomRider/apexcharts-card/pull/1341)) ([f47a78d](https://github.com/RomRider/apexcharts-card/commit/f47a78da0156f870660dedd3178db5266ae0f111))
* range selector dates, axis bounds, candlestick colors and single-point labels ([#1345](https://github.com/RomRider/apexcharts-card/pull/1345)) ([b62e23e](https://github.com/RomRider/apexcharts-card/commit/b62e23ee9e22c939370018d4b4dd9e1d58fba646))
* **range_selector:** the arrows stay in place from one period to the next ([#1346](https://github.com/RomRider/apexcharts-card/pull/1346)) ([812ad48](https://github.com/RomRider/apexcharts-card/commit/812ad4855b1488bcc54309aac5486fddaf472007))
* **sync:** comparing with the previous period no longer freezes the page in a group without `follow` ([#1343](https://github.com/RomRider/apexcharts-card/pull/1343)) ([73d7295](https://github.com/RomRider/apexcharts-card/commit/73d729502e0affaf4028adc71488aa422f86e240)), closes [#1340](https://github.com/RomRider/apexcharts-card/issues/1340)

## [3.1.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v3.1.0-dev.2...v3.1.0-dev.3) (2026-12-15)

### Features

* **series:** `curve: monotoneCubic` is the new default, and draws gaps and irregular points correctly ([#1338](https://github.com/RomRider/apexcharts-card/pull/1338)) ([bfa7b5b](https://github.com/RomRider/apexcharts-card/commit/bfa7b5b8a3eab650669eaa146ffbba867ca2ccab)), closes [#1337](https://github.com/RomRider/apexcharts-card/issues/1337)

## [3.1.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v3.1.0-dev.1...v3.1.0-dev.2) (2026-12-15)

### Features

* **header:** `show_dots: false` hides the dots before the names ([#1331](https://github.com/RomRider/apexcharts-card/pull/1331)) ([94b888c](https://github.com/RomRider/apexcharts-card/commit/94b888c013ed445a27a0bae76455a32153706673))
* **range_selector:** `layout` places the arrows, presets and compare each where you want them ([#1332](https://github.com/RomRider/apexcharts-card/pull/1332)) ([736ff65](https://github.com/RomRider/apexcharts-card/commit/736ff6541211dedb0bcaca96b13d90730d8af33a)), closes [#1328](https://github.com/RomRider/apexcharts-card/issues/1328)

  The range selector's arrows, presets and compare control can each go their own way with `layout`: beside the
  header states, beside the title, above or under the chart, at the start, center or end of the line.

  ```yaml
  range_selector:
    navigation: true
    compare: true
    layout:
      header:
        end: [navigation]
      bottom:
        center: [presets, compare]
    presets: [this_week, this_month, this_year]
  ```


### Bug Fixes

* **card picker:** adding a card no longer freezes the browser when a sensor updates very often ([#1334](https://github.com/RomRider/apexcharts-card/pull/1334)) ([5c0107d](https://github.com/RomRider/apexcharts-card/commit/5c0107d8028603d200ac9994953cbf3d67cca4dc)), closes [#1333](https://github.com/RomRider/apexcharts-card/issues/1333)
* **layout:** the same space above the states under the chart in every mode ([#1335](https://github.com/RomRider/apexcharts-card/pull/1335)) ([38b06b6](https://github.com/RomRider/apexcharts-card/commit/38b06b65a2890ccda6c7875ed7b502c6283871f7))
* **modern:** areas fade towards zero, also below it ([#1336](https://github.com/RomRider/apexcharts-card/pull/1336)) ([e12bd78](https://github.com/RomRider/apexcharts-card/commit/e12bd785d5d56e0605aa0626afa00a5e4b09763f))
* **modern:** the hovered column brightens on iOS and in Safari ([#1330](https://github.com/RomRider/apexcharts-card/pull/1330)) ([aa3dea9](https://github.com/RomRider/apexcharts-card/commit/aa3dea9f0818a80a563fe3f1fae5735642b2acb9)), closes [#1329](https://github.com/RomRider/apexcharts-card/issues/1329)

### Documentation

* home page picture with every column inside the chart ([#1327](https://github.com/RomRider/apexcharts-card/pull/1327)) ([3961073](https://github.com/RomRider/apexcharts-card/commit/3961073d84776b2cab84a436761d1eb4917ff7a6)), closes [apexcharts/apexcharts.js#5479](https://github.com/apexcharts/apexcharts.js/issues/5479)

## [3.1.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v3.0.1-dev.1...v3.1.0-dev.1) (2026-12-14)

### Features

* **brush:** `selection_position` to start the selection at the start of the brush or at the current time ([#1321](https://github.com/RomRider/apexcharts-card/pull/1321)) ([c3608d4](https://github.com/RomRider/apexcharts-card/commit/c3608d41805aa5171a71a4659d2dfa7d7e96358a)), closes [#1316](https://github.com/RomRider/apexcharts-card/issues/1316)
* **energy:** `today: graph_span` to show the card's own graph_span when the energy picker is on today ([#1326](https://github.com/RomRider/apexcharts-card/pull/1326)) ([a5656f7](https://github.com/RomRider/apexcharts-card/commit/a5656f722c042c64fcfee4febb091d959b19accc)), closes [#1323](https://github.com/RomRider/apexcharts-card/issues/1323)
* **templates:** `variables` and `this` in JavaScript code ([#1320](https://github.com/RomRider/apexcharts-card/pull/1320)) ([5721e92](https://github.com/RomRider/apexcharts-card/commit/5721e92f9f91ef0f9e95db03bc573e8342dc0a33)), closes [#1315](https://github.com/RomRider/apexcharts-card/issues/1315)

  Write the code once in a config template, and give each card its own values
  with `variables`. See the JavaScript code page of the docs.


### Bug Fixes

* **layout:** even spacing under the chart, side states that don't fit, rows for what the card shows ([#1319](https://github.com/RomRider/apexcharts-card/pull/1319)) ([3581c0c](https://github.com/RomRider/apexcharts-card/commit/3581c0c524ceea884be63581745a03e1b49dfd21))
* **modern:** areas no longer disappear next to a color_threshold, and `fade: false` for flat areas ([#1324](https://github.com/RomRider/apexcharts-card/pull/1324)) ([ba1e2a8](https://github.com/RomRider/apexcharts-card/commit/ba1e2a898575ced932480fa1744e447654f1fc80))
* **sections:** charts fit their cell, rows: auto in Safari, even spacing ([#1318](https://github.com/RomRider/apexcharts-card/pull/1318)) ([14b7080](https://github.com/RomRider/apexcharts-card/commit/14b7080fc4cdfab1c9d0492b8be1736edecdaaba)), closes [#1314](https://github.com/RomRider/apexcharts-card/issues/1314) [#1313](https://github.com/RomRider/apexcharts-card/issues/1313)
* **templates:** code runs again when the card shows another period ([#1325](https://github.com/RomRider/apexcharts-card/pull/1325)) ([b1d89e9](https://github.com/RomRider/apexcharts-card/commit/b1d89e9fb9abd2f14dee95d26875ee58849ec7bb)), closes [#1317](https://github.com/RomRider/apexcharts-card/issues/1317)
* **yaxis:** labels with the decimals they need, no more missing or repeated values ([#1322](https://github.com/RomRider/apexcharts-card/pull/1322)) ([5f7ef3d](https://github.com/RomRider/apexcharts-card/commit/5f7ef3d05a363352d7c401316486734c4e8f87c0))

## [3.0.1-dev.1](https://github.com/RomRider/apexcharts-card/compare/v3.0.0...v3.0.1-dev.1) (2026-12-13)

### Bug Fixes

* charts no longer clash with another copy of ApexCharts on the page ([#1312](https://github.com/RomRider/apexcharts-card/pull/1312)) ([8d4b1dc](https://github.com/RomRider/apexcharts-card/commit/8d4b1dc520be5417d2fcaf0ddfcdfa5618e9645b)), closes [#1308](https://github.com/RomRider/apexcharts-card/issues/1308)
* **compare:** the header compares a forecast's value with the same moment of the compared period ([#1311](https://github.com/RomRider/apexcharts-card/pull/1311)) ([d90f800](https://github.com/RomRider/apexcharts-card/commit/d90f8006c80adfdb463196bd0939ea54a2792456))
* **layout:** charts take the whole main column again in a sidebar view with an empty sidebar ([#1310](https://github.com/RomRider/apexcharts-card/pull/1310)) ([19220cc](https://github.com/RomRider/apexcharts-card/commit/19220ccf0d4cca1bad2414698aa4c5021240586b)), closes [#1309](https://github.com/RomRider/apexcharts-card/issues/1309)

## [3.0.0](https://github.com/RomRider/apexcharts-card/compare/v2.5.1...v3.0.0) (2026-12-13)

### ⚠ BREAKING CHANGES

* **range_selector:** `range_selector.navigation.step` is removed. Set `step` on
the presets that need it instead.

* feat(range_selector)!: `navigation.max` replaced by the preset `max`

`max` counts steps, and each preset has its own step: 2 steps are 2 days on a
day preset but 2 months on a month one. It's now set on the presets that show
a forecast.
* **range_selector:** `range_selector.navigation.max` is removed. Set `max` on the
presets that can go into the future instead.

* feat(range_selector): `navigation.position` puts the arrows before or after the presets

Release notes: `range_selector.navigation.position: end` shows the arrows after the preset buttons.

* test: preset `max` in the range selector view
* cards without `layout` now use the `modern` layout (`layout: classic` gives the previous look), and the header with colored states is shown by default (`header.show`, `show_states` and `colorize_states` default to `true`). `color_threshold`, `brush` (any series with `show.in_brush`) and `show.hidden_by_default` apply without their `experimental` flag.
* **tooltip:** charts over time get the new tooltip by default. It follows the mouse, highlights the points it lists, and replaces ApexCharts' hover marker and its highlight of the nearest column. Settings of ApexCharts' tooltip in `apex_config`, like `tooltip.shared` or `tooltip.intersect`, may not apply to it. To keep ApexCharts' own tooltip, set `modern_tooltip: { enabled: false }`. A chart that sets `tooltip.custom` or `tooltip.x.format` in `apex_config` keeps it as before.

### Features

* [[[ ]]] JavaScript code in any option, like button-card ([#1288](https://github.com/RomRider/apexcharts-card/pull/1288)) ([671efcd](https://github.com/RomRider/apexcharts-card/commit/671efcd804f28fc54f12386d5dceae4448bb07b7)), closes [#290](https://github.com/RomRider/apexcharts-card/issues/290) [#344](https://github.com/RomRider/apexcharts-card/issues/344) [#735](https://github.com/RomRider/apexcharts-card/issues/735) [#933](https://github.com/RomRider/apexcharts-card/issues/933) [#439](https://github.com/RomRider/apexcharts-card/issues/439) [#1070](https://github.com/RomRider/apexcharts-card/issues/1070) [#980](https://github.com/RomRider/apexcharts-card/issues/980) [#1083](https://github.com/RomRider/apexcharts-card/issues/1083) [#509](https://github.com/RomRider/apexcharts-card/issues/509) [#668](https://github.com/RomRider/apexcharts-card/issues/668) [#1052](https://github.com/RomRider/apexcharts-card/issues/1052)

  JavaScript code is now written between `[[[` and `]]]`, like in button-card,
  eg. `max: "[[[ return Math.min(value, 200); ]]]"`. In the card's own options,
  the code is the body of the function and gets its arguments by name; in
  `apex_config`, what it returns is the value. `EVAL:` keeps working but is
  deprecated.

* **actions:** `isolate-series` shows only the tapped series ([#1264](https://github.com/RomRider/apexcharts-card/pull/1264)) ([c398881](https://github.com/RomRider/apexcharts-card/commit/c398881886f4c00ff0a6eb31e1ef81852b6caa86))
* **actions:** buttons of other cards can hide, show or isolate series in the charts ([#1302](https://github.com/RomRider/apexcharts-card/pull/1302)) ([368d521](https://github.com/RomRider/apexcharts-card/commit/368d521555c07108a98bc2d9e27cf06d6e8f7151))

  Buttons of other cards can now hide, show or isolate series in your charts, with Home Assistant's
  `fire-dom-event` action. One button can drive several charts, named with `chart_id`, and series can get an `id`
  to pick them. See [Hide or show series from another card](https://romrider.github.io/apexcharts-card/dev/config/actions/#hide-or-show-series-from-another-card).

  ![Series from buttons](https://github.com/RomRider/apexcharts-card/blob/25120b3a868b562c2ef7bb706fd4575e94193920/docs/source/images/examples/series-buttons.png?raw=true)

* charts that start before the history show the hourly statistics of the entity ([#1297](https://github.com/RomRider/apexcharts-card/pull/1297)) ([b103d72](https://github.com/RomRider/apexcharts-card/commit/b103d7293ce86f31400965ba02a3dd3f569cae41)), closes [#1186](https://github.com/RomRider/apexcharts-card/issues/1186)

  Charts are no longer empty further back than Home Assistant's history (10 days by default): they show the hourly statistics there, like the History page of Home Assistant. It works with long `graph_span`s, the arrows of the range selector, `offset` and `compare`, without any option to set.

* **compare:** `compare` draws a series again over its previous periods ([#1279](https://github.com/RomRider/apexcharts-card/pull/1279)) ([c205ec0](https://github.com/RomRider/apexcharts-card/commit/c205ec02f0082fb80629305d108a765f931164ec))

  A series with `compare: true` (or a number of periods) is drawn again over
  its previous periods, one graph_span back each, faded in its own colour,
  with the change against the previous period under its value in the header.
  `all_series_config: { compare: 1 }` compares every series.

* **compare:** compare with last year, and tick several periods in the range selector ([#1306](https://github.com/RomRider/apexcharts-card/pull/1306)) ([c904447](https://github.com/RomRider/apexcharts-card/commit/c904447dcb6fa8f3b3c1d4d6f80e265cbdcf51e2))

  Compare a series with the same period last year: `compare: -1y`, or several
  periods at once with `compare: [-1span, -1y]`. In the range selector, the
  compare button opens a menu where you tick last week, last year, or both:
  `compare: [1, -1y]`. The header says what it compares with (▼ 12.9% vs -1w,
  `show.header_compare` picks diff_pct, diff or last), counts energy to date,
  and the tooltip shows the change against each period
  (`show.tooltip_compare`).

  ![range_compare](https://github.com/RomRider/apexcharts-card/blob/a6655dcbc4f42edc6c84fc7c338cefec691f6de5/docs/source/images/range_compare.png?raw=true)

* **downsample:** draw fewer points for long series, with the detail back on zoom ([#1274](https://github.com/RomRider/apexcharts-card/pull/1274)) ([eccf349](https://github.com/RomRider/apexcharts-card/commit/eccf349bc2576ef98281f69e7e6e719486440760))

  Long series can be drawn faster with `downsample: true`: fewer points,
  and the detail comes back when you zoom in. Best on line and area charts
  without gaps, step lines or stacking; see the docs for its limits.

* **energy_date_selection:** charts follow Home Assistant's energy date picker ([#1278](https://github.com/RomRider/apexcharts-card/pull/1278)) ([f7718a3](https://github.com/RomRider/apexcharts-card/commit/f7718a3cf00081bfd736bf1bf7e05a15883ff9f1))

  `energy_date_selection: true` makes the chart show the period picked in
  Home Assistant's energy date picker of the dashboard, with the buckets of
  the energy cards. When the picker compares, each series is drawn again over
  the previous period, faded in its own colour, listed under it in the
  tooltip, with the change against it in the header.

* **header:** `diff_pct` stat, colored changes, and the change of each candle ([#1258](https://github.com/RomRider/apexcharts-card/pull/1258)) ([d93a266](https://github.com/RomRider/apexcharts-card/commit/d93a266f85aa6ad9bdaaae7f73d8748463ceecf2))
* **header:** `header.icon` shows an icon before the title ([#1235](https://github.com/RomRider/apexcharts-card/pull/1235)) ([469e9e3](https://github.com/RomRider/apexcharts-card/commit/469e9e3a18cabcaf94058d42c113f900e1ad2132))
* **header:** `header.states_align` places the states in the header ([#1255](https://github.com/RomRider/apexcharts-card/pull/1255)) ([5bf4b6e](https://github.com/RomRider/apexcharts-card/commit/5bf4b6e6653d6fc8c6d08ade418c4ba1dc717e97)), closes [#1248](https://github.com/RomRider/apexcharts-card/issues/1248)
* **header:** `position`, `mode` and `size` of the header states ([#1266](https://github.com/RomRider/apexcharts-card/pull/1266)) ([a84f1f9](https://github.com/RomRider/apexcharts-card/commit/a84f1f9d2f3229f68b2b21db6ad44e2438e5e2b6))

  The header is now the card's legend, and you can shape it:

  - `header.position`: the states can sit in the header (`top`, the default), under the chart (`bottom`), or beside it (`left`, `right`). The title stays on top.
  - `header.mode`: `stacked` (the default), `compact` (name, value and stats on one line), or `table`: one row per series, with a column for each stat the series show in `header_stats`. Tapping or hovering a row toggles or highlights its series, as with the other modes.
  - `header.size`: `small`, `medium` or `large`, plus CSS variables (`--apexcharts-card-header-font-size` and others) for themes and card-mod.

  ![header mode: table](https://github.com/RomRider/apexcharts-card/blob/3d67ac812f7697d15ace9d4fdb5ccd637bdc42e8/docs/source/images/header_mode_table.png?raw=true)

* **header:** the title looks like Home Assistant's Heading card title ([#1282](https://github.com/RomRider/apexcharts-card/pull/1282)) ([53efba2](https://github.com/RomRider/apexcharts-card/commit/53efba2949c81b95d21a960022409fa7cbe51f36))

  The title looks like the title of Home Assistant's Heading card and
  follows your theme's heading variables.

* **layout:** hovering a series in the modern header fades the others ([#1230](https://github.com/RomRider/apexcharts-card/pull/1230)) ([79eb2a5](https://github.com/RomRider/apexcharts-card/commit/79eb2a5dbc59a18ff7c82c719c055a2eee9cf157))
* **layout:** new `modern` layout, with the header as its legend ([#1227](https://github.com/RomRider/apexcharts-card/pull/1227)) ([cdc69dd](https://github.com/RomRider/apexcharts-card/commit/cdc69ddc2ca9e36af64968076731507790224a88))

  A new `modern` layout gives your charts the look of Home Assistant's own charts:
  thin lines, areas that fade out, rounded columns and a light grid. The header
  can now be the legend: a tap on a series hides or shows it, with the new
  `toggle-series` action, which works with every layout. Also new:
  `show.header_stats` for min, average or max under a series' state, and series
  `z_index` to choose which series is drawn in front.

  ![modern](https://github.com/RomRider/apexcharts-card/blob/63791e32d087b06a95abb581fc54cb0f0e6af961/docs/modern.png?raw=true)

* **layout:** no ApexCharts legend in the modern layout ([#1286](https://github.com/RomRider/apexcharts-card/pull/1286)) ([7b7dfd4](https://github.com/RomRider/apexcharts-card/commit/7b7dfd4a3302ae2ffdedeea3cff65a615e65544b))
* modern layout, header and colored states by default; color_threshold, brush and hidden_by_default leave experimental ([#1233](https://github.com/RomRider/apexcharts-card/pull/1233)) ([7e96d58](https://github.com/RomRider/apexcharts-card/commit/7e96d58707e1f82fd365574cbd07800771029818))

  New cards and cards without these options now get the `modern` layout and a header that shows each series' state in its color. The header then acts as the legend, so the legend is hidden. To keep the old look, set `layout: classic` and `header: { show: false }`. `color_threshold`, `brush` and `hidden_by_default` work without the `experimental` flags, which are now ignored.

* **now:** `EVAL:` label and color for the now marker ([#1262](https://github.com/RomRider/apexcharts-card/pull/1262)) ([0f054c2](https://github.com/RomRider/apexcharts-card/commit/0f054c2b50fad45e09ebe150085dab005b482aec)), closes [#1080](https://github.com/RomRider/apexcharts-card/issues/1080)
* **range_selector:** a `calendar` preset to pick any period, its sampling, or one of a list of ranges ([#1276](https://github.com/RomRider/apexcharts-card/pull/1276)) ([9c61031](https://github.com/RomRider/apexcharts-card/commit/9c610310cc16c86f7ebc7091ea46969ed1e19448))

  `calendar` in the range_selector's presets adds a button that opens a
  pop-up: from/to dates with optional hours, past or future, a sampling
  (Auto, 5 min, hour, day, week, month), and a list of `ranges`, presets
  of their own. Synced cards follow what it shows.

* **range_selector:** a card without series is a range bar driving its sync group ([#1277](https://github.com/RomRider/apexcharts-card/pull/1277)) ([e3df2dd](https://github.com/RomRider/apexcharts-card/commit/e3df2ddff4438f08761253d26b9806a26fea7aad))

  A card with a `range_selector`, a `sync` group and no `series` shows
  only its presets, arrows and calendar, to place anywhere in a dashboard:
  the charts that `follow` the group change with it. One row in sections
  views, and `show: { background: false }` blends it in.

* **range_selector:** arrow `step`, `skip` and `max` per preset, arrows before or after the presets ([#1269](https://github.com/RomRider/apexcharts-card/pull/1269)) ([edbf23a](https://github.com/RomRider/apexcharts-card/commit/edbf23a1de717009167fcce63fa65c530f8b6d1b))
* **range_selector:** compare control for previous periods ([#1287](https://github.com/RomRider/apexcharts-card/pull/1287)) ([9238cd4](https://github.com/RomRider/apexcharts-card/commit/9238cd422b9d077a14103940d1c078a36829a6c8))
* **series:** offset in chart spans (-1span) that follows the range selector ([#1305](https://github.com/RomRider/apexcharts-card/pull/1305)) ([20f3c2b](https://github.com/RomRider/apexcharts-card/commit/20f3c2b6c690dbc4b209c5d13f45d3621395d95c))
* **show:** `show.background: false` takes the card's background, border and shadow away ([#1275](https://github.com/RomRider/apexcharts-card/pull/1275)) ([038bce6](https://github.com/RomRider/apexcharts-card/commit/038bce6e5300366467f8e769497d7b111c5e94ab))

  The chart can now sit straight on the dashboard, a picture or a custom
  layout: `show: { background: false }`, also in the visual editor.

* **statistics:** lines with 5-minute statistics show the hourly ones where Home Assistant deleted them ([#1307](https://github.com/RomRider/apexcharts-card/pull/1307)) ([03d0d32](https://github.com/RomRider/apexcharts-card/commit/03d0d32778c1bc110ec597205e0bfaf9bd142923)), closes [#1186](https://github.com/RomRider/apexcharts-card/issues/1186)
* **stats:** `show.chart_stats` draws stat lines in the chart, more stats for `header_stats` ([#1252](https://github.com/RomRider/apexcharts-card/pull/1252)) ([bd2c6a2](https://github.com/RomRider/apexcharts-card/commit/bd2c6a23149298e9afb0c58a58e59a527a65d865))
* **sync:** synchronized cards with `sync` (hover, range selector, zoom) ([#1259](https://github.com/RomRider/apexcharts-card/pull/1259)) ([db3f6de](https://github.com/RomRider/apexcharts-card/commit/db3f6de88997f1f4e3324fd29ef52ec7e7d1ed73)), closes [#703](https://github.com/RomRider/apexcharts-card/issues/703)

  Synchronized charts: cards with the same `sync.group` show the hovered time on each other (crosshair and tooltip), and share the range selector and the zoom. With `sync.follow: true`, one main card drives the others. Also: a zoomed chart stays zoomed when its data refreshes, a range selector with a single preset shows only its arrows, and clicking the text between the arrows brings the chart back to now. See the new "Synchronized cards" docs page.

* the card keeps its chart when JavaScript code changes its options ([#1294](https://github.com/RomRider/apexcharts-card/pull/1294)) ([bc881e8](https://github.com/RomRider/apexcharts-card/commit/bc881e8e9bee460655cbff308ba69feb23a71fbc))
* the card's own texts are translated into Home Assistant's languages ([#1281](https://github.com/RomRider/apexcharts-card/pull/1281)) ([93fc842](https://github.com/RomRider/apexcharts-card/commit/93fc842701e37ff02a26322ef7fd89538742c8ac))
* **tooltip:** `modern_tooltip.custom` writes your own tooltip ([#1254](https://github.com/RomRider/apexcharts-card/pull/1254)) ([a472aa0](https://github.com/RomRider/apexcharts-card/commit/a472aa0614c33c53afd811722426c39a5a37a8a1))

  A custom tooltip that keeps the modern tooltip's behaviour, eg. a line under a series or the change from yesterday. See the `modern_tooltip` docs.

* **tooltip:** `show.in_tooltip: false` leaves a series out of the tooltip ([#1251](https://github.com/RomRider/apexcharts-card/pull/1251)) ([7852fb4](https://github.com/RomRider/apexcharts-card/commit/7852fb4255420ce49a996e0652efbe5c42ff8ae9)), closes [#1249](https://github.com/RomRider/apexcharts-card/issues/1249)

  A series with `show.in_tooltip: false` is left out of the tooltip, the modern one and ApexCharts' own, on time charts. Useful for an average or a threshold line you don't need to read on hover.

* **tooltip:** the modern tooltip shows the day when the chart covers more than one day ([#1232](https://github.com/RomRider/apexcharts-card/pull/1232)) ([d4de748](https://github.com/RomRider/apexcharts-card/commit/d4de74845ea24218d9e393cd717b4ece53ad0520))
* **tooltip:** the tooltip shows every series at the time under the mouse ([#1229](https://github.com/RomRider/apexcharts-card/pull/1229)) ([5a0e9b0](https://github.com/RomRider/apexcharts-card/commit/5a0e9b096a0cc046455b49e3c82e8cebc6d5db90))

  The tooltip of a chart over time now lists every series at the time under the
  mouse, even a column drawn behind an area, and highlights the points it shows.
  The new `modern_tooltip` option turns it off, or sets the format of its time.

* **zoom:** zoom into the chart, hold to zoom on phones ([#1260](https://github.com/RomRider/apexcharts-card/pull/1260)) ([e4b84f2](https://github.com/RomRider/apexcharts-card/commit/e4b84f208d3750962bcfa774c165d2c96dbb7300))

### Bug Fixes

* **annotations:** stat line and now labels outlined in the card's background ([#1263](https://github.com/RomRider/apexcharts-card/pull/1263)) ([97c9e2b](https://github.com/RomRider/apexcharts-card/commit/97c9e2bffab09ac06ee9895bf9987980fbf274a3))
* **brush:** the brush stays inside the card in a sections view ([#1223](https://github.com/RomRider/apexcharts-card/pull/1223)) ([a778aec](https://github.com/RomRider/apexcharts-card/commit/a778aec8ad2066fe253aca755d911970bf93d807)), closes [#966](https://github.com/RomRider/apexcharts-card/issues/966)
* **candlestick:** header stats change from the first open, min and max from the lows and highs ([#1273](https://github.com/RomRider/apexcharts-card/pull/1273)) ([e953d38](https://github.com/RomRider/apexcharts-card/commit/e953d38df23914ee7a95f7c01088841354ae3b25))
* cards inside Tabbed Card and similar containers no longer go blank ([#1301](https://github.com/RomRider/apexcharts-card/pull/1301)) ([0fdd123](https://github.com/RomRider/apexcharts-card/commit/0fdd1239b47f87f22ad469067fd925ecac7735ae)), closes [#1300](https://github.com/RomRider/apexcharts-card/issues/1300)
* charts show the right values with the cache, in timelines, and for past days or months from statistics ([#1246](https://github.com/RomRider/apexcharts-card/pull/1246)) ([5aa9bef](https://github.com/RomRider/apexcharts-card/commit/5aa9bef2cc37a6832782999e0b17d1df4b86eb61))
* **compare:** series keep their index and their apex_config lists when comparing periods ([#1293](https://github.com/RomRider/apexcharts-card/pull/1293)) ([42dd69d](https://github.com/RomRider/apexcharts-card/commit/42dd69d33a4fa22ee1a0821e0e78b8f56e23052a))

  With `compare`, your series keep their position in the chart: the lists in
  `apex_config` (gradients, strokes, markers, `yaxis`...) and the functions using
  `seriesIndex` apply to the same series whether comparing is on or off.

* **data_generator:** elements after the value of a point reach the chart again ([#1237](https://github.com/RomRider/apexcharts-card/issues/1237)) ([#1239](https://github.com/RomRider/apexcharts-card/pull/1239)) ([4b9ba2d](https://github.com/RomRider/apexcharts-card/commit/4b9ba2db1dbeae3bd796637da0e6b48ef75c45be))
* **data_generator:** points returned as {x, y, fillColor} objects draw again, with their own colour ([#1241](https://github.com/RomRider/apexcharts-card/issues/1241)) ([#1242](https://github.com/RomRider/apexcharts-card/pull/1242)) ([d934e40](https://github.com/RomRider/apexcharts-card/commit/d934e4048efccd8cf50c87af9e39b3dcfe4ae1cb))
* **data_generator:** points with a Date timestamp show again with time_delta or offset ([#1225](https://github.com/RomRider/apexcharts-card/issues/1225)) ([#1238](https://github.com/RomRider/apexcharts-card/pull/1238)) ([0a5ee44](https://github.com/RomRider/apexcharts-card/commit/0a5ee445b403f56294231fb7ffecdf0cc0b89504))
* **deps:** update ApexCharts to 8.10.1 ([#1292](https://github.com/RomRider/apexcharts-card/pull/1292)) ([8742c5f](https://github.com/RomRider/apexcharts-card/commit/8742c5f8713a327a6827b9559d98c5e6297bcb95))

  Charts with `stacked: true`, `stackType: '100%'` and a `yaxis` go from 0 to
  100 again. Columns that cover only a part of the graph no longer leave wide
  empty margins, and zooming again and again stops before the chart is empty.
  HTML in a series' `name` is now shown as text in the legend, like in the
  header.

* **extremas:** the value at the start of the chart counts in the extremas and header stats ([#1244](https://github.com/RomRider/apexcharts-card/pull/1244)) ([580c2ea](https://github.com/RomRider/apexcharts-card/commit/580c2ea6c79d831f4d5136a6291deccc703e9067)), closes [#1234](https://github.com/RomRider/apexcharts-card/issues/1234) [#1234](https://github.com/RomRider/apexcharts-card/issues/1234)

  The header stats and extremas now include the value at the start of the chart and its first group_by bucket.
  `diff` is the last value minus the value at the start of the chart.

* **range_selector:** going back further than the history shows hourly statistics instead of an empty chart ([#1298](https://github.com/RomRider/apexcharts-card/pull/1298)) ([fab5b8b](https://github.com/RomRider/apexcharts-card/commit/fab5b8bf968c0a410aea39f92e13ded5613b746d))
* **range_selector:** the calendar's dates and hours follow the formats of the Home Assistant profile ([#1295](https://github.com/RomRider/apexcharts-card/pull/1295)) ([660040e](https://github.com/RomRider/apexcharts-card/commit/660040ec06d0d594ae0e0b58d8517c0927d36efa))
* **statistics:** lines from statistics go from edge to edge of the chart ([#1303](https://github.com/RomRider/apexcharts-card/pull/1303)) ([1f06915](https://github.com/RomRider/apexcharts-card/commit/1f0691513174ee39d055143eb1a77250d9991543))
* **statistics:** no extra period before or after the chart ([#1236](https://github.com/RomRider/apexcharts-card/pull/1236)) ([07a5482](https://github.com/RomRider/apexcharts-card/commit/07a548256bb544bc80b615959ba53375433627f1))
* **tooltip:** the modern tooltip stays further from the finger on phones ([#1270](https://github.com/RomRider/apexcharts-card/pull/1270)) ([09567bd](https://github.com/RomRider/apexcharts-card/commit/09567bd2f10336147cbec15cc7c371d9d61889fe))
* **tooltip:** the modern tooltip's dot sits on the series name's line ([#1257](https://github.com/RomRider/apexcharts-card/pull/1257)) ([5e7dd68](https://github.com/RomRider/apexcharts-card/commit/5e7dd68203346204a9b44340f9430c9339c7939a))
* **touch:** the modern tooltip follows the finger, and picking a range preset keeps a pop-up's scroll position ([#1240](https://github.com/RomRider/apexcharts-card/pull/1240)) ([584643d](https://github.com/RomRider/apexcharts-card/commit/584643dcfdd3637ae69be7834c2601382a088414))

### Documentation

* a Version 3.0 section with what's new and the migration guide ([#1304](https://github.com/RomRider/apexcharts-card/pull/1304)) ([c9fd017](https://github.com/RomRider/apexcharts-card/commit/c9fd017deff8566fd8ec240fd9290c1ec1110bfc))
* easier option tables, `show.in_legend` documented ([#1261](https://github.com/RomRider/apexcharts-card/pull/1261)) ([01673cc](https://github.com/RomRider/apexcharts-card/commit/01673ccf330030f8ad61ccab1dbdcd1507fd2083))
* keep the changelog out of the search results ([#1280](https://github.com/RomRider/apexcharts-card/pull/1280)) ([2b5f929](https://github.com/RomRider/apexcharts-card/commit/2b5f92921a2e1e4df00f695794692359498f18bd))
* migration guide from v2 to v3 ([#1289](https://github.com/RomRider/apexcharts-card/pull/1289)) ([f01c0d8](https://github.com/RomRider/apexcharts-card/commit/f01c0d89309a5dc69f7f36a78693cd9a9d87fbb2))
* no NEXT_VERSION in the docs, versions come from the versioned site ([#1265](https://github.com/RomRider/apexcharts-card/pull/1265)) ([8678629](https://github.com/RomRider/apexcharts-card/commit/86786294dc1495f1a0d904d3f27eb0912877140e))
* the documentation moves to its own website, with examples and recipes ([#1253](https://github.com/RomRider/apexcharts-card/pull/1253)) ([13c0775](https://github.com/RomRider/apexcharts-card/commit/13c0775a196edd0e031463b599c494117ec3d915))
* the main page picture shows the new title ([#1283](https://github.com/RomRider/apexcharts-card/pull/1283)) ([d67b496](https://github.com/RomRider/apexcharts-card/commit/d67b49624479ddc3f74937286d0fd4603f3d4d60))

## [3.0.0-dev.17](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.16...v3.0.0-dev.17) (2026-12-13)

### Features

* **statistics:** lines with 5-minute statistics show the hourly ones where Home Assistant deleted them ([#1307](https://github.com/RomRider/apexcharts-card/issues/1307)) ([03d0d32](https://github.com/RomRider/apexcharts-card/commit/03d0d32778c1bc110ec597205e0bfaf9bd142923)), closes [#1186](https://github.com/RomRider/apexcharts-card/issues/1186)

## [3.0.0-dev.16](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.15...v3.0.0-dev.16) (2026-12-13)

### Features

* **compare:** compare with last year, and tick several periods in the range selector ([#1306](https://github.com/RomRider/apexcharts-card/issues/1306)) ([c904447](https://github.com/RomRider/apexcharts-card/commit/c904447dcb6fa8f3b3c1d4d6f80e265cbdcf51e2))

  Compare a series with the same period last year: `compare: -1y`, or several
  periods at once with `compare: [-1span, -1y]`. In the range selector, the
  compare button opens a menu where you tick last week, last year, or both:
  `compare: [1, -1y]`. The header says what it compares with (▼ 12.9% vs -1w,
  `show.header_compare` picks diff_pct, diff or last), counts energy to date,
  and the tooltip shows the change against each period
  (`show.tooltip_compare`).

  ![range_compare](https://github.com/RomRider/apexcharts-card/blob/a6655dcbc4f42edc6c84fc7c338cefec691f6de5/docs/source/images/range_compare.png?raw=true)

* **series:** offset in chart spans (-1span) that follows the range selector ([#1305](https://github.com/RomRider/apexcharts-card/issues/1305)) ([20f3c2b](https://github.com/RomRider/apexcharts-card/commit/20f3c2b6c690dbc4b209c5d13f45d3621395d95c))

### Documentation

* a Version 3.0 section with what's new and the migration guide ([#1304](https://github.com/RomRider/apexcharts-card/issues/1304)) ([c9fd017](https://github.com/RomRider/apexcharts-card/commit/c9fd017deff8566fd8ec240fd9290c1ec1110bfc))

## [3.0.0-dev.15](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.14...v3.0.0-dev.15) (2026-12-13)

### Features

* **actions:** buttons of other cards can hide, show or isolate series in the charts ([#1302](https://github.com/RomRider/apexcharts-card/issues/1302)) ([368d521](https://github.com/RomRider/apexcharts-card/commit/368d521555c07108a98bc2d9e27cf06d6e8f7151))

  Buttons of other cards can now hide, show or isolate series in your charts, with Home Assistant's
  `fire-dom-event` action. One button can drive several charts, named with `chart_id`, and series can get an `id`
  to pick them. See [Hide or show series from another card](https://romrider.github.io/apexcharts-card/dev/config/actions/#hide-or-show-series-from-another-card).

  ![Series from buttons](https://github.com/RomRider/apexcharts-card/blob/25120b3a868b562c2ef7bb706fd4575e94193920/docs/source/images/examples/series-buttons.png?raw=true)


### Bug Fixes

* cards inside Tabbed Card and similar containers no longer go blank ([#1301](https://github.com/RomRider/apexcharts-card/issues/1301)) ([0fdd123](https://github.com/RomRider/apexcharts-card/commit/0fdd1239b47f87f22ad469067fd925ecac7735ae)), closes [#1300](https://github.com/RomRider/apexcharts-card/issues/1300)
* **statistics:** lines from statistics go from edge to edge of the chart ([#1303](https://github.com/RomRider/apexcharts-card/issues/1303)) ([1f06915](https://github.com/RomRider/apexcharts-card/commit/1f0691513174ee39d055143eb1a77250d9991543))

## [3.0.0-dev.14](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.13...v3.0.0-dev.14) (2026-12-13)

### Features

* charts that start before the history show the hourly statistics of the entity ([#1297](https://github.com/RomRider/apexcharts-card/issues/1297)) ([b103d72](https://github.com/RomRider/apexcharts-card/commit/b103d7293ce86f31400965ba02a3dd3f569cae41)), closes [#1186](https://github.com/RomRider/apexcharts-card/issues/1186)

  Charts are no longer empty further back than Home Assistant's history (10 days by default): they show the hourly statistics there, like the History page of Home Assistant. It works with long `graph_span`s, the arrows of the range selector, `offset` and `compare`, without any option to set.


### Bug Fixes

* **range_selector:** going back further than the history shows hourly statistics instead of an empty chart ([#1298](https://github.com/RomRider/apexcharts-card/issues/1298)) ([fab5b8b](https://github.com/RomRider/apexcharts-card/commit/fab5b8bf968c0a410aea39f92e13ded5613b746d))
* **range_selector:** the calendar's dates and hours follow the formats of the Home Assistant profile ([#1295](https://github.com/RomRider/apexcharts-card/issues/1295)) ([660040e](https://github.com/RomRider/apexcharts-card/commit/660040ec06d0d594ae0e0b58d8517c0927d36efa))

## [3.0.0-dev.13](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.12...v3.0.0-dev.13) (2026-12-13)

### Features

* the card keeps its chart when JavaScript code changes its options ([#1294](https://github.com/RomRider/apexcharts-card/issues/1294)) ([bc881e8](https://github.com/RomRider/apexcharts-card/commit/bc881e8e9bee460655cbff308ba69feb23a71fbc))

## [3.0.0-dev.12](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.11...v3.0.0-dev.12) (2026-12-12)

### Bug Fixes

* **compare:** series keep their index and their apex_config lists when comparing periods ([#1293](https://github.com/RomRider/apexcharts-card/issues/1293)) ([42dd69d](https://github.com/RomRider/apexcharts-card/commit/42dd69d33a4fa22ee1a0821e0e78b8f56e23052a))

  With `compare`, your series keep their position in the chart: the lists in
  `apex_config` (gradients, strokes, markers, `yaxis`...) and the functions using
  `seriesIndex` apply to the same series whether comparing is on or off.

* **deps:** update ApexCharts to 8.10.1 ([#1292](https://github.com/RomRider/apexcharts-card/issues/1292)) ([8742c5f](https://github.com/RomRider/apexcharts-card/commit/8742c5f8713a327a6827b9559d98c5e6297bcb95))

  Charts with `stacked: true`, `stackType: '100%'` and a `yaxis` go from 0 to
  100 again. Columns that cover only a part of the graph no longer leave wide
  empty margins, and zooming again and again stops before the chart is empty.
  HTML in a series' `name` is now shown as text in the legend, like in the
  header.


### Documentation

* migration guide from v2 to v3 ([#1289](https://github.com/RomRider/apexcharts-card/issues/1289)) ([f01c0d8](https://github.com/RomRider/apexcharts-card/commit/f01c0d89309a5dc69f7f36a78693cd9a9d87fbb2))

## [3.0.0-dev.11](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.10...v3.0.0-dev.11) (2026-12-12)

### Features

* [[[ ]]] JavaScript code in any option, like button-card ([#1288](https://github.com/RomRider/apexcharts-card/issues/1288)) ([671efcd](https://github.com/RomRider/apexcharts-card/commit/671efcd804f28fc54f12386d5dceae4448bb07b7)), closes [#290](https://github.com/RomRider/apexcharts-card/issues/290) [#344](https://github.com/RomRider/apexcharts-card/issues/344) [#735](https://github.com/RomRider/apexcharts-card/issues/735) [#933](https://github.com/RomRider/apexcharts-card/issues/933) [#439](https://github.com/RomRider/apexcharts-card/issues/439) [#1070](https://github.com/RomRider/apexcharts-card/issues/1070) [#980](https://github.com/RomRider/apexcharts-card/issues/980) [#1083](https://github.com/RomRider/apexcharts-card/issues/1083) [#509](https://github.com/RomRider/apexcharts-card/issues/509) [#668](https://github.com/RomRider/apexcharts-card/issues/668) [#1052](https://github.com/RomRider/apexcharts-card/issues/1052)

  JavaScript code is now written between `[[[` and `]]]`, like in button-card,
  eg. `max: "[[[ return Math.min(value, 200); ]]]"`. In the card's own options,
  the code is the body of the function and gets its arguments by name; in
  `apex_config`, what it returns is the value. `EVAL:` keeps working but is
  deprecated.

* **layout:** no ApexCharts legend in the modern layout ([#1286](https://github.com/RomRider/apexcharts-card/issues/1286)) ([7b7dfd4](https://github.com/RomRider/apexcharts-card/commit/7b7dfd4a3302ae2ffdedeea3cff65a615e65544b))
* **range_selector:** compare control for previous periods ([#1287](https://github.com/RomRider/apexcharts-card/issues/1287)) ([9238cd4](https://github.com/RomRider/apexcharts-card/commit/9238cd422b9d077a14103940d1c078a36829a6c8))

## [3.0.0-dev.10](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.9...v3.0.0-dev.10) (2026-12-12)

### Features

* **compare:** `compare` draws a series again over its previous periods ([#1279](https://github.com/RomRider/apexcharts-card/issues/1279)) ([c205ec0](https://github.com/RomRider/apexcharts-card/commit/c205ec02f0082fb80629305d108a765f931164ec))

  A series with `compare: true` (or a number of periods) is drawn again over
  its previous periods, one graph_span back each, faded in its own colour,
  with the change against the previous period under its value in the header.
  `all_series_config: { compare: 1 }` compares every series.

* **downsample:** draw fewer points for long series, with the detail back on zoom ([#1274](https://github.com/RomRider/apexcharts-card/issues/1274)) ([eccf349](https://github.com/RomRider/apexcharts-card/commit/eccf349bc2576ef98281f69e7e6e719486440760))

  Long series can be drawn faster with `downsample: true`: fewer points,
  and the detail comes back when you zoom in. Best on line and area charts
  without gaps, step lines or stacking; see the docs for its limits.

* **energy_date_selection:** charts follow Home Assistant's energy date picker ([#1278](https://github.com/RomRider/apexcharts-card/issues/1278)) ([f7718a3](https://github.com/RomRider/apexcharts-card/commit/f7718a3cf00081bfd736bf1bf7e05a15883ff9f1))

  `energy_date_selection: true` makes the chart show the period picked in
  Home Assistant's energy date picker of the dashboard, with the buckets of
  the energy cards. When the picker compares, each series is drawn again over
  the previous period, faded in its own colour, listed under it in the
  tooltip, with the change against it in the header.

* **header:** the title looks like Home Assistant's Heading card title ([#1282](https://github.com/RomRider/apexcharts-card/issues/1282)) ([53efba2](https://github.com/RomRider/apexcharts-card/commit/53efba2949c81b95d21a960022409fa7cbe51f36))

  The title looks like the title of Home Assistant's Heading card and
  follows your theme's heading variables.

* **range_selector:** a `calendar` preset to pick any period, its sampling, or one of a list of ranges ([#1276](https://github.com/RomRider/apexcharts-card/issues/1276)) ([9c61031](https://github.com/RomRider/apexcharts-card/commit/9c610310cc16c86f7ebc7091ea46969ed1e19448))

  `calendar` in the range_selector's presets adds a button that opens a
  pop-up: from/to dates with optional hours, past or future, a sampling
  (Auto, 5 min, hour, day, week, month), and a list of `ranges`, presets
  of their own. Synced cards follow what it shows.

* **range_selector:** a card without series is a range bar driving its sync group ([#1277](https://github.com/RomRider/apexcharts-card/issues/1277)) ([e3df2dd](https://github.com/RomRider/apexcharts-card/commit/e3df2ddff4438f08761253d26b9806a26fea7aad))

  A card with a `range_selector`, a `sync` group and no `series` shows
  only its presets, arrows and calendar, to place anywhere in a dashboard:
  the charts that `follow` the group change with it. One row in sections
  views, and `show: { background: false }` blends it in.

* **show:** `show.background: false` takes the card's background, border and shadow away ([#1275](https://github.com/RomRider/apexcharts-card/issues/1275)) ([038bce6](https://github.com/RomRider/apexcharts-card/commit/038bce6e5300366467f8e769497d7b111c5e94ab))

  The chart can now sit straight on the dashboard, a picture or a custom
  layout: `show: { background: false }`, also in the visual editor.

* the card's own texts are translated into Home Assistant's languages ([#1281](https://github.com/RomRider/apexcharts-card/issues/1281)) ([93fc842](https://github.com/RomRider/apexcharts-card/commit/93fc842701e37ff02a26322ef7fd89538742c8ac))

### Bug Fixes

* **candlestick:** header stats change from the first open, min and max from the lows and highs ([#1273](https://github.com/RomRider/apexcharts-card/issues/1273)) ([e953d38](https://github.com/RomRider/apexcharts-card/commit/e953d38df23914ee7a95f7c01088841354ae3b25))

### Documentation

* keep the changelog out of the search results ([#1280](https://github.com/RomRider/apexcharts-card/issues/1280)) ([2b5f929](https://github.com/RomRider/apexcharts-card/commit/2b5f92921a2e1e4df00f695794692359498f18bd))
* the main page picture shows the new title ([#1283](https://github.com/RomRider/apexcharts-card/issues/1283)) ([d67b496](https://github.com/RomRider/apexcharts-card/commit/d67b49624479ddc3f74937286d0fd4603f3d4d60))

## [3.0.0-dev.9](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.8...v3.0.0-dev.9) (2026-12-11)

### ⚠ BREAKING CHANGES

* **range_selector:** `range_selector.navigation.step` is removed. Set `step` on
the presets that need it instead.

* feat(range_selector)!: `navigation.max` replaced by the preset `max`

`max` counts steps, and each preset has its own step: 2 steps are 2 days on a
day preset but 2 months on a month one. It's now set on the presets that show
a forecast.
* **range_selector:** `range_selector.navigation.max` is removed. Set `max` on the
presets that can go into the future instead.

* feat(range_selector): `navigation.position` puts the arrows before or after the presets

Release notes: `range_selector.navigation.position: end` shows the arrows after the preset buttons.

* test: preset `max` in the range selector view

### Features

* **range_selector:** arrow `step`, `skip` and `max` per preset, arrows before or after the presets ([#1269](https://github.com/RomRider/apexcharts-card/issues/1269)) ([edbf23a](https://github.com/RomRider/apexcharts-card/commit/edbf23a1de717009167fcce63fa65c530f8b6d1b))

### Bug Fixes

* **tooltip:** the modern tooltip stays further from the finger on phones ([#1270](https://github.com/RomRider/apexcharts-card/issues/1270)) ([09567bd](https://github.com/RomRider/apexcharts-card/commit/09567bd2f10336147cbec15cc7c371d9d61889fe))

## [3.0.0-dev.8](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.7...v3.0.0-dev.8) (2026-12-11)

### Features

* **actions:** `isolate-series` shows only the tapped series ([#1264](https://github.com/RomRider/apexcharts-card/issues/1264)) ([c398881](https://github.com/RomRider/apexcharts-card/commit/c398881886f4c00ff0a6eb31e1ef81852b6caa86))
* **header:** `position`, `mode` and `size` of the header states ([#1266](https://github.com/RomRider/apexcharts-card/issues/1266)) ([a84f1f9](https://github.com/RomRider/apexcharts-card/commit/a84f1f9d2f3229f68b2b21db6ad44e2438e5e2b6))

  The header is now the card's legend, and you can shape it:

  - `header.position`: the states can sit in the header (`top`, the default), under the chart (`bottom`), or beside it (`left`, `right`). The title stays on top.
  - `header.mode`: `stacked` (the default), `compact` (name, value and stats on one line), or `table`: one row per series, with a column for each stat the series show in `header_stats`. Tapping or hovering a row toggles or highlights its series, as with the other modes.
  - `header.size`: `small`, `medium` or `large`, plus CSS variables (`--apexcharts-card-header-font-size` and others) for themes and card-mod.

  ![header mode: table](https://github.com/RomRider/apexcharts-card/blob/3d67ac812f7697d15ace9d4fdb5ccd637bdc42e8/docs/source/images/header_mode_table.png?raw=true)

* **now:** `EVAL:` label and color for the now marker ([#1262](https://github.com/RomRider/apexcharts-card/issues/1262)) ([0f054c2](https://github.com/RomRider/apexcharts-card/commit/0f054c2b50fad45e09ebe150085dab005b482aec)), closes [#1080](https://github.com/RomRider/apexcharts-card/issues/1080)

### Bug Fixes

* **annotations:** stat line and now labels outlined in the card's background ([#1263](https://github.com/RomRider/apexcharts-card/issues/1263)) ([97c9e2b](https://github.com/RomRider/apexcharts-card/commit/97c9e2bffab09ac06ee9895bf9987980fbf274a3))

### Documentation

* easier option tables, `show.in_legend` documented ([#1261](https://github.com/RomRider/apexcharts-card/issues/1261)) ([01673cc](https://github.com/RomRider/apexcharts-card/commit/01673ccf330030f8ad61ccab1dbdcd1507fd2083))
* no NEXT_VERSION in the docs, versions come from the versioned site ([#1265](https://github.com/RomRider/apexcharts-card/issues/1265)) ([8678629](https://github.com/RomRider/apexcharts-card/commit/86786294dc1495f1a0d904d3f27eb0912877140e))

## [3.0.0-dev.7](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.6...v3.0.0-dev.7) (2026-12-11)

### Features

* **header:** `diff_pct` stat, colored changes, and the change of each candle ([#1258](https://github.com/RomRider/apexcharts-card/issues/1258)) ([d93a266](https://github.com/RomRider/apexcharts-card/commit/d93a266f85aa6ad9bdaaae7f73d8748463ceecf2))
* **sync:** synchronized cards with `sync` (hover, range selector, zoom) ([#1259](https://github.com/RomRider/apexcharts-card/issues/1259)) ([db3f6de](https://github.com/RomRider/apexcharts-card/commit/db3f6de88997f1f4e3324fd29ef52ec7e7d1ed73)), closes [#703](https://github.com/RomRider/apexcharts-card/issues/703)

  Synchronized charts: cards with the same `sync.group` show the hovered time on each other (crosshair and tooltip), and share the range selector and the zoom. With `sync.follow: true`, one main card drives the others. Also: a zoomed chart stays zoomed when its data refreshes, a range selector with a single preset shows only its arrows, and clicking the text between the arrows brings the chart back to now. See the new "Synchronized cards" docs page.

* **zoom:** zoom into the chart, hold to zoom on phones ([#1260](https://github.com/RomRider/apexcharts-card/issues/1260)) ([e4b84f2](https://github.com/RomRider/apexcharts-card/commit/e4b84f208d3750962bcfa774c165d2c96dbb7300))

### Bug Fixes

* **tooltip:** the modern tooltip's dot sits on the series name's line ([#1257](https://github.com/RomRider/apexcharts-card/issues/1257)) ([5e7dd68](https://github.com/RomRider/apexcharts-card/commit/5e7dd68203346204a9b44340f9430c9339c7939a))

## [3.0.0-dev.6](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.5...v3.0.0-dev.6) (2026-12-11)

### Features

* **header:** `header.states_align` places the states in the header ([#1255](https://github.com/RomRider/apexcharts-card/issues/1255)) ([5bf4b6e](https://github.com/RomRider/apexcharts-card/commit/5bf4b6e6653d6fc8c6d08ade418c4ba1dc717e97)), closes [#1248](https://github.com/RomRider/apexcharts-card/issues/1248)
* **tooltip:** `modern_tooltip.custom` writes your own tooltip ([#1254](https://github.com/RomRider/apexcharts-card/issues/1254)) ([a472aa0](https://github.com/RomRider/apexcharts-card/commit/a472aa0614c33c53afd811722426c39a5a37a8a1))

  A custom tooltip that keeps the modern tooltip's behaviour, eg. a line under a series or the change from yesterday. See the `modern_tooltip` docs.


### Documentation

* the documentation moves to its own website, with examples and recipes ([#1253](https://github.com/RomRider/apexcharts-card/issues/1253)) ([13c0775](https://github.com/RomRider/apexcharts-card/commit/13c0775a196edd0e031463b599c494117ec3d915))

## [3.0.0-dev.5](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.4...v3.0.0-dev.5) (2026-12-11)

### Features

* **stats:** `show.chart_stats` draws stat lines in the chart, more stats for `header_stats` ([#1252](https://github.com/RomRider/apexcharts-card/issues/1252)) ([bd2c6a2](https://github.com/RomRider/apexcharts-card/commit/bd2c6a23149298e9afb0c58a58e59a527a65d865))
* **tooltip:** `show.in_tooltip: false` leaves a series out of the tooltip ([#1251](https://github.com/RomRider/apexcharts-card/issues/1251)) ([7852fb4](https://github.com/RomRider/apexcharts-card/commit/7852fb4255420ce49a996e0652efbe5c42ff8ae9)), closes [#1249](https://github.com/RomRider/apexcharts-card/issues/1249)

  A series with `show.in_tooltip: false` is left out of the tooltip, the modern one and ApexCharts' own, on time charts. Useful for an average or a threshold line you don't need to read on hover.

## [3.0.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.3...v3.0.0-dev.4) (2026-12-11)

### Bug Fixes

* charts show the right values with the cache, in timelines, and for past days or months from statistics ([#1246](https://github.com/RomRider/apexcharts-card/issues/1246)) ([5aa9bef](https://github.com/RomRider/apexcharts-card/commit/5aa9bef2cc37a6832782999e0b17d1df4b86eb61))

## [3.0.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.2...v3.0.0-dev.3) (2026-12-11)

### Bug Fixes

* **data_generator:** elements after the value of a point reach the chart again ([#1237](https://github.com/RomRider/apexcharts-card/issues/1237)) ([#1239](https://github.com/RomRider/apexcharts-card/issues/1239)) ([4b9ba2d](https://github.com/RomRider/apexcharts-card/commit/4b9ba2db1dbeae3bd796637da0e6b48ef75c45be))
* **data_generator:** points returned as {x, y, fillColor} objects draw again, with their own colour ([#1241](https://github.com/RomRider/apexcharts-card/issues/1241)) ([#1242](https://github.com/RomRider/apexcharts-card/issues/1242)) ([d934e40](https://github.com/RomRider/apexcharts-card/commit/d934e4048efccd8cf50c87af9e39b3dcfe4ae1cb))
* **data_generator:** points with a Date timestamp show again with time_delta or offset ([#1225](https://github.com/RomRider/apexcharts-card/issues/1225)) ([#1238](https://github.com/RomRider/apexcharts-card/issues/1238)) ([0a5ee44](https://github.com/RomRider/apexcharts-card/commit/0a5ee445b403f56294231fb7ffecdf0cc0b89504))
* **extremas:** the value at the start of the chart counts in the extremas and header stats ([#1244](https://github.com/RomRider/apexcharts-card/issues/1244)) ([580c2ea](https://github.com/RomRider/apexcharts-card/commit/580c2ea6c79d831f4d5136a6291deccc703e9067)), closes [#1234](https://github.com/RomRider/apexcharts-card/issues/1234) [#1234](https://github.com/RomRider/apexcharts-card/issues/1234)

  The header stats and extremas now include the value at the start of the chart and its first group_by bucket.
  `diff` is the last value minus the value at the start of the chart.

* **touch:** the modern tooltip follows the finger, and picking a range preset keeps a pop-up's scroll position ([#1240](https://github.com/RomRider/apexcharts-card/issues/1240)) ([584643d](https://github.com/RomRider/apexcharts-card/commit/584643dcfdd3637ae69be7834c2601382a088414))

## [3.0.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v3.0.0-dev.1...v3.0.0-dev.2) (2026-12-11)

### Bug Fixes

* **statistics:** no extra period before or after the chart ([#1236](https://github.com/RomRider/apexcharts-card/issues/1236)) ([07a5482](https://github.com/RomRider/apexcharts-card/commit/07a548256bb544bc80b615959ba53375433627f1))

## [3.0.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v2.5.1...v3.0.0-dev.1) (2026-12-11)

### ⚠ BREAKING CHANGES

* cards without `layout` now use the `modern` layout (`layout: classic` gives the previous look), and the header with colored states is shown by default (`header.show`, `show_states` and `colorize_states` default to `true`). `color_threshold`, `brush` (any series with `show.in_brush`) and `show.hidden_by_default` apply without their `experimental` flag.
* **tooltip:** charts over time get the new tooltip by default. It follows the mouse, highlights the points it lists, and replaces ApexCharts' hover marker and its highlight of the nearest column. Settings of ApexCharts' tooltip in `apex_config`, like `tooltip.shared` or `tooltip.intersect`, may not apply to it. To keep ApexCharts' own tooltip, set `modern_tooltip: { enabled: false }`. A chart that sets `tooltip.custom` or `tooltip.x.format` in `apex_config` keeps it as before.

### Features

* **header:** `header.icon` shows an icon before the title ([#1235](https://github.com/RomRider/apexcharts-card/issues/1235)) ([469e9e3](https://github.com/RomRider/apexcharts-card/commit/469e9e3a18cabcaf94058d42c113f900e1ad2132))
* **layout:** hovering a series in the modern header fades the others ([#1230](https://github.com/RomRider/apexcharts-card/issues/1230)) ([79eb2a5](https://github.com/RomRider/apexcharts-card/commit/79eb2a5dbc59a18ff7c82c719c055a2eee9cf157))
* **layout:** new `modern` layout, with the header as its legend ([#1227](https://github.com/RomRider/apexcharts-card/issues/1227)) ([cdc69dd](https://github.com/RomRider/apexcharts-card/commit/cdc69ddc2ca9e36af64968076731507790224a88))

  A new `modern` layout gives your charts the look of Home Assistant's own charts:
  thin lines, areas that fade out, rounded columns and a light grid. The header
  can now be the legend: a tap on a series hides or shows it, with the new
  `toggle-series` action, which works with every layout. Also new:
  `show.header_stats` for min, average or max under a series' state, and series
  `z_index` to choose which series is drawn in front.

  ![modern](https://github.com/RomRider/apexcharts-card/blob/63791e32d087b06a95abb581fc54cb0f0e6af961/docs/modern.png?raw=true)

* modern layout, header and colored states by default; color_threshold, brush and hidden_by_default leave experimental ([#1233](https://github.com/RomRider/apexcharts-card/issues/1233)) ([7e96d58](https://github.com/RomRider/apexcharts-card/commit/7e96d58707e1f82fd365574cbd07800771029818))

  New cards and cards without these options now get the `modern` layout and a header that shows each series' state in its color. The header then acts as the legend, so the legend is hidden. To keep the old look, set `layout: classic` and `header: { show: false }`. `color_threshold`, `brush` and `hidden_by_default` work without the `experimental` flags, which are now ignored.

* **tooltip:** the modern tooltip shows the day when the chart covers more than one day ([#1232](https://github.com/RomRider/apexcharts-card/issues/1232)) ([d4de748](https://github.com/RomRider/apexcharts-card/commit/d4de74845ea24218d9e393cd717b4ece53ad0520))
* **tooltip:** the tooltip shows every series at the time under the mouse ([#1229](https://github.com/RomRider/apexcharts-card/issues/1229)) ([5a0e9b0](https://github.com/RomRider/apexcharts-card/commit/5a0e9b096a0cc046455b49e3c82e8cebc6d5db90))

  The tooltip of a chart over time now lists every series at the time under the
  mouse, even a column drawn behind an area, and highlights the points it shows.
  The new `modern_tooltip` option turns it off, or sets the format of its time.


### Bug Fixes

* **brush:** the brush stays inside the card in a sections view ([#1223](https://github.com/RomRider/apexcharts-card/issues/1223)) ([a778aec](https://github.com/RomRider/apexcharts-card/commit/a778aec8ad2066fe253aca755d911970bf93d807)), closes [#966](https://github.com/RomRider/apexcharts-card/issues/966)

## [2.5.1](https://github.com/RomRider/apexcharts-card/compare/v2.5.0...v2.5.1) (2026-12-10)

### Bug Fixes

* **statistics:** every missing period is its own gap, so fill options cover all of it ([#1221](https://github.com/RomRider/apexcharts-card/issues/1221)) ([b8ceeb8](https://github.com/RomRider/apexcharts-card/commit/b8ceeb8d519e1ed0601e52718030a432c3b863a1))

## [2.5.0](https://github.com/RomRider/apexcharts-card/compare/v2.4.0...v2.5.0) (2026-12-10)

### Features

* **editor:** set up the card in Home Assistant's visual editor ([#1219](https://github.com/RomRider/apexcharts-card/issues/1219)) ([575eff8](https://github.com/RomRider/apexcharts-card/commit/575eff8c1e317e07489700c2811122870863bc4a))
* **sections:** the card fills its cell of a sections view without section_mode ([#1218](https://github.com/RomRider/apexcharts-card/issues/1218)) ([abdeebc](https://github.com/RomRider/apexcharts-card/commit/abdeebcdce2a0454dc52c126823f5842f11a812e))

### Bug Fixes

* **actions:** Home Assistant performs the card's actions, so all of its actions and options work ([#1220](https://github.com/RomRider/apexcharts-card/issues/1220)) ([bcacd1b](https://github.com/RomRider/apexcharts-card/commit/bcacd1b9b491a6cd8ca4f9ad84c04a5f2b734cde))
* **layout:** the chart no longer jumps sideways at every update in a sidebar view ([#1216](https://github.com/RomRider/apexcharts-card/issues/1216)) ([81d2dae](https://github.com/RomRider/apexcharts-card/commit/81d2daea1c9572ef4e6f2740934b22a14ea74ca2)), closes [#1213](https://github.com/RomRider/apexcharts-card/issues/1213)
* **legend:** column series show their last value again instead of N/A ([#1211](https://github.com/RomRider/apexcharts-card/issues/1211)) ([1b8fe5a](https://github.com/RomRider/apexcharts-card/commit/1b8fe5a8781b8394080f09727eb9a5b587337809)), closes [#1210](https://github.com/RomRider/apexcharts-card/issues/1210)
* **offset:** with a month or year offset, each point lands on its own date ([#1214](https://github.com/RomRider/apexcharts-card/issues/1214)) ([82ba32c](https://github.com/RomRider/apexcharts-card/commit/82ba32cabcff137259b5d07fba617e1fd23f0ecf))
* **rangeArea:** a band from two entities follows the series' group_by, and each edge can have its own ([#1215](https://github.com/RomRider/apexcharts-card/issues/1215)) ([d4a2d53](https://github.com/RomRider/apexcharts-card/commit/d4a2d530200ca299726015bbb42316a53ba27bbf)), closes [#1212](https://github.com/RomRider/apexcharts-card/issues/1212)
* **statistics:** a period without statistics is a gap, and follows fill_raw ([#1217](https://github.com/RomRider/apexcharts-card/issues/1217)) ([5a55627](https://github.com/RomRider/apexcharts-card/commit/5a55627cfb48e068da747756f40f19deb36bdc6d)), closes [#1032](https://github.com/RomRider/apexcharts-card/issues/1032)

## [2.5.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v2.5.0-dev.1...v2.5.0-dev.2) (2026-12-10)

### Bug Fixes

* **actions:** Home Assistant performs the card's actions, so all of its actions and options work ([#1220](https://github.com/RomRider/apexcharts-card/issues/1220)) ([bcacd1b](https://github.com/RomRider/apexcharts-card/commit/bcacd1b9b491a6cd8ca4f9ad84c04a5f2b734cde))

## [2.5.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v2.4.1-dev.1...v2.5.0-dev.1) (2026-12-10)

### Features

* **editor:** set up the card in Home Assistant's visual editor ([#1219](https://github.com/RomRider/apexcharts-card/issues/1219)) ([575eff8](https://github.com/RomRider/apexcharts-card/commit/575eff8c1e317e07489700c2811122870863bc4a))
* **sections:** the card fills its cell of a sections view without section_mode ([#1218](https://github.com/RomRider/apexcharts-card/issues/1218)) ([abdeebc](https://github.com/RomRider/apexcharts-card/commit/abdeebcdce2a0454dc52c126823f5842f11a812e))

### Bug Fixes

* **statistics:** a period without statistics is a gap, and follows fill_raw ([#1217](https://github.com/RomRider/apexcharts-card/issues/1217)) ([5a55627](https://github.com/RomRider/apexcharts-card/commit/5a55627cfb48e068da747756f40f19deb36bdc6d)), closes [#1032](https://github.com/RomRider/apexcharts-card/issues/1032)

## [2.4.1-dev.1](https://github.com/RomRider/apexcharts-card/compare/v2.4.0...v2.4.1-dev.1) (2026-12-10)

### Bug Fixes

* **layout:** the chart no longer jumps sideways at every update in a sidebar view ([#1216](https://github.com/RomRider/apexcharts-card/issues/1216)) ([81d2dae](https://github.com/RomRider/apexcharts-card/commit/81d2daea1c9572ef4e6f2740934b22a14ea74ca2)), closes [#1213](https://github.com/RomRider/apexcharts-card/issues/1213)
* **legend:** column series show their last value again instead of N/A ([#1211](https://github.com/RomRider/apexcharts-card/issues/1211)) ([1b8fe5a](https://github.com/RomRider/apexcharts-card/commit/1b8fe5a8781b8394080f09727eb9a5b587337809)), closes [#1210](https://github.com/RomRider/apexcharts-card/issues/1210)
* **offset:** with a month or year offset, each point lands on its own date ([#1214](https://github.com/RomRider/apexcharts-card/issues/1214)) ([82ba32c](https://github.com/RomRider/apexcharts-card/commit/82ba32cabcff137259b5d07fba617e1fd23f0ecf))
* **rangeArea:** a band from two entities follows the series' group_by, and each edge can have its own ([#1215](https://github.com/RomRider/apexcharts-card/issues/1215)) ([d4a2d53](https://github.com/RomRider/apexcharts-card/commit/d4a2d530200ca299726015bbb42316a53ba27bbf)), closes [#1212](https://github.com/RomRider/apexcharts-card/issues/1212)

## [2.4.0](https://github.com/RomRider/apexcharts-card/compare/v2.3.0...v2.4.0) (2026-12-10)

### Features

* **apex_config:** `EVAL:` code can read the states of any entity with `hass` ([#1167](https://github.com/RomRider/apexcharts-card/issues/1167)) ([31ed6e7](https://github.com/RomRider/apexcharts-card/commit/31ed6e7464a7cacc24e5a7caa10e1785aa6deab4)), closes [#615](https://github.com/RomRider/apexcharts-card/issues/615) [#338](https://github.com/RomRider/apexcharts-card/issues/338)
* **card picker:** suggest the card for numeric entities ([#1090](https://github.com/RomRider/apexcharts-card/issues/1090)) ([ebcb81e](https://github.com/RomRider/apexcharts-card/commit/ebcb81e8e79eff8dd8b10dcf0281329d1dad712a))
* **chart_type:** `timeline` shows the states of any entity over time, one row per entity ([#1170](https://github.com/RomRider/apexcharts-card/issues/1170)) ([bd0fd91](https://github.com/RomRider/apexcharts-card/commit/bd0fd9134ac89974d425c69bff68c6ddc71e96e9)), closes [#109](https://github.com/RomRider/apexcharts-card/issues/109)
* **color_threshold:** a threshold `value` can be a percentage, an entity or `EVAL:` code ([#1175](https://github.com/RomRider/apexcharts-card/issues/1175)) ([a912f22](https://github.com/RomRider/apexcharts-card/commit/a912f221022040b2e6f13dea6db350857da4ac44)), closes [#312](https://github.com/RomRider/apexcharts-card/issues/312) [#657](https://github.com/RomRider/apexcharts-card/issues/657) [#595](https://github.com/RomRider/apexcharts-card/issues/595) [#268](https://github.com/RomRider/apexcharts-card/issues/268)
* **extremas:** show the min label below the line ([#1189](https://github.com/RomRider/apexcharts-card/issues/1189)) ([6e905db](https://github.com/RomRider/apexcharts-card/commit/6e905db34288fb141d98ce5df48e4826318ca9f6)), closes [#1010](https://github.com/RomRider/apexcharts-card/issues/1010)
* **group_by:** `align` draws each bucket at the start, middle or end of its period ([#1166](https://github.com/RomRider/apexcharts-card/issues/1166)) ([3bff548](https://github.com/RomRider/apexcharts-card/commit/3bff5480e0f92faf3d62c4fcac116f0898fc6271)), closes [#811](https://github.com/RomRider/apexcharts-card/issues/811) [#870](https://github.com/RomRider/apexcharts-card/issues/870)
* **group_by:** month, year, week and day durations follow the calendar ([#1162](https://github.com/RomRider/apexcharts-card/issues/1162)) ([4594219](https://github.com/RomRider/apexcharts-card/commit/4594219ac6f768c1206432f993428dfae86d09aa))
* **group_by:** new `increase` function for counters that reset ([#1198](https://github.com/RomRider/apexcharts-card/issues/1198)) ([3d55488](https://github.com/RomRider/apexcharts-card/commit/3d55488f59208353993a58100b389b4e85f1fa88)), closes [#1099](https://github.com/RomRider/apexcharts-card/issues/1099) [#636](https://github.com/RomRider/apexcharts-card/issues/636)
* **group_by:** time_avg, the average weighted by how long each state lasted ([#1207](https://github.com/RomRider/apexcharts-card/issues/1207)) ([fe3df4c](https://github.com/RomRider/apexcharts-card/commit/fe3df4cdbed85686af1dd7b6a8b8e4d31f357afd))
* **legend:** `legend_value` can show the value now, or the entity's own state ([#1173](https://github.com/RomRider/apexcharts-card/issues/1173)) ([80a2f8b](https://github.com/RomRider/apexcharts-card/commit/80a2f8bdc4aff544b2a89d599a090d5645cbb251)), closes [#828](https://github.com/RomRider/apexcharts-card/issues/828)
* **locales:** add Tajik and match Home Assistant's regional languages ([#1188](https://github.com/RomRider/apexcharts-card/issues/1188)) ([61300ed](https://github.com/RomRider/apexcharts-card/commit/61300edd4cfbb9719fdb25cc893f2e3f0bded705))
* **name:** show series names the same way as Home Assistant ([#1191](https://github.com/RomRider/apexcharts-card/issues/1191)) ([2e9d8cb](https://github.com/RomRider/apexcharts-card/commit/2e9d8cb15e2d5c288bc15c8a5fe6666b44ae684f))
* **range_selector:** buttons or a dropdown to switch between periods, and arrows to go back in time ([#1178](https://github.com/RomRider/apexcharts-card/issues/1178)) ([0ef4dab](https://github.com/RomRider/apexcharts-card/commit/0ef4dabd9202c2b0fccdc997480de1ca3340ba3a)), closes [#620](https://github.com/RomRider/apexcharts-card/issues/620) [#1068](https://github.com/RomRider/apexcharts-card/issues/1068) [#871](https://github.com/RomRider/apexcharts-card/issues/871) [#735](https://github.com/RomRider/apexcharts-card/issues/735) [#628](https://github.com/RomRider/apexcharts-card/issues/628) [#344](https://github.com/RomRider/apexcharts-card/issues/344) [#290](https://github.com/RomRider/apexcharts-card/issues/290) [#439](https://github.com/RomRider/apexcharts-card/issues/439)
* **rangeArea:** a band from the min to the max of long-term statistics ([#1179](https://github.com/RomRider/apexcharts-card/issues/1179)) ([f30a54c](https://github.com/RomRider/apexcharts-card/commit/f30a54c0507dfe0fdc3549670ed4f823db1865a1)), closes [#1101](https://github.com/RomRider/apexcharts-card/issues/1101) [#510](https://github.com/RomRider/apexcharts-card/issues/510) [#557](https://github.com/RomRider/apexcharts-card/issues/557) [#687](https://github.com/RomRider/apexcharts-card/issues/687) [#833](https://github.com/RomRider/apexcharts-card/issues/833) [#1046](https://github.com/RomRider/apexcharts-card/issues/1046)
* **rangeArea:** draw a band from a data_generator ([#1203](https://github.com/RomRider/apexcharts-card/issues/1203)) ([020674c](https://github.com/RomRider/apexcharts-card/commit/020674c9b14be40472cc89d4d6f33f7eade3da6e))
* **rangeArea:** draw the band between two entities or attributes ([#1204](https://github.com/RomRider/apexcharts-card/issues/1204)) ([3789a57](https://github.com/RomRider/apexcharts-card/commit/3789a573fe59c7bed06db24ed46a792a1ff0e054))
* **series:** candlestick series, a candle per period from the history, statistics or a data_generator ([#1208](https://github.com/RomRider/apexcharts-card/issues/1208)) ([ab1a3ce](https://github.com/RomRider/apexcharts-card/commit/ab1a3ce10b42d1c04a4577ec9ca5de856096a6b6))
* **span:** graph_span and offsets in months and years follow the calendar ([#1163](https://github.com/RomRider/apexcharts-card/issues/1163)) ([f29682c](https://github.com/RomRider/apexcharts-card/commit/f29682c07274e973e5665d3a202c8164e1bf1908))
* **statistics:** read statistics that have no entity, like those imported by utility integrations ([#1177](https://github.com/RomRider/apexcharts-card/issues/1177)) ([0f829fb](https://github.com/RomRider/apexcharts-card/commit/0f829fbb44cdc83106494965c1c2aea7b546f23e)), closes [#707](https://github.com/RomRider/apexcharts-card/issues/707) [#663](https://github.com/RomRider/apexcharts-card/issues/663)
* **yaxis:** `min` and `max` can follow an entity or be a function, with `hass` ([#1168](https://github.com/RomRider/apexcharts-card/issues/1168)) ([969d22e](https://github.com/RomRider/apexcharts-card/commit/969d22e0c1c260a45b74dd13d0a922386337a063)), closes [#27](https://github.com/RomRider/apexcharts-card/issues/27) [#1052](https://github.com/RomRider/apexcharts-card/issues/1052)

### Bug Fixes

* **actions:** a confirmation with exemptions works while Home Assistant is loading ([#1187](https://github.com/RomRider/apexcharts-card/issues/1187)) ([b98faf2](https://github.com/RomRider/apexcharts-card/commit/b98faf2424355cb4acc04c077ebff6f795b3b3b2))
* **brush:** the brush draws the dashes of its own series ([#1172](https://github.com/RomRider/apexcharts-card/issues/1172)) ([8d9900c](https://github.com/RomRider/apexcharts-card/commit/8d9900c91f048db883990ff9553ad25e3517add0))
* charts no longer stay empty after leaving a view while they load ([#1197](https://github.com/RomRider/apexcharts-card/issues/1197)) ([2a2f66c](https://github.com/RomRider/apexcharts-card/commit/2a2f66c2c3e0eb4770bafb3385454494622b4715))
* **color_threshold:** area fills of every series change colour at the right values ([#1190](https://github.com/RomRider/apexcharts-card/issues/1190)) ([6532790](https://github.com/RomRider/apexcharts-card/commit/65327906864dd9a620ac10c9f034c6150b222296))
* **color_threshold:** columns no longer get a grey border ([#1159](https://github.com/RomRider/apexcharts-card/issues/1159)) ([a0f7b23](https://github.com/RomRider/apexcharts-card/commit/a0f7b234d81a4c8b7204e52f69e015c587630ae2)), closes [#a8a8a8](https://github.com/RomRider/apexcharts-card/issues/a8a8a8) [#729](https://github.com/RomRider/apexcharts-card/issues/729)
* **colors:** transparent and semi-transparent colors keep their transparency ([#1169](https://github.com/RomRider/apexcharts-card/issues/1169)) ([50e75ba](https://github.com/RomRider/apexcharts-card/commit/50e75bae2a0b13db76991d60b808d0f62668f936))
* **column:** a single column is no longer drawn several days wide ([#1161](https://github.com/RomRider/apexcharts-card/issues/1161)) ([c595d65](https://github.com/RomRider/apexcharts-card/commit/c595d652edeee031e37e695b85d1c768b63c1673)), closes [#1130](https://github.com/RomRider/apexcharts-card/issues/1130)
* **group_by:** start_with_last counts a state right on the bucket start, and ignores fill values ([#1206](https://github.com/RomRider/apexcharts-card/issues/1206)) ([b9d486f](https://github.com/RomRider/apexcharts-card/commit/b9d486f386ce77740a2b7fe7fa22c7b270691088)), closes [#340](https://github.com/RomRider/apexcharts-card/issues/340)
* **layout:** the chart shrinks when the card gets narrower ([#1180](https://github.com/RomRider/apexcharts-card/issues/1180)) ([3b8b7e3](https://github.com/RomRider/apexcharts-card/commit/3b8b7e3bc7f0a7953d3889c61d6eb89054f31664))
* **series:** show the unit again for series with a `show:` block ([#1158](https://github.com/RomRider/apexcharts-card/issues/1158)) ([d8dcfdf](https://github.com/RomRider/apexcharts-card/commit/d8dcfdf1167f93927575787169d52b219831bd80)), closes [#1157](https://github.com/RomRider/apexcharts-card/issues/1157)
* **show:** before_now shows the last value when the data stops before now ([#1193](https://github.com/RomRider/apexcharts-card/issues/1193)) ([211a2da](https://github.com/RomRider/apexcharts-card/commit/211a2da4b1b653ac7daf283412504cdb1ed3e600))
* the chart no longer misses a state change that comes during an update ([#1194](https://github.com/RomRider/apexcharts-card/issues/1194)) ([96987b3](https://github.com/RomRider/apexcharts-card/commit/96987b35fa411df3c41f08427aca2b21658b1851))
* **yaxis:** `forceNiceScale` rounds the y-axis to nice values again ([#1165](https://github.com/RomRider/apexcharts-card/issues/1165)) ([452aa0f](https://github.com/RomRider/apexcharts-card/commit/452aa0f53be39b851d47a99e4f6cdcd4ba658553)), closes [#738](https://github.com/RomRider/apexcharts-card/issues/738)
* **yaxis:** hiding a series keeps its y-axis, and stacked charts work with `yaxis` ([#1160](https://github.com/RomRider/apexcharts-card/issues/1160)) ([8c99d0a](https://github.com/RomRider/apexcharts-card/commit/8c99d0a0acd9dec5224c471634d1a41dfe3fe87d)), closes [#599](https://github.com/RomRider/apexcharts-card/issues/599) [#1031](https://github.com/RomRider/apexcharts-card/issues/1031) [#805](https://github.com/RomRider/apexcharts-card/issues/805) [#898](https://github.com/RomRider/apexcharts-card/issues/898) [#827](https://github.com/RomRider/apexcharts-card/issues/827)

### Documentation

* **group_by:** how to shift the buckets, for all series or a single one ([#1199](https://github.com/RomRider/apexcharts-card/issues/1199)) ([cc49682](https://github.com/RomRider/apexcharts-card/commit/cc496823c1f4b944220403590d5fbb108afbf4db))
* **rangeArea:** a picture of the min/max band ([#1185](https://github.com/RomRider/apexcharts-card/issues/1185)) ([0da73cf](https://github.com/RomRider/apexcharts-card/commit/0da73cff090639569994b1a8cf746247a2386e64))

## [2.4.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v2.4.0-dev.3...v2.4.0-dev.4) (2026-12-09)

### Features

* **card picker:** suggest the card for numeric entities ([#1090](https://github.com/RomRider/apexcharts-card/issues/1090)) ([ebcb81e](https://github.com/RomRider/apexcharts-card/commit/ebcb81e8e79eff8dd8b10dcf0281329d1dad712a))
* **extremas:** show the min label below the line ([#1189](https://github.com/RomRider/apexcharts-card/issues/1189)) ([6e905db](https://github.com/RomRider/apexcharts-card/commit/6e905db34288fb141d98ce5df48e4826318ca9f6)), closes [#1010](https://github.com/RomRider/apexcharts-card/issues/1010)
* **group_by:** new `increase` function for counters that reset ([#1198](https://github.com/RomRider/apexcharts-card/issues/1198)) ([3d55488](https://github.com/RomRider/apexcharts-card/commit/3d55488f59208353993a58100b389b4e85f1fa88)), closes [#1099](https://github.com/RomRider/apexcharts-card/issues/1099) [#636](https://github.com/RomRider/apexcharts-card/issues/636)
* **locales:** add Tajik and match Home Assistant's regional languages ([#1188](https://github.com/RomRider/apexcharts-card/issues/1188)) ([61300ed](https://github.com/RomRider/apexcharts-card/commit/61300edd4cfbb9719fdb25cc893f2e3f0bded705))
* **name:** show series names the same way as Home Assistant ([#1191](https://github.com/RomRider/apexcharts-card/issues/1191)) ([2e9d8cb](https://github.com/RomRider/apexcharts-card/commit/2e9d8cb15e2d5c288bc15c8a5fe6666b44ae684f))

### Bug Fixes

* **actions:** a confirmation with exemptions works while Home Assistant is loading ([#1187](https://github.com/RomRider/apexcharts-card/issues/1187)) ([b98faf2](https://github.com/RomRider/apexcharts-card/commit/b98faf2424355cb4acc04c077ebff6f795b3b3b2))
* charts no longer stay empty after leaving a view while they load ([#1197](https://github.com/RomRider/apexcharts-card/issues/1197)) ([2a2f66c](https://github.com/RomRider/apexcharts-card/commit/2a2f66c2c3e0eb4770bafb3385454494622b4715))
* **color_threshold:** area fills of every series change colour at the right values ([#1190](https://github.com/RomRider/apexcharts-card/issues/1190)) ([6532790](https://github.com/RomRider/apexcharts-card/commit/65327906864dd9a620ac10c9f034c6150b222296))
* **layout:** the chart shrinks when the card gets narrower ([#1180](https://github.com/RomRider/apexcharts-card/issues/1180)) ([3b8b7e3](https://github.com/RomRider/apexcharts-card/commit/3b8b7e3bc7f0a7953d3889c61d6eb89054f31664))
* **show:** before_now shows the last value when the data stops before now ([#1193](https://github.com/RomRider/apexcharts-card/issues/1193)) ([211a2da](https://github.com/RomRider/apexcharts-card/commit/211a2da4b1b653ac7daf283412504cdb1ed3e600))
* the chart no longer misses a state change that comes during an update ([#1194](https://github.com/RomRider/apexcharts-card/issues/1194)) ([96987b3](https://github.com/RomRider/apexcharts-card/commit/96987b35fa411df3c41f08427aca2b21658b1851))

### Documentation

* **group_by:** how to shift the buckets, for all series or a single one ([#1199](https://github.com/RomRider/apexcharts-card/issues/1199)) ([cc49682](https://github.com/RomRider/apexcharts-card/commit/cc496823c1f4b944220403590d5fbb108afbf4db))
* **rangeArea:** a picture of the min/max band ([#1185](https://github.com/RomRider/apexcharts-card/issues/1185)) ([0da73cf](https://github.com/RomRider/apexcharts-card/commit/0da73cff090639569994b1a8cf746247a2386e64))

## [2.4.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v2.4.0-dev.2...v2.4.0-dev.3) (2026-12-09)

### Features

* **color_threshold:** a threshold `value` can be a percentage, an entity or `EVAL:` code ([#1175](https://github.com/RomRider/apexcharts-card/issues/1175)) ([a912f22](https://github.com/RomRider/apexcharts-card/commit/a912f221022040b2e6f13dea6db350857da4ac44)), closes [#312](https://github.com/RomRider/apexcharts-card/issues/312) [#657](https://github.com/RomRider/apexcharts-card/issues/657) [#595](https://github.com/RomRider/apexcharts-card/issues/595) [#268](https://github.com/RomRider/apexcharts-card/issues/268)
* **legend:** `legend_value` can show the value now, or the entity's own state ([#1173](https://github.com/RomRider/apexcharts-card/issues/1173)) ([80a2f8b](https://github.com/RomRider/apexcharts-card/commit/80a2f8bdc4aff544b2a89d599a090d5645cbb251)), closes [#828](https://github.com/RomRider/apexcharts-card/issues/828)
* **range_selector:** buttons or a dropdown to switch between periods, and arrows to go back in time ([#1178](https://github.com/RomRider/apexcharts-card/issues/1178)) ([0ef4dab](https://github.com/RomRider/apexcharts-card/commit/0ef4dabd9202c2b0fccdc997480de1ca3340ba3a)), closes [#620](https://github.com/RomRider/apexcharts-card/issues/620) [#1068](https://github.com/RomRider/apexcharts-card/issues/1068) [#871](https://github.com/RomRider/apexcharts-card/issues/871) [#735](https://github.com/RomRider/apexcharts-card/issues/735) [#628](https://github.com/RomRider/apexcharts-card/issues/628) [#344](https://github.com/RomRider/apexcharts-card/issues/344) [#290](https://github.com/RomRider/apexcharts-card/issues/290) [#439](https://github.com/RomRider/apexcharts-card/issues/439)
* **rangeArea:** a band from the min to the max of long-term statistics ([#1179](https://github.com/RomRider/apexcharts-card/issues/1179)) ([f30a54c](https://github.com/RomRider/apexcharts-card/commit/f30a54c0507dfe0fdc3549670ed4f823db1865a1)), closes [#1101](https://github.com/RomRider/apexcharts-card/issues/1101) [#510](https://github.com/RomRider/apexcharts-card/issues/510) [#557](https://github.com/RomRider/apexcharts-card/issues/557) [#687](https://github.com/RomRider/apexcharts-card/issues/687) [#833](https://github.com/RomRider/apexcharts-card/issues/833) [#1046](https://github.com/RomRider/apexcharts-card/issues/1046)
* **statistics:** read statistics that have no entity, like those imported by utility integrations ([#1177](https://github.com/RomRider/apexcharts-card/issues/1177)) ([0f829fb](https://github.com/RomRider/apexcharts-card/commit/0f829fbb44cdc83106494965c1c2aea7b546f23e)), closes [#707](https://github.com/RomRider/apexcharts-card/issues/707) [#663](https://github.com/RomRider/apexcharts-card/issues/663)

### Bug Fixes

* **brush:** the brush draws the dashes of its own series ([#1172](https://github.com/RomRider/apexcharts-card/issues/1172)) ([8d9900c](https://github.com/RomRider/apexcharts-card/commit/8d9900c91f048db883990ff9553ad25e3517add0))

## [2.4.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v2.4.0-dev.1...v2.4.0-dev.2) (2026-12-09)

### Features

* **apex_config:** `EVAL:` code can read the states of any entity with `hass` ([#1167](https://github.com/RomRider/apexcharts-card/issues/1167)) ([31ed6e7](https://github.com/RomRider/apexcharts-card/commit/31ed6e7464a7cacc24e5a7caa10e1785aa6deab4)), closes [#615](https://github.com/RomRider/apexcharts-card/issues/615) [#338](https://github.com/RomRider/apexcharts-card/issues/338)
* **chart_type:** `timeline` shows the states of any entity over time, one row per entity ([#1170](https://github.com/RomRider/apexcharts-card/issues/1170)) ([bd0fd91](https://github.com/RomRider/apexcharts-card/commit/bd0fd9134ac89974d425c69bff68c6ddc71e96e9)), closes [#109](https://github.com/RomRider/apexcharts-card/issues/109)
* **yaxis:** `min` and `max` can follow an entity or be a function, with `hass` ([#1168](https://github.com/RomRider/apexcharts-card/issues/1168)) ([969d22e](https://github.com/RomRider/apexcharts-card/commit/969d22e0c1c260a45b74dd13d0a922386337a063)), closes [#27](https://github.com/RomRider/apexcharts-card/issues/27) [#1052](https://github.com/RomRider/apexcharts-card/issues/1052)

### Bug Fixes

* **colors:** transparent and semi-transparent colors keep their transparency ([#1169](https://github.com/RomRider/apexcharts-card/issues/1169)) ([50e75ba](https://github.com/RomRider/apexcharts-card/commit/50e75bae2a0b13db76991d60b808d0f62668f936))

## [2.4.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v2.3.0...v2.4.0-dev.1) (2026-12-09)

### Features

* **group_by:** `align` draws each bucket at the start, middle or end of its period ([#1166](https://github.com/RomRider/apexcharts-card/issues/1166)) ([3bff548](https://github.com/RomRider/apexcharts-card/commit/3bff5480e0f92faf3d62c4fcac116f0898fc6271)), closes [#811](https://github.com/RomRider/apexcharts-card/issues/811) [#870](https://github.com/RomRider/apexcharts-card/issues/870)
* **group_by:** month, year, week and day durations follow the calendar ([#1162](https://github.com/RomRider/apexcharts-card/issues/1162)) ([4594219](https://github.com/RomRider/apexcharts-card/commit/4594219ac6f768c1206432f993428dfae86d09aa))
* **span:** graph_span and offsets in months and years follow the calendar ([#1163](https://github.com/RomRider/apexcharts-card/issues/1163)) ([f29682c](https://github.com/RomRider/apexcharts-card/commit/f29682c07274e973e5665d3a202c8164e1bf1908))

### Bug Fixes

* **color_threshold:** columns no longer get a grey border ([#1159](https://github.com/RomRider/apexcharts-card/issues/1159)) ([a0f7b23](https://github.com/RomRider/apexcharts-card/commit/a0f7b234d81a4c8b7204e52f69e015c587630ae2)), closes [#a8a8a8](https://github.com/RomRider/apexcharts-card/issues/a8a8a8) [#729](https://github.com/RomRider/apexcharts-card/issues/729)
* **column:** a single column is no longer drawn several days wide ([#1161](https://github.com/RomRider/apexcharts-card/issues/1161)) ([c595d65](https://github.com/RomRider/apexcharts-card/commit/c595d652edeee031e37e695b85d1c768b63c1673)), closes [#1130](https://github.com/RomRider/apexcharts-card/issues/1130)
* **series:** show the unit again for series with a `show:` block ([#1158](https://github.com/RomRider/apexcharts-card/issues/1158)) ([d8dcfdf](https://github.com/RomRider/apexcharts-card/commit/d8dcfdf1167f93927575787169d52b219831bd80)), closes [#1157](https://github.com/RomRider/apexcharts-card/issues/1157)
* **yaxis:** `forceNiceScale` rounds the y-axis to nice values again ([#1165](https://github.com/RomRider/apexcharts-card/issues/1165)) ([452aa0f](https://github.com/RomRider/apexcharts-card/commit/452aa0f53be39b851d47a99e4f6cdcd4ba658553)), closes [#738](https://github.com/RomRider/apexcharts-card/issues/738)
* **yaxis:** hiding a series keeps its y-axis, and stacked charts work with `yaxis` ([#1160](https://github.com/RomRider/apexcharts-card/issues/1160)) ([8c99d0a](https://github.com/RomRider/apexcharts-card/commit/8c99d0a0acd9dec5224c471634d1a41dfe3fe87d)), closes [#599](https://github.com/RomRider/apexcharts-card/issues/599) [#1031](https://github.com/RomRider/apexcharts-card/issues/1031) [#805](https://github.com/RomRider/apexcharts-card/issues/805) [#898](https://github.com/RomRider/apexcharts-card/issues/898) [#827](https://github.com/RomRider/apexcharts-card/issues/827)

## [2.3.0](https://github.com/RomRider/apexcharts-card/compare/v2.2.4...v2.3.0) (2026-12-08)

### Features

* **series:** show unit before the value with `unit: before_value` ([#949](https://github.com/RomRider/apexcharts-card/issues/949)) ([97447eb](https://github.com/RomRider/apexcharts-card/commit/97447eb5d1856aa4bd395c19af80c11add0d1fbc))

### Bug Fixes

* **actions:** header and title actions work again when a hold action is set, with Home Assistant's ripple ([#1149](https://github.com/RomRider/apexcharts-card/issues/1149)) ([3e489ea](https://github.com/RomRider/apexcharts-card/commit/3e489ea4f5abb4f633d266faec440e630f88a070))
* **apex_config:** an empty key in apex_config no longer breaks the card ([#1144](https://github.com/RomRider/apexcharts-card/issues/1144)) ([6c69703](https://github.com/RomRider/apexcharts-card/commit/6c69703300016f2719359ff417a11e403ccae2bd))
* **apex_config:** arrays replace the card's defaults instead of being appended ([#1140](https://github.com/RomRider/apexcharts-card/issues/1140)) ([da5746c](https://github.com/RomRider/apexcharts-card/commit/da5746c333ab1a88f6e40a9321976815387eeeae))
* **brush:** brush series keep their own colours ([#1141](https://github.com/RomRider/apexcharts-card/issues/1141)) ([04f5be5](https://github.com/RomRider/apexcharts-card/commit/04f5be583708c142e76b6d533bab45dd163738bd))
* **brush:** keep the main chart on the brush selection across data refreshes ([#1114](https://github.com/RomRider/apexcharts-card/issues/1114)) ([7b69b47](https://github.com/RomRider/apexcharts-card/commit/7b69b4741daefb2d80b8e5a7e7a48e3f5c51bbf0)), closes [#1113](https://github.com/RomRider/apexcharts-card/issues/1113) [#954](https://github.com/RomRider/apexcharts-card/issues/954) [#1041](https://github.com/RomRider/apexcharts-card/issues/1041)
* **build:** load on older browsers and devices ([#1152](https://github.com/RomRider/apexcharts-card/issues/1152)) ([f29efb2](https://github.com/RomRider/apexcharts-card/commit/f29efb20856b3034ab6ff7677ccb67f4cbfabf45))
* Card sometimes not updating in edit mode introduced in 2.2.3 ([e18c69f](https://github.com/RomRider/apexcharts-card/commit/e18c69f1021a10e5207ed1da6d9f754d90847c09))
* card stuck loading forever with `update_interval` ([#1132](https://github.com/RomRider/apexcharts-card/issues/1132)) ([ca8c1e4](https://github.com/RomRider/apexcharts-card/commit/ca8c1e4e3076f82fb504646a599c3b383c1b87eb)), closes [#1120](https://github.com/RomRider/apexcharts-card/issues/1120)
* changes to the card's configuration now show up without reloading the page ([#1121](https://github.com/RomRider/apexcharts-card/issues/1121)) ([#1136](https://github.com/RomRider/apexcharts-card/issues/1136)) ([2b0dc9d](https://github.com/RomRider/apexcharts-card/commit/2b0dc9df6ad9dec3a516bd6a2dcf6c62be0a595c))
* charts no longer stay in memory after leaving or saving a dashboard ([#1108](https://github.com/RomRider/apexcharts-card/issues/1108)) ([f811d1b](https://github.com/RomRider/apexcharts-card/commit/f811d1bb1218bd02062994682766895698fc6c58)), closes [#1107](https://github.com/RomRider/apexcharts-card/issues/1107)
* **color_threshold:** colours land on the right values in charts, headers and area fills ([#1148](https://github.com/RomRider/apexcharts-card/issues/1148)) ([4c29b59](https://github.com/RomRider/apexcharts-card/commit/4c29b5927fb712af35da3c35cec99b09fa904ecd)), closes [#1111](https://github.com/RomRider/apexcharts-card/issues/1111) [#1124](https://github.com/RomRider/apexcharts-card/issues/1124) [#998](https://github.com/RomRider/apexcharts-card/issues/998) [#1035](https://github.com/RomRider/apexcharts-card/issues/1035) [#194](https://github.com/RomRider/apexcharts-card/issues/194) [#1112](https://github.com/RomRider/apexcharts-card/issues/1112)
* **colour:** resolve every colour from the card's own element ([#1125](https://github.com/RomRider/apexcharts-card/issues/1125)) ([939967b](https://github.com/RomRider/apexcharts-card/commit/939967bb936fbb65bc50d4d3812b6a7d0c30bcdb)), closes [#1123](https://github.com/RomRider/apexcharts-card/issues/1123) [#000000](https://github.com/RomRider/apexcharts-card/issues/000000) [#1123](https://github.com/RomRider/apexcharts-card/issues/1123) [#1123](https://github.com/RomRider/apexcharts-card/issues/1123)
* **config:** accept the disabled, uix and Linked Lovelace (ll_*) options ([#1142](https://github.com/RomRider/apexcharts-card/issues/1142)) ([1b47164](https://github.com/RomRider/apexcharts-card/commit/1b47164d27436969a348eb3ba6024e32cf2f7d87)), closes [#997](https://github.com/RomRider/apexcharts-card/issues/997)
* **format:** follow the "1'234'567.89" number format of the user profile ([#1155](https://github.com/RomRider/apexcharts-card/issues/1155)) ([8833196](https://github.com/RomRider/apexcharts-card/commit/8833196f51211a61d2ab731653add00a7d15fb0e)), closes [#1122](https://github.com/RomRider/apexcharts-card/issues/1122)
* **formatters:** tooltips, legends and data labels follow name, unit and number format changes ([#1151](https://github.com/RomRider/apexcharts-card/issues/1151)) ([c958434](https://github.com/RomRider/apexcharts-card/commit/c958434f968631d3ec80bb4f0f73197e5e79ae80))
* **header:** show N/A instead of NaN for unavailable states with in_header: raw ([#1145](https://github.com/RomRider/apexcharts-card/issues/1145)) ([d9091fa](https://github.com/RomRider/apexcharts-card/commit/d9091fa3d04ff14ce3be877f5d0691999bb01656))
* **performance:** charts with very large histories no longer fail to draw or freeze ([#1147](https://github.com/RomRider/apexcharts-card/issues/1147)) ([0114e56](https://github.com/RomRider/apexcharts-card/commit/0114e561a8ce747794034bb81ee41b0c6ed2873f))
* **series:** `float_precision` will enforce the number of digits of the fraction ([#947](https://github.com/RomRider/apexcharts-card/issues/947)) ([59dea8f](https://github.com/RomRider/apexcharts-card/commit/59dea8fbb1607cf75ffe2e05ba6f01cdddeb1bcb)), closes [#841](https://github.com/RomRider/apexcharts-card/issues/841)
* **series:** a series no longer stops updating after a network error or a failing data_generator ([#1127](https://github.com/RomRider/apexcharts-card/issues/1127)) ([ec5ddd3](https://github.com/RomRider/apexcharts-card/commit/ec5ddd3bbccc330113e56233d52eca6a112f9f4d))
* stacked line and area series stack again ([#1137](https://github.com/RomRider/apexcharts-card/issues/1137)) ([fed1ec0](https://github.com/RomRider/apexcharts-card/commit/fed1ec07af706f7350bd000e05344cda97b9f5a8)), closes [#730](https://github.com/RomRider/apexcharts-card/issues/730) [#746](https://github.com/RomRider/apexcharts-card/issues/746) [#665](https://github.com/RomRider/apexcharts-card/issues/665) [#788](https://github.com/RomRider/apexcharts-card/issues/788)
* **style:** tooltips unreadable with the new ApexCharts.js, use Home Assistant theme colors again ([#1135](https://github.com/RomRider/apexcharts-card/issues/1135)) ([5c61bfe](https://github.com/RomRider/apexcharts-card/commit/5c61bfe337edac517eb064c58a9fdb70a67d23ae))
* **timezone:** keep times right across DST changes when using the server time zone ([#1146](https://github.com/RomRider/apexcharts-card/issues/1146)) ([c4381a7](https://github.com/RomRider/apexcharts-card/commit/c4381a7afc98fdbc738f79a7e1d8fdb7f8f28bd3))
* **yaxis:** align_to rounds a negative max to the right value ([#1139](https://github.com/RomRider/apexcharts-card/issues/1139)) ([ccd9e3d](https://github.com/RomRider/apexcharts-card/commit/ccd9e3d883fea0ca3900c111784363956a3abcd9))

### Documentation

* remove the archived notice from the README ([#1133](https://github.com/RomRider/apexcharts-card/issues/1133)) ([ba509f9](https://github.com/RomRider/apexcharts-card/commit/ba509f98bc4b108a639ed31d64e162200365e3e9))

## [2.3.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v2.2.3...v2.3.0-dev.1) (2026-12-08)

### Features

* **series:** show unit before the value with `unit: before_value` ([#949](https://github.com/RomRider/apexcharts-card/issues/949)) ([97447eb](https://github.com/RomRider/apexcharts-card/commit/97447eb5d1856aa4bd395c19af80c11add0d1fbc))

### Bug Fixes

* **actions:** header and title actions work again when a hold action is set, with Home Assistant's ripple ([#1149](https://github.com/RomRider/apexcharts-card/issues/1149)) ([3e489ea](https://github.com/RomRider/apexcharts-card/commit/3e489ea4f5abb4f633d266faec440e630f88a070))
* **apex_config:** an empty key in apex_config no longer breaks the card ([#1144](https://github.com/RomRider/apexcharts-card/issues/1144)) ([6c69703](https://github.com/RomRider/apexcharts-card/commit/6c69703300016f2719359ff417a11e403ccae2bd))
* **apex_config:** arrays replace the card's defaults instead of being appended ([#1140](https://github.com/RomRider/apexcharts-card/issues/1140)) ([da5746c](https://github.com/RomRider/apexcharts-card/commit/da5746c333ab1a88f6e40a9321976815387eeeae))
* **brush:** brush series keep their own colours ([#1141](https://github.com/RomRider/apexcharts-card/issues/1141)) ([04f5be5](https://github.com/RomRider/apexcharts-card/commit/04f5be583708c142e76b6d533bab45dd163738bd))
* **brush:** keep the main chart on the brush selection across data refreshes ([#1114](https://github.com/RomRider/apexcharts-card/issues/1114)) ([7b69b47](https://github.com/RomRider/apexcharts-card/commit/7b69b4741daefb2d80b8e5a7e7a48e3f5c51bbf0)), closes [#1113](https://github.com/RomRider/apexcharts-card/issues/1113) [#954](https://github.com/RomRider/apexcharts-card/issues/954) [#1041](https://github.com/RomRider/apexcharts-card/issues/1041)
* **build:** load on older browsers and devices ([#1152](https://github.com/RomRider/apexcharts-card/issues/1152)) ([f29efb2](https://github.com/RomRider/apexcharts-card/commit/f29efb20856b3034ab6ff7677ccb67f4cbfabf45))
* Card sometimes not updating in edit mode introduced in 2.2.3 ([e18c69f](https://github.com/RomRider/apexcharts-card/commit/e18c69f1021a10e5207ed1da6d9f754d90847c09))
* card stuck loading forever with `update_interval` ([#1132](https://github.com/RomRider/apexcharts-card/issues/1132)) ([ca8c1e4](https://github.com/RomRider/apexcharts-card/commit/ca8c1e4e3076f82fb504646a599c3b383c1b87eb)), closes [#1120](https://github.com/RomRider/apexcharts-card/issues/1120)
* changes to the card's configuration now show up without reloading the page ([#1121](https://github.com/RomRider/apexcharts-card/issues/1121)) ([#1136](https://github.com/RomRider/apexcharts-card/issues/1136)) ([2b0dc9d](https://github.com/RomRider/apexcharts-card/commit/2b0dc9df6ad9dec3a516bd6a2dcf6c62be0a595c))
* charts no longer stay in memory after leaving or saving a dashboard ([#1108](https://github.com/RomRider/apexcharts-card/issues/1108)) ([f811d1b](https://github.com/RomRider/apexcharts-card/commit/f811d1bb1218bd02062994682766895698fc6c58)), closes [#1107](https://github.com/RomRider/apexcharts-card/issues/1107)
* **color_threshold:** colours land on the right values in charts, headers and area fills ([#1148](https://github.com/RomRider/apexcharts-card/issues/1148)) ([4c29b59](https://github.com/RomRider/apexcharts-card/commit/4c29b5927fb712af35da3c35cec99b09fa904ecd)), closes [#1111](https://github.com/RomRider/apexcharts-card/issues/1111) [#1124](https://github.com/RomRider/apexcharts-card/issues/1124) [#998](https://github.com/RomRider/apexcharts-card/issues/998) [#1035](https://github.com/RomRider/apexcharts-card/issues/1035) [#194](https://github.com/RomRider/apexcharts-card/issues/194) [#1112](https://github.com/RomRider/apexcharts-card/issues/1112)
* **colour:** resolve every colour from the card's own element ([#1125](https://github.com/RomRider/apexcharts-card/issues/1125)) ([939967b](https://github.com/RomRider/apexcharts-card/commit/939967bb936fbb65bc50d4d3812b6a7d0c30bcdb)), closes [#1123](https://github.com/RomRider/apexcharts-card/issues/1123) [#000000](https://github.com/RomRider/apexcharts-card/issues/000000) [#1123](https://github.com/RomRider/apexcharts-card/issues/1123) [#1123](https://github.com/RomRider/apexcharts-card/issues/1123)
* **config:** accept the disabled, uix and Linked Lovelace (ll_*) options ([#1142](https://github.com/RomRider/apexcharts-card/issues/1142)) ([1b47164](https://github.com/RomRider/apexcharts-card/commit/1b47164d27436969a348eb3ba6024e32cf2f7d87)), closes [#997](https://github.com/RomRider/apexcharts-card/issues/997)
* **format:** follow the "1'234'567.89" number format of the user profile ([#1155](https://github.com/RomRider/apexcharts-card/issues/1155)) ([8833196](https://github.com/RomRider/apexcharts-card/commit/8833196f51211a61d2ab731653add00a7d15fb0e)), closes [#1122](https://github.com/RomRider/apexcharts-card/issues/1122)
* **formatters:** tooltips, legends and data labels follow name, unit and number format changes ([#1151](https://github.com/RomRider/apexcharts-card/issues/1151)) ([c958434](https://github.com/RomRider/apexcharts-card/commit/c958434f968631d3ec80bb4f0f73197e5e79ae80))
* **header:** show N/A instead of NaN for unavailable states with in_header: raw ([#1145](https://github.com/RomRider/apexcharts-card/issues/1145)) ([d9091fa](https://github.com/RomRider/apexcharts-card/commit/d9091fa3d04ff14ce3be877f5d0691999bb01656))
* **performance:** charts with very large histories no longer fail to draw or freeze ([#1147](https://github.com/RomRider/apexcharts-card/issues/1147)) ([0114e56](https://github.com/RomRider/apexcharts-card/commit/0114e561a8ce747794034bb81ee41b0c6ed2873f))
* **series:** `float_precision` will enforce the number of digits of the fraction ([#947](https://github.com/RomRider/apexcharts-card/issues/947)) ([59dea8f](https://github.com/RomRider/apexcharts-card/commit/59dea8fbb1607cf75ffe2e05ba6f01cdddeb1bcb)), closes [#841](https://github.com/RomRider/apexcharts-card/issues/841)
* **series:** a series no longer stops updating after a network error or a failing data_generator ([#1127](https://github.com/RomRider/apexcharts-card/issues/1127)) ([ec5ddd3](https://github.com/RomRider/apexcharts-card/commit/ec5ddd3bbccc330113e56233d52eca6a112f9f4d))
* stacked line and area series stack again ([#1137](https://github.com/RomRider/apexcharts-card/issues/1137)) ([fed1ec0](https://github.com/RomRider/apexcharts-card/commit/fed1ec07af706f7350bd000e05344cda97b9f5a8)), closes [#730](https://github.com/RomRider/apexcharts-card/issues/730) [#746](https://github.com/RomRider/apexcharts-card/issues/746) [#665](https://github.com/RomRider/apexcharts-card/issues/665) [#788](https://github.com/RomRider/apexcharts-card/issues/788)
* **style:** tooltips unreadable with the new ApexCharts.js, use Home Assistant theme colors again ([#1135](https://github.com/RomRider/apexcharts-card/issues/1135)) ([5c61bfe](https://github.com/RomRider/apexcharts-card/commit/5c61bfe337edac517eb064c58a9fdb70a67d23ae))
* **timezone:** keep times right across DST changes when using the server time zone ([#1146](https://github.com/RomRider/apexcharts-card/issues/1146)) ([c4381a7](https://github.com/RomRider/apexcharts-card/commit/c4381a7afc98fdbc738f79a7e1d8fdb7f8f28bd3))
* **yaxis:** align_to rounds a negative max to the right value ([#1139](https://github.com/RomRider/apexcharts-card/issues/1139)) ([ccd9e3d](https://github.com/RomRider/apexcharts-card/commit/ccd9e3d883fea0ca3900c111784363956a3abcd9))

## [2.2.4](https://github.com/RomRider/apexcharts-card/compare/v2.2.3...v2.2.4) (2026-12-04)

### Bug Fixes

* this card is now archived and no longer maintained ([949fbdf](https://github.com/RomRider/apexcharts-card/commit/949fbdfaa4b61374d692401a018e5ca7415e1cec))

## [2.2.3](https://github.com/RomRider/apexcharts-card/compare/v2.2.2...v2.2.3) (2025-08-21)

### Bug Fixes

* Fix the chart not rendering sometimes ([1c09cf6](https://github.com/RomRider/apexcharts-card/commit/1c09cf69704b1597fd875e152772e92f24f51636)), closes [#945](https://github.com/RomRider/apexcharts-card/issues/945)

## [2.2.2](https://github.com/RomRider/apexcharts-card/compare/v2.2.1...v2.2.2) (2025-08-21)

### Bug Fixes

* Charts would sometimes not display if used inside a vertical or horizontal stack card ([2fa43df](https://github.com/RomRider/apexcharts-card/commit/2fa43dfc76f25d8341d4ff893abf9746db2216cb)), closes [#945](https://github.com/RomRider/apexcharts-card/issues/945)

## [2.2.1](https://github.com/RomRider/apexcharts-card/compare/v2.2.0...v2.2.1) (2025-08-21)

### Bug Fixes

* **annotations:** Do not erase `apex_config` manually defined xaxis and points annotations ([375de4f](https://github.com/RomRider/apexcharts-card/commit/375de4f47d3e73db1136e090b3a0fc0c17f883ab)), closes [#932](https://github.com/RomRider/apexcharts-card/issues/932)
* **sections:** Bring back the old behavior when `section_mode` is not `true` and card is used in section views ([99d6c2c](https://github.com/RomRider/apexcharts-card/commit/99d6c2cb9f907a3a9799b7a68e6356777aa1aae6)), closes [#942](https://github.com/RomRider/apexcharts-card/issues/942)

### Documentation

* **sections:** Add documentation about sections views ([4f25703](https://github.com/RomRider/apexcharts-card/commit/4f25703bb00c48aef2e82d93e5b1b6f667235280))

## [2.2.0](https://github.com/RomRider/apexcharts-card/compare/v2.1.2...v2.2.0) (2025-08-20)

### Features

* Display the card version on the card (useful for debugging) ([ac800c5](https://github.com/RomRider/apexcharts-card/commit/ac800c543669376ea531e0dadd0c18761e4d22c0))
* **series:** Add option to hide null or zero values in the header ([#544](https://github.com/RomRider/apexcharts-card/issues/544)) ([baf2066](https://github.com/RomRider/apexcharts-card/commit/baf206600922be253fc431c720bb4ce54ed8b046)), closes [#543](https://github.com/RomRider/apexcharts-card/issues/543)
* **series:** Extend `stroke_dash` to support an array for more complex dashing patterns ([#902](https://github.com/RomRider/apexcharts-card/issues/902)) ([cafbcec](https://github.com/RomRider/apexcharts-card/commit/cafbcec989725f0bd4d23cec9474aba2cffa5e3c))
* Support for sections views using `section_mode` ([fe85144](https://github.com/RomRider/apexcharts-card/commit/fe85144b646f2470dcc329574662f778e2cedc46)), closes [#927](https://github.com/RomRider/apexcharts-card/issues/927) [#837](https://github.com/RomRider/apexcharts-card/issues/837) [#904](https://github.com/RomRider/apexcharts-card/issues/904) [#736](https://github.com/RomRider/apexcharts-card/issues/736)

### Bug Fixes

* graph rendering too wide when heading title is too long ([#812](https://github.com/RomRider/apexcharts-card/issues/812)) ([094280d](https://github.com/RomRider/apexcharts-card/commit/094280ddf56365fa8a1fc8372ec66d26f37d2972))
* Text color selection for given background now takes into account human perception. ([#820](https://github.com/RomRider/apexcharts-card/issues/820)) ([f09756f](https://github.com/RomRider/apexcharts-card/commit/f09756ff33caa7a092de6a2492699fe3b0436d95))

### Documentation

* Fix typos and improve grammar in README.md ([#698](https://github.com/RomRider/apexcharts-card/issues/698)) ([6655949](https://github.com/RomRider/apexcharts-card/commit/665594979b9c39e5b02c04fc10b0a0b022874311))
* Updated install instructions ([37f3fa2](https://github.com/RomRider/apexcharts-card/commit/37f3fa2820372d1480eda57455dfde980def5044))

## 2.2.0-dev.3 (2025-08-20)

* feat(series): Add option to hide null or zero values in the header (#544) ([baf2066](https://github.com/RomRider/apexcharts-card/commit/baf2066)), closes [#544](https://github.com/RomRider/apexcharts-card/issues/544) [#543](https://github.com/RomRider/apexcharts-card/issues/543)
* chore(ci): Fix release notes generator ([8d204fc](https://github.com/RomRider/apexcharts-card/commit/8d204fc))

## 2.2.0-dev.2 (2025-08-20)

* docs: Fix typos and improve grammar in README.md (#698) ([6655949](https://github.com/RomRider/apexcharts-card/commit/6655949)), closes [#698](https://github.com/RomRider/apexcharts-card/issues/698)
* docs: Updated install instructions ([37f3fa2](https://github.com/RomRider/apexcharts-card/commit/37f3fa2))
* feat(series): Extend `stroke_dash` to support an array for more complex dashing patterns (#902) ([cafbcec](https://github.com/RomRider/apexcharts-card/commit/cafbcec)), closes [#902](https://github.com/RomRider/apexcharts-card/issues/902)
* Fix: Text color selection for given background now takes into account human perception. (#820) ([f09756f](https://github.com/RomRider/apexcharts-card/commit/f09756f)), closes [#820](https://github.com/RomRider/apexcharts-card/issues/820)
* chore(deps): Update release dependencies and some outdated packages ([07b901a](https://github.com/RomRider/apexcharts-card/commit/07b901a))

## 2.2.0-dev.1 (2025-08-20)

* chore: Update CI ([ad124f7](https://github.com/RomRider/apexcharts-card/commit/ad124f7))
* chore(ci): update action/cache ([899dce3](https://github.com/RomRider/apexcharts-card/commit/899dce3))
* chore(deps): bump actions/cache from 4.0.2 to 4.1.0 (#785) ([18b9c11](https://github.com/RomRider/apexcharts-card/commit/18b9c11)), closes [#785](https://github.com/RomRider/apexcharts-card/issues/785)
* chore(deps): bump actions/checkout from 4 to 5 (#939) ([8dc5150](https://github.com/RomRider/apexcharts-card/commit/8dc5150)), closes [#939](https://github.com/RomRider/apexcharts-card/issues/939)
* chore(deps): bump actions/setup-node from 4.0.2 to 4.0.4 (#779) ([505a35d](https://github.com/RomRider/apexcharts-card/commit/505a35d)), closes [#779](https://github.com/RomRider/apexcharts-card/issues/779)
* chore(deps): bump actions/setup-node from 4.0.4 to 4.4.0 (#940) ([a8ba417](https://github.com/RomRider/apexcharts-card/commit/a8ba417)), closes [#940](https://github.com/RomRider/apexcharts-card/issues/940)
* chore(dev): Remove leftover file ([2a63138](https://github.com/RomRider/apexcharts-card/commit/2a63138))
* chore(dev): update devcontainer ([3f4f63a](https://github.com/RomRider/apexcharts-card/commit/3f4f63a))
* feat: Display the card version on the card (useful for debugging) ([ac800c5](https://github.com/RomRider/apexcharts-card/commit/ac800c5))
* feat: Support for sections views using `section_mode` ([fe85144](https://github.com/RomRider/apexcharts-card/commit/fe85144)), closes [#927](https://github.com/RomRider/apexcharts-card/issues/927) [#837](https://github.com/RomRider/apexcharts-card/issues/837) [#904](https://github.com/RomRider/apexcharts-card/issues/904) [#736](https://github.com/RomRider/apexcharts-card/issues/736)
* fix: graph rendering too wide when heading title is too long (#812) ([094280d](https://github.com/RomRider/apexcharts-card/commit/094280d)), closes [#812](https://github.com/RomRider/apexcharts-card/issues/812)

### [2.1.2](https://github.com/RomRider/apexcharts-card/compare/v2.1.1...v2.1.2) (2024-07-10)


### Bug Fixes

* **series:** extremas would be wrong in some cases with `in_header: false` ([019b4ee](https://github.com/RomRider/apexcharts-card/commit/019b4ee1c7432e780a3f10ab6bf366fc1e5ded65)), closes [#725](https://github.com/RomRider/apexcharts-card/issues/725)

### [2.1.1](https://github.com/RomRider/apexcharts-card/compare/v2.1.0...v2.1.1) (2024-07-09)


### Bug Fixes

* **yaxis:** when `in_chart: false`, `yaxis` generated config would be wrong ([5932f2f](https://github.com/RomRider/apexcharts-card/commit/5932f2fc7ebb260677753b3c7526d3fb42b6da95)), closes [#724](https://github.com/RomRider/apexcharts-card/issues/724)

## [2.1.0](https://github.com/RomRider/apexcharts-card/compare/v2.0.4...v2.1.0) (2024-07-09)


### Features

* Add change type for statistics ([#555](https://github.com/RomRider/apexcharts-card/issues/555)) ([608fbe5](https://github.com/RomRider/apexcharts-card/commit/608fbe577672752177a9b000c692e120b844f9f3)), closes [#552](https://github.com/RomRider/apexcharts-card/issues/552)
* **locales:** Support for new locales ([2fca527](https://github.com/RomRider/apexcharts-card/commit/2fca527345e0ec7cc4072903cbd1089fe40a2b66))
* **series:** Direct support for dashed lines ([29aad77](https://github.com/RomRider/apexcharts-card/commit/29aad77ef1d2bedbc04c507d2319ed1f6f764f23)), closes [#413](https://github.com/RomRider/apexcharts-card/issues/413)
* **series:** hide specific serie in legend with `in_legend: false` ([12cb893](https://github.com/RomRider/apexcharts-card/commit/12cb8933270eb133aece07938acef6fec70ff58d)), closes [#74](https://github.com/RomRider/apexcharts-card/issues/74)
* **series:** support for `monotoneCubic` curves ([998cb99](https://github.com/RomRider/apexcharts-card/commit/998cb994b6c8295b430fb138c54d1a9e30e7506a))
* **series:** Support for stack group of columns ([2935b4e](https://github.com/RomRider/apexcharts-card/commit/2935b4efb73d67014b8043c369e089ce692dfc24)), closes [#673](https://github.com/RomRider/apexcharts-card/issues/673) [#550](https://github.com/RomRider/apexcharts-card/issues/550)
* **statistics:** add weekly statistics period ([#680](https://github.com/RomRider/apexcharts-card/issues/680)) ([e923126](https://github.com/RomRider/apexcharts-card/commit/e923126d162b49a344a673df8cd413078d48adf0))
* support for server time ([55c8f97](https://github.com/RomRider/apexcharts-card/commit/55c8f9720bd3ddcf37a7a9f8c8f9d4609bc1c728)), closes [#709](https://github.com/RomRider/apexcharts-card/issues/709) [#579](https://github.com/RomRider/apexcharts-card/issues/579)


### Bug Fixes

* `extremas` with `time_delta` would generate wrong results ([f7ab3e8](https://github.com/RomRider/apexcharts-card/commit/f7ab3e808a577d0ea6a6d9e3b76d386ab761e43c)), closes [#713](https://github.com/RomRider/apexcharts-card/issues/713)
* display was wrong when using server time + serie offset ([84357f9](https://github.com/RomRider/apexcharts-card/commit/84357f9bc85a7111e73ec6aa2c91a402d90cbfc8)), closes [#579](https://github.com/RomRider/apexcharts-card/issues/579)
* **series:** fix `in_legend` for apexcharts.js v3.50.0 ([221b0a5](https://github.com/RomRider/apexcharts-card/commit/221b0a50ad46e47050653ba0ee4a544a3fb3a6df))

## [2.1.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v2.1.0-dev.3...v2.1.0-dev.4) (2024-07-09)


### Features

* **series:** hide specific serie in legend with `in_legend: false` ([12cb893](https://github.com/RomRider/apexcharts-card/commit/12cb8933270eb133aece07938acef6fec70ff58d)), closes [#74](https://github.com/RomRider/apexcharts-card/issues/74)
* **series:** Support for stack group of columns ([2935b4e](https://github.com/RomRider/apexcharts-card/commit/2935b4efb73d67014b8043c369e089ce692dfc24)), closes [#673](https://github.com/RomRider/apexcharts-card/issues/673) [#550](https://github.com/RomRider/apexcharts-card/issues/550)

## [2.1.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v2.1.0-dev.2...v2.1.0-dev.3) (2024-07-05)


### Features

* **locales:** Support for new locales ([2fca527](https://github.com/RomRider/apexcharts-card/commit/2fca527345e0ec7cc4072903cbd1089fe40a2b66))
* **series:** Direct support for dashed lines ([29aad77](https://github.com/RomRider/apexcharts-card/commit/29aad77ef1d2bedbc04c507d2319ed1f6f764f23)), closes [#413](https://github.com/RomRider/apexcharts-card/issues/413)
* **series:** support for `monotoneCubic` curves ([998cb99](https://github.com/RomRider/apexcharts-card/commit/998cb994b6c8295b430fb138c54d1a9e30e7506a))

## [2.1.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v2.1.0-dev.1...v2.1.0-dev.2) (2024-07-04)


### Bug Fixes

* `extremas` with `time_delta` would generate wrong results ([f7ab3e8](https://github.com/RomRider/apexcharts-card/commit/f7ab3e808a577d0ea6a6d9e3b76d386ab761e43c)), closes [#713](https://github.com/RomRider/apexcharts-card/issues/713)
* display was wrong when using server time + serie offset ([84357f9](https://github.com/RomRider/apexcharts-card/commit/84357f9bc85a7111e73ec6aa2c91a402d90cbfc8)), closes [#579](https://github.com/RomRider/apexcharts-card/issues/579)

## [2.1.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v2.0.4...v2.1.0-dev.1) (2024-07-04)


### Features

* Add change type for statistics ([#555](https://github.com/RomRider/apexcharts-card/issues/555)) ([608fbe5](https://github.com/RomRider/apexcharts-card/commit/608fbe577672752177a9b000c692e120b844f9f3)), closes [#552](https://github.com/RomRider/apexcharts-card/issues/552)
* **statistics:** add weekly statistics period ([#680](https://github.com/RomRider/apexcharts-card/issues/680)) ([e923126](https://github.com/RomRider/apexcharts-card/commit/e923126d162b49a344a673df8cd413078d48adf0))
* support for server time ([55c8f97](https://github.com/RomRider/apexcharts-card/commit/55c8f9720bd3ddcf37a7a9f8c8f9d4609bc1c728)), closes [#709](https://github.com/RomRider/apexcharts-card/issues/709) [#579](https://github.com/RomRider/apexcharts-card/issues/579)

### [2.0.4](https://github.com/RomRider/apexcharts-card/compare/v2.0.3...v2.0.4) (2023-04-02)


### Bug Fixes

* actually really fix the issue with HA 2023.4 beta and above ([972f2c0](https://github.com/RomRider/apexcharts-card/commit/972f2c0150df923790cf30108ab90fed46db482f)), closes [#529](https://github.com/RomRider/apexcharts-card/issues/529)
* extra space at bottom because of the card's action-handler ([533a784](https://github.com/RomRider/apexcharts-card/commit/533a7842d191733a8b2d541c34f91445dcf8661f))

### [2.0.4-dev.1](https://github.com/RomRider/apexcharts-card/compare/v2.0.3...v2.0.4-dev.1) (2023-04-02)


### Bug Fixes

* actually really fix the issue with HA 2023.4 beta and above ([972f2c0](https://github.com/RomRider/apexcharts-card/commit/972f2c0150df923790cf30108ab90fed46db482f)), closes [#529](https://github.com/RomRider/apexcharts-card/issues/529)
* extra space at bottom because of the card's action-handler ([533a784](https://github.com/RomRider/apexcharts-card/commit/533a7842d191733a8b2d541c34f91445dcf8661f))

### [2.0.3](https://github.com/RomRider/apexcharts-card/compare/v2.0.2...v2.0.3) (2023-04-02)


### Bug Fixes

* card broken with HA 2023.4.0bXX and above ([e1aaf69](https://github.com/RomRider/apexcharts-card/commit/e1aaf691aee8bb4e8c8b75eb3fb301d1c31d20b6)), closes [#527](https://github.com/RomRider/apexcharts-card/issues/527)

### [2.0.3-dev.1](https://github.com/RomRider/apexcharts-card/compare/v2.0.2...v2.0.3-dev.1) (2023-04-02)


### Bug Fixes

* card broken with HA 2023.4.0bXX and above ([e1aaf69](https://github.com/RomRider/apexcharts-card/commit/e1aaf691aee8bb4e8c8b75eb3fb301d1c31d20b6)), closes [#527](https://github.com/RomRider/apexcharts-card/issues/527)

### [2.0.2](https://github.com/RomRider/apexcharts-card/compare/v2.0.1...v2.0.2) (2022-12-08)


### Bug Fixes

* Home Assistant API deprecation warning ([1449c7f](https://github.com/RomRider/apexcharts-card/commit/1449c7fab66cc65b3dc2c567184f57e0f2f67f76)), closes [#417](https://github.com/RomRider/apexcharts-card/issues/417)

### [2.0.2-dev.1](https://github.com/RomRider/apexcharts-card/compare/v2.0.1...v2.0.2-dev.1) (2022-11-04)


### Bug Fixes

* Home Assistant API deprecation warning ([1449c7f](https://github.com/RomRider/apexcharts-card/commit/1449c7fab66cc65b3dc2c567184f57e0f2f67f76)), closes [#417](https://github.com/RomRider/apexcharts-card/issues/417)

### [2.0.1](https://github.com/RomRider/apexcharts-card/compare/v2.0.0...v2.0.1) (2022-04-24)


### Bug Fixes

* Friendly name wouldn't display anymore ([ef38724](https://github.com/RomRider/apexcharts-card/commit/ef38724124011b8d2110cb3eb7f7963ea753e2c3))

## [2.0.0](https://github.com/RomRider/apexcharts-card/compare/v1.10.0...v2.0.0) (2022-04-23)


### ⚠ BREAKING CHANGES

* `extend_to_end` has been removed and replaced by `extend_to` with support for `now` and `end`.

### Features

* `extend_to` replaces `extend_to_end` with new options ([4bb1dd2](https://github.com/RomRider/apexcharts-card/commit/4bb1dd2464927c1dea66d422474cacaef7c89a16)), closes [#318](https://github.com/RomRider/apexcharts-card/issues/318)
* add state type to long term statistics ([#329](https://github.com/RomRider/apexcharts-card/issues/329)) ([3fad4f0](https://github.com/RomRider/apexcharts-card/commit/3fad4f05cb8bcd95f33ba8426ccb21e61c6e42fe))
* Apply a `time_delta` to all the datapoints of your serie ([435e381](https://github.com/RomRider/apexcharts-card/commit/435e381ceeb467261501bf471010ac3c029064c5)), closes [#277](https://github.com/RomRider/apexcharts-card/issues/277)
* display only the min or max extrema ([3db982b](https://github.com/RomRider/apexcharts-card/commit/3db982b88ea7d3568f253e63fb7626cc3153c7ad)), closes [#319](https://github.com/RomRider/apexcharts-card/issues/319)
* follow Home Assistant number format ([9204de2](https://github.com/RomRider/apexcharts-card/commit/9204de2578b9310d1ea2276d2b4118292404b2dd)), closes [#307](https://github.com/RomRider/apexcharts-card/issues/307)
* support actions on the title with `title_actions` ([a9f406e](https://github.com/RomRider/apexcharts-card/commit/a9f406ed8fd4b873825def74774df6dc672f8639)), closes [#323](https://github.com/RomRider/apexcharts-card/issues/323)
* Support for HA long-term statistics ([#208](https://github.com/RomRider/apexcharts-card/issues/208)) ([29aaa7c](https://github.com/RomRider/apexcharts-card/commit/29aaa7c1763f5f50196ae3ad4ab04666a7d60e98)), closes [#308](https://github.com/RomRider/apexcharts-card/issues/308)


### Bug Fixes

* `last_updated` date format was not following the configuration ([3dd4904](https://github.com/RomRider/apexcharts-card/commit/3dd4904a72b55cba94a3951a83dc2bd0d7caee09))
* `update_interval` was broken ([31d2fb7](https://github.com/RomRider/apexcharts-card/commit/31d2fb770555d0ec58d03de89bc0b4512ed03f68))
* annotations with time were not following the time format configuration ([5d08853](https://github.com/RomRider/apexcharts-card/commit/5d088532f933991ccdf3c8b876ba8c921fe5f233))
* another caching issue with statistics ([b93ee75](https://github.com/RomRider/apexcharts-card/commit/b93ee75148e55dfa591d1987c5eee44b3f4314b6))
* caching issue for statistics ([8daff2f](https://github.com/RomRider/apexcharts-card/commit/8daff2ff7b70a1973ff7fb154f56ea7492c7b922))
* hidden by default would not work without a name ([9c75ce8](https://github.com/RomRider/apexcharts-card/commit/9c75ce89dfdf59ed72c3235d8be6d7c501b50ff5)), closes [#280](https://github.com/RomRider/apexcharts-card/issues/280)
* last caching issue with statistics ([2e528f7](https://github.com/RomRider/apexcharts-card/commit/2e528f77f974a2b5b68ef89725311d70fbf35a0e))
* median function fails if it receives an empty table ([#316](https://github.com/RomRider/apexcharts-card/issues/316)) ([12f8d2e](https://github.com/RomRider/apexcharts-card/commit/12f8d2edb9cd8cb7ba56c30af65b3372aa242624))
* Support for fire-dom-event with browser-mod ([3dc9625](https://github.com/RomRider/apexcharts-card/commit/3dc962522d1e776202acea8be7e2b2dafe1fdd23)), closes [#196](https://github.com/RomRider/apexcharts-card/issues/196)
* Update apexcharts.js to the the latest version ([dd0bf6f](https://github.com/RomRider/apexcharts-card/commit/dd0bf6f03405e41be3dc9efdebb95d265f27ea63))

## [2.0.0-dev.8](https://github.com/RomRider/apexcharts-card/compare/v2.0.0-dev.7...v2.0.0-dev.8) (2022-04-23)


### Features

* support actions on the title with `title_actions` ([a9f406e](https://github.com/RomRider/apexcharts-card/commit/a9f406ed8fd4b873825def74774df6dc672f8639)), closes [#323](https://github.com/RomRider/apexcharts-card/issues/323)

## [2.0.0-dev.7](https://github.com/RomRider/apexcharts-card/compare/v2.0.0-dev.6...v2.0.0-dev.7) (2022-04-22)


### Features

* add state type to long term statistics ([#329](https://github.com/RomRider/apexcharts-card/issues/329)) ([3fad4f0](https://github.com/RomRider/apexcharts-card/commit/3fad4f05cb8bcd95f33ba8426ccb21e61c6e42fe))

## [2.0.0-dev.6](https://github.com/RomRider/apexcharts-card/compare/v2.0.0-dev.5...v2.0.0-dev.6) (2022-04-22)


### Bug Fixes

* last caching issue with statistics ([2e528f7](https://github.com/RomRider/apexcharts-card/commit/2e528f77f974a2b5b68ef89725311d70fbf35a0e))

## [2.0.0-dev.5](https://github.com/RomRider/apexcharts-card/compare/v2.0.0-dev.4...v2.0.0-dev.5) (2022-04-22)


### Bug Fixes

* another caching issue with statistics ([b93ee75](https://github.com/RomRider/apexcharts-card/commit/b93ee75148e55dfa591d1987c5eee44b3f4314b6))

## [2.0.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v2.0.0-dev.3...v2.0.0-dev.4) (2022-04-22)


### Bug Fixes

* caching issue for statistics ([8daff2f](https://github.com/RomRider/apexcharts-card/commit/8daff2ff7b70a1973ff7fb154f56ea7492c7b922))

## [2.0.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v2.0.0-dev.2...v2.0.0-dev.3) (2022-04-22)


### Features

* Support for HA long-term statistics ([#208](https://github.com/RomRider/apexcharts-card/issues/208)) ([29aaa7c](https://github.com/RomRider/apexcharts-card/commit/29aaa7c1763f5f50196ae3ad4ab04666a7d60e98)), closes [#308](https://github.com/RomRider/apexcharts-card/issues/308)

## [2.0.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v2.0.0-dev.1...v2.0.0-dev.2) (2022-04-21)


### Features

* Apply a `time_delta` to all the datapoints of your serie ([435e381](https://github.com/RomRider/apexcharts-card/commit/435e381ceeb467261501bf471010ac3c029064c5)), closes [#277](https://github.com/RomRider/apexcharts-card/issues/277)

## [2.0.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.11.0-dev.1...v2.0.0-dev.1) (2022-04-20)


### ⚠ BREAKING CHANGES

* `extend_to_end` has been removed and replaced by `extend_to` with support for `now` and `end`.

### Features

* `extend_to` replaces `extend_to_end` with new options ([4bb1dd2](https://github.com/RomRider/apexcharts-card/commit/4bb1dd2464927c1dea66d422474cacaef7c89a16)), closes [#318](https://github.com/RomRider/apexcharts-card/issues/318)


### Bug Fixes

* `last_updated` date format was not following the configuration ([3dd4904](https://github.com/RomRider/apexcharts-card/commit/3dd4904a72b55cba94a3951a83dc2bd0d7caee09))
* annotations with time were not following the time format configuration ([5d08853](https://github.com/RomRider/apexcharts-card/commit/5d088532f933991ccdf3c8b876ba8c921fe5f233))
* hidden by default would not work without a name ([9c75ce8](https://github.com/RomRider/apexcharts-card/commit/9c75ce89dfdf59ed72c3235d8be6d7c501b50ff5)), closes [#280](https://github.com/RomRider/apexcharts-card/issues/280)

## [1.11.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.10.1-dev.2...v1.11.0-dev.1) (2022-04-09)


### Features

* display only the min or max extrema ([3db982b](https://github.com/RomRider/apexcharts-card/commit/3db982b88ea7d3568f253e63fb7626cc3153c7ad)), closes [#319](https://github.com/RomRider/apexcharts-card/issues/319)
* follow Home Assistant number format ([9204de2](https://github.com/RomRider/apexcharts-card/commit/9204de2578b9310d1ea2276d2b4118292404b2dd)), closes [#307](https://github.com/RomRider/apexcharts-card/issues/307)


### Bug Fixes

* median function fails if it receives an empty table ([#316](https://github.com/RomRider/apexcharts-card/issues/316)) ([12f8d2e](https://github.com/RomRider/apexcharts-card/commit/12f8d2edb9cd8cb7ba56c30af65b3372aa242624))
* Update apexcharts.js to the the latest version ([dd0bf6f](https://github.com/RomRider/apexcharts-card/commit/dd0bf6f03405e41be3dc9efdebb95d265f27ea63))

### [1.10.1-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.10.1-dev.1...v1.10.1-dev.2) (2021-11-04)


### Bug Fixes

* `update_interval` was broken ([31d2fb7](https://github.com/RomRider/apexcharts-card/commit/31d2fb770555d0ec58d03de89bc0b4512ed03f68))

### [1.10.1-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.10.0...v1.10.1-dev.1) (2021-10-24)


### Bug Fixes

* Support for fire-dom-event with browser-mod ([3dc9625](https://github.com/RomRider/apexcharts-card/commit/3dc962522d1e776202acea8be7e2b2dafe1fdd23)), closes [#196](https://github.com/RomRider/apexcharts-card/issues/196)

## [1.10.0](https://github.com/RomRider/apexcharts-card/compare/v1.9.0...v1.10.0) (2021-10-24)


### Features

* uses the time format defined in Home Assistant user profile ([78df800](https://github.com/RomRider/apexcharts-card/commit/78df800f32004c180fb3bebfb4d35ac82858f3c2)), closes [#213](https://github.com/RomRider/apexcharts-card/issues/213)
* **yaxis:** Align the extremas to the closest `align_to`  value. ([a46c812](https://github.com/RomRider/apexcharts-card/commit/a46c8127d8252fcadcb212ee7d2ee28d36c8d03a)), closes [#170](https://github.com/RomRider/apexcharts-card/issues/170)
* pie/donut now shows the value of the serie instead of the percentage. Old behavior with `datalabels: percent` ([7591aba](https://github.com/RomRider/apexcharts-card/commit/7591aba03e0c8d001b4883456b21fc948ea5cfe4))
* **actions:** `header_actions` support for actions in header ([#171](https://github.com/RomRider/apexcharts-card/issues/171)) ([bd6a497](https://github.com/RomRider/apexcharts-card/commit/bd6a49791ec583b894f72ce42ec33b223d63e38e)), closes [#61](https://github.com/RomRider/apexcharts-card/issues/61)
* display the chart's last update time using `last_updated` ([2dd84ff](https://github.com/RomRider/apexcharts-card/commit/2dd84ffdac637c753ae96f30029190cc99747b8d))
* **yaxis:** Set the number of decimals shown on the yaxis. Deprecate `y_axis_precision`. ([33fc474](https://github.com/RomRider/apexcharts-card/commit/33fc4746c185112d3838759ca19d1c274f4fa34a)), closes [#164](https://github.com/RomRider/apexcharts-card/issues/164)
* update from lit-html/lit-element to lit ([5a7d944](https://github.com/RomRider/apexcharts-card/commit/5a7d944b6fccc76f046fe940e21af4bdec09d28b))
* **yaxis:** `id` and `yaxis_id` no longer needed with only 1 yaxis defined ([e5e8904](https://github.com/RomRider/apexcharts-card/commit/e5e89040620ca9df43dd38d5e267ce2b70386bc2))


### Bug Fixes

* color_threshold would sometimes render weirdly ([d7063a5](https://github.com/RomRider/apexcharts-card/commit/d7063a5462bc6e949c477a423b0a57c80dd172ac)), closes [#177](https://github.com/RomRider/apexcharts-card/issues/177)
* extremas would not display with offset applied on series ([4d7d77a](https://github.com/RomRider/apexcharts-card/commit/4d7d77a92919234b81e8d830e3f9e3d7dcaf7caa)), closes [#177](https://github.com/RomRider/apexcharts-card/issues/177)
* Floats were not truncated properly for radialBar ([0c789ff](https://github.com/RomRider/apexcharts-card/commit/0c789ffc27be47b459bf22875e5a0b5243249197)), closes [#174](https://github.com/RomRider/apexcharts-card/issues/174)
* history data could be modified in some rare cases ([d38fd6e](https://github.com/RomRider/apexcharts-card/commit/d38fd6e0c3531dcd225e856ca90c57026c9049ab))
* Ignore recorder when not required ([c28a7a6](https://github.com/RomRider/apexcharts-card/commit/c28a7a682b9bb0943fd82a24f525c87801fbe4f5)), closes [#169](https://github.com/RomRider/apexcharts-card/issues/169)
* the hass object could sometimes be null ([ff27baf](https://github.com/RomRider/apexcharts-card/commit/ff27baff63845dbdaa0cbd90bd71252fa5cb27e1)), closes [#191](https://github.com/RomRider/apexcharts-card/issues/191)
* When recorder was skipped, attributes were ignored ([15e5372](https://github.com/RomRider/apexcharts-card/commit/15e537213c9ab9b16ed9d0e3734d80def769fbde))
* **yaxis:** auto scale was not taking the serie's offset into account ([f82f7e0](https://github.com/RomRider/apexcharts-card/commit/f82f7e0c1c74311fa3cc1b9d333d7a050b0304ec)), closes [#172](https://github.com/RomRider/apexcharts-card/issues/172)
* **yaxis:** Fixed + unfixed bounds on the same yaxis is now working ([f7e4668](https://github.com/RomRider/apexcharts-card/commit/f7e46688fc3b891981854d1632c513fa9dac4773))


### Documentation

* `align_to` description update ([4471469](https://github.com/RomRider/apexcharts-card/commit/447146951dd7e1a758ca4a0f7b5d85c13970d4c0))
* Missing doc for `last_updated` ([93ae54a](https://github.com/RomRider/apexcharts-card/commit/93ae54abb60cc8c0e9e1011f97d8978de7f0b7bd))

## [1.10.0-dev.7](https://github.com/RomRider/apexcharts-card/compare/v1.10.0-dev.6...v1.10.0-dev.7) (2021-10-24)


### Features

* uses the time format defined in Home Assistant user profile ([78df800](https://github.com/RomRider/apexcharts-card/commit/78df800f32004c180fb3bebfb4d35ac82858f3c2)), closes [#213](https://github.com/RomRider/apexcharts-card/issues/213)


### Bug Fixes

* history data could be modified in some rare cases ([d38fd6e](https://github.com/RomRider/apexcharts-card/commit/d38fd6e0c3531dcd225e856ca90c57026c9049ab))
* the hass object could sometimes be null ([ff27baf](https://github.com/RomRider/apexcharts-card/commit/ff27baff63845dbdaa0cbd90bd71252fa5cb27e1)), closes [#191](https://github.com/RomRider/apexcharts-card/issues/191)

## [1.10.0-dev.6](https://github.com/RomRider/apexcharts-card/compare/v1.10.0-dev.5...v1.10.0-dev.6) (2021-07-12)


### Bug Fixes

* extremas would not display with offset applied on series ([4d7d77a](https://github.com/RomRider/apexcharts-card/commit/4d7d77a92919234b81e8d830e3f9e3d7dcaf7caa)), closes [#177](https://github.com/RomRider/apexcharts-card/issues/177)

## [1.10.0-dev.5](https://github.com/RomRider/apexcharts-card/compare/v1.10.0-dev.4...v1.10.0-dev.5) (2021-07-12)


### Bug Fixes

* color_threshold would sometimes render weirdly ([d7063a5](https://github.com/RomRider/apexcharts-card/commit/d7063a5462bc6e949c477a423b0a57c80dd172ac)), closes [#177](https://github.com/RomRider/apexcharts-card/issues/177)
* Floats were not truncated properly for radialBar ([0c789ff](https://github.com/RomRider/apexcharts-card/commit/0c789ffc27be47b459bf22875e5a0b5243249197)), closes [#174](https://github.com/RomRider/apexcharts-card/issues/174)


### Documentation

* `align_to` description update ([4471469](https://github.com/RomRider/apexcharts-card/commit/447146951dd7e1a758ca4a0f7b5d85c13970d4c0))

## [1.10.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v1.10.0-dev.3...v1.10.0-dev.4) (2021-07-04)


### Features

* **yaxis:** Align the extremas to the closest `align_to`  value. ([a46c812](https://github.com/RomRider/apexcharts-card/commit/a46c8127d8252fcadcb212ee7d2ee28d36c8d03a)), closes [#170](https://github.com/RomRider/apexcharts-card/issues/170)

## [1.10.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v1.10.0-dev.2...v1.10.0-dev.3) (2021-07-04)


### Features

* pie/donut now shows the value of the serie instead of the percentage. Old behavior with `datalabels: percent` ([7591aba](https://github.com/RomRider/apexcharts-card/commit/7591aba03e0c8d001b4883456b21fc948ea5cfe4))


### Bug Fixes

* When recorder was skipped, attributes were ignored ([15e5372](https://github.com/RomRider/apexcharts-card/commit/15e537213c9ab9b16ed9d0e3734d80def769fbde))

## [1.10.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.10.0-dev.1...v1.10.0-dev.2) (2021-07-04)


### Features

* **actions:** `header_actions` support for actions in header ([#171](https://github.com/RomRider/apexcharts-card/issues/171)) ([bd6a497](https://github.com/RomRider/apexcharts-card/commit/bd6a49791ec583b894f72ce42ec33b223d63e38e)), closes [#61](https://github.com/RomRider/apexcharts-card/issues/61)
* display the chart's last update time using `last_updated` ([2dd84ff](https://github.com/RomRider/apexcharts-card/commit/2dd84ffdac637c753ae96f30029190cc99747b8d))
* **yaxis:** Set the number of decimals shown on the yaxis. Deprecate `y_axis_precision`. ([33fc474](https://github.com/RomRider/apexcharts-card/commit/33fc4746c185112d3838759ca19d1c274f4fa34a)), closes [#164](https://github.com/RomRider/apexcharts-card/issues/164)
* update from lit-html/lit-element to lit ([5a7d944](https://github.com/RomRider/apexcharts-card/commit/5a7d944b6fccc76f046fe940e21af4bdec09d28b))


### Bug Fixes

* Ignore recorder when not required ([c28a7a6](https://github.com/RomRider/apexcharts-card/commit/c28a7a682b9bb0943fd82a24f525c87801fbe4f5)), closes [#169](https://github.com/RomRider/apexcharts-card/issues/169)
* **yaxis:** auto scale was not taking the serie's offset into account ([f82f7e0](https://github.com/RomRider/apexcharts-card/commit/f82f7e0c1c74311fa3cc1b9d333d7a050b0304ec)), closes [#172](https://github.com/RomRider/apexcharts-card/issues/172)


### Documentation

* Missing doc for `last_updated` ([93ae54a](https://github.com/RomRider/apexcharts-card/commit/93ae54abb60cc8c0e9e1011f97d8978de7f0b7bd))

## [1.10.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.9.1-dev.1...v1.10.0-dev.1) (2021-05-25)


### Features

* **yaxis:** `id` and `yaxis_id` no longer needed with only 1 yaxis defined ([e5e8904](https://github.com/RomRider/apexcharts-card/commit/e5e89040620ca9df43dd38d5e267ce2b70386bc2))

### [1.9.1-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.9.0...v1.9.1-dev.1) (2021-05-25)


### Bug Fixes

* **yaxis:** Fixed + unfixed bounds on the same yaxis is now working ([f7e4668](https://github.com/RomRider/apexcharts-card/commit/f7e46688fc3b891981854d1632c513fa9dac4773))

## [1.9.0](https://github.com/RomRider/apexcharts-card/compare/v1.8.2...v1.9.0) (2021-05-24)


### Features

* make datagenerator async ([#157](https://github.com/RomRider/apexcharts-card/issues/157)) ([b9049fc](https://github.com/RomRider/apexcharts-card/commit/b9049fcd70ba633575127a86de6982d6f46d8831))
* Native multi y-axis support with auto-scale ([#160](https://github.com/RomRider/apexcharts-card/issues/160)) ([e08aa14](https://github.com/RomRider/apexcharts-card/commit/e08aa14416fd1724fc379a7b0d991e6ed53cdc03)), closes [#158](https://github.com/RomRider/apexcharts-card/issues/158)
* soft bounds and extended bounds for yaxis min/max ([#161](https://github.com/RomRider/apexcharts-card/issues/161)) ([c57278b](https://github.com/RomRider/apexcharts-card/commit/c57278b59becef474264d2e0bf76a18a312a377f))
* **apex_config:** Support for functions in `apex_config` ([cebc03b](https://github.com/RomRider/apexcharts-card/commit/cebc03b53a0bbf3131076422dd11660d440209dd)), closes [#81](https://github.com/RomRider/apexcharts-card/issues/81)


### Bug Fixes

* always get all state changes, not only significant ones ([3b2f9c8](https://github.com/RomRider/apexcharts-card/commit/3b2f9c8670d55324019901556d1c50775807f505))
* graph might be wrong when using `attributes` if value was 0 ([e200323](https://github.com/RomRider/apexcharts-card/commit/e2003234f0b5a620c60a4a3e197c3b9577fd51ba))
* Support for custom views config parameters (`view_layout`) ([76a8023](https://github.com/RomRider/apexcharts-card/commit/76a8023a12fbdf920309ed1751e1e8d488e90ca1))
* yaxis would always start at 0 ([50ef9e4](https://github.com/RomRider/apexcharts-card/commit/50ef9e41d563d981b408382615c0939b7f330469)), closes [#158](https://github.com/RomRider/apexcharts-card/issues/158)
* **group_by:** `group_by` reporting erronerous values for the first bucket of data ([8303b84](https://github.com/RomRider/apexcharts-card/commit/8303b84a935ed3f1a7c72642777052c487003e0f)), closes [#110](https://github.com/RomRider/apexcharts-card/issues/110)
* **group_by:** When group_by was used with lines, the end of the chart was showing an empty slot (display bug only) ([0163f9e](https://github.com/RomRider/apexcharts-card/commit/0163f9ebbf511c809573c4f567a4e67750a99e38))

## [1.9.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v1.9.0-dev.3...v1.9.0-dev.4) (2021-05-24)


### Features

* soft bounds and extended bounds for yaxis min/max ([#161](https://github.com/RomRider/apexcharts-card/issues/161)) ([c57278b](https://github.com/RomRider/apexcharts-card/commit/c57278b59becef474264d2e0bf76a18a312a377f))

## [1.9.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v1.9.0-dev.2...v1.9.0-dev.3) (2021-05-24)


### Bug Fixes

* yaxis would always start at 0 ([50ef9e4](https://github.com/RomRider/apexcharts-card/commit/50ef9e41d563d981b408382615c0939b7f330469)), closes [#158](https://github.com/RomRider/apexcharts-card/issues/158)

## [1.9.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.9.0-dev.1...v1.9.0-dev.2) (2021-05-24)


### Features

* make datagenerator async ([#157](https://github.com/RomRider/apexcharts-card/issues/157)) ([b9049fc](https://github.com/RomRider/apexcharts-card/commit/b9049fcd70ba633575127a86de6982d6f46d8831))
* Native multi y-axis support with auto-scale ([#160](https://github.com/RomRider/apexcharts-card/issues/160)) ([e08aa14](https://github.com/RomRider/apexcharts-card/commit/e08aa14416fd1724fc379a7b0d991e6ed53cdc03)), closes [#158](https://github.com/RomRider/apexcharts-card/issues/158)


### Bug Fixes

* Support for custom views config parameters (`view_layout`) ([76a8023](https://github.com/RomRider/apexcharts-card/commit/76a8023a12fbdf920309ed1751e1e8d488e90ca1))

## [1.9.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.8.3-dev.3...v1.9.0-dev.1) (2021-03-21)


### Features

* **apex_config:** Support for functions in `apex_config` ([cebc03b](https://github.com/RomRider/apexcharts-card/commit/cebc03b53a0bbf3131076422dd11660d440209dd)), closes [#81](https://github.com/RomRider/apexcharts-card/issues/81)

### [1.8.3-dev.3](https://github.com/RomRider/apexcharts-card/compare/v1.8.3-dev.2...v1.8.3-dev.3) (2021-03-21)


### Bug Fixes

* always get all state changes, not only significant ones ([3b2f9c8](https://github.com/RomRider/apexcharts-card/commit/3b2f9c8670d55324019901556d1c50775807f505))

### [1.8.3-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.8.3-dev.1...v1.8.3-dev.2) (2021-03-20)


### Bug Fixes

* **group_by:** `group_by` reporting erronerous values for the first bucket of data ([8303b84](https://github.com/RomRider/apexcharts-card/commit/8303b84a935ed3f1a7c72642777052c487003e0f)), closes [#110](https://github.com/RomRider/apexcharts-card/issues/110)
* **group_by:** When group_by was used with lines, the end of the chart was showing an empty slot (display bug only) ([0163f9e](https://github.com/RomRider/apexcharts-card/commit/0163f9ebbf511c809573c4f567a4e67750a99e38))

### [1.8.3-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.8.2...v1.8.3-dev.1) (2021-03-09)


### Bug Fixes

* graph might be wrong when using `attributes` if value was 0 ([e200323](https://github.com/RomRider/apexcharts-card/commit/e2003234f0b5a620c60a4a3e197c3b9577fd51ba))

### [1.8.2](https://github.com/RomRider/apexcharts-card/compare/v1.8.1...v1.8.2) (2021-03-06)


### Bug Fixes

* Chart not displayed properly or at all with layout-card ([e5840fb](https://github.com/RomRider/apexcharts-card/commit/e5840fb60c1121a237daa189453e2cb1d3bb22f9)), closes [#121](https://github.com/RomRider/apexcharts-card/issues/121)

### [1.8.1](https://github.com/RomRider/apexcharts-card/compare/v1.8.0...v1.8.1) (2021-03-04)


### Bug Fixes

* **in_header:** `after/before_now` not working with offsetted series ([960b43c](https://github.com/RomRider/apexcharts-card/commit/960b43cd1a183230e89c6d63baa07723b5acf0ec))

## [1.8.0](https://github.com/RomRider/apexcharts-card/compare/v1.7.1...v1.8.0) (2021-03-03)


### Features

* **brush:** Support for a timeframe selection chart ([#102](https://github.com/RomRider/apexcharts-card/issues/102)) ([c8dedf7](https://github.com/RomRider/apexcharts-card/commit/c8dedf7de96171e8332cdcc9269eccc70043eb1e))
* **extremas:** Display the time on top of your extremas ([#97](https://github.com/RomRider/apexcharts-card/issues/97)) ([d127b37](https://github.com/RomRider/apexcharts-card/commit/d127b376fb1c3931c5c9c95129347144eb5ea791))
* **group_by:** With `start_with_last`, each bucket will start with the last data from the previous bucket ([8669411](https://github.com/RomRider/apexcharts-card/commit/8669411142a320139b1bed6200e670d173a47bac))
* **header:** Standard header title home-assistant format using `standard_format` ([35c5391](https://github.com/RomRider/apexcharts-card/commit/35c5391c0425c1d195f2f35b885aa8689c02129d)), closes [#35](https://github.com/RomRider/apexcharts-card/issues/35)
* **series.show:** Display the value before/after the current time in the header ([2855403](https://github.com/RomRider/apexcharts-card/commit/2855403ee1c025326015793367f0ff3b34dc8827)), closes [#86](https://github.com/RomRider/apexcharts-card/issues/86)
* **series.show:** Hide the name of a serie in the header ([b20133d](https://github.com/RomRider/apexcharts-card/commit/b20133df7827abbf8ef0954bfaefbef39840f2f3)), closes [#111](https://github.com/RomRider/apexcharts-card/issues/111)
* **series.show:** Hide the offset from the name of the serie ([a46c3f0](https://github.com/RomRider/apexcharts-card/commit/a46c3f06982056f5349a0f4f31427b246401b407)), closes [#112](https://github.com/RomRider/apexcharts-card/issues/112)
* **span:** Add support for `isoWeek` ([7abc750](https://github.com/RomRider/apexcharts-card/commit/7abc75027600de2ee937ad07e510a78aa28125ed)), closes [#106](https://github.com/RomRider/apexcharts-card/issues/106)
* Bring back `hours_12` from the dead ([676bdb7](https://github.com/RomRider/apexcharts-card/commit/676bdb7f3b60a39dc4eeb4fa0a424f15648315db))


### Bug Fixes

* `group_by` would sometimes not work with `data_generator` ([cfa6871](https://github.com/RomRider/apexcharts-card/commit/cfa687146628518677f6ec625d4561fb0cafac93))
* header units for `radialBar` ([6883a8f](https://github.com/RomRider/apexcharts-card/commit/6883a8f1913ee9935b862eb28b75a6fe5229e2f5)), closes [#105](https://github.com/RomRider/apexcharts-card/issues/105)
* **start_with_last:** `start_with_last` would sometimes throw ([f5aa2e3](https://github.com/RomRider/apexcharts-card/commit/f5aa2e36e1d792a5c73fb69a028ad5e71e9a0d68))
* bug introduced by 591add ([b9c9297](https://github.com/RomRider/apexcharts-card/commit/b9c929727182e2101fb3747e0e82982450ffd9f6))
* Display non inverted numbers in legend/tooltip/datalabels when `invert: true` ([331fe04](https://github.com/RomRider/apexcharts-card/commit/331fe044f7c7cd1ed324c0be24a4469fcdfaaad1)), closes [#96](https://github.com/RomRider/apexcharts-card/issues/96)
* extremas was not working with `invert: true` ([4d06ef6](https://github.com/RomRider/apexcharts-card/commit/4d06ef68b72cd99777b18f6c7b7e0aa32cf32c1c)), closes [#96](https://github.com/RomRider/apexcharts-card/issues/96)
* Optimize `extend_to_end` when used with `group_by` ([591add8](https://github.com/RomRider/apexcharts-card/commit/591add86317a288c8935daa2264ae831ca392d29))
* Support for card-mod >= 3.0 ([8348119](https://github.com/RomRider/apexcharts-card/commit/8348119be517ad3cc90bbce1821d0e2d836fa2ed)), closes [#104](https://github.com/RomRider/apexcharts-card/issues/104)
* **extremas:** Multi y-axis support ([#98](https://github.com/RomRider/apexcharts-card/issues/98)) ([5c7d742](https://github.com/RomRider/apexcharts-card/commit/5c7d7424e100b5a3327d94800e36f31e9931cfe8)), closes [#89](https://github.com/RomRider/apexcharts-card/issues/89)

## [1.8.0-dev.7](https://github.com/RomRider/apexcharts-card/compare/v1.8.0-dev.6...v1.8.0-dev.7) (2021-03-02)


### Features

* **series.show:** Hide the name of a serie in the header ([b20133d](https://github.com/RomRider/apexcharts-card/commit/b20133df7827abbf8ef0954bfaefbef39840f2f3)), closes [#111](https://github.com/RomRider/apexcharts-card/issues/111)
* **series.show:** Hide the offset from the name of the serie ([a46c3f0](https://github.com/RomRider/apexcharts-card/commit/a46c3f06982056f5349a0f4f31427b246401b407)), closes [#112](https://github.com/RomRider/apexcharts-card/issues/112)

## [1.8.0-dev.6](https://github.com/RomRider/apexcharts-card/compare/v1.8.0-dev.5...v1.8.0-dev.6) (2021-03-01)


### Bug Fixes

* header units for `radialBar` ([6883a8f](https://github.com/RomRider/apexcharts-card/commit/6883a8f1913ee9935b862eb28b75a6fe5229e2f5)), closes [#105](https://github.com/RomRider/apexcharts-card/issues/105)

## [1.8.0-dev.5](https://github.com/RomRider/apexcharts-card/compare/v1.8.0-dev.4...v1.8.0-dev.5) (2021-03-01)


### Features

* **group_by:** With `start_with_last`, each bucket will start with the last data from the previous bucket ([8669411](https://github.com/RomRider/apexcharts-card/commit/8669411142a320139b1bed6200e670d173a47bac))
* **span:** Add support for `isoWeek` ([7abc750](https://github.com/RomRider/apexcharts-card/commit/7abc75027600de2ee937ad07e510a78aa28125ed)), closes [#106](https://github.com/RomRider/apexcharts-card/issues/106)


### Bug Fixes

* **start_with_last:** `start_with_last` would sometimes throw ([f5aa2e3](https://github.com/RomRider/apexcharts-card/commit/f5aa2e36e1d792a5c73fb69a028ad5e71e9a0d68))
* bug introduced by 591add ([b9c9297](https://github.com/RomRider/apexcharts-card/commit/b9c929727182e2101fb3747e0e82982450ffd9f6))
* Optimize `extend_to_end` when used with `group_by` ([591add8](https://github.com/RomRider/apexcharts-card/commit/591add86317a288c8935daa2264ae831ca392d29))

## [1.8.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v1.8.0-dev.3...v1.8.0-dev.4) (2021-02-26)


### Features

* **brush:** Support for a timeframe selection chart ([#102](https://github.com/RomRider/apexcharts-card/issues/102)) ([c8dedf7](https://github.com/RomRider/apexcharts-card/commit/c8dedf7de96171e8332cdcc9269eccc70043eb1e))
* **header:** Standard header title home-assistant format using `standard_format` ([35c5391](https://github.com/RomRider/apexcharts-card/commit/35c5391c0425c1d195f2f35b885aa8689c02129d)), closes [#35](https://github.com/RomRider/apexcharts-card/issues/35)


### Bug Fixes

* Support for card-mod >= 3.0 ([8348119](https://github.com/RomRider/apexcharts-card/commit/8348119be517ad3cc90bbce1821d0e2d836fa2ed)), closes [#104](https://github.com/RomRider/apexcharts-card/issues/104)

## [1.8.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v1.8.0-dev.2...v1.8.0-dev.3) (2021-02-23)


### Bug Fixes

* Display non inverted numbers in legend/tooltip/datalabels when `invert: true` ([331fe04](https://github.com/RomRider/apexcharts-card/commit/331fe044f7c7cd1ed324c0be24a4469fcdfaaad1)), closes [#96](https://github.com/RomRider/apexcharts-card/issues/96)

## [1.8.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.8.0-dev.1...v1.8.0-dev.2) (2021-02-23)


### Features

* **series.show:** Display the value before/after the current time in the header ([2855403](https://github.com/RomRider/apexcharts-card/commit/2855403ee1c025326015793367f0ff3b34dc8827)), closes [#86](https://github.com/RomRider/apexcharts-card/issues/86)
* Bring back `hours_12` from the dead ([676bdb7](https://github.com/RomRider/apexcharts-card/commit/676bdb7f3b60a39dc4eeb4fa0a424f15648315db))

## [1.8.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.7.1...v1.8.0-dev.1) (2021-02-18)


### Features

* **extremas:** Display the time on top of your extremas ([#97](https://github.com/RomRider/apexcharts-card/issues/97)) ([d127b37](https://github.com/RomRider/apexcharts-card/commit/d127b376fb1c3931c5c9c95129347144eb5ea791))


### Bug Fixes

* **extremas:** Multi y-axis support ([#98](https://github.com/RomRider/apexcharts-card/issues/98)) ([5c7d742](https://github.com/RomRider/apexcharts-card/commit/5c7d7424e100b5a3327d94800e36f31e9931cfe8)), closes [#89](https://github.com/RomRider/apexcharts-card/issues/89)
* extremas was not working with `invert: true` ([4d06ef6](https://github.com/RomRider/apexcharts-card/commit/4d06ef68b72cd99777b18f6c7b7e0aa32cf32c1c)), closes [#96](https://github.com/RomRider/apexcharts-card/issues/96)

### [1.7.1](https://github.com/RomRider/apexcharts-card/compare/v1.7.0...v1.7.1) (2021-02-17)


### Bug Fixes

* Disable support for colors with alpha channel ([#91](https://github.com/RomRider/apexcharts-card/issues/91)) ([522363a](https://github.com/RomRider/apexcharts-card/commit/522363aaa681777f53d744330355f46d9fa5042a)), closes [#90](https://github.com/RomRider/apexcharts-card/issues/90)
* **color_threshold:** Sometimes it would break the card ([65b5419](https://github.com/RomRider/apexcharts-card/commit/65b54191a2bd7ce03aaae97835043c4901e72fc7))

### [1.7.1-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.7.1-dev.1...v1.7.1-dev.2) (2021-02-16)


### Bug Fixes

* Disable support for colors with alpha channel ([#91](https://github.com/RomRider/apexcharts-card/issues/91)) ([522363a](https://github.com/RomRider/apexcharts-card/commit/522363aaa681777f53d744330355f46d9fa5042a)), closes [#90](https://github.com/RomRider/apexcharts-card/issues/90)

### [1.7.1-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.7.0...v1.7.1-dev.1) (2021-02-16)


### Bug Fixes

* **color_threshold:** Sometimes it would break the card ([65b5419](https://github.com/RomRider/apexcharts-card/commit/65b54191a2bd7ce03aaae97835043c4901e72fc7))

## [1.7.0](https://github.com/RomRider/apexcharts-card/compare/v1.6.0...v1.7.0) (2021-02-16)


### Features

* **datalabels:** Option to display total when chart is stacked ([#75](https://github.com/RomRider/apexcharts-card/issues/75)) ([e1c5b01](https://github.com/RomRider/apexcharts-card/commit/e1c5b015bd753c2d2b5a33dd564f0b150d66f2d8)), closes [#73](https://github.com/RomRider/apexcharts-card/issues/73)
* **experimental:** Header color can now follow `color_threshold` ([#88](https://github.com/RomRider/apexcharts-card/issues/88)) ([074bfc3](https://github.com/RomRider/apexcharts-card/commit/074bfc30f1dc1ac88ba08edb4f749e0744d9a722)), closes [#78](https://github.com/RomRider/apexcharts-card/issues/78)
* **locale:** Inherit locale from Home-Assistant, deprecate `hours_12` ([#70](https://github.com/RomRider/apexcharts-card/issues/70)) ([af2d201](https://github.com/RomRider/apexcharts-card/commit/af2d2013f57540dc35471dad90b09b93f4b9dc4f)), closes [#68](https://github.com/RomRider/apexcharts-card/issues/68)
* **series.show:** Display your serie's extremas on the chart ([#85](https://github.com/RomRider/apexcharts-card/issues/85)) ([f64169a](https://github.com/RomRider/apexcharts-card/commit/f64169ad0583aa754370d09d3567e2ba4d0ec9c8))
* **series.show:** Option to show the raw data in the header ([#76](https://github.com/RomRider/apexcharts-card/issues/76)) ([87b56f5](https://github.com/RomRider/apexcharts-card/commit/87b56f576389964fcf08ec0968589d6dd89407b1)), closes [#69](https://github.com/RomRider/apexcharts-card/issues/69)
* **transform:** Provide the full state as `entity` to the function ([#77](https://github.com/RomRider/apexcharts-card/issues/77)) ([9919c10](https://github.com/RomRider/apexcharts-card/commit/9919c10543b70220f5c7e6dab972324e807c095c)), closes [#71](https://github.com/RomRider/apexcharts-card/issues/71)


### Bug Fixes

* **config_templates:** Was supposed to support a string ([f36d9b1](https://github.com/RomRider/apexcharts-card/commit/f36d9b17eb5e768e1850a5d20e12374739f0fa4e)), closes [#87](https://github.com/RomRider/apexcharts-card/issues/87)
* color with alpha would render area opaque ([100b6d4](https://github.com/RomRider/apexcharts-card/commit/100b6d4e72272127783c65b1132dbefb0b349f95))
* Support for `rgba` colors ([7ecfafd](https://github.com/RomRider/apexcharts-card/commit/7ecfafdbeca0813d8983c061a03d375c5378142b))
* truncate floats in total datalabels ([917a20a](https://github.com/RomRider/apexcharts-card/commit/917a20a47e1b25cf4367770e31399a177334d345)), closes [#73](https://github.com/RomRider/apexcharts-card/issues/73)
* Wrong labels in tooltip in some cases ([8f0aca1](https://github.com/RomRider/apexcharts-card/commit/8f0aca1832f98d034990d75f8f09b195869b788c))


### Documentation

* Better info about month and year as offset units ([c194f87](https://github.com/RomRider/apexcharts-card/commit/c194f87cf419371b779602a9cda7f1927bf55757)), closes [#65](https://github.com/RomRider/apexcharts-card/issues/65)
* **config_templates:** Fix wrong config example ([ea1fef4](https://github.com/RomRider/apexcharts-card/commit/ea1fef45736b11fa79a78ca1ac59e7c80c42b39a))
* Card is now available in HACS by default ([1200abd](https://github.com/RomRider/apexcharts-card/commit/1200abd7909fb6d522d69cf9eb8cdfdab25a0a59))

## [1.7.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v1.7.0-dev.3...v1.7.0-dev.4) (2021-02-15)


### Features

* **experimental:** Header color can now follow `color_threshold` ([#88](https://github.com/RomRider/apexcharts-card/issues/88)) ([074bfc3](https://github.com/RomRider/apexcharts-card/commit/074bfc30f1dc1ac88ba08edb4f749e0744d9a722)), closes [#78](https://github.com/RomRider/apexcharts-card/issues/78)


### Bug Fixes

* **config_templates:** Was supposed to support a string ([f36d9b1](https://github.com/RomRider/apexcharts-card/commit/f36d9b17eb5e768e1850a5d20e12374739f0fa4e)), closes [#87](https://github.com/RomRider/apexcharts-card/issues/87)


### Documentation

* Better info about month and year as offset units ([c194f87](https://github.com/RomRider/apexcharts-card/commit/c194f87cf419371b779602a9cda7f1927bf55757)), closes [#65](https://github.com/RomRider/apexcharts-card/issues/65)

## [1.7.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v1.7.0-dev.2...v1.7.0-dev.3) (2021-02-15)


### Features

* **series.show:** Display your serie's extremas on the chart ([#85](https://github.com/RomRider/apexcharts-card/issues/85)) ([f64169a](https://github.com/RomRider/apexcharts-card/commit/f64169ad0583aa754370d09d3567e2ba4d0ec9c8))


### Bug Fixes

* color with alpha would render area opaque ([100b6d4](https://github.com/RomRider/apexcharts-card/commit/100b6d4e72272127783c65b1132dbefb0b349f95))
* Support for `rgba` colors ([7ecfafd](https://github.com/RomRider/apexcharts-card/commit/7ecfafdbeca0813d8983c061a03d375c5378142b))
* truncate floats in total datalabels ([917a20a](https://github.com/RomRider/apexcharts-card/commit/917a20a47e1b25cf4367770e31399a177334d345)), closes [#73](https://github.com/RomRider/apexcharts-card/issues/73)

## [1.7.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.7.0-dev.1...v1.7.0-dev.2) (2021-02-10)


### Features

* **series.show:** Option to show the raw data in the header ([#76](https://github.com/RomRider/apexcharts-card/issues/76)) ([87b56f5](https://github.com/RomRider/apexcharts-card/commit/87b56f576389964fcf08ec0968589d6dd89407b1)), closes [#69](https://github.com/RomRider/apexcharts-card/issues/69)
* **transform:** Provide the full state as `entity` to the function ([#77](https://github.com/RomRider/apexcharts-card/issues/77)) ([9919c10](https://github.com/RomRider/apexcharts-card/commit/9919c10543b70220f5c7e6dab972324e807c095c)), closes [#71](https://github.com/RomRider/apexcharts-card/issues/71)


### Bug Fixes

* Wrong labels in tooltip in some cases ([8f0aca1](https://github.com/RomRider/apexcharts-card/commit/8f0aca1832f98d034990d75f8f09b195869b788c))

## [1.7.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.6.0...v1.7.0-dev.1) (2021-02-10)


### Features

* **datalabels:** Option to display total when chart is stacked ([#75](https://github.com/RomRider/apexcharts-card/issues/75)) ([e1c5b01](https://github.com/RomRider/apexcharts-card/commit/e1c5b015bd753c2d2b5a33dd564f0b150d66f2d8)), closes [#73](https://github.com/RomRider/apexcharts-card/issues/73)
* **locale:** Inherit locale from Home-Assistant, deprecate `hours_12` ([#70](https://github.com/RomRider/apexcharts-card/issues/70)) ([af2d201](https://github.com/RomRider/apexcharts-card/commit/af2d2013f57540dc35471dad90b09b93f4b9dc4f)), closes [#68](https://github.com/RomRider/apexcharts-card/issues/68)


### Documentation

* **config_templates:** Fix wrong config example ([ea1fef4](https://github.com/RomRider/apexcharts-card/commit/ea1fef45736b11fa79a78ca1ac59e7c80c42b39a))
* Card is now available in HACS by default ([1200abd](https://github.com/RomRider/apexcharts-card/commit/1200abd7909fb6d522d69cf9eb8cdfdab25a0a59))

## [1.6.0](https://github.com/RomRider/apexcharts-card/compare/v1.5.0...v1.6.0) (2021-02-08)


### Features

* **config_tpl:** Create a config template and use it everywhere with `config_templates`, apply the same config to every series with `all_series_config` and add `color_list` to define your color list in one shot ([#64](https://github.com/RomRider/apexcharts-card/issues/64)) ([17004a3](https://github.com/RomRider/apexcharts-card/commit/17004a30b77733e5b09ebe7b4bbb4b7d3b265688))
* **experimental:** `hidden_by_default` to toggle series on load ([#62](https://github.com/RomRider/apexcharts-card/issues/62)) ([63717b7](https://github.com/RomRider/apexcharts-card/commit/63717b7ae9648debdb1d11a17ddf61f95f7225d4)), closes [#60](https://github.com/RomRider/apexcharts-card/issues/60)
* **series:** Define the `opacity` of the line or area ([8dfb3fd](https://github.com/RomRider/apexcharts-card/commit/8dfb3fd8839d7f93438b2273701bacd916d405c0)), closes [#57](https://github.com/RomRider/apexcharts-card/issues/57)
* add stroke_width and experimental color_threshold/disable_config_validation ([fcdfa88](https://github.com/RomRider/apexcharts-card/commit/fcdfa88fc357b64d7d958cfbc67695f58b53c69c)), closes [#58](https://github.com/RomRider/apexcharts-card/issues/58)


### Bug Fixes

* **color_threshold:** opacity for color_threshold ([5a325f4](https://github.com/RomRider/apexcharts-card/commit/5a325f4507b165564f41fb2d86095ca6175b37dc))
* **func:** median was sometimes wrong ([c36dda7](https://github.com/RomRider/apexcharts-card/commit/c36dda7b6121df9bcd924f5e5b5c9e543930e896))

## [1.6.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.6.0-dev.1...v1.6.0-dev.2) (2021-02-08)


### Features

* **config_tpl:** Create a config template and use it everywhere with `config_templates`, apply the same config to every series with `all_series_config` and add `color_list` to define your color list in one shot ([#64](https://github.com/RomRider/apexcharts-card/issues/64)) ([17004a3](https://github.com/RomRider/apexcharts-card/commit/17004a30b77733e5b09ebe7b4bbb4b7d3b265688))
* **experimental:** `hidden_by_default` to toggle series on load ([#62](https://github.com/RomRider/apexcharts-card/issues/62)) ([63717b7](https://github.com/RomRider/apexcharts-card/commit/63717b7ae9648debdb1d11a17ddf61f95f7225d4)), closes [#60](https://github.com/RomRider/apexcharts-card/issues/60)

## [1.6.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.5.0...v1.6.0-dev.1) (2021-02-07)


### Features

* **series:** Define the `opacity` of the line or area ([8dfb3fd](https://github.com/RomRider/apexcharts-card/commit/8dfb3fd8839d7f93438b2273701bacd916d405c0)), closes [#57](https://github.com/RomRider/apexcharts-card/issues/57)
* add stroke_width and experimental color_threshold/disable_config_validation ([fcdfa88](https://github.com/RomRider/apexcharts-card/commit/fcdfa88fc357b64d7d958cfbc67695f58b53c69c)), closes [#58](https://github.com/RomRider/apexcharts-card/issues/58)


### Bug Fixes

* **color_threshold:** opacity for color_threshold ([5a325f4](https://github.com/RomRider/apexcharts-card/commit/5a325f4507b165564f41fb2d86095ca6175b37dc))
* **func:** median was sometimes wrong ([c36dda7](https://github.com/RomRider/apexcharts-card/commit/c36dda7b6121df9bcd924f5e5b5c9e543930e896))

## [1.5.0](https://github.com/RomRider/apexcharts-card/compare/v1.4.0...v1.5.0) (2021-02-04)


### Features

* **series.show:** Show/hide dataLabels per serie ([9e28db3](https://github.com/RomRider/apexcharts-card/commit/9e28db349bff165722ba245e336e0ec8d0a718ab))
* Support for 12-hour format ([#55](https://github.com/RomRider/apexcharts-card/issues/55)) ([f38a18e](https://github.com/RomRider/apexcharts-card/commit/f38a18eb1e0a3aedb04c78577e6207c1eb9fb0f6)), closes [#48](https://github.com/RomRider/apexcharts-card/issues/48) [#53](https://github.com/RomRider/apexcharts-card/issues/53)
* **now:** Add a marker at the current time on the chart ([9b6b83d](https://github.com/RomRider/apexcharts-card/commit/9b6b83db64e8ec80ceaf3f929f3716b3fe5943b1)), closes [#44](https://github.com/RomRider/apexcharts-card/issues/44)
* **series:** `transform` the data the way you want ([#45](https://github.com/RomRider/apexcharts-card/issues/45)) ([1cb6bb5](https://github.com/RomRider/apexcharts-card/commit/1cb6bb5d0c5abbe73a4e5f0ded426cc123af515b))
* **series:** New `fill_raw` option to fill missing data in raw history ([e2433b6](https://github.com/RomRider/apexcharts-card/commit/e2433b679aad6efdb38137970d6acbfa2d3bc75f))


### Bug Fixes

* dataLabels would not follow `float_precision` ([cf9b63a](https://github.com/RomRider/apexcharts-card/commit/cf9b63a2a27aca63d7188f8eaf371f4c6b343191)), closes [#54](https://github.com/RomRider/apexcharts-card/issues/54)
* Float were not displayed in non-timeline charts ([e67d2d7](https://github.com/RomRider/apexcharts-card/commit/e67d2d7cdf2041c41e7c26965074c4037cfe46aa)), closes [#42](https://github.com/RomRider/apexcharts-card/issues/42)


### Documentation

* Fix HACS doc (not yet available by default) ([53fece2](https://github.com/RomRider/apexcharts-card/commit/53fece2d2e45ba80e90ed3f181021de5d1b05550))
* Fix typo in doc ([89ed3c5](https://github.com/RomRider/apexcharts-card/commit/89ed3c530ed296765dcbe65f856df16a57cc9db5))
* Missing link to the `now` section ([9747257](https://github.com/RomRider/apexcharts-card/commit/9747257018cb60359afc28eeb2c33f3f544f341f))

## [1.5.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v1.5.0-dev.3...v1.5.0-dev.4) (2021-02-04)


### Features

* Support for 12-hour format ([#55](https://github.com/RomRider/apexcharts-card/issues/55)) ([f38a18e](https://github.com/RomRider/apexcharts-card/commit/f38a18eb1e0a3aedb04c78577e6207c1eb9fb0f6)), closes [#48](https://github.com/RomRider/apexcharts-card/issues/48) [#53](https://github.com/RomRider/apexcharts-card/issues/53)


### Bug Fixes

* dataLabels would not follow `float_precision` ([cf9b63a](https://github.com/RomRider/apexcharts-card/commit/cf9b63a2a27aca63d7188f8eaf371f4c6b343191)), closes [#54](https://github.com/RomRider/apexcharts-card/issues/54)


### Documentation

* Missing link to the `now` section ([9747257](https://github.com/RomRider/apexcharts-card/commit/9747257018cb60359afc28eeb2c33f3f544f341f))

## [1.5.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v1.5.0-dev.2...v1.5.0-dev.3) (2021-02-03)


### Features

* **now:** Add a marker at the current time on the chart ([9b6b83d](https://github.com/RomRider/apexcharts-card/commit/9b6b83db64e8ec80ceaf3f929f3716b3fe5943b1)), closes [#44](https://github.com/RomRider/apexcharts-card/issues/44)
* **series:** `transform` the data the way you want ([#45](https://github.com/RomRider/apexcharts-card/issues/45)) ([1cb6bb5](https://github.com/RomRider/apexcharts-card/commit/1cb6bb5d0c5abbe73a4e5f0ded426cc123af515b))


### Documentation

* Fix typo in doc ([89ed3c5](https://github.com/RomRider/apexcharts-card/commit/89ed3c530ed296765dcbe65f856df16a57cc9db5))

## [1.5.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.5.0-dev.1...v1.5.0-dev.2) (2021-02-03)


### Bug Fixes

* Float were not displayed in non-timeline charts ([e67d2d7](https://github.com/RomRider/apexcharts-card/commit/e67d2d7cdf2041c41e7c26965074c4037cfe46aa)), closes [#42](https://github.com/RomRider/apexcharts-card/issues/42)

## [1.5.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.4.0...v1.5.0-dev.1) (2021-02-03)


### Features

* **series:** New `fill_raw` option to fill missing data in raw history ([e2433b6](https://github.com/RomRider/apexcharts-card/commit/e2433b679aad6efdb38137970d6acbfa2d3bc75f))

## [1.4.0](https://github.com/RomRider/apexcharts-card/compare/v1.3.0...v1.4.0) (2021-02-02)


### Features

* **series:** Show/Hide a specific serie from the header or the graph ([#36](https://github.com/RomRider/apexcharts-card/issues/36)) ([95c0433](https://github.com/RomRider/apexcharts-card/commit/95c0433833c197d32914ed11260b4dd08885d9f4))
* Support for auto-entities ([060e4c0](https://github.com/RomRider/apexcharts-card/commit/060e4c0f7cdfebb72055d83dada4129a0f699f3c))
* **editor:** Preview in the GUI card selector ([d4cd7a3](https://github.com/RomRider/apexcharts-card/commit/d4cd7a3a28ab9d29300772dbe22331857a3a1efc))
* **graph:** New chart types `scatter`, `donut`, `pie` and `radialBar` ([#24](https://github.com/RomRider/apexcharts-card/issues/24)) ([a0e4f85](https://github.com/RomRider/apexcharts-card/commit/a0e4f8536593dc6f67f7439d77be367af74de736))
* **group_by:** Add new `diff` function ([57fd6a6](https://github.com/RomRider/apexcharts-card/commit/57fd6a640aaee223adaa174ad5d1fb82f496a878))
* **series:** Retrieve an attribute of your entity instead of the state ([#32](https://github.com/RomRider/apexcharts-card/issues/32)) ([b76bf16](https://github.com/RomRider/apexcharts-card/commit/b76bf16e9f3d4dc8c28767d552139de3aa033fa7)), closes [#29](https://github.com/RomRider/apexcharts-card/issues/29)


### Bug Fixes

* `group_by` was extending values into the future ([2cb79d2](https://github.com/RomRider/apexcharts-card/commit/2cb79d2bc9f341fff1f03a61c334fd9212e2e4c7))
* Graph stopped updating following ddf6ca9 ([bc54729](https://github.com/RomRider/apexcharts-card/commit/bc547290301e1a5b09725589eaf95a640bdb5752))
* Sometimes card would stay in warning mode ([ddf6ca9](https://github.com/RomRider/apexcharts-card/commit/ddf6ca9105062a8591ba1e9ab702abb01e689592))
* Tooltip should not be in a fixed position ([1762049](https://github.com/RomRider/apexcharts-card/commit/176204901d501bbcee8b328a003770df8d752587))
* **func:** Filter `null` values in `diff` ([cfe736c](https://github.com/RomRider/apexcharts-card/commit/cfe736ccf6ef071b7dfe4ae90804a919c12cb984))
* **header:** Hide unit when `as_duration` is used ([5686931](https://github.com/RomRider/apexcharts-card/commit/56869316476d7d64abb6045e1d40e854300c0836))
* **header:** State was sometimes multi-line ([4187104](https://github.com/RomRider/apexcharts-card/commit/4187104a04bfb2acbf600abfb84bf9bd264d7ccb))


### Documentation

* Add an example to change the line thickness ([fd4a495](https://github.com/RomRider/apexcharts-card/commit/fd4a49542ea2fc7ebee10969c73bcbe26c73b68a))
* Add more example ([ffaa5df](https://github.com/RomRider/apexcharts-card/commit/ffaa5df44fb009b881ba6af8d4d73ec9e7562c26))
* Fix error `data_generator` example ([6d1c7a0](https://github.com/RomRider/apexcharts-card/commit/6d1c7a0d53a74a081b4900f1aa5c7c26b8159945)), closes [#34](https://github.com/RomRider/apexcharts-card/issues/34)
* Fix some typos ([3df6aed](https://github.com/RomRider/apexcharts-card/commit/3df6aed4769b8b0b927f961083f7aa16521ddf58))
* Missing `title` documentation in the header section ([ff7f35b](https://github.com/RomRider/apexcharts-card/commit/ff7f35b0b341305600bd0ac9baa86cfec737d20f))

## [1.4.0-dev.6](https://github.com/RomRider/apexcharts-card/compare/v1.4.0-dev.5...v1.4.0-dev.6) (2021-02-02)


### Bug Fixes

* `group_by` was extending values into the future ([2cb79d2](https://github.com/RomRider/apexcharts-card/commit/2cb79d2bc9f341fff1f03a61c334fd9212e2e4c7))
* Tooltip should not be in a fixed position ([1762049](https://github.com/RomRider/apexcharts-card/commit/176204901d501bbcee8b328a003770df8d752587))

## [1.4.0-dev.5](https://github.com/RomRider/apexcharts-card/compare/v1.4.0-dev.4...v1.4.0-dev.5) (2021-02-01)


### Features

* **series:** Show/Hide a specific serie from the header or the graph ([#36](https://github.com/RomRider/apexcharts-card/issues/36)) ([95c0433](https://github.com/RomRider/apexcharts-card/commit/95c0433833c197d32914ed11260b4dd08885d9f4))


### Bug Fixes

* Graph stopped updating following ddf6ca9 ([bc54729](https://github.com/RomRider/apexcharts-card/commit/bc547290301e1a5b09725589eaf95a640bdb5752))
* Sometimes card would stay in warning mode ([ddf6ca9](https://github.com/RomRider/apexcharts-card/commit/ddf6ca9105062a8591ba1e9ab702abb01e689592))


### Documentation

* Fix error `data_generator` example ([6d1c7a0](https://github.com/RomRider/apexcharts-card/commit/6d1c7a0d53a74a081b4900f1aa5c7c26b8159945)), closes [#34](https://github.com/RomRider/apexcharts-card/issues/34)

## [1.4.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v1.4.0-dev.3...v1.4.0-dev.4) (2021-02-01)


### Features

* Support for auto-entities ([060e4c0](https://github.com/RomRider/apexcharts-card/commit/060e4c0f7cdfebb72055d83dada4129a0f699f3c))
* **series:** Retrieve an attribute of your entity instead of the state ([#32](https://github.com/RomRider/apexcharts-card/issues/32)) ([b76bf16](https://github.com/RomRider/apexcharts-card/commit/b76bf16e9f3d4dc8c28767d552139de3aa033fa7)), closes [#29](https://github.com/RomRider/apexcharts-card/issues/29)


### Documentation

* Add more example ([ffaa5df](https://github.com/RomRider/apexcharts-card/commit/ffaa5df44fb009b881ba6af8d4d73ec9e7562c26))
* Fix some typos ([3df6aed](https://github.com/RomRider/apexcharts-card/commit/3df6aed4769b8b0b927f961083f7aa16521ddf58))

## [1.4.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v1.4.0-dev.2...v1.4.0-dev.3) (2021-01-31)


### Bug Fixes

* **func:** Filter `null` values in `diff` ([cfe736c](https://github.com/RomRider/apexcharts-card/commit/cfe736ccf6ef071b7dfe4ae90804a919c12cb984))

## [1.4.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.4.0-dev.1...v1.4.0-dev.2) (2021-01-31)


### Features

* **editor:** Preview in the GUI card selector ([d4cd7a3](https://github.com/RomRider/apexcharts-card/commit/d4cd7a3a28ab9d29300772dbe22331857a3a1efc))
* **group_by:** Add new `diff` function ([57fd6a6](https://github.com/RomRider/apexcharts-card/commit/57fd6a640aaee223adaa174ad5d1fb82f496a878))

## [1.4.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.3.1-dev.1...v1.4.0-dev.1) (2021-01-30)


### Features

* **graph:** New chart types `scatter`, `donut`, `pie` and `radialBar` ([#24](https://github.com/RomRider/apexcharts-card/issues/24)) ([a0e4f85](https://github.com/RomRider/apexcharts-card/commit/a0e4f8536593dc6f67f7439d77be367af74de736))


### Documentation

* Add an example to change the line thickness ([fd4a495](https://github.com/RomRider/apexcharts-card/commit/fd4a49542ea2fc7ebee10969c73bcbe26c73b68a))
* Missing `title` documentation in the header section ([ff7f35b](https://github.com/RomRider/apexcharts-card/commit/ff7f35b0b341305600bd0ac9baa86cfec737d20f))

### [1.3.1-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.3.0...v1.3.1-dev.1) (2021-01-30)


### Bug Fixes

* **header:** Hide unit when `as_duration` is used ([5686931](https://github.com/RomRider/apexcharts-card/commit/56869316476d7d64abb6045e1d40e854300c0836))
* **header:** State was sometimes multi-line ([4187104](https://github.com/RomRider/apexcharts-card/commit/4187104a04bfb2acbf600abfb84bf9bd264d7ccb))

## [1.3.0](https://github.com/RomRider/apexcharts-card/compare/v1.2.0...v1.3.0) (2021-01-30)


### Features

* **series:** Display values as a duration ([#21](https://github.com/RomRider/apexcharts-card/issues/21)) ([227f0ea](https://github.com/RomRider/apexcharts-card/commit/227f0ea0a4457b0aa7a26fd032b6cb9e28cb1c2b))
* **series:** Hide the value of a serie in the legend ([#22](https://github.com/RomRider/apexcharts-card/issues/22)) ([1e8f748](https://github.com/RomRider/apexcharts-card/commit/1e8f748594f36ed3bbacd4305f9a5233aecbb029)), closes [#20](https://github.com/RomRider/apexcharts-card/issues/20)
* **series.offset:** Compare data from another timeframe with the current timeframe ([#19](https://github.com/RomRider/apexcharts-card/issues/19)) ([af8ba81](https://github.com/RomRider/apexcharts-card/commit/af8ba8156452054c38b4b65bb843bb16fbfdf6bd)), closes [#18](https://github.com/RomRider/apexcharts-card/issues/18)


### Bug Fixes

* **config:** `style` was not a valid config option (card-mod/picture-element) ([0a38778](https://github.com/RomRider/apexcharts-card/commit/0a3877858c9187e7356ca4cdd2543c6f0865db99)), closes [#15](https://github.com/RomRider/apexcharts-card/issues/15)
* **header:** Unit would sometimes be on a new line ([92fad1b](https://github.com/RomRider/apexcharts-card/commit/92fad1b1a39dda89f264e690fc15c7ce394d6105))
* **series.offset:** Fix bug introduced by [#19](https://github.com/RomRider/apexcharts-card/issues/19) ([f5c0d57](https://github.com/RomRider/apexcharts-card/commit/f5c0d57f17c2e799d2890b78b12b9a7dd685703f)), closes [#18](https://github.com/RomRider/apexcharts-card/issues/18)
* **style:** Better default styling of toolbar ([4d0ef1c](https://github.com/RomRider/apexcharts-card/commit/4d0ef1c6b1c22f6c9a0e84244062dd4361ea7cca)), closes [#16](https://github.com/RomRider/apexcharts-card/issues/16)

## [1.3.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v1.3.0-dev.2...v1.3.0-dev.3) (2021-01-30)


### Features

* **series:** Display values as a duration ([#21](https://github.com/RomRider/apexcharts-card/issues/21)) ([227f0ea](https://github.com/RomRider/apexcharts-card/commit/227f0ea0a4457b0aa7a26fd032b6cb9e28cb1c2b))
* **series:** Hide the value of a serie in the legend ([#22](https://github.com/RomRider/apexcharts-card/issues/22)) ([1e8f748](https://github.com/RomRider/apexcharts-card/commit/1e8f748594f36ed3bbacd4305f9a5233aecbb029)), closes [#20](https://github.com/RomRider/apexcharts-card/issues/20)


### Bug Fixes

* **header:** Unit would sometimes be on a new line ([92fad1b](https://github.com/RomRider/apexcharts-card/commit/92fad1b1a39dda89f264e690fc15c7ce394d6105))

## [1.3.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.3.0-dev.1...v1.3.0-dev.2) (2021-01-29)


### Bug Fixes

* **series.offset:** Fix bug introduced by [#19](https://github.com/RomRider/apexcharts-card/issues/19) ([f5c0d57](https://github.com/RomRider/apexcharts-card/commit/f5c0d57f17c2e799d2890b78b12b9a7dd685703f)), closes [#18](https://github.com/RomRider/apexcharts-card/issues/18)

## [1.3.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.2.1-dev.1...v1.3.0-dev.1) (2021-01-29)


### Features

* **series.offset:** Compare data from another timeframe with the current timeframe ([#19](https://github.com/RomRider/apexcharts-card/issues/19)) ([af8ba81](https://github.com/RomRider/apexcharts-card/commit/af8ba8156452054c38b4b65bb843bb16fbfdf6bd)), closes [#18](https://github.com/RomRider/apexcharts-card/issues/18)

### [1.2.1-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.2.0...v1.2.1-dev.1) (2021-01-29)


### Bug Fixes

* **config:** `style` was not a valid config option (card-mod/picture-element) ([0a38778](https://github.com/RomRider/apexcharts-card/commit/0a3877858c9187e7356ca4cdd2543c6f0865db99)), closes [#15](https://github.com/RomRider/apexcharts-card/issues/15)
* **style:** Better default styling of toolbar ([4d0ef1c](https://github.com/RomRider/apexcharts-card/commit/4d0ef1c6b1c22f6c9a0e84244062dd4361ea7cca)), closes [#16](https://github.com/RomRider/apexcharts-card/issues/16)

## [1.2.0](https://github.com/RomRider/apexcharts-card/compare/v1.1.0...v1.2.0) (2021-01-28)


### Features

* Define your own float precision for legend, tooltip and Y axis ([7b0f30f](https://github.com/RomRider/apexcharts-card/commit/7b0f30f7456ecf6ac7d2dab6b80e8533029bc316))
* **cache:** Invalidate cache on every new card version ([#12](https://github.com/RomRider/apexcharts-card/issues/12)) ([b1799d9](https://github.com/RomRider/apexcharts-card/commit/b1799d96af2f7d1e5efb6fed6c0a2d8686164386))
* **data_generator:** Build your own data based on the last state and attributes of your entity ([#14](https://github.com/RomRider/apexcharts-card/issues/14)) ([18284b5](https://github.com/RomRider/apexcharts-card/commit/18284b5d6d6b8ec4598f02926ed6b3cae6fcd2f4)), closes [#6](https://github.com/RomRider/apexcharts-card/issues/6)
* **invert:** Negates/Inverts the data for a serie ([#13](https://github.com/RomRider/apexcharts-card/issues/13)) ([ab793c5](https://github.com/RomRider/apexcharts-card/commit/ab793c5073902f7a88b6aa18c133d43a0afdcf4e))
* **span:** Add `end` as an option to end the graph at the end of the day, minute, etc... ([#11](https://github.com/RomRider/apexcharts-card/issues/11)) ([1d0aca8](https://github.com/RomRider/apexcharts-card/commit/1d0aca8c11eb602385c6a855ddc52b2f2c2b8367))
* **span:** Display the graph from the start of the hour, day, month,… with an offset or not ([#10](https://github.com/RomRider/apexcharts-card/issues/10)) ([bb6e88c](https://github.com/RomRider/apexcharts-card/commit/bb6e88c6766262b96d7b66414db26d6f9f83b1c8))


### Bug Fixes

* **xasis:** Better handling of graph end time if everything is `column` and `group_by` is enabled ([b5b85a6](https://github.com/RomRider/apexcharts-card/commit/b5b85a63140ddef6810abbdb3060b8f9f2f26980))
* **yaxis:** apex_config.yaxis was not taken into account properly ([ce04230](https://github.com/RomRider/apexcharts-card/commit/ce04230acb84dc10cdfe754dde0e642e8911c577))
* Sometimes the graph was empty when changing tabs ([9232044](https://github.com/RomRider/apexcharts-card/commit/923204499466045f5245b90e5c189309ba403533))
* **legend:** undefined was displayed for a hidden serie ([352c016](https://github.com/RomRider/apexcharts-card/commit/352c016d2606dd9c75ec1b2bc3c1a265b1f24fef))
* Get rid of the initial load delay ([69f151b](https://github.com/RomRider/apexcharts-card/commit/69f151b7e603ba47574dc7af33c3030f38e9b59c))
* **colorize_states:** Parameter was not applied ([28bb2e2](https://github.com/RomRider/apexcharts-card/commit/28bb2e268c6b3eacde6e3f397bc57724fc13c174))
* **datalabels:** Truncate floats to 1 digit after the decimal point ([f5f744f](https://github.com/RomRider/apexcharts-card/commit/f5f744f88e8c7a7b67971b884ef6f805070da21b))

## [1.2.0-dev.6](https://github.com/RomRider/apexcharts-card/compare/v1.2.0-dev.5...v1.2.0-dev.6) (2021-01-28)


### Features

* Define your own float precision for legend, tooltip and Y axis ([7b0f30f](https://github.com/RomRider/apexcharts-card/commit/7b0f30f7456ecf6ac7d2dab6b80e8533029bc316))


### Bug Fixes

* **xasis:** Better handling of graph end time if everything is `column` and `group_by` is enabled ([b5b85a6](https://github.com/RomRider/apexcharts-card/commit/b5b85a63140ddef6810abbdb3060b8f9f2f26980))

## [1.2.0-dev.5](https://github.com/RomRider/apexcharts-card/compare/v1.2.0-dev.4...v1.2.0-dev.5) (2021-01-27)


### Bug Fixes

* **yaxis:** apex_config.yaxis was not taken into account properly ([ce04230](https://github.com/RomRider/apexcharts-card/commit/ce04230acb84dc10cdfe754dde0e642e8911c577))
* Sometimes the graph was empty when changing tabs ([9232044](https://github.com/RomRider/apexcharts-card/commit/923204499466045f5245b90e5c189309ba403533))

## [1.2.0-dev.4](https://github.com/RomRider/apexcharts-card/compare/v1.2.0-dev.3...v1.2.0-dev.4) (2021-01-27)


### Features

* **data_generator:** Build your own data based on the last state and attributes of your entity ([#14](https://github.com/RomRider/apexcharts-card/issues/14)) ([18284b5](https://github.com/RomRider/apexcharts-card/commit/18284b5d6d6b8ec4598f02926ed6b3cae6fcd2f4)), closes [#6](https://github.com/RomRider/apexcharts-card/issues/6)


### Bug Fixes

* **legend:** undefined was displayed for a hidden serie ([352c016](https://github.com/RomRider/apexcharts-card/commit/352c016d2606dd9c75ec1b2bc3c1a265b1f24fef))
* Get rid of the initial load delay ([69f151b](https://github.com/RomRider/apexcharts-card/commit/69f151b7e603ba47574dc7af33c3030f38e9b59c))

## [1.2.0-dev.3](https://github.com/RomRider/apexcharts-card/compare/v1.2.0-dev.2...v1.2.0-dev.3) (2021-01-27)


### Features

* **invert:** Negates/Inverts the data for a serie ([#13](https://github.com/RomRider/apexcharts-card/issues/13)) ([ab793c5](https://github.com/RomRider/apexcharts-card/commit/ab793c5073902f7a88b6aa18c133d43a0afdcf4e))

## [1.2.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.2.0-dev.1...v1.2.0-dev.2) (2021-01-27)


### Features

* **cache:** Invalidate cache on every new card version ([#12](https://github.com/RomRider/apexcharts-card/issues/12)) ([b1799d9](https://github.com/RomRider/apexcharts-card/commit/b1799d96af2f7d1e5efb6fed6c0a2d8686164386))
* **span:** Add `end` as an option to end the graph at the end of the day, minute, etc... ([#11](https://github.com/RomRider/apexcharts-card/issues/11)) ([1d0aca8](https://github.com/RomRider/apexcharts-card/commit/1d0aca8c11eb602385c6a855ddc52b2f2c2b8367))


### Bug Fixes

* **colorize_states:** Parameter was not applied ([28bb2e2](https://github.com/RomRider/apexcharts-card/commit/28bb2e268c6b3eacde6e3f397bc57724fc13c174))
* **datalabels:** Truncate floats to 1 digit after the decimal point ([f5f744f](https://github.com/RomRider/apexcharts-card/commit/f5f744f88e8c7a7b67971b884ef6f805070da21b))

## [1.2.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.1.0...v1.2.0-dev.1) (2021-01-27)


### Features

* **span:** Display the graph from the start of the hour, day, month,… with an offset or not ([#10](https://github.com/RomRider/apexcharts-card/issues/10)) ([bb6e88c](https://github.com/RomRider/apexcharts-card/commit/bb6e88c6766262b96d7b66414db26d6f9f83b1c8))

## [1.1.0](https://github.com/RomRider/apexcharts-card/compare/v1.0.2...v1.1.0) (2021-01-26)


### ⚠ BREAKING CHANGES

* Replace `hours_to_show` with `graph_span`. Takes a time string instead of a number of hours.

### Features

* Replace `hours_to_show` with `graph_span`. Takes a time string instead of a number of hours. ([e7ed408](https://github.com/RomRider/apexcharts-card/commit/e7ed40892e8e041ffdb62a6efc9fc2050b715b73))
* **color:** Define your own `color` option for each `serie` ([#7](https://github.com/RomRider/apexcharts-card/issues/7)) ([3a15db2](https://github.com/RomRider/apexcharts-card/commit/3a15db2b79eb0377b244387e8895eb871e2e35d2)), closes [#4](https://github.com/RomRider/apexcharts-card/issues/4)
* **header:** More header options and title support ([#8](https://github.com/RomRider/apexcharts-card/issues/8)) ([2cbd769](https://github.com/RomRider/apexcharts-card/commit/2cbd769f9229b5c49d32a1aa42b0cc5ccaff914d)), closes [#5](https://github.com/RomRider/apexcharts-card/issues/5)
* Add `update_interval` config option ([357db9a](https://github.com/RomRider/apexcharts-card/commit/357db9a60cf7e1e41fca742f481222f293490ae4)), closes [#2](https://github.com/RomRider/apexcharts-card/issues/2)


### Bug Fixes

* **tooltip:** Values where following the selected point ([0145ca2](https://github.com/RomRider/apexcharts-card/commit/0145ca2c455cf263bf6ab7a983300c8fb4ea6fb9))
* Error was not displayed if duration couldn't be parsed ([2e2212f](https://github.com/RomRider/apexcharts-card/commit/2e2212f54d57cda08fc91c7c767d4e032e680db5))
* Name and units displayed ([fe5526b](https://github.com/RomRider/apexcharts-card/commit/fe5526b976e394d50c066588faaebd423b8ec966))


### Documentation

* Add examples and fix documentation ([c71b76a](https://github.com/RomRider/apexcharts-card/commit/c71b76ae5e9352cbab8b247a3908dbfded1ba7e6))
* Fix typos and broken links ([7789b8f](https://github.com/RomRider/apexcharts-card/commit/7789b8fd76b9c4f0139577090dfd8b4a0e88ce47))


### Chores

* **changelog:** Add doc and chores sections ([58d7f5f](https://github.com/RomRider/apexcharts-card/commit/58d7f5f37842525a7b61d017feef2cadafdf56bd))
* **release:** 1.1.0-dev.1 [skip ci] ([e15f7b9](https://github.com/RomRider/apexcharts-card/commit/e15f7b94a6ca366354ee516a95123d9e8ef3db62)), closes [#2](https://github.com/RomRider/apexcharts-card/issues/2)
* **release:** 1.1.0-dev.2 [skip ci] ([f01afd7](https://github.com/RomRider/apexcharts-card/commit/f01afd77a0e1dde79869f23225c44b49027a8a37)), closes [#4](https://github.com/RomRider/apexcharts-card/issues/4) [#5](https://github.com/RomRider/apexcharts-card/issues/5)

## [1.1.0-dev.2](https://github.com/RomRider/apexcharts-card/compare/v1.1.0-dev.1...v1.1.0-dev.2) (2021-01-26)


### ⚠ BREAKING CHANGES

* Replace `hours_to_show` with `graph_span`. Takes a time string instead of a number of hours.

### Features

* Replace `hours_to_show` with `graph_span`. Takes a time string instead of a number of hours. ([e7ed408](https://github.com/RomRider/apexcharts-card/commit/e7ed40892e8e041ffdb62a6efc9fc2050b715b73))
* **color:** Define your own `color` option for each `serie` ([#7](https://github.com/RomRider/apexcharts-card/issues/7)) ([3a15db2](https://github.com/RomRider/apexcharts-card/commit/3a15db2b79eb0377b244387e8895eb871e2e35d2)), closes [#4](https://github.com/RomRider/apexcharts-card/issues/4)
* **header:** More header options and title support ([#8](https://github.com/RomRider/apexcharts-card/issues/8)) ([2cbd769](https://github.com/RomRider/apexcharts-card/commit/2cbd769f9229b5c49d32a1aa42b0cc5ccaff914d)), closes [#5](https://github.com/RomRider/apexcharts-card/issues/5)


### Bug Fixes

* **tooltip:** Values where following the selected point ([0145ca2](https://github.com/RomRider/apexcharts-card/commit/0145ca2c455cf263bf6ab7a983300c8fb4ea6fb9))

## [1.1.0-dev.1](https://github.com/RomRider/apexcharts-card/compare/v1.0.2...v1.1.0-dev.1) (2021-01-25)


### Features

* Add `update_interval` config option ([357db9a](https://github.com/RomRider/apexcharts-card/commit/357db9a60cf7e1e41fca742f481222f293490ae4)), closes [#2](https://github.com/RomRider/apexcharts-card/issues/2)


### Bug Fixes

* Error was not displayed if duration couldn't be parsed ([2e2212f](https://github.com/RomRider/apexcharts-card/commit/2e2212f54d57cda08fc91c7c767d4e032e680db5))
* Name and units displayed ([fe5526b](https://github.com/RomRider/apexcharts-card/commit/fe5526b976e394d50c066588faaebd423b8ec966))


### Documentation

* Add examples and fix documentation ([c71b76a](https://github.com/RomRider/apexcharts-card/commit/c71b76ae5e9352cbab8b247a3908dbfded1ba7e6))
* Fix typos and broken links ([7789b8f](https://github.com/RomRider/apexcharts-card/commit/7789b8fd76b9c4f0139577090dfd8b4a0e88ce47))


### Chores

* **changelog:** Add doc and chores sections ([58d7f5f](https://github.com/RomRider/apexcharts-card/commit/58d7f5f37842525a7b61d017feef2cadafdf56bd))

## [1.0.2](https://github.com/RomRider/apexcharts-card/compare/v1.0.1...v1.0.2) (2021-01-25)


### Bug Fixes

* `bar` should be `column` ([ff188ee](https://github.com/RomRider/apexcharts-card/commit/ff188ee54ba4a3652dc2a6efaccd5d4d950251ba))

## [1.0.1](https://github.com/RomRider/apexcharts-card/compare/v1.0.0...v1.0.1) (2021-01-25)


### Bug Fixes

* Not releasing file ([e1dc473](https://github.com/RomRider/apexcharts-card/commit/e1dc47312f53468990586af2643f7afeeca32275))

# 1.0.0 (2021-01-25)


### Bug Fixes

* 1st color was not using transparency ([77a9c8d](https://github.com/RomRider/apexcharts-card/commit/77a9c8d0ac37039816d516bd2305b7c942a3fcc1))
* **legend:** Change ` - ` to `: ` between name and state ([4e3cdc6](https://github.com/RomRider/apexcharts-card/commit/4e3cdc6776349f171fc1d0b043f6e48371773569))
* Last computed history data shouldn't be null ([ec875d5](https://github.com/RomRider/apexcharts-card/commit/ec875d52ea7e07eddfa37d243e983d6dc1b2513c))
* **axis:** X and Y Axis Tooltip color matches theme ([fb717ef](https://github.com/RomRider/apexcharts-card/commit/fb717ef012c18fe50703eae4c4f6ee1350fbaddb))
* **build:** Missing dependancy ([7d7d637](https://github.com/RomRider/apexcharts-card/commit/7d7d637325e20f578de44da69f83b30d703e62ca))
* **build:** Remove comments from build ([268ef77](https://github.com/RomRider/apexcharts-card/commit/268ef77467295d0263373235a9d59c3704edc059))
* **graph:** Loading message didn't appear ([ce3c45c](https://github.com/RomRider/apexcharts-card/commit/ce3c45cc58f50ae2b2a8365842e492db56155173))
* **graph:** Not displaying the latest state in graph ([280e328](https://github.com/RomRider/apexcharts-card/commit/280e3281871652c1bafcfefcc820d1b89694cc04))
* **tooltip:** Use colors from the theme ([5c263f1](https://github.com/RomRider/apexcharts-card/commit/5c263f1851518303d9751d66d9db1812485bc62f))


### Features

* Add delta and median function ([4a77e55](https://github.com/RomRider/apexcharts-card/commit/4a77e55a8ff0adba7cc7cf3d8d5263448ab94580))
* Better cache handling ([#1](https://github.com/RomRider/apexcharts-card/issues/1)) ([804415f](https://github.com/RomRider/apexcharts-card/commit/804415f295e015e35c6fcc070e0766a988cf446b))
* **group_by:** Add more functions and fix buckets ([c7324e0](https://github.com/RomRider/apexcharts-card/commit/c7324e04f7d1b196ccf9f7437bc2f44671f1ba84))
* Add spinner while data is loading ([39d4b8e](https://github.com/RomRider/apexcharts-card/commit/39d4b8e2155e0b691d07f38fc0c2419ae7f09d65))
* Display warning if sensor doesn't exist ([a69df3d](https://github.com/RomRider/apexcharts-card/commit/a69df3d9a1e0d8ae69be671b219b15a1b30ea2e4))
* Floating header ([1eccee8](https://github.com/RomRider/apexcharts-card/commit/1eccee87bc59fb0f3eb012f6b3024fd8ddef04d4))
* Initial support for aggregating data ([13dfd89](https://github.com/RomRider/apexcharts-card/commit/13dfd89d5be3ad62db73f9daea8ab5c92a3478a0))
* Show value in legend ([869a7f8](https://github.com/RomRider/apexcharts-card/commit/869a7f83dc3740ffe7b5d2f3827070d9c391101e))
* Support for all ApexCharts options ([03efa8d](https://github.com/RomRider/apexcharts-card/commit/03efa8da00015bbd954b923b3a83ce545ca7d681))
* Support for header ([c5a8ee2](https://github.com/RomRider/apexcharts-card/commit/c5a8ee2a3e92567fcdc7f327cb838d39bcb372f8))
* **card:** Support for pre-defined layouts ([c5987f8](https://github.com/RomRider/apexcharts-card/commit/c5987f8df0589b556235379d2ced172fee6facbd))
* **graph:** Extends graph's last value to the current time ([bfe64c5](https://github.com/RomRider/apexcharts-card/commit/bfe64c5fcf4869676bf6eac584de612fa6e8d6a2))
