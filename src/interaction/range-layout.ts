import { ChartCardRangeSelectorExtConfig } from '../types/types-config';

// title: beside the header title. header: with the header states. top / bottom: above / under the chart
export type RangePlace = 'title' | 'header' | 'top' | 'bottom';
export type RangeZone = 'start' | 'center' | 'end';
export type RangePiece = 'navigation' | 'presets' | 'compare';
export type RangeLayout = Partial<Record<RangePlace, Partial<Record<RangeZone, RangePiece[]>>>>;

const OLD_PLACES: Record<string, RangePlace> = { top: 'top', header: 'title', bottom: 'bottom' };

/** Where `range_selector` shows its pieces: its `layout`, else the deprecated position, align and navigation.position */
export function parseRangeLayout(conf: ChartCardRangeSelectorExtConfig): RangeLayout {
  if (conf.layout) {
    const placed = new Set<string>();
    Object.values(conf.layout).forEach((zones: RangeLayout[RangePlace]) =>
      Object.values(zones ?? {}).forEach((pieces?: RangePiece[]) =>
        (pieces ?? []).forEach((piece) => {
          if (placed.has(piece)) throw new Error(`range_selector.layout: '${piece}' is placed twice`);
          placed.add(piece);
        }),
      ),
    );
    return conf.layout;
  }
  const align = conf.align ?? 'end';
  const navEnd = typeof conf.navigation === 'object' && conf.navigation.position === 'end';
  const presets: RangePiece[] = ['presets', 'compare'];
  // As the old bar: the arrows at the far side of the presets, except when the presets are centred
  const zones: Partial<Record<RangeZone, RangePiece[]>> =
    align === 'center'
      ? { center: navEnd ? [...presets, 'navigation'] : ['navigation', ...presets] }
      : navEnd === (align === 'end')
      ? { [align]: navEnd ? [...presets, 'navigation'] : ['navigation', ...presets] }
      : { start: navEnd ? presets : ['navigation'], end: navEnd ? ['navigation'] : presets };
  return { [OLD_PLACES[conf.position ?? 'top']]: zones };
}

/**
 * The places the card shows, with the pieces it shows (`controls`). Without states, `header` goes beside the title; without
 * a header, both go above the chart. Pieces moved go after those already there.
 */
export function placedLayout(
  layout: RangeLayout,
  controls: Record<RangePiece, boolean>,
  shown: { header: boolean; states: boolean },
): RangeLayout {
  const target = (place: RangePlace): RangePlace =>
    place === 'header' && !shown.states ? target('title') : place === 'title' && !shown.header ? 'top' : place;
  const placed: RangeLayout = {};
  // Places that stay first: their own pieces before those moved in
  const order: RangePlace[] = ['top', 'bottom', 'title', 'header'];
  order.forEach((place) =>
    Object.entries(layout[place] ?? {}).forEach(([zone, pieces]) => {
      const shownPieces = (pieces ?? []).filter((piece) => controls[piece]);
      if (!shownPieces.length) return;
      const zones = (placed[target(place)] ??= {});
      zones[zone as RangeZone] = [...(zones[zone as RangeZone] ?? []), ...shownPieces];
    }),
  );
  return placed;
}
