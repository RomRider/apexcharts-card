import { expect, Page, test } from '@playwright/test';
import { mountCard, openHarness } from './harness';

// What the card does once it is drawn: it follows the states, its range selector, its actions, and survives failed loads.
// The harness stops the clock at 2026-06-15 12:00 UTC; timers run as usual.

const HOUR = 3600 * 1000;
const NOW = Date.parse('2026-06-15T12:00:00Z');
const MASONRY = { kind: 'masonry', width: 500 } as const;
// Quick updates, and no browser cache: each load asks Home Assistant for its whole window
const FAST = { graph_span: '24h', update_delay: '50ms', cache: false };
const SENSOR = { entity: 'sensor.temperature' };
const NAVIGATION = { range_selector: { presets: ['last_24h'], navigation: true } };

/** Home Assistant's history: a value every hour. `down`: the entities whose requests fail. Lists the requests. */
async function fakeHistory(page: Page) {
  await page.evaluate((HOUR) => {
    const w = window as any;
    w.requests = [];
    w.down = [];
    w.testHass.callApi = async (_method: string, url: string) => {
      const entity = url.match(/filter_entity_id=([^&]+)/)![1];
      w.requests.push(entity);
      if (w.down.includes(entity)) throw new Error('connection lost');
      const start = new Date(decodeURIComponent(url.match(/period\/([^?]+)/)![1])).getTime();
      const end = new Date(decodeURIComponent(url.match(/end_time=([^&]+)/)![1])).getTime();
      const rows = [];
      for (let t = start; t <= end; t += HOUR) {
        const at = new Date(t).toISOString();
        rows.push({ entity_id: entity, state: String((t / HOUR) % 24), attributes: {}, last_changed: at, last_updated: at });
      }
      return [rows];
    };
  }, HOUR);
}

/** An entity changes state, as Home Assistant tells its cards */
const setState = (page: Page, value: string, entity = 'sensor.temperature') =>
  page.evaluate(
    ([entity, value]) => {
      const w = window as any;
      const state = { ...w.testHass.states[entity], state: value };
      w.testHass = { ...w.testHass, states: { ...w.testHass.states, [entity]: state } };
      document.querySelector<any>('apexcharts-card')!.hass = w.testHass;
    },
    [entity, value],
  );

const setDown = (page: Page, ...entities: string[]) => page.evaluate((entities) => ((window as any).down = entities), entities);
const requests = (page: Page): Promise<number> => page.evaluate(() => (window as any).requests.length);
/** Time for updates that must not come */
const quiet = (page: Page) => page.waitForTimeout(400);

/** The time window the chart draws, in hours from now */
const shownWindow = (page: Page) =>
  page.evaluate(
    ([NOW, HOUR]) => {
      const { minX, maxX } = (document.querySelector('apexcharts-card') as any)._apexChart.getState();
      return [(minX - NOW) / HOUR, (maxX - NOW) / HOUR].map((hours) => Math.round(hours * 10) / 10);
    },
    [NOW, HOUR],
  );

const lines = (page: Page) => page.locator('#graph .apexcharts-line-series path.apexcharts-line');
/** How many series have a line drawn */
const drawnLines = (page: Page) => lines(page).evaluateAll((paths) => paths.filter((p) => /[LC]/.test(p.getAttribute('d') ?? '')).length);

const drawnBars = (page: Page) => page.locator('.apexcharts-bar-area').count();

async function open(page: Page, config: Record<string, unknown>) {
  await openHarness(page);
  await fakeHistory(page);
  await mountCard(page, { ...FAST, ...config }, MASONRY);
}

