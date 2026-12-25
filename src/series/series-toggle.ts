import { ActionConfig, ActionsConfig } from '../types/types-config';

// An action of the card's own, not Home Assistant's: hides the series in the chart, or shows it again
export const TOGGLE_SERIES = 'toggle-series';
// Shows only that series in the chart, or every series again when it already is the only one shown
export const ISOLATE_SERIES = 'isolate-series';
export const SHOW_SERIES = 'show-series';
export const HIDE_SERIES = 'hide-series';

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
    layout?: { gridWidth: number; gridHeight: number };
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

// Hides the series at those positions, or shows them again: only those that aren't already
export function setSeriesHiddenAt(chart: ApexSeriesInternals, indices: number[], hidden: boolean) {
  // shortcut: one redraw per series that changes, fine for a card's few series; batch it if charts get many
  indices
    .filter((i) => seriesHiddenAt(chart, i) !== hidden)
    .forEach((i) => chart.legend?.legendHelpers.toggleDataSeries(i, !hidden));
}

// Hides the series in the chart, or shows it again, like a click on its legend. `companions` (its compared periods)
// follow it: those in the state it was in change with it
export function toggleSeriesAt(chart: ApexSeriesInternals, index: number, companions: number[] = []) {
  setSeriesHiddenAt(chart, [index, ...companions], !seriesHiddenAt(chart, index));
}

// `count`: the number of series in the chart. Shows the series first, so the chart never has none shown. Its
// `companions` (its compared periods) are kept with it
export function isolateSeriesAt(chart: ApexSeriesInternals, index: number, count: number, companions: number[] = []) {
  const kept = [index, ...companions];
  const others = Array.from({ length: count }, (_, i) => i).filter((i) => !kept.includes(i));
  const isolated = !seriesHiddenAt(chart, index) && others.every((i) => seriesHiddenAt(chart, i));
  if (!isolated) setSeriesHiddenAt(chart, kept, false);
  setSeriesHiddenAt(chart, others, !isolated);
}

// Fades every other series than `index` (or those listed), with their data labels and y axes, like a hover on the
// legend. `undefined` unfades them all
export function highlightSeriesAt(chart: ApexSeriesInternals, index: number | number[] | undefined) {
  const { globals, dom } = chart.w;
  const root = dom.baseEl;
  if (!root) return;
  const kept = index === undefined ? undefined : [index].flat();
  const fadeAllBut = (selectors: string, attribute: string, values: unknown[] | undefined) =>
    Array.from(root.querySelectorAll(selectors)).forEach((el) =>
      el.classList.toggle(INACTIVE, values !== undefined && !values.map(String).includes(el.getAttribute(attribute) ?? '')),
    );
  if (globals.axisCharts) {
    fadeAllBut('.apexcharts-series, .apexcharts-datalabels', 'data:realIndex', kept);
    fadeAllBut('.apexcharts-yaxis', 'rel', kept?.map((i) => globals.seriesYAxisReverseMap[i]));
  } else {
    // A pie or donut slice is found by its `rel`, counted from 1
    fadeAllBut('.apexcharts-series', 'rel', kept?.map((i) => i + 1));
  }
}
