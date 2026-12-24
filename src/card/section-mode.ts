import { RangeLayout } from '../interaction/range-layout';
import { ChartCardHeaderExternalConfig } from '../types/types-config';

// Whether the card fills its cell of a sections view. Home Assistant gives the cards of a section the `grid`
// layout; `section_mode` overrides it either way. `grid_options.rows: auto` has no cell height to fill: the card is
// as high as its content, as with `section_mode: false` (a chart filling it got no height in Safari, #1313).
export function sectionMode(configured: boolean | undefined, layout: string | undefined, gridOptions?: unknown): boolean {
  return configured ?? (layout === 'grid' && (gridOptions as { rows?: unknown } | undefined)?.rows !== 'auto');
}

type ChartOptions = { chart?: { height?: unknown } };

// apex_config's `chart.height` in pixels. Undefined for ApexCharts' default, NaN when it can't be known from here (%, code)
export function chartPixels(apexConfig: unknown): number | undefined {
  const height = (apexConfig as ChartOptions | undefined)?.chart?.height;
  if (height === undefined || height === 'auto') return undefined;
  return /^\d+(\.\d+)?(px)?$/.test(String(height)) ? parseFloat(String(height)) : NaN;
}

// The brush's chart: 120px (apex-layouts.ts), or its own apex_config's, in a section too
export function brushChartPixels(brush: { apex_config?: unknown } | undefined): number {
  const given = chartPixels(brush?.apex_config);
  return given !== undefined && Number.isFinite(given) ? given : 120;
}

// The `grid_options.rows` the card follows: the user's, else `auto` for a chart of a height in pixels, which can't
// fill a cell: the card is as high as its content (#1383). Not with section_mode set, nor for a range bar (no chart).
export function cardRows(
  config: { section_mode?: boolean; grid_options?: unknown; apex_config?: unknown },
  rangeBar = false,
): unknown {
  const rows = (config.grid_options as { rows?: unknown } | undefined)?.rows;
  if (rows !== undefined || config.section_mode !== undefined || rangeBar) return rows;
  return Number.isFinite(chartPixels(config.apex_config)) ? 'auto' : undefined;
}

// The size the card asks for in a section. Home Assistant asks before it gives the card its layout, and only a
// grid asks: so it is the section's size unless `section_mode: false` keeps the card as high as its content.
// A range bar is one row: it has no chart. Two with a title, which is too high to share a row with the bar.
// With a brush, at least 6 rows: under that, a title, states and a range selector leave no room for the chart.
// Otherwise as many as what it shows around the chart needs (contentMinRows).
// Never more than the user's `grid_options.rows`: Home Assistant would raise them to it (#1383).
// `auto` rows (cardRows) for a chart: the card is as high as its content.
export function sectionGridOptions(
  configured: boolean | undefined,
  rangeBar = false,
  header?: ChartCardHeaderExternalConfig,
  brush = false,
  contentRows = 2,
  rows?: unknown,
) {
  if (configured === false) return {};
  const barRows = header && titleShown(header) ? 2 : 1;
  const minRows = (min: number) => (typeof rows === 'number' ? Math.min(min, rows) : min);
  return rangeBar
    ? { rows: barRows, columns: 12, min_rows: minRows(barRows), min_columns: 3 }
    : { rows: rows === 'auto' ? 'auto' : 6, columns: 12, min_rows: minRows(Math.max(brush ? 6 : 2, contentRows)), min_columns: 6 };
}

