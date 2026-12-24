// `z_index`: which series is drawn in front. ApexCharts draws a chart that mixes types one type at a time, in a
// fixed order (areas, columns, range areas, lines, candlesticks): each type in a group of its own, holding its series.
// After each draw, the card moves the series in `z_index` order, in copies of their groups when there are several.

// The series, back to front, in `z_index` order. Series of the same `z_index` keep the order ApexCharts drew them in.
// `series` lists positions in `drawn`; consecutive series of the same group share a run.
// undefined when the order doesn't change.
export function zOrderRuns<T>(drawn: { group: T; z: number }[]): { group: T; series: number[] }[] | undefined {
  const order = drawn.map((_, index) => index).sort((a, b) => drawn[a].z - drawn[b].z || a - b);
  if (order.every((position, index) => position === index)) return undefined;
  const runs: { group: T; series: number[] }[] = [];
  order.forEach((position) => {
    const last = runs[runs.length - 1];
    if (last?.group === drawn[position].group) last.series.push(position);
    else runs.push({ group: drawn[position].group, series: [position] });
  });
  return runs;
}

// Moves the series of a drawn chart in `z_index` order. `zIndex` takes the position of a series in the chart.
// The copies keep the classes of their group, which ApexCharts finds its elements by. The groups themselves stay
// after them with what else they hold, like the data labels, which so stay in front. ApexCharts removes all of them
// before it draws again.
export function applyZIndex(graphical: Element | null | undefined, zIndex: (index: number) => number): void {
  if (!graphical) return;
  const elements = [...graphical.querySelectorAll(':scope > .apexcharts-plot-series > .apexcharts-series')];
  const runs = zOrderRuns(
    elements.map((el) => ({ group: el.parentElement, z: zIndex(Number(el.getAttribute('data:realIndex'))) })),
  );
  if (!runs) return;
  const [{ group, series }] = runs;
  if (runs.length === 1 && group) {
    // All in one group: in their place in it, under its data labels. A copy would keep the transform of a radar that
    // ApexCharts is still moving to its new size
    const next = [...group.childNodes].slice([...group.childNodes].indexOf(elements[0])).find((node) => !elements.includes(node as Element));
    series.forEach((position) => group.insertBefore(elements[position], next ?? null));
    return;
  }
  const before = graphical.querySelector(':scope > .apexcharts-plot-series');
  runs.forEach((run) => {
    const copy = run.group?.cloneNode(false) as Element;
    run.series.forEach((position) => copy.appendChild(elements[position]));
    graphical.insertBefore(copy, before);
  });
}
