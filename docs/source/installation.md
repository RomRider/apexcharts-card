# Installation

## Marketplace (recommended)

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=RomRider&repository=apexcharts-card&category=plugin)

This card is available in the Home Assistant [Marketplace](https://www.home-assistant.io/integrations/marketplace/), under **Settings** > **Marketplace**.
<small>_The Marketplace is built into Home Assistant since 2026.11. On older versions, install the card from [HACS](https://hacs.xyz/) instead._</small>

## Manual install

1. Download and copy `apexcharts-card.js` from the [latest release](https://github.com/RomRider/apexcharts-card/releases/latest) into your `config/www` directory.

2. Add the resource reference as described below.

## CLI install

1. Move into your `config/www` directory.

2. Grab `apexcharts-card.js`:

    ```
    wget https://github.com/RomRider/apexcharts-card/releases/latest/download/apexcharts-card.js
    ```

3. Add the resource reference as described below.

## Add resource reference

If you configure your dashboards in YAML, add a reference to `apexcharts-card.js` inside your `configuration.yaml`:

```yaml
lovelace:
  resource_mode: yaml
  resources:
    - url: /local/apexcharts-card.js?v=3.2.0
      type: module
```

The `?v=` part makes the browser load the new file after an update: change its value each time you update the card, eg. to the card's version.

Else, if you prefer the graphical editor, use the menu to add the resource:

1. Go to **Settings** > **Dashboards**, open the three-dot menu at the top right and pick **Resources**.
2. Click **Add resource**.
3. Enter the URL `/local/apexcharts-card.js?v=1` and pick **JavaScript module**.
4. Reload the page with the browser's cache cleared. After each update, change the `?v=` value of the resource.
