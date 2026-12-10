// The tooltip of a time chart: every series at the hovered time. ApexCharts shows all the series together only when
// they have points at the same times; otherwise only the series with the point nearest the pointer (in x and y), so
// over a column it could show an area drawn in front of it instead. Its `tooltip.custom` calls this.

// What the tooltip reads of ApexCharts' `w`
export interface TimeTooltipW {
  globals: { seriesNames: string[]; colors: unknown[]; collapsedSeriesIndices: number[] };
  seriesData: { seriesX: number[][]; series: (number | null)[][] };
  // The data as the card gave it: a range band's points are [time, [low, high]]
  config?: { series: { data?: unknown[] }[]; tooltip?: { marker?: { fillColors?: unknown[] } } };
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

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// The point of each visible series shown at `time`: its nearest, when it has a value. `i` is the series, `j` the point
export function hoveredPoints(w: TimeTooltipW, time: number): { i: number; j: number }[] {
  return w.seriesData.series.flatMap((data, i) => {
    if (w.globals.collapsedSeriesIndices.includes(i)) return [];
    const j = nearestIndex(w.seriesData.seriesX[i] ?? [], time);
    const value = data?.[j];
    return j < 0 || value === null || value === undefined ? [] : [{ i, j }];
  });
}

// The color of a series. A function with color_threshold: then the card gives the tooltip the series' color
function seriesColor(w: TimeTooltipW, i: number): string {
  return ([w.globals.colors[i], w.config?.tooltip?.marker?.fillColors?.[i]].find((c) => typeof c === 'string') ??
    '') as string;
}

// The tooltip's HTML, in ApexCharts' own markup so it looks the same. `formatY` returns ApexCharts' parts of a value
// (see the y formatter), `formatX` the time. Empty when no series has a value.
export function timeTooltip(
  w: TimeTooltipW,
  time: number,
  formatX: (time: number) => string,
  formatY: (value: number, seriesIndex: number, dataPointIndex: number) => string[],
): string {
  let nearest: number | undefined;
  const rows = hoveredPoints(w, time).flatMap(({ i, j }) => {
    const x = w.seriesData.seriesX[i][j];
    const range = (w.config?.series[i]?.data?.[j] as [number, unknown] | undefined)?.[1];
    const text =
      Array.isArray(range) && range.length === 2
        ? `${formatY(range[0], i, j).join('')} – ${formatY(range[1], i, j).join('')}`
        : formatY(w.seriesData.series[i][j] as number, i, j).join('');
    if (!text) return [];
    if (nearest === undefined || Math.abs(x - time) < Math.abs(nearest - time)) nearest = x;
    const color = seriesColor(w, i);
    return [
      `<div class="apexcharts-tooltip-series-group apexcharts-active" style="order: ${i + 1}; display: flex;">` +
        `<span class="apexcharts-tooltip-marker" style="background-color: ${color}; color: ${color}; border-radius: 50%;"></span>` +
        `<div class="apexcharts-tooltip-text"><div class="apexcharts-tooltip-y-group">` +
        `<span class="apexcharts-tooltip-text-y-label">${escape(w.globals.seriesNames[i] ?? '')}: </span>` +
        `<span class="apexcharts-tooltip-text-y-value">${text}</span></div></div></div>`,
    ];
  });
  if (nearest === undefined) return '';
  return `<div class="apexcharts-tooltip-title">${escape(formatX(nearest))}</div>${rows.join('')}`;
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
  };
  dom?: { elGraphical?: { node?: Element }; Paper?: { node?: Element } };
  layout?: { translateX: number; gridWidth: number };
}

// The time under the pointer at `clientX` on the page. undefined before the chart is drawn
export function pointerTime(w: HighlightW, clientX: number): number | undefined {
  const svg = w.dom?.Paper?.node?.getBoundingClientRect();
  if (!svg || !w.layout?.gridWidth) return undefined;
  return hoverTime(clientX, svg.left + w.layout.translateX, w.layout.gridWidth, w.globals.minX, w.globals.maxX);
}

const HIGHLIGHT = 'card-tooltip-points';
const HIGHLIGHT_BAR = 'card-tooltip-bar';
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
  // ApexCharts' crosshair is on its own nearest point and moves at times after this: a copy of it on ours instead
  const crosshairX = nearest && w.globals.seriesXvalues?.[nearest.i]?.[nearest.j];
  const crosshair = graphical.querySelector('.apexcharts-xcrosshairs');
  if (crosshair && typeof crosshairX === 'number' && isFinite(crosshairX)) {
    const copy = crosshair.cloneNode(false) as Element;
    ['x', 'x1', 'x2'].forEach((attribute) => copy.setAttribute(attribute, String(crosshairX)));
    copy.removeAttribute('class');
    dots.appendChild(copy);
    graphical.classList.add(HIGHLIGHT_ON);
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
