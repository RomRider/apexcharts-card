// The tooltip of a time chart: every series at the hovered time. ApexCharts shows all the series together only when
// they have points at the same times; otherwise only the series with the point nearest the pointer (in x and y), so
// over a column it could show an area drawn in front of it instead. Its `tooltip.custom` calls this.


// What the tooltip reads of ApexCharts' `w`
export interface TimeTooltipW {
  globals: { seriesNames: string[]; colors: unknown[]; collapsedSeriesIndices: number[]; minX?: number; maxX?: number };
  seriesData: { seriesX: number[][]; series: (number | null)[][] };
  // The data as the card gave it: a range band's points are [time, [low, high]]
  config?: {
    series: { data?: unknown[]; type?: string }[];
    tooltip?: { marker?: { fillColors?: unknown[] }; enabledOnSeries?: number[] };
  };
}

// The position of the point nearest `time` in `xs`, sorted. -1 when there is none
export function nearestIndex(xs: number[], time: number): number {
  if (!xs.length) return -1;
  let low = 0;
  let high = xs.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (xs[mid] < time) low = mid + 1;
    else high = mid;
  }
  return low > 0 && time - xs[low - 1] <= xs[low] - time ? low - 1 : low;
}

// The time under the pointer: `clientX` over a plot starting at `plotLeft`, `width` px wide, from `minX` to `maxX`
export function hoverTime(clientX: number, plotLeft: number, width: number, minX: number, maxX: number): number {
  return minX + ((clientX - plotLeft) / width) * (maxX - minX);
}

// Where `time` is on the page over the plot, the reverse of hoverTime. undefined when the plot doesn't show it
export function timeClientX(time: number, plotLeft: number, width: number, minX: number, maxX: number) {
  if (time < minX || time > maxX) return undefined;
  return plotLeft + ((time - minX) / (maxX - minX)) * width;
}

