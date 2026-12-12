// Whether the card fills its cell of a sections view. Home Assistant gives the cards of a section the `grid`
// layout; `section_mode` overrides it either way.
export function sectionMode(configured: boolean | undefined, layout: string | undefined): boolean {
  return configured ?? layout === 'grid';
}

// The size the card asks for in a section. Home Assistant asks before it gives the card its layout, and only a
// grid asks: so it is the section's size unless `section_mode: false` keeps the card as high as its content.
// A range bar is one row: it has no chart.
export function sectionGridOptions(configured: boolean | undefined, rangeBar = false) {
  if (configured === false) return {};
  return rangeBar ? { rows: 1, columns: 12, min_rows: 1, min_columns: 3 } : { rows: 6, columns: 12, min_rows: 2, min_columns: 6 };
}
