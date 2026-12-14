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
function anchored(position: Position, brush: Span, now: number, span: number): Span {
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

// The brush's selection on this update. `current` is the main chart's range now, `last` the selection the card set
// on the previous update and `oldBrush` the brush's range then. The selection follows its anchor while the user has
// left it where the card put it, or dragged it back to the brush's edge for `start` and `end`; otherwise it stays
// where the user left it.
export function brushSelection(
  position: Position,
  brush: Span,
  now: number,
  span: number,
  previous?: { current?: Span; last?: Span; oldBrush?: Span },
): Span {
  const next = anchored(position, brush, now, span);
  const current = previous?.current;
  if (!current) return next;
  const near = (a: number, b: number | undefined) => b !== undefined && Math.abs(a - b) <= (brush.max - brush.min) * SAME_PLACE;
  const last = previous.last;
  const untouched = near(current.min, last?.min) && near(current.max, last?.max);
  const atEdge =
    (position === 'start' && near(current.min, previous.oldBrush?.min)) ||
    ((position || 'end') === 'end' && near(current.max, previous.oldBrush?.max));
  if (untouched || atEdge) return next;
  return current.min < brush.min ? { min: brush.min, max: brush.min + current.max - current.min } : current;
}
