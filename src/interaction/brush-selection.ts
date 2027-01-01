import { ChartCardBrushExtConfig } from '../types/types-config';

export interface Span {
  min: number;
  max: number;
}

type Position = ChartCardBrushExtConfig['selection_position'];

// ApexCharts may give the selection back a little off from the one it was given: closer than this share of the
// brush's width counts as the same place.
const SAME_PLACE = 0.005;

// Where the card places the selection, inside the brush
export function brushAnchor(position: Position, brush: Span, now: number, span: number): Span {
  const min = {
    start: brush.min,
    end: brush.max - span,
    before_now: now - span,
    around_now: now - span / 2,
    after_now: now,
  }[position || 'end'];
  // Shifted left first, so that a span longer than the brush still ends at its end, as before
  const inside = Math.max(brush.min, Math.min(min, brush.max - span));
  return { min: inside, max: inside + span };
}

// The brush's selection on this update. `current` is the main chart's range now, `lastAnchor` where the card placed
// the selection on the previous update (`brushAnchor`) and `oldBrush` the brush's range then. The selection follows
// its anchor while the user has left it there, or the brush's edge for `start` and `end` once dragged back to it,
// keeping the width the user gave it; otherwise it stays where the user left it. `lastAnchor` is not the selection
// of the previous update: one kept for the user is what the chart shows on the next update, and would pass for
// untouched.
export function brushSelection(
  position: Position,
  brush: Span,
  now: number,
  span: number,
  previous?: { current?: Span; lastAnchor?: Span; oldBrush?: Span },
): Span {
  const next = brushAnchor(position, brush, now, span);
  const current = previous?.current;
  if (!current) return next;
  const near = (a: number, b: number | undefined) => b !== undefined && Math.abs(a - b) <= (brush.max - brush.min) * SAME_PLACE;
  const lastAnchor = previous.lastAnchor;
  const untouched = near(current.min, lastAnchor?.min) && near(current.max, lastAnchor?.max);
  if (untouched) return next;
  const width = current.max - current.min;
  const atEdge =
    (position === 'start' && near(current.min, previous.oldBrush?.min)) ||
    ((position || 'end') === 'end' && near(current.max, previous.oldBrush?.max));
  if (atEdge) return brushAnchor(position, brush, now, width);
  return current.min < brush.min ? { min: brush.min, max: brush.min + width } : current;
}
