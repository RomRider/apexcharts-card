/**
 * Keeps the card's height while ApexCharts draws: `render()`, and its internal `update()` behind every redraw, empty the
 * chart then draw it again at once. In between, the page would get shorter, then a bit taller: one scrolled to its end
 * would move up, and Firefox on phones would show its scrollbar. Not rounded like offsetHeight, for the same reason.
 */
export function holdHeight(chart: object, card: HTMLElement): void {
  const methods = chart as Record<'render' | 'update', (...args: unknown[]) => unknown>;
  (['render', 'update'] as const).forEach((name) => {
    const draw = methods[name];
    methods[name] = function (...args) {
      const before = card.style.height;
      card.style.height = getComputedStyle(card).height;
      try {
        return draw.apply(this, args);
      } finally {
        card.style.height = before;
      }
    };
  });
}
