import { forwardHaptic } from 'custom-card-helpers';
import { hideHoldIndicator, showHoldIndicator } from '../card/action-handler-directive';
import { timeTooltipOn, xyTooltipOn } from '../layouts/apex-layouts';
import { ChartCardConfig } from '../types/types';
import { clearHighlight, highlightPoints, HighlightW, overPlot, placeTooltip, pointerTime, timeClientX, tooltipGap } from './time-tooltip';
import { touchGesture } from './touch-gesture';

// What the card listens to on its chart: the pointer over it, and fingers

// ApexCharts' `w`, not typed by it
function chartW(chart: ApexCharts | undefined): HighlightW | undefined {
  return (chart as unknown as { w?: HighlightW } | undefined)?.w;
}

// Places the tooltip by time, `gap` px from the pointer and inside the card (see placeTooltip). ApexCharts puts it on the
// right of the pointer in the left half of the chart, however wide it is, and the card cut off what ran past it.
// Its own position stays on the element but doesn't apply: the card's, in CSS variables, comes first (styles.ts)
function moveTooltip(graph: Element, card: DOMRect | undefined, pointer: { x: number; y: number }, gap: number): void {
  const tooltip = graph.querySelector<HTMLElement>('.apexcharts-tooltip.apexcharts-active');
  const parent = tooltip?.offsetParent?.getBoundingClientRect();
  if (!tooltip || !card || !parent) return;
  const size = { width: tooltip.offsetWidth, height: tooltip.offsetHeight };
  const place = placeTooltip(size, card, pointer, gap);
  tooltip.style.setProperty('--card-tooltip-left', `${place.left - parent.left}px`);
  tooltip.style.setProperty('--card-tooltip-top', `${place.top - parent.top}px`);
  tooltip.dataset.cardPlaced = '';
}

// The time hovered on another card of the group: a move of the pointer over it, made up, so this card shows it the
// way it shows its own (tooltip and highlight). With `tooltip: false`, the highlight only
export function hoverAt(
  graph: Element | null | undefined,
  chart: ApexCharts | undefined,
  time: number | undefined,
  tooltip: boolean,
): void {
  const w = chartW(chart);
  const svg = w?.dom?.Paper?.node;
  const box = svg?.getBoundingClientRect();
  const x =
    w?.layout && box && time !== undefined
      ? timeClientX(time, box.left + w.layout.translateX, w.layout.gridWidth, w.globals.minX, w.globals.maxX)
      : undefined;
  if (!graph || !w || !svg || !box || x === undefined) {
    if (svg) svg.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: null }));
    if (graph) clearHighlight(graph.querySelector('.apexcharts-graphical'));
    return;
  }
  if (!tooltip) {
    highlightPoints(w, time as number);
    return;
  }
  const y = box.top + (w.layout?.translateY ?? 0) + (w.layout?.gridHeight ?? 0) / 2;
  svg.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y }));
  svg.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y }));
}

// The pointer went down on the brush: the user is drawing a new selection or moving or resizing the one there, until
// it comes back up, anywhere on the page. `down` is told only when that changes.
export function listenBrush(brush: Element, o: { down: (down: boolean) => void; signal: AbortSignal }): void {
  const { signal } = o;
  let down = false;
  const press = (ev: Event) => {
    // A click of the middle or right button does nothing on ApexCharts' selection either
    if ((ev as MouseEvent).button) return;
    if (!down) o.down((down = true));
  };
  const release = () => {
    if (down) o.down((down = false));
  };
  brush.addEventListener('pointerdown', press, { capture: true, signal });
  brush.addEventListener('mousedown', press, { capture: true, signal });
  brush.addEventListener('touchstart', press, { capture: true, passive: true, signal });
  window.addEventListener('pointerup', release, { signal });
  window.addEventListener('pointercancel', release, { signal });
  window.addEventListener('mouseup', release, { signal });
  window.addEventListener('touchend', release, { signal });
  window.addEventListener('touchcancel', release, { signal });
  window.addEventListener('blur', release, { signal });
}

