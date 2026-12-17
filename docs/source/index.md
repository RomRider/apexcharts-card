---
hide:
  - navigation
---

# ApexCharts Card

[![Stable](https://img.shields.io/github/release/RomRider/apexcharts-card.svg)](https://github.com/RomRider/apexcharts-card/releases/latest) [![Beta](https://img.shields.io/github/package-json/v/RomRider/apexcharts-card/dev?label=release%40dev)](https://github.com/RomRider/apexcharts-card/releases) [![Marketplace](https://img.shields.io/badge/Marketplace-available-green.svg)](https://www.home-assistant.io/integrations/marketplace/) ![Downloads](https://img.shields.io/github/downloads/RomRider/apexcharts-card/total) [![License](https://img.shields.io/github/license/RomRider/apexcharts-card.svg)](licence.md) [![Community Forum](https://img.shields.io/badge/community-forum-brightgreen.svg)](https://community.home-assistant.io/t/apexcharts-card-a-highly-customizable-graph-card/272877)

![Header](images/Header.png)

A highly customizable graph card for [Home Assistant](https://www.home-assistant.io)'s dashboards, by [@RomRider](https://github.com/RomRider).

It is based on [ApexCharts.js](https://apexcharts.com) and offers most of the features of the library. It is also inspired by the great [`mini-graph-card`](https://github.com/kalkih/mini-graph-card) by [@kalkih](https://github.com/kalkih).

## Get started

1. [Install the card](installation.md).
2. Add it to a dashboard, from the card picker or in YAML:

    ```yaml
    type: custom:apexcharts-card
    series:
      - entity: sensor.temperature
    ```

3. Pick the options you need in [Configuration](config/main.md), or start from one of the [examples](examples/basics.md) or [recipes](examples/recipes.md).

New in 3.0: see [What's new](v3/index.md). Coming from v2? See [Migrating from v2](v3/migration.md) for what changes and how to keep the v2 look.

## Need help?

Ask on the [Home Assistant community forum](https://community.home-assistant.io/t/apexcharts-card-a-highly-customizable-graph-card/272877), or [open an issue](https://github.com/RomRider/apexcharts-card/issues) on GitHub.
