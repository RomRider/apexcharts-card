// The titles of the axes of an xy chart are the names of its entities. ApexCharts draws them whole, whatever the size of
// the plot: a long one ran over the header, and past the card's edge

// `text` if it `fits`, else its start and its end in parentheses, the unit: `Heat pump daily en… (kWh)`
export function fittingTitle(text: string, fits: (text: string) => boolean): string {
  if (fits(text)) return text;
  const [, name, unit = ''] = text.match(/^(.*?)( \([^()]*\))?$/) ?? [undefined, text];
  for (let length = name.length - 1; length > 0; length--) {
    const shorter = `${name.slice(0, length).trimEnd()}…${unit}`;
    if (fits(shorter)) return shorter;
  }
  return unit.trim();
}

/** Shortens the titles longer than the plot, once drawn: their length doesn't change the size of the plot */
export function fitTitles(graph: Element, plot: { gridWidth: number; gridHeight: number } | undefined): void {
  if (!plot) return;
  // The margins of the plot leave them some more
  const MORE = 20;
  for (const [axis, room] of [['xaxis', plot.gridWidth + MORE], ['yaxis', plot.gridHeight + MORE]] as const) {
    graph.querySelectorAll<SVGTextElement>(`.apexcharts-${axis}-title-text`).forEach((title) => {
      const text = (title.dataset.whole ??= title.textContent ?? '');
      const x = Number((title.dataset.x ??= title.getAttribute('x') ?? ''));
      const length = (shown: string) => {
        title.textContent = shown;
        return title.getComputedTextLength();
      };
      const whole = length(text);
      const shown = length(fittingTitle(text, (shorter) => length(shorter) <= room));
      // Still in the middle: that of the side is placed by its end
      if (title.getAttribute('text-anchor') === 'end') title.setAttribute('x', `${x - (whole - shown) / 2}`);
    });
  }
}
