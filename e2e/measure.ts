import { Page } from '@playwright/test';

export interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** The parts of a card, as boxes on the page: what the tests compare */
export interface CardLayout {
  error?: string;
  // The card's inside (border excluded)
  card: Box;
  // Home Assistant's title (`standard_format`), the card's own title, the states, the range selector's pieces in each
  // of its places,
  // the chart (plot, axis labels and ApexCharts' legend) and the brush. Absent when not shown.
  blocks: Partial<Record<BlockName, Box>>;
  // Parts of the card cut off by an element that hides its overflow, vertically
  clipped: string[];
  // How far the parts of the card go past its bottom and right edges (≤ 0: inside)
  overflowBottom: number;
  overflowRight: number;
  // The height of the chart's plot area (0: no chart drawn)
  plotHeight: number;
}

// The header place: a block per side, the states are between them
export const RANGE_BLOCKS = ['rangeTop', 'rangeBottom', 'rangeTitle', 'rangeHeaderStart', 'rangeHeaderCenter', 'rangeHeaderEnd'] as const;
export type BlockName = 'haTitle' | 'title' | 'states' | (typeof RANGE_BLOCKS)[number] | 'chart' | 'brush';

export function measure(page: Page): Promise<CardLayout> {
  return page.evaluate(() => {
    const card = document.querySelector('apexcharts-card') as any;
    const root: ShadowRoot = card.shadowRoot;
    const haCard = root.querySelector('ha-card') as HTMLElement;
    const warning = root.querySelector('hui-warning, ha-card.warning');
    const shown = (e: Element) => {
      const r = e.getBoundingClientRect();
      if (r.width < 0.5 || r.height < 0.5) return false;
      // Wholly outside the card, which hides it: put out of sight on purpose (ApexCharts' labels of hidden dates)
      const c = haCard.getBoundingClientRect();
      if (r.right <= c.left || r.left >= c.right || r.bottom <= c.top || r.top >= c.bottom) return false;
      const cs = getComputedStyle(e);
      return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
    };
    // The part of an element a scrolling box shows: states on a side scroll in a section, on purpose
    const parentOf = (e: Element) => e.parentElement ?? (((e.getRootNode() as ShadowRoot).host as Element | null) || null);
    const visiblePart = (e: Element) => {
      const r = { ...rectOf(e) };
      for (let a = parentOf(e); a && a !== haCard; a = parentOf(a)) {
        const o = getComputedStyle(a).overflowY;
        if (o !== 'auto' && o !== 'scroll') continue;
        const ar = a.getBoundingClientRect();
        r.top = Math.max(r.top, ar.top);
        r.bottom = Math.min(r.bottom, ar.bottom);
      }
      return r.bottom - r.top > 0.5 ? r : undefined;
    };
    const union = (els: Element[]) => {
      const rs = els.filter(shown).map(visiblePart).filter((r) => !!r) as ReturnType<typeof rectOf>[];
      if (!rs.length) return undefined;
      return {
        top: Math.min(...rs.map((r) => r.top)),
        bottom: Math.max(...rs.map((r) => r.bottom)),
        left: Math.min(...rs.map((r) => r.left)),
        right: Math.max(...rs.map((r) => r.right)),
      };
    };
    // The innermost elements: text and controls, what can be seen
    const leaves = (el: Element | null) =>
      el ? [el, ...el.querySelectorAll('*')].filter((e) => e.childElementCount === 0 || e.matches('button, ha-icon-button, select, ha-select')) : [];
    // An element's box, or for text in HTML the box of its ink: a line is higher than its letters
    const ctx = document.createElement('canvas').getContext('2d')!;
    const rectOf = (e: Element) => {
      const r = e.getBoundingClientRect();
      const text = e.childElementCount === 0 && !(e instanceof SVGElement) ? e.textContent!.trim() : '';
      if (!text) return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
      const st = getComputedStyle(e);
      ctx.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
      const m = ctx.measureText(text);
      const font = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
      // The box of inline text is its font's, without the rest of the line
      const halfLeading = st.display === 'inline' ? 0 : ((parseFloat(st.lineHeight) || font) - font) / 2;
      const top = r.top + halfLeading + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent;
      const bottom = r.bottom - halfLeading - m.fontBoundingBoxDescent + m.actualBoundingBoxDescent;
      return { top, bottom, left: r.left, right: r.right, width: r.width, height: bottom - top };
    };

    const cr = haCard.getBoundingClientRect();
    const cs = getComputedStyle(haCard);
    const inner = {
      top: cr.top + parseFloat(cs.borderTopWidth),
      bottom: cr.bottom - parseFloat(cs.borderBottomWidth),
      left: cr.left + parseFloat(cs.borderLeftWidth),
      right: cr.right - parseFloat(cs.borderRightWidth),
    };
    if (warning) return { error: warning.textContent?.trim() || 'warning', card: inner, blocks: {}, clipped: [], overflowBottom: 0, overflowRight: 0, plotHeight: 0 };

    // A drawn shape without its outline: Firefox's getBoundingClientRect adds room for it, up to 10px around a line
    const shapeBox = (shape: SVGGraphicsElement): Box => {
      const { x, y, width, height } = shape.getBBox();
      const { a, d, e, f } = shape.getScreenCTM()!;
      return { top: y * d + f, bottom: (y + height) * d + f, left: x * a + e, right: (x + width) * a + e };
    };
    // The plot area of a chart, from ApexCharts' own sizes: its groups also hold what is clipped out of it (the
    // whole period of a chart zoomed by its brush)
    const plotOf = (apex: any) => {
      const gl = apex?.w?.globals;
      const svg = gl?.dom?.Paper?.node as SVGSVGElement | undefined;
      if (!svg || !svg.isConnected) return undefined;
      const r = svg.getBoundingClientRect();
      if (gl.axisCharts === false) {
        const pie = svg.querySelector<SVGGraphicsElement>('.apexcharts-pie, .apexcharts-radialbar');
        return pie && shown(pie) ? shapeBox(pie) : undefined;
      }
      const top = r.top + gl.translateY;
      const left = r.left + gl.translateX;
      return { top, bottom: top + gl.gridHeight, left, right: left + gl.gridWidth };
    };
    const chartOf = (sel: string, apex: any) => {
      const host = root.querySelector(sel);
      const plot = plotOf(apex);
      if (!host || !plot) return undefined;
      // What is drawn, which may go past the plot area (the minimal layout moved it down). Not on a chart zoomed by
      // its brush: it draws the whole period, clipped to the plot, above and below it too
      const zoomed = sel === '#graph' && !!card._apexBrush;
      const drawn = zoomed ? [] : [...host.querySelectorAll<SVGGraphicsElement>('.apexcharts-series path, .apexcharts-series rect')];
      for (const { top, bottom } of drawn.filter(shown).map(shapeBox)) {
        plot.top = Math.min(plot.top, top);
        plot.bottom = Math.max(plot.bottom, bottom);
      }
      const labels = union([
        ...host.querySelectorAll('.apexcharts-xaxis-texts-g text, .apexcharts-yaxis-texts-g text'),
        ...host.querySelectorAll('.apexcharts-legend-series'),
      ]);
      if (!labels) return plot;
      return {
        top: Math.min(plot.top, labels.top),
        bottom: Math.max(plot.bottom, labels.bottom),
        left: Math.min(plot.left, labels.left),
        right: Math.max(plot.right, labels.right),
      };
    };
    const statesRoot = root.querySelector('#states-box #header__states, #header #header__states');
    const haHeader = haCard.shadowRoot?.querySelector('.card-header');
    const blocks: Record<string, ReturnType<typeof union>> = {
      haTitle: haHeader ? union([haHeader]) : undefined,
      title: union(leaves(root.querySelector('#header__title'))),
      states: union(leaves(statesRoot)),
      // The pieces only: the header place also holds the states
      rangeTop: union([...root.querySelectorAll('#range-top > .range-zone > *')]),
      rangeBottom: union([...root.querySelectorAll('#range-bottom > .range-zone > *')]),
      rangeTitle: union([...root.querySelectorAll('#range-title > .range-zone > *')]),
      rangeHeaderStart: union([...root.querySelectorAll('#range-header > .range-start > *')]),
      rangeHeaderCenter: union([...root.querySelectorAll('#range-header > .range-center > *')]),
      rangeHeaderEnd: union([...root.querySelectorAll('#range-header > .range-end > *')]),
      chart: chartOf('#graph', card._apexChart),
      brush: chartOf('#brush', card._apexBrush),
    };
    for (const k of Object.keys(blocks)) if (!blocks[k]) delete blocks[k];

    // Every part, to check they are in the card and not cut off
    const parts = [
      ...(haHeader ? [haHeader] : []),
      ...leaves(root.querySelector('.wrapper')).filter((e) => !e.closest('svg') || e.matches('text')),
    ].filter(shown);
    const clipped: string[] = [];
    for (const e of parts) {
      const r = rectOf(e);
      // Walk up, through shadow roots, to the card
      let a: Element | null = e.parentElement ?? ((e.getRootNode() as ShadowRoot).host as Element);
      while (a && a !== haCard) {
        const o = getComputedStyle(a);
        // Hidden, not scrolled: what a scrolling box doesn't show can be scrolled to
        if (o.overflowY === 'hidden' || o.overflowY === 'clip') {
          const ar = a.getBoundingClientRect();
          if (r.top < ar.top - 1 || r.bottom > ar.bottom + 1) {
            clipped.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} "${(e.textContent || '').trim().slice(0, 20)}" in ${a.tagName.toLowerCase()}${a.id ? '#' + a.id : ''}`);
            break;
          }
        }
        a = a.parentElement ?? ((a.getRootNode() as ShadowRoot).host as Element | null);
      }
    }
    const plots = [plotOf(card._apexChart), plotOf(card._apexBrush)].filter((p) => !!p) as Box[];
    const all = [union(parts), ...plots].filter((b) => !!b).reduce<Box | undefined>(
      (u, b) => (u ? { top: Math.min(u.top, b!.top), bottom: Math.max(u.bottom, b!.bottom), left: Math.min(u.left, b!.left), right: Math.max(u.right, b!.right) } : b!),
      undefined,
    );
    const mainPlot = plotOf(card._apexChart);
    return {
      card: inner,
      blocks,
      clipped,
      overflowBottom: all ? all.bottom - inner.bottom : 0,
      overflowRight: all ? all.right - inner.right : 0,
      plotHeight: mainPlot ? mainPlot.bottom - mainPlot.top : 0,
    } as any;
  });
}

const overlap = (a: Box, b: Box, tolerance = 1) =>
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > tolerance &&
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > tolerance;

/** The pairs of parts of the card that overlap */
export function overlaps(layout: CardLayout): string[] {
  const names = Object.keys(layout.blocks) as BlockName[];
  const out: string[] = [];
  for (let i = 0; i < names.length; i++)
    for (let j = i + 1; j < names.length; j++) {
      const [a, b] = [names[i], names[j]];
      // The brush overlaps the bottom of the chart's box, on purpose (its x axis labels are hidden there)
      if ([a, b].includes('chart') && [a, b].includes('brush')) continue;
      if (overlap(layout.blocks[a]!, layout.blocks[b]!)) out.push(`${a} and ${b}`);
    }
  return out;
}

/** The space above and under a part of the card: to the part before it, or to the edge of the card */
export function spaceAround(layout: CardLayout, name: BlockName): { above: number; below: number } | undefined {
  const me = layout.blocks[name];
  if (!me) return undefined;
  // Across the whole card: a range selector's buttons are on one side, what is above them may be on the other
  const others = Object.values(layout.blocks).filter((b) => b !== me) as Box[];
  const above = Math.max(layout.card.top, ...others.filter((b) => b.bottom <= me.top + 1).map((b) => b.bottom));
  const below = Math.min(layout.card.bottom, ...others.filter((b) => b.top >= me.bottom - 1).map((b) => b.top));
  return { above: me.top - above, below: below - me.bottom };
}