test.describe('updates', () => {
  test('a new state loads the data again', async ({ page }) => {
    await open(page, { series: [SENSOR] });
    const before = await requests(page);
    await setState(page, '22');
    await expect.poll(() => requests(page)).toBe(before + 1);
    // Another entity changes nothing
    await setState(page, '60', 'sensor.humidity');
    await quiet(page);
    expect(await requests(page)).toBe(before + 1);
  });

  test('with update_interval, the data follows the interval, not the states', async ({ page }) => {
    await open(page, { update_interval: '300ms', series: [SENSOR] });
    const before = await requests(page);
    await expect.poll(() => requests(page)).toBeGreaterThan(before + 1);
  });

  test('a card that leaves the page keeps neither its timer nor its chart', async ({ page }) => {
    await open(page, { update_interval: '300ms', series: [SENSOR] });
    // Nothing shows them once the card is gone: they would keep it in memory
    const left = await page.evaluate(() => {
      const card = document.querySelector('apexcharts-card') as any;
      const kept = () => [card._intervalTimeout, card._apexChart].map((item) => item !== undefined);
      const before = kept();
      card.remove();
      return { before, after: kept() };
    });
    expect(left).toEqual({ before: [true, true], after: [false, false] });
  });

  test('a card moved in the page is drawn again', async ({ page }) => {
    await open(page, { series: [SENSOR] });
    await page.evaluate(() => {
      const card = document.querySelector('apexcharts-card')!;
      const cell = card.parentElement!;
      card.remove();
      cell.append(card);
    });
    await expect.poll(() => drawnLines(page)).toBe(1);
    await expect(page.locator('#graph svg.apexcharts-svg')).toHaveCount(1);
  });

  test('an entity that was missing is drawn once it is there', async ({ page }) => {
    await openHarness(page);
    await fakeHistory(page);
    await page.evaluate(() => {
      const w = window as any;
      w.temperature = w.testHass.states['sensor.temperature'];
      delete w.testHass.states['sensor.temperature'];
    });
    await mountCard(page, { ...FAST, series: [SENSOR] }, MASONRY);
    await expect(page.locator('#graph svg.apexcharts-svg')).toHaveCount(0);
    await page.evaluate(() => ((window as any).testHass.states['sensor.temperature'] = (window as any).temperature));
    await setState(page, '20');
    await expect.poll(() => drawnLines(page)).toBe(1);
  });
});

test.describe('failed loads', () => {
  test('a series that fails leaves the others drawn, and is drawn once it works', async ({ page }) => {
    await openHarness(page);
    await fakeHistory(page);
    await setDown(page, 'sensor.humidity');
    await mountCard(page, { ...FAST, series: [SENSOR, { entity: 'sensor.humidity' }] }, MASONRY);
    expect(await drawnLines(page)).toBe(1);
    await setDown(page);
    await setState(page, '60', 'sensor.humidity');
    await expect.poll(() => drawnLines(page)).toBe(2);
  });

  test('a past period that failed to load is loaded on the next state, then left alone', async ({ page }) => {
    await open(page, { ...NAVIGATION, series: [SENSOR] });
    await setDown(page, 'sensor.temperature');
    await page.getByRole('button', { name: 'Previous' }).click();
    await expect.poll(() => shownWindow(page)).toEqual([-48, -24]);
    await setDown(page);
    const before = await requests(page);
    await setState(page, '22');
    await expect.poll(() => requests(page)).toBe(before + 1);
    await expect.poll(() => drawnLines(page)).toBe(1);
    await setState(page, '23');
    await quiet(page);
    expect(await requests(page)).toBe(before + 1);
  });
});

