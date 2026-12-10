// Whether the card fills its cell of a sections view. Home Assistant gives the cards of a section the `grid`
// layout; `section_mode` overrides it either way.
export function sectionMode(configured: boolean | undefined, layout: string | undefined): boolean {
  return configured ?? layout === 'grid';
}

// The size the card asks for in a section. Home Assistant asks before it gives the card its layout, and only a
// grid asks: so it is the section's size unless `section_mode: false` keeps the card as high as its content.
export function sectionGridOptions(configured: boolean | undefined) {
  return configured === false ? {} : { rows: 6, columns: 12, min_rows: 2, min_columns: 6 };
}
