import { ChartCardHeaderExternalConfig } from '../types/types-config';

// Whether the card fills its cell of a sections view. Home Assistant gives the cards of a section the `grid`
// layout; `section_mode` overrides it either way. `grid_options.rows: auto` has no cell height to fill: the card is
// as high as its content, as with `section_mode: false` (a chart filling it got no height in Safari, #1313).
export function sectionMode(configured: boolean | undefined, layout: string | undefined, gridOptions?: unknown): boolean {
  return configured ?? (layout === 'grid' && (gridOptions as { rows?: unknown } | undefined)?.rows !== 'auto');
}

// The size the card asks for in a section. Home Assistant asks before it gives the card its layout, and only a
// grid asks: so it is the section's size unless `section_mode: false` keeps the card as high as its content.
// A range bar is one row: it has no chart. Two with a title, which is too high to share a row with the bar.
export function sectionGridOptions(
  configured: boolean | undefined,
  rangeBar = false,
  header?: ChartCardHeaderExternalConfig,
) {
  if (configured === false) return {};
  const barRows = header && titleShown(header) ? 2 : 1;
  return rangeBar
    ? { rows: barRows, columns: 12, min_rows: barRows, min_columns: 3 }
    : { rows: 6, columns: 12, min_rows: 2, min_columns: 6 };
}

// Home Assistant's title (`standard_format`, a title only, whatever `show` says), or the card's own
function titleShown(header: ChartCardHeaderExternalConfig): boolean {
  if (header.standard_format) return !!header.title;
  return header.show !== false && !!(header.title || header.icon);
}