// Whether a chart from `minX` to `maxX` covers more than one day of the browser's calendar. The end is left out, so a
// whole day ending at the next midnight is one day
export function spansDays(minX: number, maxX: number): boolean {
  return new Date(minX).toDateString() !== new Date(Math.max(minX, maxX - 1)).toDateString();
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const SLOTTED_TYPES = ['column', 'bar', 'candlestick'];

// How far from its point a column or a candle is shown: half the smallest spacing of its series' points, so not across
// a hole in its data, where nothing is drawn. A line or an area is drawn across, so it is shown at any distance
function reach(w: TimeTooltipW, i: number, xs: number[]): number {
  if (!SLOTTED_TYPES.includes(w.config?.series[i]?.type ?? '')) return Infinity;
  let spacing = Infinity;
  for (let k = 1; k < xs.length; k++) spacing = Math.min(spacing, xs[k] - xs[k - 1]);
  return spacing / 2;
}

// The point of each visible series the tooltip is enabled on (show.in_tooltip) shown at `time`: its nearest, when it has a value and, for a column or a candle,
// when `time` is in its slot. `i` is the series, `j` the point
// `all`: those out of the tooltip too
export function hoveredPoints(w: TimeTooltipW, time: number, all = false): { i: number; j: number }[] {
  return w.seriesData.series.flatMap((data, i) => {
    if (w.globals.collapsedSeriesIndices.includes(i)) return [];
    const enabledOn = w.config?.tooltip?.enabledOnSeries;
    if (!all && Array.isArray(enabledOn) && !enabledOn.includes(i)) return [];
    const xs = w.seriesData.seriesX[i] ?? [];
    // Not a point outside the chart, which only draws the line in or out of it: the nearest inside
    const { minX = -Infinity, maxX = Infinity } = w.globals;
    const first = xs.findIndex((x) => x >= minX);
    const after = xs.findIndex((x) => x > maxX);
    const inside = first === -1 ? [] : xs.slice(first, after === -1 ? xs.length : after);
    const k = nearestIndex(inside, time);
    const j = k < 0 ? -1 : k + first;
    const value = data?.[j];
    if (j < 0 || ((value === null || value === undefined) && (bandValue(w, i, j) ?? null) === null)) return [];
    return Math.abs(xs[j] - time) <= reach(w, i, xs) ? [{ i, j }] : [];
  });
}

// The value of its series a band carries where it is only drawn while that series is on (see band-edges.ts)
function bandValue(w: TimeTooltipW, i: number, j: number): number | null | undefined {
  const point = w.config?.series[i]?.data?.[j];
  return Array.isArray(point) && Array.isArray(point[1]) && point.length > 2 ? (point[2] as number | null) : undefined;
}

// The color of a series. A function with color_threshold: then the card gives the tooltip the series' color
function seriesColor(w: TimeTooltipW, i: number): string {
  return ([w.globals.colors[i], w.config?.tooltip?.marker?.fillColors?.[i]].find((c) => typeof c === 'string') ??
    '') as string;
}

// A series at the hovered time, as `modern_tooltip.custom` gets it. `text`: the value as formatted, `point`: the point as
// the card gave it (with what a data_generator put after the value), `html`: its default row
export interface TooltipRow {
  seriesIndex: number;
  dataPointIndex: number;
  name: string;
  color: string;
  value: unknown;
  text: string;
  point: unknown;
  html: string;
}

// What `modern_tooltip.custom` gets: `rows` the series listed, `points` every visible series, those with
// `in_tooltip: false` too. `title`: as shown. Time charts: `time`, the time of the point nearest the mouse. Category
// charts: `category`, the label of the slot
export interface TooltipContext {
  time?: Date;
  category?: string;
  // An xy chart: what the point is drawn against, `html` its row
  x?: { name: string; value: number; text: string; html: string };
  title: string;
  rows: TooltipRow[];
  points: TooltipRow[];
  w: TimeTooltipW;
}

// A series drawn over a previous period of another (series `compare`): that series' index, the offset, and how it's
// drawn: a line with its `dash` and `width`, else a column, of that `opacity`. `change`: how the series' value `own`
// against this period's `compared` shows at the point `dataPointIndex` (show.tooltip_compare), undefined when it shows nothing
export interface ComparedSeries {
  of: number;
  label: string;
  color: string;
  dash?: number | number[];
  width?: number;
  opacity?: number;
  change?: (own: number, compared: number, dataPointIndex?: number) => { text: string; color?: string } | undefined;
}

// A sample of how a compared period is drawn, 12px like the dots: a bit of its line, or a square of its column
function swatch({ color, dash, width, opacity }: ComparedSeries): string {
  const fill = escape(color);
  const shape =
    dash !== undefined
      ? `<line x1="0" y1="6" x2="12" y2="6" stroke="${fill}" stroke-opacity="${opacity ?? 1}" stroke-width="${Math.max(1.5, width ?? 2)}" stroke-dasharray="${[dash].flat().join(' ')}"/>`
      : `<rect x="1" y="1" width="10" height="10" rx="2" fill="${fill}" fill-opacity="${opacity ?? 1}"/>`;
  return `<svg width="12" height="12" viewBox="0 0 12 12">${shape}</svg>`;
}

// The row of the point `j` of series `i`, in ApexCharts' own markup so it looks the same. `formatY` returns
// ApexCharts' parts of a value (see the y formatter). undefined when the value shows nothing
function tooltipRow(
  w: TimeTooltipW,
  i: number,
  j: number,
  formatY: (value: number, seriesIndex: number, dataPointIndex: number) => string[],
): TooltipRow | undefined {
  const value = w.seriesData.series[i]?.[j];
  const point = w.config?.series[i]?.data?.[j];
  const range = (point as [number, unknown] | undefined)?.[1];
  const own = bandValue(w, i, j);
  const band = own === undefined && Array.isArray(range) && range.length === 2;
  const text =
    own !== undefined
      ? formatY(own as number, i, j).join('')
      : band
        ? `${formatY(range[0], i, j).join('')} – ${formatY(range[1], i, j).join('')}`
        : formatY(value as number, i, j).join('');
  if (!text) return undefined;
  const color = seriesColor(w, i);
  const name = w.globals.seriesNames[i] ?? '';
  const html =
    `<div class="apexcharts-tooltip-series-group apexcharts-active" style="display: flex;">` +
    `<span class="apexcharts-tooltip-marker" style="background-color: ${color}; color: ${color}; border-radius: 50%;"></span>` +
    `<div class="apexcharts-tooltip-text"><div class="apexcharts-tooltip-y-group">` +
    `<span class="apexcharts-tooltip-text-y-label">${escape(name)}</span>` +
    `<span class="apexcharts-tooltip-text-y-value">${text}</span></div></div></div>`;
  return { seriesIndex: i, dataPointIndex: j, name, color, value: own ?? (band ? range : value), text, point, html };
}

const listedOn = (w: TimeTooltipW, i: number) => {
  const enabledOn = w.config?.tooltip?.enabledOnSeries;
  return !Array.isArray(enabledOn) || enabledOn.includes(i);
};

// The tooltip of `points` (every series, those out of the tooltip too) under `title`, escaped. `custom` gives the
// HTML instead, when it returns some. `compared`, by series index: the previous periods, shown under their series
// with their offset
function tooltipHtml(
  w: TimeTooltipW,
  points: TooltipRow[],
  title: string,
  context: Pick<TooltipContext, 'time' | 'category'>,
  custom?: (context: TooltipContext) => unknown,
  compared?: (ComparedSeries | undefined)[],
): string {
  // The compared periods come after all the series in the chart: here, right after their own
  const place = ({ seriesIndex }: TooltipRow) => compared?.[seriesIndex]?.of ?? seriesIndex;
  points.sort((a, b) => place(a) - place(b) || a.seriesIndex - b.seriesIndex);
  const rows = points.filter(({ seriesIndex }) => listedOn(w, seriesIndex));
  if (custom) {
    try {
      const html = custom({ ...context, title, rows, points, w });
      if (html) return String(html);
    } catch (e) {
      console.error('apexcharts-card: modern_tooltip.custom failed', e);
    }
  }
  const listed = new Set(rows.map(({ seriesIndex }) => seriesIndex));
  const html = rows.map(({ seriesIndex, dataPointIndex, html, text, value }) => {
    const sub = compared?.[seriesIndex];
    if (!sub || !listed.has(sub.of)) return html;
    // Beside its offset, the change of its series' value against it
    const own = rows.find((row) => row.seriesIndex === sub.of)?.value;
    const shown = sub.change && typeof own === 'number' && typeof value === 'number' ? sub.change(own, value, dataPointIndex) : undefined;
    const change = shown
      ? `<span class="compare-change"${shown.color ? ` style="color: ${escape(shown.color)}"` : ''}>${escape(shown.text)}</span>`
      : '';
    // Under its series: its offset and its value, a sample of how it's drawn in place of the dot
    return (
      `<div class="apexcharts-tooltip-series-group apexcharts-active compare-row" style="display: flex;">` +
      `<span class="apexcharts-tooltip-marker compare-swatch">${swatch(sub)}</span>` +
      `<div class="apexcharts-tooltip-text"><div class="apexcharts-tooltip-y-group">` +
      `<span class="apexcharts-tooltip-text-y-label">${escape(sub.label)}${change}</span>` +
      `<span class="apexcharts-tooltip-text-y-value">${text}</span></div></div></div>`
    );
  });
  return `<div class="apexcharts-tooltip-title">${title}</div>${html.join('')}`;
}

// The tooltip of a time chart at `time`, `formatX` its time. Empty when no series has a value there
export function timeTooltip(
  w: TimeTooltipW,
  time: number,
  formatX: (time: number) => string,
  formatY: (value: number, seriesIndex: number, dataPointIndex: number) => string[],
  custom?: (context: TooltipContext) => unknown,
  compared?: (ComparedSeries | undefined)[],
): string {
  let nearest: number | undefined;
  const points = hoveredPoints(w, time, true).flatMap(({ i, j }): TooltipRow[] => {
    const row = tooltipRow(w, i, j, formatY);
    if (!row) return [];
    const x = w.seriesData.seriesX[i][j];
    if (listedOn(w, i) && (nearest === undefined || Math.abs(x - time) < Math.abs(nearest - time))) nearest = x;
    return [row];
  });
  if (nearest === undefined) return '';
  return tooltipHtml(w, points, escape(formatX(nearest)), { time: new Date(nearest) }, custom, compared);
}

// The tooltip of a category chart over the slot `j` named `label`: every visible series with a value there. Empty
// when none has one
export function categoryTooltip(
  w: TimeTooltipW,
  j: number,
  label: string,
  formatY: (value: number, seriesIndex: number, dataPointIndex: number) => string[],
  custom?: (context: TooltipContext) => unknown,
  compared?: (ComparedSeries | undefined)[],
): string {
  const points = w.seriesData.series.flatMap((data, i): TooltipRow[] => {
    if (w.globals.collapsedSeriesIndices.includes(i)) return [];
    const value = data?.[j];
    if (value === null || value === undefined) return [];
    const row = tooltipRow(w, i, j, formatY);
    return row ? [row] : [];
  });
  if (!points.some(({ seriesIndex }) => listedOn(w, seriesIndex))) return '';
  return tooltipHtml(w, points, escape(label), { category: label }, custom, compared);
}

// A chart of one row of values: the hovered slot, a polar area's slice or a funnel's stage, its `value` in its own
// `color`, under its label
export function slotTooltip(
  slot: { value: number | null | undefined; color: string; name: string },
  j: number,
  label: string,
  formatY: (value: number) => string[],
  custom?: (context: TooltipContext) => unknown,
): string {
  const data: (number | null)[] = [];
  data[j] = slot.value ?? null;
  const w: TimeTooltipW = {
    globals: { seriesNames: [slot.name], colors: [slot.color], collapsedSeriesIndices: [] },
    seriesData: { seriesX: [], series: [data] },
  };
  return categoryTooltip(w, j, label, (value) => formatY(value), custom);
}

// The point `j` of the series `i` of an xy chart: its value, then its `x`, under the `title` of its time if it has one
export function xyTooltip(
  w: TimeTooltipW,
  i: number,
  j: number,
  x: { name: string; text: string; value: number },
  formatY: (value: number, seriesIndex: number, dataPointIndex: number) => string[],
  time: Date | undefined,
  title: string | undefined,
  custom?: (context: TooltipContext) => unknown,
): string {
  const row = tooltipRow(w, i, j, formatY);
  if (!row) return '';
  const html =
    `<div class="apexcharts-tooltip-series-group apexcharts-active" style="display: flex;">` +
    `<span class="apexcharts-tooltip-marker" style="visibility: hidden;"></span>` +
    `<div class="apexcharts-tooltip-text"><div class="apexcharts-tooltip-y-group">` +
    `<span class="apexcharts-tooltip-text-y-label">${escape(x.name)}</span>` +
    `<span class="apexcharts-tooltip-text-y-value">${x.text}</span></div></div></div>`;
  if (custom) {
    try {
      const own = custom({ title: escape(title ?? ''), time, rows: [row], points: [row], w, x: { ...x, html } });
      if (own) return String(own);
    } catch (e) {
      console.error('apexcharts-card: modern_tooltip.custom failed', e);
    }
  }
  return `${title ? `<div class="apexcharts-tooltip-title">${escape(title)}</div>` : ''}${row.html}${html}`;
}

// Of `points`, the one nearest `time`: the first of them on a tie
export function nearestPoint(
  w: TimeTooltipW,
  points: { i: number; j: number }[],
  time: number,
): { i: number; j: number } | undefined {
  const distance = ({ i, j }: { i: number; j: number }) => Math.abs(w.seriesData.seriesX[i][j] - time);
  return points.reduce<{ i: number; j: number } | undefined>(
    (best, point) => (best && distance(best) <= distance(point) ? best : point),
    undefined,
  );
}

// What the highlight reads of ApexCharts' `w` too: where the plot is, and where each point is drawn in it
export interface HighlightW extends TimeTooltipW {
  globals: TimeTooltipW['globals'] & {
    seriesXvalues?: number[][];
    seriesYvalues?: number[][];
    minX: number;
    maxX: number;
    barPadForNumericAxis?: number;
  };
  dom?: { elGraphical?: { node?: Element }; Paper?: { node?: Element } };
  layout?: { translateX: number; gridWidth: number; translateY?: number; gridHeight?: number };
}

// Whether the pointer at (clientX, clientY) on the page is over the plot, where ApexCharts shows its tooltip: not over
// the legend or the axes. The half columns past its left and right edges count, as for ApexCharts
export function overPlot(w: HighlightW, clientX: number, clientY: number): boolean {
  const svg = w.dom?.Paper?.node?.getBoundingClientRect();
  if (!svg || !w.layout?.gridWidth || !w.layout.gridHeight) return false;
  const pad = w.globals.barPadForNumericAxis ?? 0;
  const x = clientX - svg.left - w.layout.translateX;
  const y = clientY - svg.top - (w.layout.translateY ?? 0);
  return x >= -pad && x <= w.layout.gridWidth + pad && y >= 0 && y <= w.layout.gridHeight;
}

// The time under the pointer at `clientX` on the page. undefined before the chart is drawn
export function pointerTime(w: HighlightW, clientX: number): number | undefined {
  const svg = w.dom?.Paper?.node?.getBoundingClientRect();
  if (!svg || !w.layout?.gridWidth) return undefined;
  return hoverTime(clientX, svg.left + w.layout.translateX, w.layout.gridWidth, w.globals.minX, w.globals.maxX);
}

// Where the tooltip of `size` goes on the page, `gap` px from the pointer and inside the card: beside the pointer,
// vertically centered on it, on its right in the left half of the card and on its left in the right half (like
// ApexCharts); above or below it, centered on it, when it runs past the card there (then it fits on no side)
// How far the tooltip stays from the pointer: a finger covers more than a mouse's tip, and the tooltip went under it
export function tooltipGap(ev: Event): number {
  return 'touches' in ev || (ev as PointerEvent).pointerType === 'touch' ? 40 : 12;
}

export function placeTooltip(
  size: { width: number; height: number },
  card: { left: number; right: number; top: number; bottom: number },
  pointer: { x: number; y: number },
  gap: number,
): { left: number; top: number } {
  const clampTop = (top: number) => Math.max(card.top, Math.min(top, card.bottom - size.height));
  const side = pointer.x < (card.left + card.right) / 2 ? pointer.x + gap : pointer.x - gap - size.width;
  if (side >= card.left && side + size.width <= card.right) {
    return { left: side, top: clampTop(pointer.y - size.height / 2) };
  }
  const centered = Math.max(card.left, Math.min(pointer.x - size.width / 2, card.right - size.width));
  const above = pointer.y - gap - size.height;
  return { left: centered, top: above >= card.top ? above : clampTop(pointer.y + gap) };
}

const HIGHLIGHT = 'card-tooltip-points';
const HIGHLIGHT_BAR = 'card-tooltip-bar';
// What brightens the column: WebKit (Safari, the iOS and macOS apps) draws no CSS filter function on an SVG shape
const HIGHLIGHT_BAR_FILTER = 'card-tooltip-bar-filter';
// On the plot, while the highlight shows: hides ApexCharts' crosshair, whose classes ApexCharts sets again at times
const HIGHLIGHT_ON = 'card-tooltip-on';

// Shows which points the tooltip lists at `time`: a column or a candle is brightened, a line or an area gets a dot on
// its point, and the crosshair moves to the nearest of them (the time in the tooltip's title), from ApexCharts' own
export function highlightPoints(w: HighlightW, time: number): void {
  const graphical = w.dom?.elGraphical?.node;
  if (!graphical) return;
  clearHighlight(graphical);
  const points = hoveredPoints(w, time);
  const nearest = nearestPoint(w, points, time);
  const dots = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  dots.classList.add(HIGHLIGHT);
  // userSpaceOnUse: sized from the column's box, which leaves out its outline, the filter would cut off a low column
  dots.innerHTML =
    `<filter id="${HIGHLIGHT_BAR_FILTER}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feComponentTransfer>` +
    ['R', 'G', 'B'].map((c) => `<feFunc${c} type="linear" slope="1.25"/>`).join('') +
    '</feComponentTransfer></filter>';
  // ApexCharts' crosshair goes even with no point to show, in a gap of every series, where it stood elsewhere
  graphical.classList.add(HIGHLIGHT_ON);
  // ApexCharts' crosshair is on its own nearest point and moves at times after this: a copy of it on ours instead
  const crosshairX = nearest && w.globals.seriesXvalues?.[nearest.i]?.[nearest.j];
  const crosshair = graphical.querySelector('.apexcharts-xcrosshairs');
  if (crosshair && typeof crosshairX === 'number' && isFinite(crosshairX)) {
    const copy = crosshair.cloneNode(false) as Element;
    ['x', 'x1', 'x2'].forEach((attribute) => copy.setAttribute(attribute, String(crosshairX)));
    copy.removeAttribute('class');
    dots.appendChild(copy);
  }
  points.forEach(({ i, j }) => {
    const shape = graphical.querySelector(`.apexcharts-series[data\\:realIndex="${i}"] path[j="${j}"]`);
    if (shape) {
      shape.classList.add(HIGHLIGHT_BAR);
      return;
    }
    const x = w.globals.seriesXvalues?.[i]?.[j];
    const y = w.globals.seriesYvalues?.[i]?.[j];
    if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) return;
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', String(x));
    dot.setAttribute('cy', String(y));
    dot.setAttribute('r', '5');
    dot.setAttribute('fill', seriesColor(w, i));
    dots.appendChild(dot);
  });
  graphical.appendChild(dots);
}

// Takes the highlight of the tooltip off the chart
export function clearHighlight(graphical: Element | null | undefined): void {
  graphical?.querySelectorAll(`.${HIGHLIGHT}`).forEach((el) => el.remove());
  graphical?.querySelectorAll(`.${HIGHLIGHT_BAR}`).forEach((el) => el.classList.remove(HIGHLIGHT_BAR));
  graphical?.classList.remove(HIGHLIGHT_ON);
}