// The rows a card needs to keep a plot at least PLOT_MIN high with what it shows around it. Heights in px with Home
// Assistant's font (14px Roboto, line-height 1.6), measured in the layout tests (e2e/). A row is 56px, 8px apart.
// shortcut: states that wrap on several lines, or fonts changed by a theme, are not counted (documented in
// sections.md): Home Assistant asks for the size before the card knows its width, and doesn't ask again.
const PLOT_MIN = 32;
const AROUND_PLOT = 17 + 61; // the card's borders and padding; the axis labels and the space under the chart
const HA_TITLE = 73;
const TITLE_LINE = 39;
const RANGE_LINE = 41;
const COLOR_SCALE = 32;
const AXIS_TITLE = 18;
export function contentMinRows(
  header: ChartCardHeaderExternalConfig = {},
  statesCount: number,
  // The range_selector's places shown (placedLayout): title shares the title's line, header the states'
  range: RangeLayout = {},
  // stats: a series shows header_stats; narrow: 6 columns or less, where states on a side go on top;
  // brush: the brush chart's height under the chart (brushChartPixels), 0 without; colors: with a heatmap's scale there;
  // title: with the title of an axis there
  { stats = false, narrow = false, brush = 0, colors = false, title = false } = {},
): number {
  const scale = header.size === 'small' ? 0.8 : header.size === 'large' ? 1.25 : 1;
  const haTitle = !!header.standard_format && !!header.title;
  const headerShown = !!header.show && (!!header.show_states || !header.standard_format);
  const ownTitle = headerShown && !header.standard_format && !!(header.title || header.icon);
  const rangeInHeader = !!range.title && headerShown;
  const pieces = (zones: RangeLayout['top']) => Object.values(zones ?? {}).flat();
  // On a side with range pieces in their column, the states go on top when too high: counted there
  const withPieces = pieces(range.header).length > 0;
  const statesAround =
    headerShown &&
    !!header.show_states &&
    statesCount > 0 &&
    (narrow || withPieces || !['left', 'right'].includes(header.position ?? ''));
  let height = haTitle ? HA_TITLE : 0;
  // The card's title and a range selector in the header share a line
  if (ownTitle || rangeInHeader) height += Math.max(ownTitle ? TITLE_LINE * scale : 0, rangeInHeader ? RANGE_LINE : 0) + (ownTitle && rangeInHeader ? 8 : 0);
  if (statesAround) {
    const mode = header.mode ?? 'stacked';
    // The arrows beside several stacked states take the room of one: they wrap on a line more
    // On a narrow card 2 a line, one beside range pieces
    const lines = narrow
      ? withPieces ? statesCount : Math.ceil(statesCount / 2)
      : statesCount > 1 && pieces(range.header).includes('navigation') ? 2 : 1;
    // A line of stats under each state, a row of their names over a table. Stacked: 2 states a line on a narrow card
    const stacked = (height ? 58 : 66) + (stats ? 21 : 0);
    const states =
      mode === 'table'
        ? (stats ? 39 : 8) + 26 * statesCount
        : mode === 'compact'
          ? (stats ? 6 + 26 * statesCount : 15 + 13 * statesCount)
          : stacked * lines;
    height += states * scale;
  }
  // On a narrow card the arrows and their range take most of a line: what is beside them wraps
  const lines = (zones: RangeLayout['top']) => (narrow && pieces(zones).includes('navigation') && pieces(zones).length > 1 ? 2 : 1);
  if (range.top) height += RANGE_LINE * lines(range.top);
  if (range.bottom) height += RANGE_LINE * lines(range.bottom);
  if (range.title && !rangeInHeader) height += RANGE_LINE * lines(range.title);
  if (narrow && pieces(range.header).includes('navigation')) height += RANGE_LINE;
  height += brush + (colors ? COLOR_SCALE : 0) + (title ? AXIS_TITLE : 0);
  return Math.max(2, Math.ceil((height + AROUND_PLOT + PLOT_MIN + 8) / 64));
}

// Home Assistant's title (`standard_format`, a title only, whatever `show` says), or the card's own
function titleShown(header: ChartCardHeaderExternalConfig): boolean {
  if (header.standard_format) return !!header.title;
  return header.show !== false && !!(header.title || header.icon);
}

// The space under the chart: `chart.parentHeightOffset` (15px, 0 in the minimal layout). ApexCharts leaves it under a
// chart of a fixed height, not under one of 100% of its parent (a section), where the card leaves it. What is placed
// right under the chart (range selector, states) moves up into it, never further.
export function chartBottomSpace(config: { layout?: string; apex_config?: unknown }): number {
  const offset = (config.apex_config as { chart?: { parentHeightOffset?: unknown } } | undefined)?.chart
    ?.parentHeightOffset;
  if (typeof offset === 'number') return offset;
  return config.layout === 'minimal' ? 0 : 15;
}

// The space under the chart, and how far what is right under it moves up into it (in JS: CSS min() needs Chrome 79)
export function wrapperStyle(chartBottom: number): string {
  // The room, as a share of the usual 15px: what moves further up into it (stacked or table states) scales with it
  const room = Math.round(Math.min(1, chartBottom / 15) * 100) / 100;
  return `--ac-chart-bottom: ${chartBottom}px; --ac-under-chart-pull: ${-Math.min(8, chartBottom)}px; --ac-under-chart-room: ${room}`;
}
