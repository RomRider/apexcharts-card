import { test as base, expect, Page } from '@playwright/test';
import { mountCard, openHarness } from './harness';
import { CardLayout, measure, overlaps, RANGE_BLOCKS, spaceAround } from './measure';
import { ALL, Case, caseConfig, caseName, combine, CONTAINERS, meaningful, TITLES } from './combinations';

// One page per worker, the card loaded once: each test puts its own card in it
const test = base.extend<{ cardPage: Page }, { harness: Page }>({
  harness: [
    async ({ browser }, use) => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      await openHarness(page);
      await use(page);
      await page.close();
    },
    { scope: 'worker' },
  ],
  cardPage: async ({ harness }, use, testInfo) => {
    await use(harness);
    // A picture of the card that failed (none when it isn't on the page: its config was refused)
    if (testInfo.status !== testInfo.expectedStatus) {
      const shot = await harness.locator('#root').screenshot({ timeout: 2000 }).catch(() => undefined);
      if (shot) await testInfo.attach('card', { body: shot, contentType: 'image/png' });
    }
  },
});

// LAYOUT_FULL=1: every combination of the options of the core cases and the sweeps (about 16,000 cases)
const FULL = !!process.env.LAYOUT_FULL;
const { container, title, header, range, brush, layout, size, chart, series } = ALL;
const SWEEP_LAYOUTS = layout.filter((l) => l !== 'modern');
const SWEEP_SIZES = size.filter((s) => s !== 'default size');

const cases = new Map<string, Case>();
const add = (list: Case[]) => list.filter(meaningful).forEach((c) => cases.set(caseName(c), c));
if (FULL) add(combine({ container, title, header, range, brush, layout, size }));
else {
  // What interacts: where the card is, its title, its header, its range selector and its brush
  add(combine({ container, title, header, range, brush }));
  // The rest, with each of them
  add(combine({ layout: SWEEP_LAYOUTS, container, title, header, range }));
  add(combine({ size: SWEEP_SIZES, container, title, header }));
}
// Charts with a layout of their own: not with everything, the header and range positions that differ most
add(combine({ chart: chart.filter((c) => c !== 'line'), container, title, header: ['states top stacked', 'states bottom compact', 'states right table'], range: ['no range', 'range bottom'] }));
add(combine({ series: series.filter((s) => s !== 1), layout: ['modern', 'minimal'], container, title, header, range: ['no range', 'range bottom'] }));
// The charts without a time axis, without axes nor margins
const MINIMAL = ['donut', 'bar', 'radar', 'polarArea', 'funnel', 'treemap', 'heatmap', 'xy'];
add(combine({ chart: chart.filter((c) => MINIMAL.includes(c)), layout: ['minimal'], container, title, header: ['states top stacked'], range: ['no range', 'range bottom'] }));
// Several states between range_selector pieces
add(combine({ series: series.filter((s) => s !== 1), container, title, header, range: ['range split', 'range header sides', 'range three zones'] }));

/** What every card must be: drawn, inside its card, nothing cut off, nothing over something else */
function checkLayout(l: CardLayout) {
  expect.soft(l.error, 'the card shows an error').toBeUndefined();
  expect.soft(l.clipped, 'parts cut off').toEqual([]);
  expect.soft(l.overflowBottom, 'parts below the bottom of the card').toBeLessThanOrEqual(1);
  expect.soft(l.overflowRight, 'parts past the right edge of the card').toBeLessThanOrEqual(1);
  expect.soft(overlaps(l), 'parts over each other').toEqual([]);
  expect.soft(l.plotHeight, 'the chart has a height').toBeGreaterThan(10);
}

test.describe('each layout', () => {
  for (const [name, c] of cases)
    test(name, async ({ cardPage }) => {
      await mountCard(cardPage, caseConfig(c), CONTAINERS[c.container]);
      checkLayout(await measure(cardPage));
    });
});

// In a section, the chart fills the cell: the space around it is the same as outside a section
test.describe('the same space around the chart in and out of a section', () => {
  for (const c of combine({ title: Object.keys(TITLES), header, range, brush }).filter(meaningful)) {
    const name = caseName({ ...c, container: '' }).replace(/^ · /, '');
    test(name, async ({ cardPage }) => {
      const space = async (where: string) => {
        await mountCard(cardPage, caseConfig(c), CONTAINERS[where]);
        const l = await measure(cardPage);
        return {
          chart: spaceAround(l, 'chart'),
          brush: spaceAround(l, 'brush'),
          rangeTop: spaceAround(l, 'rangeTop'),
          rangeBottom: spaceAround(l, 'rangeBottom'),
        };
      };
      const outside = await space('masonry');
      const inside = await space('section 6 rows');
      for (const part of ['chart', 'brush', 'rangeTop', 'rangeBottom'] as const) {
        if (!outside[part]) continue;
        // Less than a pixel apart: Firefox puts text on whole pixels, the chart between them
        expect.soft(Math.abs(inside[part]!.above - outside[part]!.above), `space above the ${part}`).toBeLessThan(1);
        expect.soft(Math.abs(inside[part]!.below - outside[part]!.below), `space under the ${part}`).toBeLessThan(1);
      }
    });
  }
});

// A range selector under the chart: as much space above it as under it
test.describe('even space around a range selector at the bottom', () => {
  for (const c of combine({ container, title, header: ['states top stacked', 'states right table', 'no header'], range: ['range bottom'], brush })) {
    test(caseName(c), async ({ cardPage }) => {
      await mountCard(cardPage, caseConfig(c), CONTAINERS[c.container]);
      const s = spaceAround(await measure(cardPage), 'rangeBottom')!;
      expect(Math.abs(s.above - s.below), `${s.above.toFixed(1)}px above, ${s.below.toFixed(1)}px under`).toBeLessThanOrEqual(2);
    });
  }
});