// The tooltip and the highlight follow the pointer until `signal` stops them. `moved` gets its x, `hover` the time under
// it, undefined off the plot: not for the moves hoverAt makes up
export function listenPointer(
  graph: Element,
  o: {
    config: () => ChartCardConfig | undefined;
    chart: () => ApexCharts | undefined;
    card: () => Element | null | undefined;
    moved: (x: number) => void;
    hover: (time: number | undefined) => void;
    signal: AbortSignal;
  },
): void {
  // The tooltip shows the series at the time under the pointer: before ApexCharts handles the move.
  // The highlight of those points is drawn after it, on the next frame, so ApexCharts' crosshair doesn't undo it
  let frame = 0;
  let later = 0;
  const pointer = (ev: Event) => {
    const { clientX: x, clientY: y } = (ev as TouchEvent).touches?.[0] ?? (ev as PointerEvent);
    o.moved(x);
    // Made up by hoverAt: the time came from another card of the group, which told the others already
    const fromUser = ev.isTrusted;
    const gap = tooltipGap(ev);
    const config = o.config();
    if (!config || (!timeTooltipOn(config) && !xyTooltipOn(config) && !config.sync)) return;
    cancelAnimationFrame(frame);
    clearTimeout(later);
    frame = requestAnimationFrame(() => {
      const w = chartW(o.chart());
      // Over the legend or an axis, ApexCharts shows no tooltip: no highlight either
      const time = w && overPlot(w, x, y) ? pointerTime(w, x) : undefined;
      if (fromUser) o.hover(time);
      const shown = o.config();
      if (shown && xyTooltipOn(shown)) {
        const place = () => moveTooltip(graph, o.card()?.getBoundingClientRect(), { x, y }, gap);
        place();
        // ApexCharts shows it up to 20ms after a move that quickly follows another
        later = window.setTimeout(place, 30);
        return;
      }
      if (!shown || !timeTooltipOn(shown)) return;
      if (w && time !== undefined) highlightPoints(w, time);
      else clearHighlight(graph.querySelector('.apexcharts-graphical'));
      moveTooltip(graph, o.card()?.getBoundingClientRect(), { x, y }, gap);
    });
  };
  const { signal } = o;
  graph.addEventListener('pointermove', pointer, { capture: true, signal });
  graph.addEventListener('pointerdown', pointer, { capture: true, signal });
  // On a phone, pointer events stop once the page scrolls with the finger; touch events go on, like ApexCharts' tooltip
  graph.addEventListener('touchmove', pointer, { capture: true, passive: true, signal });
  // ApexCharts hides its tooltip at any mouseout, even from a column to the plot under it: at each column's edge
  // the tooltip went and came back at the next move. Only a mouseout out of the chart reaches it then
  graph.addEventListener(
    'mouseout',
    (ev) => {
      const svg = graph.querySelector('.apexcharts-svg');
      const config = o.config();
      const to = (ev as MouseEvent).relatedTarget as Node | null;
      if (config && timeTooltipOn(config) && svg && to && svg.contains(to)) ev.stopPropagation();
    },
    { capture: true, signal },
  );
  graph.addEventListener(
    'pointerleave',
    (ev) => {
      cancelAnimationFrame(frame);
      clearHighlight(graph.querySelector('.apexcharts-graphical'));
      if (ev.isTrusted) o.hover(undefined);
    },
    { signal },
  );
}

// A sideways sweep shows the tooltip, without the page scrolling under it. With zoom, ApexCharts would start its
// selection on any touch: its zoom stays off for a touch until it is held still. The selection then starts where
// the finger went down, as ApexCharts noted it.
export function listenTouch(
  graph: Element,
  o: { zoom: boolean; chart: () => ApexCharts | undefined; hideHover: () => void; signal: AbortSignal },
): void {
  const { zoom, signal } = o;
  // ApexCharts' `w`, not typed by it
  const setZoom = (enabled: boolean) => {
    const interact = (o.chart() as unknown as { w?: { interact: { zoomEnabled: boolean } } })?.w?.interact;
    if (zoom && interact) interact.zoomEnabled = enabled;
  };
  // On the next frame: after the tooltip's own, which a last move asked for
  const hideHover = () => requestAnimationFrame(o.hideHover);
  const gesture = touchGesture((x, y) => {
    if (!zoom) return;
    setZoom(true);
    showHoldIndicator(x, y);
    // The companion apps vibrate on HA's haptic event, Android browsers on vibrate (Safari has neither)
    forwardHaptic('selection');
    navigator.vibrate?.(50);
  });
  // Capture: before ApexCharts' own listeners, on the chart's svg
  graph.addEventListener('mousedown', () => setZoom(true), { capture: true, signal });
  graph.addEventListener(
    'touchstart',
    (ev) => {
      setZoom(false);
      const { touches } = ev as TouchEvent;
      if (touches.length === 1) gesture.start(touches[0].clientX, touches[0].clientY);
      else gesture.end();
    },
    { capture: true, passive: true, signal },
  );
  graph.addEventListener(
    'touchmove',
    (ev) => {
      const touch = (ev as TouchEvent).touches[0];
      gesture.move(touch.clientX, touch.clientY);
      // The selection is drawn from here, the circle would hide it
      if (gesture.held) hideHoldIndicator();
      if (gesture.locked && ev.cancelable) ev.preventDefault();
      if (gesture.scrolling) {
        ev.stopImmediatePropagation();
        hideHover();
      }
    },
    { capture: true, passive: false, signal },
  );
  ['touchend', 'touchcancel'].forEach((type) =>
    graph.addEventListener(
      type,
      () => {
        if (gesture.held) {
          hideHoldIndicator();
          // ApexCharts focuses the zoomed chart for its Escape key, which a phone has no use for, and which a browser
          // can ring like a keyboard focus (right after a page load): let it go once the zoom is done
          requestAnimationFrame(() => (graph.querySelector('.apexcharts-svg') as SVGElement | null)?.blur());
        }
        gesture.end();
        hideHover();
      },
      { capture: true, signal },
    ),
  );
  // Android's long-press menu
  if (zoom) {
    graph.addEventListener(
      'contextmenu',
      (ev) => {
        if ((ev as PointerEvent).pointerType === 'touch') ev.preventDefault();
      },
      { signal },
    );
  }
}
