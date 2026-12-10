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

// The tooltip's HTML, in ApexCharts' own markup so it looks the same. `formatY` returns ApexCharts' parts of a value
// (see the y formatter), `formatX` the time. Empty when no series has a value.
export function timeTooltip(
  w: TimeTooltipW,
  time: number,
  formatX: (time: number) => string,
  formatY: (value: number, seriesIndex: number, dataPointIndex: number) => string[],
): string {
  let nearest: number | undefined;
  const rows = w.seriesData.series.flatMap((data, i) => {
    if (w.globals.collapsedSeriesIndices.includes(i)) return [];
    const xs = w.seriesData.seriesX[i] ?? [];
    const j = nearestIndex(xs, time);
    const value = data?.[j];
    if (j < 0 || value === null || value === undefined) return [];
    const range = (w.config?.series[i]?.data?.[j] as [number, unknown] | undefined)?.[1];
    const text =
      Array.isArray(range) && range.length === 2
        ? `${formatY(range[0], i, j).join('')} – ${formatY(range[1], i, j).join('')}`
        : formatY(value, i, j).join('');
    if (!text) return [];
    if (nearest === undefined || Math.abs(xs[j] - time) < Math.abs(nearest - time)) nearest = xs[j];
    // A function with color_threshold: then the card gives the tooltip the series' color
    const color = [w.globals.colors[i], w.config?.tooltip?.marker?.fillColors?.[i]].find((c) => typeof c === 'string') ?? '';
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
