import { ActionConfig, ActionsConfig } from './types-config';

// An action of the card's own, not Home Assistant's: hides the series in the chart, or shows it again
export const TOGGLE_SERIES = 'toggle-series';
// Shows only that series in the chart, or every series again when it already is the only one shown
export const ISOLATE_SERIES = 'isolate-series';

export type Gesture = 'tap' | 'hold' | 'double_tap';

// The action a gesture runs. Undefined when none is set: Home Assistant then runs its default
export function gestureAction(actions: ActionsConfig | undefined, gesture: Gesture): ActionConfig | undefined {
  return actions?.[`${gesture}_action`];
}

// ApexCharts' public calls find a series by its name: of two series with the same name, they always reach the first.
// These reach a series by its position instead, through the ApexCharts internals its own legend uses.
export interface ApexSeriesInternals {
  w: {
    globals: {
      axisCharts: boolean;
      collapsedSeriesIndices: number[];
      ancillaryCollapsedSeriesIndices: number[];
      seriesYAxisReverseMap: Record<number, number>;
    };
    dom: { baseEl?: { querySelectorAll(selectors: string): ArrayLike<SeriesElement> } | null };
  };
  legend?: { legendHelpers: { toggleDataSeries(index: number, isHidden: boolean): void } } | null;
}

interface SeriesElement {
  getAttribute(name: string): string | null;
  classList: { toggle(token: string, force: boolean): unknown };
}

// The class ApexCharts' own stylesheet fades
const INACTIVE = 'legend-mouseover-inactive';

export function seriesHiddenAt(chart: ApexSeriesInternals, index: number): boolean {
  const { collapsedSeriesIndices, ancillaryCollapsedSeriesIndices } = chart.w.globals;
  return collapsedSeriesIndices.includes(index) || ancillaryCollapsedSeriesIndices.includes(index);
}

// Hides the series in the chart, or shows it again, like a click on its legend
export function toggleSeriesAt(chart: ApexSeriesInternals, index: number) {
  chart.legend?.legendHelpers.toggleDataSeries(index, seriesHiddenAt(chart, index));
}

// `count`: the number of series in the chart. Shows the series first, so the chart never has none shown
export function isolateSeriesAt(chart: ApexSeriesInternals, index: number, count: number) {
  const others = Array.from({ length: count }, (_, i) => i).filter((i) => i !== index);
  const isolated = !seriesHiddenAt(chart, index) && others.every((i) => seriesHiddenAt(chart, i));
  if (!isolated && seriesHiddenAt(chart, index)) toggleSeriesAt(chart, index);
  // shortcut: one redraw per series that changes, fine for a card's few series; batch it if charts get many
  others.filter((i) => seriesHiddenAt(chart, i) === isolated).forEach((i) => toggleSeriesAt(chart, i));
}

// Fades every other series, with their data labels and y axes, like a hover on the legend. `undefined` unfades them all
export function highlightSeriesAt(chart: ApexSeriesInternals, index: number | undefined) {
  const { globals, dom } = chart.w;
  const root = dom.baseEl;
  if (!root) return;
  const fadeAllBut = (selectors: string, attribute: string, value: unknown) =>
    Array.from(root.querySelectorAll(selectors)).forEach((el) =>
      el.classList.toggle(INACTIVE, index !== undefined && el.getAttribute(attribute) !== String(value)),
    );
  if (globals.axisCharts) {
    fadeAllBut('.apexcharts-series, .apexcharts-datalabels', 'data:realIndex', index);
    fadeAllBut('.apexcharts-yaxis', 'rel', index === undefined ? undefined : globals.seriesYAxisReverseMap[index]);
  } else {
    // A pie or donut slice is found by its `rel`, counted from 1
    fadeAllBut('.apexcharts-series', 'rel', (index ?? 0) + 1);
  }
}