// range_selector.layout `header` with states on a side: start above the states, end at the bottom of their column, by the
// bottom of the chart. Skipped when the states didn't fit beside the chart and went on top
test.describe('range pieces in the column of the states', () => {
  const sides = ['left', 'right'].flatMap((side) => ['stacked', 'table'].map((mode) => `states ${side} ${mode}`));
  for (const c of combine({ container, title: ['title', 'no title'], header: sides, range: ['range header sides'], series })) {
    test(caseName(c), async ({ cardPage }) => {
      await mountCard(cardPage, caseConfig(c), CONTAINERS[c.container]);
      const l = await measure(cardPage);
      const at = await cardPage.evaluate(() => {
        const root = (document.querySelector('apexcharts-card') as any).shadowRoot as ShadowRoot;
        if (!root.querySelector('.wrapper.states-left, .wrapper.states-right')) return undefined;
        const box = (sel: string) => root.querySelector(sel)!.getBoundingClientRect();
        // The first and last states (a table: its rows)
        const states = [...root.querySelectorAll('#header__states > :not(thead), #header__states > tbody > tr')].map((e) => {
          const r = e.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom };
        });
        return { start: box('#range-header > .range-start'), end: box('#range-header > .range-end'), first: states[0], last: states[states.length - 1] };
      });
      test.skip(!at, 'the states are on top');
      expect.soft(at!.start.bottom, 'the arrows above the states').toBeLessThanOrEqual(at!.first.top + 1);
      expect.soft(at!.last.bottom, 'the states above compare').toBeLessThanOrEqual(at!.end.top + 1);
      // By the bottom of the chart, or under the states when they are higher than the chart (outside a section, the row grows)
      const bottom = Math.max(l.blocks.chart!.bottom, at!.last.bottom + at!.end.height);
      expect.soft(Math.abs(at!.end.bottom - bottom), `compare at ${at!.end.bottom}, chart bottom at ${l.blocks.chart!.bottom}`).toBeLessThanOrEqual(12);
    });
  }
});

// The slices the header lists take at most half of a section's card, and scroll: the chart had no room left
test.describe('a long list of slices leaves room for the chart', () => {
  for (const where of ['section half width', 'section 4 rows'])
    for (const chart_type of ['polarArea', 'funnel'])
      for (const position of ['top', 'bottom'])
        test(`${where} · ${chart_type} · states ${position}`, async ({ cardPage }) => {
          const card = (count: number) => {
            const slots = Array.from({ length: count }, (_, i) => [`Device ${i + 1}`, 1000.5 + i * 100]);
            const series = [{ entity: 'sensor.temperature', unit: 'kWh', data_generator: `return ${JSON.stringify(slots)};` }];
            return { chart_type, header: { title: 'Devices', position }, series };
          };
          const scrolls = () =>
            cardPage.evaluate(() => {
              const root = document.querySelector('apexcharts-card')!.shadowRoot!;
              return [...root.querySelectorAll('#header, #states-box')].some((box) => box.scrollHeight > box.clientHeight);
            });
          await mountCard(cardPage, card(24), CONTAINERS[where]);
          const l = await measure(cardPage);
          checkLayout(l);
          expect.soft(l.plotHeight).toBeGreaterThan(where === 'section 4 rows' ? 40 : 100);
          expect.soft(await scrolls(), 'the list scrolls').toBe(true);
          await mountCard(cardPage, card(3), CONTAINERS[where]);
          checkLayout(await measure(cardPage));
          expect.soft(await scrolls(), 'a short list scrolls').toBe(false);
        });
});

// States under the chart: at the same distance from it in every mode, for each header size
test.describe('the same space above the states at the bottom in every mode', () => {
  for (const c of combine({ container, size: ALL.size, title: ['title'] })) {
    test(caseName({ ...c, header: 'states bottom' }), async ({ cardPage }) => {
      const above: Record<string, number> = {};
      for (const mode of ['stacked', 'compact', 'table']) {
        await mountCard(cardPage, caseConfig({ ...c, header: `states bottom ${mode}` }), CONTAINERS[c.container]);
        const l = await measure(cardPage);
        above[mode] = l.blocks.states!.top - l.blocks.chart!.bottom;
      }
      const spread = Math.max(...Object.values(above)) - Math.min(...Object.values(above));
      expect(spread, JSON.stringify(above)).toBeLessThanOrEqual(3);
    });
  }
});

// A range bar: a range selector without series, in one row (two with a title)
test.describe('range bar', () => {
  for (const where of Object.keys(CONTAINERS))
    for (const t of Object.keys(TITLES))
      for (const background of [true, false]) {
        const rows = TITLES[t].title ? 2 : 1;
        const name = `${where} · ${t} · ${background ? 'background' : 'no background'}`;
        test(name, async ({ cardPage }) => {
          const container = CONTAINERS[where];
          const config = {
            header: { ...TITLES[t] },
            show: { background },
            sync: { group: 'bar' },
            range_selector: { presets: ['today', 'this_week', 'this_month'] },
          };
          await mountCard(cardPage, config, container.kind === 'section' && container.rows !== 'auto' ? { ...container, rows } : container);
          const l = await measure(cardPage);
          expect.soft(l.error).toBeUndefined();
          expect.soft(l.clipped, 'parts cut off').toEqual([]);
          expect.soft(l.overflowBottom, 'parts below the bottom of the card').toBeLessThanOrEqual(1);
          expect.soft(overlaps(l), 'parts over each other').toEqual([]);
          expect.soft(RANGE_BLOCKS.some((b) => l.blocks[b]), 'the range selector is shown').toBe(true);
        });
      }
});