test.describe('the window shown', () => {
  test('the arrows of the range selector move it', async ({ page }) => {
    await open(page, { ...NAVIGATION, series: [SENSOR] });
    expect(await shownWindow(page)).toEqual([-24, 0]);
    await page.getByRole('button', { name: 'Previous' }).click();
    await expect.poll(() => shownWindow(page)).toEqual([-48, -24]);
    await page.getByRole('button', { name: 'Next' }).click();
    await expect.poll(() => shownWindow(page)).toEqual([-24, 0]);
  });

  test("the arrows don't wait for update_delay after a new state, which is still loaded afterwards", async ({ page }) => {
    await open(page, { ...NAVIGATION, update_delay: '2s', series: [SENSOR] });
    const before = await requests(page);
    await setState(page, '22');
    await page.getByRole('button', { name: 'Previous' }).click();
    await expect.poll(() => shownWindow(page), { timeout: 1000 }).toEqual([-48, -24]);
    await page.waitForTimeout(2500);
    // A past window has nothing new to load
    expect(await requests(page)).toBe(before + 1);
    await page.getByRole('button', { name: 'Next' }).click();
    await expect.poll(() => requests(page)).toBe(before + 2);
    await setState(page, '23');
    await page.getByRole('button', { name: 'Previous' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect.poll(() => shownWindow(page), { timeout: 1000 }).toEqual([-24, 0]);
    // Back at now, the new state is loaded once Home Assistant has written it
    const back = await requests(page);
    await expect.poll(() => requests(page)).toBe(back + 1);
  });

  test('a zoom stays after an update', async ({ page }) => {
    await open(page, { series: [SENSOR] });
    const plot = (await page.locator('#graph .apexcharts-grid').boundingBox())!;
    const y = plot.y + plot.height / 2;
    await page.mouse.move(plot.x + plot.width * 0.25, y);
    await page.mouse.down();
    await page.mouse.move(plot.x + plot.width * 0.5, y, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await shownWindow(page))[1]).toBeLessThan(-6);
    const zoomed = await shownWindow(page);
    const before = await requests(page);
    await setState(page, '22');
    await expect.poll(() => requests(page)).toBe(before + 1);
    await quiet(page);
    expect(await shownWindow(page)).toEqual(zoomed);
  });

  test("the brush's selection stays after an update", async ({ page }) => {
    await open(page, {
      experimental: { brush: true },
      brush: { selection_span: '6h' },
      series: [{ ...SENSOR, show: { in_brush: true } }],
    });
    await expect.poll(() => shownWindow(page)).toEqual([-6, 0]);
    const before = await requests(page);
    await setState(page, '22');
    await expect.poll(() => requests(page)).toBe(before + 1);
    await quiet(page);
    expect(await shownWindow(page)).toEqual([-6, 0]);
  });
});

test.describe('a sync group whose charts keep their own arrows', () => {
  const presets = ['this_week', 'this_month'];
  const bar = { range_selector: { presets, compare: true } };
  const chart = (entity: string) => ({ ...FAST, range_selector: { presets, navigation: true }, series: [{ entity, type: 'column' }] });

  /** Adds cards to the group. A card that keeps applying the group's range is stopped, else the page freezes. */
  const add = (page: Page, ...configs: Record<string, unknown>[]) =>
    page.evaluate((configs) => {
      const w = window as any;
      w.cards ??= [];
      configs.forEach((config) => {
        const card = document.createElement('apexcharts-card') as any;
        card.setConfig({ type: 'custom:apexcharts-card', sync: { group: 'test' }, ...config });
        const show = card._showRange;
        card.shown = 0;
        card._showRange = (...args: unknown[]) => ++card.shown < 20 && show.apply(card, args);
        card.hass = w.testHass;
        document.body.append(card);
        w.cards.push(card);
      });
    }, configs);
  /** How many series each card has, the compared copies included */
  const series = (page: Page) => page.evaluate(() => (window as any).cards.map((card: any) => card._config.series.length));
  const pick = (page: Page, compare: string[]) => page.evaluate((compare) => (window as any).cards[0]._pickCompare(compare), compare);

  test('they show the comparison picked on another card, once, then stop showing it', async ({ page }) => {
    await openHarness(page);
    await fakeHistory(page);
    await add(page, bar, chart('sensor.temperature'), chart('sensor.humidity'));
    await expect.poll(() => drawnBars(page)).toBeGreaterThan(0);
    await pick(page, ['-1span']);
    await expect.poll(() => series(page)).toEqual([0, 2, 2]);
    await quiet(page);
    expect(await page.evaluate(() => (window as any).cards.map((card: any) => card.shown))).toEqual([0, 1, 1]);
    // Their own arrows and presets keep it
    await page.evaluate(() => (window as any).cards[1]._pickRange('this_month'));
    await expect.poll(() => page.evaluate(() => (window as any).cards.map((card: any) => card._rangePreset))).toEqual(Array(3).fill('this_month'));
    expect(await series(page)).toEqual([0, 2, 2]);
    await pick(page, []);
    await expect.poll(() => series(page)).toEqual([0, 1, 1]);
  });

  test('one that comes later shows it too', async ({ page }) => {
    await openHarness(page);
    await fakeHistory(page);
    await add(page, bar, chart('sensor.temperature'));
    await pick(page, ['-1span']);
    await add(page, chart('sensor.humidity'));
    await expect.poll(() => series(page)).toEqual([0, 2, 2]);
    await quiet(page);
    expect(await page.evaluate(() => (window as any).cards[2].shown)).toBe(1);
  });
});

test.describe('actions of the header', () => {
  const header = { show: true, show_states: true };
  /** The gestures whose action the card asks Home Assistant for */
  const listen = (page: Page) =>
    page.evaluate(() => {
      const w = window as any;
      w.actions = [];
      document.addEventListener('hass-action', (ev: any) => w.actions.push(`${ev.detail.action} ${ev.detail.config.entity}`));
    });
  const actions = (page: Page): Promise<string[]> => page.evaluate(() => (window as any).actions);

  test('a tap on a state hides its series, and shows it again', async ({ page }) => {
    await open(page, { header, series: [SENSOR, { entity: 'sensor.humidity' }] });
    const states = page.locator('#states__state');
    await states.first().click();
    await expect(states.first()).toHaveClass(/hidden/);
    await expect.poll(() => drawnLines(page)).toBe(1);
    await states.first().click();
    await expect(states.first()).not.toHaveClass(/hidden/);
    await expect.poll(() => drawnLines(page)).toBe(2);
  });

  test("a tap does the series' own action, for its entity", async ({ page }) => {
    await open(page, { header, series: [{ ...SENSOR, header_actions: { tap_action: { action: 'more-info' } } }] });
    await listen(page);
    await page.locator('#states__state').click();
    await expect.poll(() => actions(page)).toEqual(['tap sensor.temperature']);
  });

  test('a hold does its own action only', async ({ page }) => {
    const hold_action = { action: 'navigate', navigation_path: '/energy' };
    await open(page, { header, series: [{ ...SENSOR, header_actions: { hold_action } }] });
    await listen(page);
    await page.locator('#states__state').click({ delay: 700 });
    await expect.poll(() => actions(page)).toEqual(['hold sensor.temperature']);
  });

  test('disable_actions turns them off', async ({ page }) => {
    const header_actions = { tap_action: { action: 'more-info' } };
    await open(page, { header: { ...header, disable_actions: true }, series: [{ ...SENSOR, header_actions }] });
    await listen(page);
    const { x, y, width, height } = (await page.locator('#states__state').boundingBox())!;
    await page.mouse.click(x + width / 2, y + height / 2);
    await quiet(page);
    expect(await actions(page)).toEqual([]);
  });
});

test.describe('what is drawn', () => {
  const points = (values: number[]) => `return ${JSON.stringify(values)}.map((v, i) => [start.getTime() + (i + 1) * 4 * ${HOUR}, v]);`;

  test('a pie has a slice for each series', async ({ page }) => {
    await open(page, { chart_type: 'pie', series: [SENSOR, { entity: 'sensor.humidity' }] });
    await expect(page.locator('#graph .apexcharts-pie-area')).toHaveCount(2);
  });

  test('each line has markers of its own color, also after a column', async ({ page }) => {
    const serie = (type: string, color: string, v: number[]) => ({ ...SENSOR, type, color, color_threshold: [{ value: -100 }], data_generator: points(v) });
    await open(page, {
      apex_config: { markers: { size: 4 } },
      series: [serie('column', '#ff0000', [1, 2]), serie('line', '#00ff00', [3, 4]), serie('line', '#0000ff', [5, 6])],
    });
    const fills = await page.locator('#graph .apexcharts-line-series .apexcharts-marker').evaluateAll((all) => all.map((m) => m.getAttribute('fill')));
    expect([...new Set(fills)]).toEqual(['#00ff00', '#0000ff']);
  });

  test('an empty chart says whether its data is loading or there is none', async ({ page }) => {
    const text = page.locator('#graph .apexcharts-text-nodata');
    const brushText = page.locator('#brush .apexcharts-text-nodata');
    const serie = { ...SENSOR, show: { in_brush: true }, data_generator: 'await window.loading; if (window.points === undefined) throw new Error("down"); return window.points;' };
    await openHarness(page);
    await fakeHistory(page);
    await page.evaluate(() => {
      const w = window as any;
      w.points = [];
      w.loading = new Promise((resolve) => (w.load = resolve));
    });
    const mounted = mountCard(page, { ...FAST, experimental: { brush: true }, brush: {}, series: [serie] }, MASONRY);
    await expect(text).toHaveText('Loading...');
    await page.evaluate(() => (window as any).load());
    await mounted;
    await expect(text).toHaveText('No data');
    await expect(brushText).toHaveText('No data');
    // Failed: whether there is data isn't known
    await page.evaluate(() => ((window as any).points = undefined));
    await setState(page, '21');
    await expect(text).toHaveText('Loading...');
    await page.evaluate((NOW) => ((window as any).points = [[NOW - 7200000, 1], [NOW - 3600000, 2]]), NOW);
    await setState(page, '22');
    await expect.poll(() => drawnLines(page)).toBe(1);
    await expect(text).toHaveCount(0);
  });

  test("apex_config's own text for an empty chart stays", async ({ page }) => {
    await open(page, { apex_config: { noData: { text: 'Nothing here' } }, series: [{ ...SENSOR, data_generator: 'return [];' }] });
    await expect(page.locator('#graph .apexcharts-text-nodata')).toHaveText('Nothing here');
  });

  test('a line stays visible while the entity of its color_threshold is missing', async ({ page }) => {
    await open(page, { series: [{ ...SENSOR, color_threshold: [{ value: 'sensor.missing', color: 'red' }] }] });
    const stops = await lines(page).evaluate((path) => {
      const id = path.getAttribute('stroke')!.match(/#([^)"']+)/)?.[1];
      // A plain color, without a gradient, is visible too
      return id ? (path.getRootNode() as ShadowRoot).getElementById(id)!.querySelectorAll('stop').length : 1;
    });
    expect(stops).toBeGreaterThan(0);
  });

  test('in a stacked chart, the previous period is beside the current one, at the same scale', async ({ page }) => {
    const bars = async (compare: boolean) => {
      await mountCard(
        page,
        { ...FAST, stacked: true, series: [[10, 20], [5, 8]].map((v) => ({ ...SENSOR, type: 'column', compare, data_generator: points(v) })) },
        MASONRY,
      );
      return page.locator('#graph .apexcharts-bar-area[j="1"]').evaluateAll((all) =>
        all.map((bar) => {
          const { x, height } = (bar as SVGGraphicsElement).getBBox();
          return { x: Math.round(x), height: Math.round(height) };
        }),
      );
    };
    await openHarness(page);
    const alone = await bars(false);
    const compared = await bars(true);
    expect(compared.map((bar) => bar.height)).toEqual([...alone, ...alone].map((bar) => bar.height));
    expect(compared[2].x).toBeGreaterThan(compared[0].x);
  });
});

test.describe('arrows of the range selector', () => {
  const LAYOUTS = {
    start: { top: { start: ['navigation'], end: ['presets'] } },
    center: { top: { center: ['navigation', 'presets'] } },
    end: { top: { end: ['presets', 'navigation'] } },
    'with the states': { header: { end: ['navigation'] }, bottom: { center: ['presets'] } },
  };
  const controls = (page: Page) =>
    page.locator('.range-arrow, .range-preset').evaluateAll((all) =>
      all.map((button) => {
        const { left, top } = button.getBoundingClientRect();
        return [Math.round(left), Math.round(top)];
      }),
    );

  for (const [name, layout] of Object.entries(LAYOUTS)) {
    for (const preset of ['today', 'this_week', 'this_month', 'last_24h']) {
      test(`${name}: they stay in place from period to period (${preset})`, async ({ page }) => {
        const presets = ['today', 'this_week', 'this_month', 'last_24h'];
        await open(page, { header: { show: true, show_states: true }, range_selector: { presets, default: preset, navigation: true, layout }, series: [SENSOR] });
        const label = page.locator('.range-label');
        const move = async (arrow: 'first' | 'last') => {
          const text = await label.textContent();
          await page.locator('.range-arrow')[arrow]().click();
          await expect(label).not.toHaveText(text!);
          return (await label.textContent())!;
        };
        let before = await controls(page);
        // The weeks: room for another year only once there, then no more moves, also on the way back
        let grown = false;
        for (let i = 0; i < 30; i++) {
          const text = await move('first');
          if (preset === 'this_week' && !grown && /20\d\d/.test(text)) {
            grown = true;
            expect(await controls(page), text).not.toEqual(before);
            before = await controls(page);
          }
          expect(await controls(page), text).toEqual(before);
        }
        expect(grown).toBe(preset === 'this_week');
        for (let i = 0; i < 8; i++) {
          const text = await move('last');
          expect(await controls(page), text).toEqual(before);
        }
      });
    }
  }

  for (const [name, layout] of Object.entries({ start: LAYOUTS.start, center: LAYOUTS.center, end: LAYOUTS.end })) {
    test(`${name}: dates too long for the line go on two, beside the presets`, async ({ page }) => {
      const range_selector = { presets: ['today', 'this_week', 'this_month', 'last_24h'], default: 'last_24h', navigation: true, layout };
      await open(page, { range_selector, series: [SENSOR] });
      const before = await controls(page);
      // The arrows and the presets are centered on the same line
      const middles = await page.locator('.range-arrow, .range-preset').evaluateAll((all) =>
        all.map((button) => button.getBoundingClientRect()).map(({ top, height }) => top + height / 2),
      );
      expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(2);
      const label = page.locator('.range-label');
      for (let i = 0; i < 3; i++) {
        const text = await label.textContent();
        await page.locator('.range-arrow').first().click();
        await expect(label).not.toHaveText(text!);
        expect(await page.locator('.range-arrow').first().evaluate((arrow) => arrow.getBoundingClientRect().width)).toBe(32);
        expect(await label.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight)).toBe(true);
        expect(await controls(page)).toEqual(before);
      }
    });
  }

  test('on a phone, the presets go on another line rather than cut the text', async ({ page }) => {
    await openHarness(page);
    await fakeHistory(page);
    const range_selector = { presets: ['today', 'this_week', 'last_24h', 'last_7d'], default: 'last_24h', navigation: true };
    await mountCard(page, { ...FAST, range_selector, series: [SENSOR] }, { kind: 'masonry', width: 340 });
    const before = await controls(page);
    await page.locator('.range-arrow').first().click();
    const label = page.locator('.range-label');
    await expect(label).toContainText('–');
    expect(await label.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    expect(await controls(page)).toEqual(before);
  });

  for (const place of ['title', 'header', 'top', 'bottom']) {
    test(`on a card too narrow for the widest text, they stay in the card (${place})`, async ({ page }) => {
      await openHarness(page);
      await fakeHistory(page);
      const range_selector = { presets: ['last_24h'], navigation: true, layout: { [place]: { start: ['navigation'] } } };
      await mountCard(page, { ...FAST, header: { show: true, show_states: true, title: 'Title' }, range_selector, series: [SENSOR] }, { kind: 'masonry', width: 200 });
      const right = await page.locator('.range-arrow').last().evaluate((arrow) => arrow.getBoundingClientRect().right);
      const card = await page.locator('ha-card').evaluate((card) => card.getBoundingClientRect().right);
      expect(right).toBeLessThanOrEqual(card);
    });
  }
});

// In a section, the chart takes the height the states leave. They take more once their values and stats are loaded: a line
// for the stats, another for a state that doesn't fit beside the others, or they move from the side to the top.
test.describe('the chart is drawn once, at the height its states leave', () => {
  const serie = (entity: string, name: string) => ({
    entity,
    name,
    data_generator: 'return Array.from({ length: 24 }, (_, i) => [start.getTime() + i * 3600000, 1000 + i * 10.5])',
    show: { header_stats: ['min', 'avg', 'max'] },
  });
  const series = [serie('sensor.temperature', 'Temperature'), serie('sensor.humidity', 'Humidity')];
  for (const [name, width, header] of [
    ['stats under the states', 480, {}],
    ['states at the bottom, on a line more', 480, { position: 'bottom', mode: 'compact' }],
    ['states on a side, moved to the top', 480, { position: 'right', mode: 'compact' }],
    ['states on a side, moved to the top with stats under them', 360, { position: 'right' }],
  ] as const)
    test(name, async ({ page }) => {
      await openHarness(page);
      const config = { ...FAST, header: { show: true, title: 'States', ...header }, series };
      await mountCard(page, config, { kind: 'section', rows: 6, columns: 12, width });
      const heights = await page.evaluate(async () => {
        const old = document.querySelector<any>('apexcharts-card')!;
        const card = document.createElement('apexcharts-card') as any;
        card.setConfig(old._givenConfig);
        card.hass = (window as any).testHass;
        card.layout = 'grid';
        const cell = old.parentElement!;
        old.remove();
        cell.append(card);
        const height = (selector: string) => Math.round(card.shadowRoot.querySelector(selector)?.getBoundingClientRect().height ?? 0);
        // Each height seen once the data is drawn. ApexCharts resizes a chart 150ms after its box
        const seen = new Set<string>();
        while (!card._drawn) await new Promise((resolve) => requestAnimationFrame(resolve));
        for (const start = performance.now(); performance.now() - start < 600; ) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          seen.add(`${height('#graph svg.apexcharts-svg')} of ${height('#graph-box')}`);
        }
        return [...seen];
      });
      const room = heights[0].split(' of ')[1];
      expect(heights).toEqual([`${room} of ${room}`]);
    });
});
