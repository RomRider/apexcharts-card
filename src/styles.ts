import { css, CSSResultGroup } from 'lit';

export const stylesApex: CSSResultGroup = css`
  ha-card {
    overflow: hidden;
    position: relative;
  }

  ha-card.section {
    height: 100%;
  }

  .wrapper {
    display: grid;
    grid-template-areas: 'header' 'range' 'graph';
    /* minmax(0, …): a plain 1fr can't get narrower than its widest item, so a range selector wider than
       the card would make the column, and the chart in it, wider than the card */
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: min-content min-content 1fr;
  }
  .wrapper.range-bottom {
    grid-template-areas: 'header' 'graph' 'range';
    grid-template-rows: min-content 1fr min-content;
  }
  ha-card.section .wrapper {
    height: 100%;
    min-width: 0;
    min-height: 0;
  }

  #graph-wrapper {
    height: 100%;
    grid-area: graph;
    /* A grid item doesn't shrink below its content by default: without this, a chart drawn wider once
       keeps that width and the card cuts off its right side */
    min-width: 0;
    /* The chart's width must not count in the width of a column sized by its content (sidebar view): ApexCharts
       empties the chart at every redraw, so that column would shrink and grow back at every update (#1213) */
    contain: inline-size;
  }
  ha-card.section #graph-wrapper {
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  /* The chart's height of 100% is that of its parent: the room the brush leaves, not the whole wrapper,
     which pushed the brush out of the card */
  ha-card.section #graph-box {
    flex: 1;
    min-height: 0;
  }

  #brush {
    margin-top: -30px;
  }

  /* The modern layout's grid: thinner than the 1px ApexCharts draws, which it has no option for */
  ha-card.modern .apexcharts-gridline {
    stroke-width: 0.5;
  }

  /* Needed for minimal layout */
  svg:not(:root) {
    overflow: visible !important;
  }

  #header {
    padding: 8px 16px 0px;
    grid-area: header;
    overflow: hidden;
  }
  ha-card.section #header {
    min-width: 0;
  }
  #header.floating {
    position: absolute;
    top: 0px;
    left: 0px;
    right: 0px;
  }

  #header__title {
    color: var(--secondary-text-color);
    font-size: 16px;
    font-weight: 500;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    padding-bottom: 5px;
  }

  #header__states {
    display: flex;
    justify-content: space-between;
    flex-flow: row wrap;
    margin: -5px;
  }

  #header__states > * {
    margin: 5px;
  }

  /* As wide as its content, so the last state ends on the right edge instead of running past it (#1248) */
  #states__state {
    flex: 0 1 auto;
    min-width: 10%;
    position: relative;
  }

  /* header.states_align */
  #header__states.align-start,
  #header__states.align-axis {
    justify-content: flex-start;
  }
  #header__states.align-center {
    justify-content: center;
  }
  #header__states.align-end {
    justify-content: flex-end;
  }
  #header__states.align-center #states__state {
    text-align: center;
  }
  #header__states.align-end #states__state,
  #header__states.align-axis #states__state.right {
    text-align: right;
    order: 2;
  }
  /* axis: an empty item between the two groups takes the free space, whatever the order of the series */
  #header__states.align-axis::before {
    content: '';
    order: 1;
    flex: 1 1 0;
  }
  #header__states.align-center #state__value {
    margin: 0 auto;
  }
  #header__states.align-end #state__value,
  #header__states.align-axis .right #state__value {
    margin-left: auto;
  }
  #header__states.align-center #state__stats {
    justify-content: center;
  }
  #header__states.align-end #state__stats,
  #header__states.align-axis .right #state__stats {
    justify-content: flex-end;
  }

  #header__title {
    position: relative;
  }
  #header__title > ha-icon {
    --mdc-icon-size: 20px;
    margin-right: 6px;
    vertical-align: top;
    /* centres the icon on the capitals rather than on the line box */
    position: relative;
    top: -1px;
  }

  /* range_selector: no flex gap, which older browsers lack (margins instead) */
  #range {
    grid-area: range;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    padding: 4px 12px 0px;
  }
  #range > * {
    margin: 2px 4px;
  }
  #range.align-start {
    justify-content: flex-start;
  }
  #range.align-center {
    justify-content: center;
  }
  #range.align-end {
    justify-content: flex-end;
  }
  #range.align-end > .range-nav {
    margin-right: auto;
  }
  #header__top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
  }
  #header__top > #header__title {
    flex: 1 1 auto;
    min-width: 0;
  }
  #header__top > #range {
    padding: 0px 16px 5px 0px;
    margin-left: auto;
  }
  .range-nav {
    display: flex;
    align-items: center;
  }
  .range-arrow {
    width: 32px;
    height: 32px;
    padding: 0px;
    border: 0px;
    border-radius: 50%;
    background: transparent;
    color: var(--primary-text-color);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .range-arrow:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .range-label {
    min-width: 7em;
    height: 32px;
    padding: 0px 4px;
    border: 0px;
    border-radius: 16px;
    background: transparent;
    font-family: inherit;
    cursor: pointer;
    text-align: center;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 500;
    color: var(--primary-text-color);
  }
  .range-presets {
    display: inline-flex;
    border: 1px solid var(--divider-color);
    border-radius: 16px;
    overflow: hidden;
  }
  .range-preset {
    height: 30px;
    min-width: 36px;
    padding: 0px 10px;
    border: 0px;
    background: transparent;
    color: var(--primary-text-color);
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .range-preset + .range-preset {
    border-left: 1px solid var(--divider-color);
  }
  .range-preset.active {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }
  .range-preset ha-icon {
    --mdc-icon-size: 18px;
  }
  .range-label:disabled {
    cursor: default;
  }
  .range-label:hover:not(:disabled),
  .range-arrow:hover:not(:disabled),
  .range-preset:hover:not(.active) {
    background: rgba(127, 127, 127, 0.15);
  }
  .range-select {
    height: 32px;
    padding: 0px 8px;
    border: 1px solid var(--divider-color);
    border-radius: 8px;
    background: var(--card-background-color);
    color: var(--primary-text-color);
    font-family: inherit;
    font-size: 13px;
  }
  .range-label:focus-visible,
  .range-arrow:focus-visible,
  .range-preset:focus-visible,
  .range-select:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 1px;
  }

  /* The hover/press ripple fills its element: grow it by a few pixels around the content (padding),
     and take them back with a negative margin so the layout doesn't move */
  #header__title.actions,
  #states__state.actions {
    cursor: pointer;
    border-radius: 8px;
    padding: 4px;
  }
  #header__title.actions {
    margin: -4px -4px 1px;
  }
  #states__state.actions {
    margin: 1px;
  }

  #header__title.disabled,
  #states__state.disabled {
    pointer-events: none;
  }

  #state__value {
    display: table;
    white-space: nowrap;
  }

  #state__value > #state {
    font-size: 1.8em;
    font-weight: 500;
    white-space: nowrap;
  }

  #state__value > #uom {
    font-size: 1em;
    font-weight: 400;
    opacity: 0.8;
    white-space: nowrap;
  }

  #state__name {
    font-size: 0.8em;
    font-weight: 300;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  /* The points the tooltip lists: a dot on a line or an area, a brighter column or candle */
  .card-tooltip-points {
    pointer-events: none;
  }
  .card-tooltip-points circle {
    stroke: var(--card-background-color);
    stroke-width: 2;
  }
  .card-tooltip-on .apexcharts-xcrosshairs {
    display: none;
  }
  /* The time tooltip is placed by the card (_placeTooltip): ApexCharts' own position, which it writes on the element
     at each move, would show in the frames before the card's, and put it out of the card */
  ha-card.time-tooltip .apexcharts-tooltip[data-card-placed] {
    left: var(--card-tooltip-left) !important;
    top: var(--card-tooltip-top) !important;
  }
  /* It follows the mouse: no sliding to its place, which ApexCharts animates */
  ha-card.time-tooltip .apexcharts-tooltip.apexcharts-active[data-positioned='true'] {
    transition: opacity 0.12s ease;
  }
  /* Its rows closer together: ApexCharts gives each 40px for a 21px line */
  ha-card.time-tooltip .apexcharts-tooltip-series-group {
    padding: 2px 12px;
  }
  /* The dot on the name's line, not in the middle of a row of several lines (a candle's open/high/low/close): the
     empty dot sits on the text's baseline, then moves down to the middle of the capitals */
  ha-card.time-tooltip .apexcharts-tooltip-series-group.apexcharts-active {
    align-items: baseline;
  }
  ha-card.time-tooltip .apexcharts-tooltip-marker {
    top: calc(6px - 0.35em);
  }
  ha-card.time-tooltip .apexcharts-tooltip-series-group:last-child {
    padding-bottom: 8px;
  }
  ha-card.time-tooltip .apexcharts-tooltip-y-group {
    padding: 0;
  }
  /* The name on the left of its row, the value on the right: the values of all the rows aligned */
  ha-card.time-tooltip .apexcharts-tooltip-text {
    flex: 1;
  }
  ha-card.time-tooltip .apexcharts-tooltip-y-group {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    column-gap: 16px;
  }
  ha-card.time-tooltip .apexcharts-tooltip-text-y-value {
    margin-left: 0;
    text-align: right;
  }
  /* A line under a row, for modern_tooltip.custom: lined up with the name, smaller and dimmer */
  ha-card.time-tooltip .tooltip-sub {
    padding: 0 12px 2px 38px;
    font-size: 0.9em;
    color: var(--secondary-text-color);
  }
  ha-card.time-tooltip .tooltip-sub:last-child {
    padding-bottom: 8px;
  }
  /* Nothing to show at the time under the mouse, in a gap of every series: ApexCharts would show an empty box */
  ha-card.time-tooltip .apexcharts-tooltip:empty {
    display: none;
  }
  .card-tooltip-bar {
    filter: brightness(1.25);
  }

  /* show.header_stats: a small line under the name */
  #state__stats {
    display: flex;
    column-gap: 8px;
    font-size: 0.75em;
    color: var(--secondary-text-color);
    white-space: nowrap;
  }
  /* The value stands out of its symbol, which keeps close to it: the gap is between the stats */
  /* Arrows and math signs are drawn small in most fonts */
  #state__stats .stat__symbol {
    font-size: 1.25em;
    line-height: 1;
  }
  #state__stats .stat__value {
    margin-left: 2px;
    font-weight: 500;
  }

  /* layout: modern, when the header is the legend: a dot of the series' color before its name */
  .legend-dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    margin-right: 4px;
    vertical-align: middle;
  }
  /* A series hidden in the chart */
  #states__state.hidden {
    opacity: 0.4;
  }

  #last_updated {
    font-size: 0.63em;
    font-weight: 300;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    position: absolute;
    bottom: 0px;
    right: 4px;
    opacity: 0.5;
  }

  #version_info {
    font-size: 0.63em;
    font-weight: 300;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    position: absolute;
    bottom: 0px;
    left: 4px;
    opacity: 0.5;
  }

  /*
   * ApexCharts injects its own stylesheet in the card's shadow root. These
   * rules only map its colors onto the Home Assistant theme, mostly through
   * the CSS variables ApexCharts exposes for that.
   */
  .apexcharts-tooltip.apexcharts-theme-light {
    --apx-tt-bg: var(--card-background-color);
    --apx-tt-border: var(--divider-color);
    --apx-tt-color: var(--primary-text-color);
    --apx-tt-color-muted: var(--secondary-text-color);
  }

  /* The open, high, low and close of a candle: one per row, the labels not bold like the values */
  .candle-tooltip {
    display: inline-grid;
    grid-template-columns: auto auto;
    column-gap: 6px;
    vertical-align: top;
  }

  .candle-tooltip > span {
    font-weight: normal;
  }

  .apexcharts-xaxistooltip,
  .apexcharts-yaxistooltip {
    --apx-axt-bg: var(--card-background-color);
    --apx-axt-border: var(--divider-color);
    --apx-axt-color: var(--primary-text-color);
  }

  .apexcharts-toolbar {
    --apx-toolbar-bg: transparent;
    z-index: 1;
  }

  .apexcharts-menu-icon,
  .apexcharts-measure-icon,
  .apexcharts-pan-icon,
  .apexcharts-reset-icon,
  .apexcharts-selection-icon,
  .apexcharts-toolbar-custom-icon,
  .apexcharts-zoom-icon,
  .apexcharts-zoomin-icon,
  .apexcharts-zoomout-icon {
    color: var(--primary-text-color);
  }

  .apexcharts-canvas .apexcharts-measure-icon.apexcharts-selected,
  .apexcharts-canvas .apexcharts-pan-icon.apexcharts-selected,
  .apexcharts-canvas .apexcharts-reset-zoom-icon.apexcharts-selected,
  .apexcharts-canvas .apexcharts-selection-icon.apexcharts-selected,
  .apexcharts-canvas .apexcharts-zoom-icon.apexcharts-selected,
  .apexcharts-theme-light .apexcharts-menu-icon:hover,
  .apexcharts-theme-light .apexcharts-measure-icon:not(.apexcharts-selected):hover,
  .apexcharts-theme-light .apexcharts-pan-icon:not(.apexcharts-selected):hover,
  .apexcharts-theme-light .apexcharts-reset-icon:hover,
  .apexcharts-theme-light .apexcharts-selection-icon:not(.apexcharts-selected):hover,
  .apexcharts-theme-light .apexcharts-zoom-icon:not(.apexcharts-selected):hover,
  .apexcharts-theme-light .apexcharts-zoomin-icon:hover,
  .apexcharts-theme-light .apexcharts-zoomout-icon:hover {
    color: var(--primary-color);
  }

  .apexcharts-menu {
    --apx-menu-bg: var(--card-background-color);
    --apx-menu-fg: var(--primary-text-color);
    --apx-menu-border: var(--divider-color);
    --apx-menu-hover: var(--secondary-background-color);
  }

  /* spinner */
  #spinner-wrapper {
    position: absolute;
    top: 5px;
    right: 5px;
    height: 20px;
    width: 20px;
    opacity: 0.5;
  }

  #spinner {
    position: relative;
  }

  .lds-ring,
  .lds-ring div {
    box-sizing: border-box;
  }
  .lds-ring {
    display: inline-block;
    position: relative;
    width: 20px;
    height: 20px;
  }
  .lds-ring div {
    box-sizing: border-box;
    display: block;
    position: absolute;
    width: 16px;
    height: 16px;
    margin: 2px;
    border: 2px solid var(--primary-text-color);
    border-radius: 50%;
    animation: lds-ring 1.2s cubic-bezier(0.5, 0, 0.5, 1) infinite;
    border-color: var(--primary-text-color) transparent transparent transparent;
  }
  .lds-ring div:nth-child(1) {
    animation-delay: -0.45s;
  }
  .lds-ring div:nth-child(2) {
    animation-delay: -0.3s;
  }
  .lds-ring div:nth-child(3) {
    animation-delay: -0.15s;
  }
  @keyframes lds-ring {
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(360deg);
    }
  }
`;
