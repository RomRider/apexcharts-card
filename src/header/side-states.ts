import { ChartCardHeaderExternalConfig } from '../types/types-config';

type Header = ChartCardHeaderExternalConfig | undefined;

// The share of the card the states get beside the chart: half for a table, at most 40% otherwise (styles.ts)
const TABLE_SHARE = 0.5;
const SIDE_SHARE = 0.4;

/**
 * Whether states put on top go back beside the chart: the card's content is now `width` px wide, wider than the
 * `triedWidth` they didn't fit at, and gives them the `need` px they asked for. Never at `triedWidth` itself: what
 * they need is measured from what their box shows, which may be a bit less, and they would move back and forth.
 */
export function sideStatesFitAgain(need: number, triedWidth: number, width: number, table: boolean): boolean {
  return width > triedWidth && need <= width * (table ? TABLE_SHARE : SIDE_SHARE);
}

interface Widths {
  scrollWidth: number;
  clientWidth: number;
}

/**
 * Whether states on a side are wider than their column: their box scrolls past their negative margin (the empty
 * room around the states in a row, -5px), or what is in them is wider than they are. 1px for rounding.
 */
export function sideStatesOverflow(box: Widths, states: Widths & { marginRight: number }): boolean {
  return (
    box.scrollWidth > box.clientWidth + Math.max(0, -states.marginRight) + 1 ||
    states.scrollWidth > states.clientWidth + 1
  );
}

/** The header the states are drawn with: states that don't fit on their side go back on top */
export function headerForStates(header: Header, onTop: boolean): Header {
  if (!onTop || !header || (header.position !== 'left' && header.position !== 'right')) return header;
  return { ...header, position: 'top' };
}
