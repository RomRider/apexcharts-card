[![License](https://img.shields.io/github/license/RomRider/apexcharts-card.svg)](LICENSE)
[![Marketplace](https://img.shields.io/badge/Marketplace-available-green.svg)](https://www.home-assistant.io/integrations/marketplace/)
![Downloads](https://img.shields.io/github/downloads/RomRider/apexcharts-card/total)
![GitHub Activity](https://img.shields.io/github/commit-activity/y/RomRider/apexcharts-card.svg?label=commits)
[![Stable](https://img.shields.io/github/release/RomRider/apexcharts-card.svg)](https://github.com/RomRider/apexcharts-card/releases/latest)
[![Beta](https://img.shields.io/github/package-json/v/RomRider/apexcharts-card/dev?label=release%40dev)](https://github.com/RomRider/apexcharts-card/releases)
[![Community Forum](https://img.shields.io/badge/community-forum-brightgreen.svg)](https://community.home-assistant.io/t/apexcharts-card-a-highly-customizable-graph-card/272877)

# ApexCharts Card by [@RomRider](https://github.com/RomRider)

![Header](https://github.com/RomRider/apexcharts-card/raw/master/docs/source/images/Header.png)

This is a highly customizable graph card for [Home-Assistant](https://www.home-assistant.io)'s Lovelace UI.

It is based on [ApexCharts.js](https://apexcharts.com) and offers most of the features of the library.

It is also inspired by the great [`mini-graph-card`](https://github.com/kalkih/mini-graph-card) by [@kalkih](https://github.com/kalkih)

## Documentation

- [Stable version documentation](https://romrider.github.io/apexcharts-card/)
- [Dev version documentation](https://romrider.github.io/apexcharts-card/dev/)
- [Community forum thread](https://community.home-assistant.io/t/apexcharts-card-a-highly-customizable-graph-card/272877)

## Installation

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=RomRider&repository=apexcharts-card&category=plugin)

This card is available in the Home Assistant [Marketplace](https://www.home-assistant.io/integrations/marketplace/) (**Settings** > **Marketplace**). On Home Assistant 2026.10 or older, use [HACS](https://hacs.xyz/) instead. For a manual install, see the [installation guide](https://romrider.github.io/apexcharts-card/stable/installation/).

## Quick start

```yaml
type: custom:apexcharts-card
series:
  - entity: sensor.temperature
```

Every option is described in the [documentation](https://romrider.github.io/apexcharts-card/).

## Licence

This card is free and open source, released under the [MIT licence](LICENSE).

It includes [ApexCharts.js](https://github.com/apexcharts/apexcharts.js), which is **not** covered by the MIT licence: it has its own licence, [the ApexCharts licence](https://apexcharts.com/license/). Free open-source projects like this card are allowed to include ApexCharts and let you configure your own charts at no cost.

For your own use of the card:

- Using it at home, as an individual, or in an organization with less than $2M USD in annual revenue (or budget or funding) is free.
- Larger organizations, or anyone selling or hosting the card as part of a commercial product or service, need a licence from ApexCharts. See [the ApexCharts licence](https://apexcharts.com/license/) for the details.
