# `header` Options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `show` | boolean | `true` | v1.0.0 | Show or hide the header. `false` by default before NEXT_VERSION |
| `title` | string | | v1.1.0 | The title of the chart you want to display |
| `icon` | string | | NEXT_VERSION | An icon shown before the title (eg. `mdi:flash`). Not shown with `standard_format: true` |
| `title_actions` | object | v2.0.0 | Actions to perform while tapping the title of the chart. See [title_actions](#header_actions-or-title_actions-options) |
| `floating` | boolean | `false` | v1.0.0 | Makes the header float above the graph. Positionning will be supported later |
| `show_states` | boolean | `true` | v1.1.0 | Show or hide the states in the header. `false` by default before NEXT_VERSION |
| `colorize_states` | boolean | `true` | v1.1.0 | Colorize the states based on the color of the series. `false` by default before NEXT_VERSION |
| `standard_format` | boolean | `false` | v1.8.0 | Display the title using the standard Home-Assistant card format |
| `disable_actions` | boolean | `false` | v1.10.0 | If `true`, disable all header actions |

## `header_actions` or `title_actions` options

| Name | Type | Default | Since | Description |
| ---- | :--: | :-----: | :---: | ----------- |
| `tap_action` | object | | v1.10.0 | Action to perform on tap. See [action options](actions.md) |
| `hold_action` | object | | v1.10.0 | Action to perform on hold. See [action options](actions.md) |
| `double_tap_action` | object | | v1.10.0 | Action to perform on double tap. See [action options](actions.md) |
