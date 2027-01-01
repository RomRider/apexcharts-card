import { expect, Page, test } from '@playwright/test';
import { mountCard, openHarness } from './harness';

// What the card does once it is drawn: it follows the states, its range selector, its actions, and survives failed loads.
// The harness stops the clock at 2026-06-15 12:00 UTC; timers run as usual.

const HOUR = 3600 * 1000;
const NOW = Date.parse('2026-06-15T12:00:00Z');
const MASONRY = { kind: 'masonry', width: 500 } as const;
// No browser cache, where the other tests would leave their data
const FAST = { graph_span: '24h', cache: false };
const SENSOR = { entity: 'sensor.temperature' };
const NAVIGATION = { range_selector: { presets: ['last_24h'], navigation: true } };

/**
 * Home Assistant's history: a value every hour. `down`: the entities whose requests fail. `loads`: the entities whose
 * data a card loaded, in order, from the history or from the live feed it already follows.
 */
async function fakeHistory(page: Page) {
  await page.evaluate((HOUR) => {
    const w = window as any;
    w.loads = [];
    w.down = [];
    const card = document.createElement('apexcharts-card') as any;
    card.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.temperature' }] });
    const series = card._graphs[0].constructor.prototype;
    const load = series._updateHistory;
    series._updateHistory = function (...args: unknown[]) {
      w.loads.push(this._entityID);
      return load.apply(this, args);
    };
    // Quick updates: a card leaves 1.5 seconds between two. `steady`: as it does
    const { setTimeout } = window;
    w.setTimeout = (run: () => void, time?: number) => setTimeout(run, time === 1500 && !w.steady ? 50 : time);
    w.testHass.callApi = async (_method: string, url: string) => {
      const entity = url.match(/filter_entity_id=([^&]+)/)![1];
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

/** Entities change state, as Home Assistant tells its cards, then the live feed of their history */
const setStates = (page: Page, value: string, ...entities: string[]) =>
  page.evaluate(
    ({ value, entities }) => {
      const w = window as any;
      const changed = entities.map((entity) => [entity, { ...w.testHass.states[entity], state: value }]);
      w.testHass = { ...w.testHass, states: { ...w.testHass.states, ...Object.fromEntries(changed) } };
      document.querySelectorAll<any>('apexcharts-card').forEach((card) => (card.hass = w.testHass));
      setTimeout(() =>
        w.testHass.connection.feeds.forEach(({ entity, send }: any) => {
          if (entities.includes(entity)) send({ states: { [entity]: [{ s: value, a: {}, lu: Date.now() / 1000 }] } });
        }),
      );
    },
    { value, entities },
  );
const setState = (page: Page, value: string, entity = 'sensor.temperature') => setStates(page, value, entity);

const setDown = (page: Page, ...entities: string[]) => page.evaluate((entities) => ((window as any).down = entities), entities);
const loads = (page: Page): Promise<number> => page.evaluate(() => (window as any).loads.length);
/** Time for updates that must not come */
const quiet = (page: Page) => page.waitForTimeout(400);

/** The time window the chart draws, in hours from now */
const shownWindow = (page: Page) =>
  page.evaluate(
    ([NOW, HOUR]) => {
      // None while a new one is built
      const { minX, maxX } = (document.querySelector('apexcharts-card') as any)._apexChart?.getState() ?? {};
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
  // #1354: Home Assistant saves the states every 5 seconds, its history doesn't have the last one before
  test('a new state is drawn right after it changed, though it is not saved yet', async ({ page }) => {
    await open(page, { series: [SENSOR], header: { show: true, show_states: true } });
    await setState(page, '99');
    const last = () =>
      page.evaluate(() => (document.querySelector('apexcharts-card') as any)._apexChart.w.config.series[0].data.at(-1)[1]);
    await expect.poll(last).toBe(99);
    await expect(page.locator('#states__state')).toContainText('99');
  });

  test('a new state updates the chart', async ({ page }) => {
    await open(page, { series: [SENSOR] });
    const before = await loads(page);
    await setState(page, '22');
    await expect.poll(() => loads(page)).toBe(before + 1);
    // Another entity changes nothing
    await setState(page, '60', 'sensor.humidity');
    await quiet(page);
    expect(await loads(page)).toBe(before + 1);
  });

  // Hidden for a single series by default
  const LEGEND = { layout: 'classic', apex_config: { legend: { showForSingleSeries: true } } };
  const legend = (page: Page) => page.locator('#graph .apexcharts-legend');

  const COLUMN = { ...SENSOR, type: 'column' };
  for (const [name, series] of Object.entries({
    line: SENSOR,
    column: COLUMN,
    'column with a color_threshold': { ...COLUMN, color_threshold: [{ value: 0, color: 'red' }] },
    'line with the value before now in the legend': { ...SENSOR, show: { legend_value: 'before_now' } },
  })) {
    test(`an update draws the chart once: ${name}`, async ({ page }) => {
      await open(page, { ...LEGEND, series: [series] });
      const before = { legend: await legend(page).textContent(), loads: await loads(page) };
      await page.evaluate(() => {
        const w = window as any;
        const chart = document.querySelector<any>('apexcharts-card')!._apexChart;
        const mount = chart.mount;
        w.draws = 0;
        chart.mount = function (...args: unknown[]) {
          w.draws++;
          return mount.apply(this, args);
        };
      });
      await setState(page, '22');
      await expect.poll(() => loads(page)).toBe(before.loads + 1);
      await quiet(page);
      expect(await page.evaluate(() => (window as any).draws)).toBe(1);
      expect(await legend(page).textContent()).not.toBe(before.legend);
    });
  }

  // #828: ApexCharts skips an update with the same data, and would keep the legend as it was
  test('the legend follows the state when the data is the same', async ({ page }) => {
    await open(page, { ...LEGEND, series: [{ ...SENSOR, show: { legend_value: 'raw' } }] });
    await expect(legend(page)).toContainText('21.4');
    // The data is the same as the last update's from the second one on
    for (const state of ['22', '23', '24']) {
      await setState(page, state);
      await expect(legend(page)).toContainText(state);
    }
  });

  test('statistics are loaded again when Home Assistant has new ones, not with the states', async ({ page }) => {
    await openHarness(page);
    await page.evaluate(
      ([NOW, HOUR]) => {
        const w = window as any;
        w.asked = 0;
        // The last hour has none yet
        w.known = NOW - HOUR;
        w.testHass.callWS = async (msg: any) => {
          if (msg.type !== 'recorder/statistics_during_period') return [];
          w.asked++;
          const rows = [];
          for (let start = Math.ceil(Date.parse(msg.start_time) / HOUR) * HOUR; start < w.known; start += HOUR)
            rows.push({ start, end: start + HOUR, mean: (start / HOUR) % 24, min: 0, max: 24, sum: null, state: null, change: null });
          return { [msg.statistic_ids[0]]: rows };
        };
      },
      [NOW, HOUR],
    );
    await mountCard(page, { ...FAST, series: [{ ...SENSOR, type: 'column', statistics: { type: 'mean', period: 'hour' } }] }, MASONRY);
    const asked = () => page.evaluate(() => (window as any).asked);
    const fire = (event: string) => page.evaluate((event) => (window as any).testHass.connection.events[event](), event);
    const lastValue = () =>
      page.evaluate(() => (document.querySelector('apexcharts-card') as any)._apexChart.w.config.series[0].data.at(-1)[1]);
    const before = await asked();
    expect(await lastValue()).not.toBe(11);
    await setState(page, '22');
    await quiet(page);
    expect(await asked()).toBe(before);
    await page.evaluate((NOW) => ((window as any).known = NOW), NOW);
    await fire('recorder_hourly_statistics_generated');
    await expect.poll(lastValue).toBe(11);
    expect(await asked()).toBe(before + 1);
  });

  test('with update_interval, the data follows the interval, not the states', async ({ page }) => {
    await open(page, { update_interval: '300ms', series: [SENSOR] });
    const before = await loads(page);
    await expect.poll(() => loads(page)).toBeGreaterThan(before + 1);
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

const COUNT = 10;
/** A page higher than the screen: cards in a column, `sensor.s0` at the top. `held`: the entities whose history doesn't come until `release`. `limit`: with the 3 seconds a card holds the others back at most */
async function openPage(page: Page, { held = [] as string[], configs = {} as Record<number, object>, missing = [] as string[], down = [] as string[], limit = false } = {}) {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await openHarness(page);
  await fakeHistory(page);
  await page.evaluate(
    ({ held, configs, missing, down, limit, FAST, COUNT }) => {
      const w = window as any;
      const { setTimeout } = window;
      if (!limit) w.setTimeout = (run: () => void, time?: number) => (time === 3000 ? 0 : setTimeout(run, time));
      const { callApi, states } = w.testHass;
      w.held = held;
      w.down = down;
      w.testHass.callApi = async (method: string, url: string) => {
        const answer = await callApi(method, url);
        while (w.held.some((entity: string) => url.includes(`${entity}&`))) await new Promise((resolve) => setTimeout(resolve, 20));
        return answer;
      };
      w.cards = Array.from({ length: COUNT }, (_, i) => {
        const entity = `sensor.s${i}`;
        if (!missing.includes(entity)) states[entity] = { ...states['sensor.temperature'], entity_id: entity };
        const card = document.createElement('apexcharts-card') as any;
        card.setConfig({
          type: 'custom:apexcharts-card',
          ...FAST,
          apex_config: { chart: { animations: { enabled: false } } },
          series: [{ entity }],
          ...(configs as any)[i],
        });
        card.hass = w.testHass;
        return card;
      });
      const column = document.createElement('div');
      column.style.width = '500px';
      column.append(...w.cards);
      document.getElementById('root')!.append(column);
    },
    { held, configs, missing, down, limit, FAST, COUNT },
  );
}
/** The entities whose data was loaded, in order */
const asked = (page: Page): Promise<string[]> => page.evaluate(() => (window as any).loads.map((id: string) => id.replace('sensor.', '')));

// A dashboard draws the charts on the screen first, then the others without waiting for a scroll
test.describe('a page higher than the screen', () => {
  const release = (page: Page) => page.evaluate(() => ((window as any).held = []));
  const all = Array.from({ length: COUNT }, (_, i) => `s${i}`);
  // On a screen 1000px high, cards of some 390px: 3 are on it, the 4th starts within 300px of it, not the 5th
  const onScreen = all.slice(0, 4);

  test('its first charts are drawn before the others load, which are drawn too', async ({ page }) => {
    await openPage(page, { held: ['sensor.s1'] });
    await expect.poll(() => asked(page)).toEqual(onScreen);
    await page.waitForTimeout(1000);
    expect(await asked(page)).toEqual(onScreen);
    await release(page);
    await expect.poll(() => drawnLines(page)).toBe(COUNT);
    expect(await asked(page)).toEqual(all);
  });

  test('a chart scrolled to is drawn at once', async ({ page }) => {
    await openPage(page, { held: ['sensor.s1'] });
    await expect.poll(() => asked(page)).toEqual(onScreen);
    await page.evaluate(() => (window as any).cards[9].scrollIntoView());
    await expect.poll(async () => (await asked(page)).slice(4).sort()).toEqual(['s6', 's7', 's8', 's9']);
  });

  test('one whose data fails, or without its entity, holds nothing back', async ({ page }) => {
    await openPage(page, { missing: ['sensor.s0'], down: ['sensor.s1'] });
    await expect.poll(() => drawnLines(page), { timeout: 15000 }).toBe(COUNT - 2);
  });

  test('one whose data is very slow holds the others back for 3 seconds', async ({ page }) => {
    await openPage(page, { held: ['sensor.s1'], limit: true });
    await expect.poll(() => drawnLines(page), { timeout: 15000 }).toBe(COUNT - 1);
  });

  test('one that leaves before its turn never loads, and does when it comes back', async ({ page }) => {
    await openPage(page, { held: ['sensor.s1'] });
    await expect.poll(() => asked(page)).toEqual(onScreen);
    await page.evaluate(() => (window as any).cards[6].remove());
    await page.waitForTimeout(200);
    await release(page);
    await expect.poll(() => drawnLines(page)).toBe(COUNT - 1);
    expect(await asked(page)).not.toContain('s6');
    await page.evaluate(() => document.getElementById('root')!.append((window as any).cards[6]));
    await expect.poll(() => drawnLines(page)).toBe(COUNT);
  });

  test('a new config given before its turn is the one drawn, once', async ({ page }) => {
    await openPage(page, { held: ['sensor.s1'] });
    await expect.poll(() => asked(page)).toEqual(onScreen);
    await page.evaluate(() => {
      const card = (window as any).cards[6];
      card.setConfig({ ...card._givenConfig, series: [{ entity: 'sensor.humidity' }] });
    });
    await release(page);
    await expect.poll(() => drawnLines(page)).toBe(COUNT);
    expect((await asked(page)).sort()).toEqual([...all.filter((id) => id !== 's6'), 'humidity'].sort());
  });

  test('the cards of a sync group load with the first ones, and start with the range of the first of them', async ({ page }) => {
    const sync = { sync: { group: 'page' } };
    await openPage(page, {
      held: ['sensor.s1'],
      configs: {
        2: { ...sync, range_selector: { presets: ['last_7d', 'last_24h'], default: 'last_7d' } },
        7: { ...sync, range_selector: { presets: ['last_7d', 'last_24h'], default: 'last_24h' } },
      },
    });
    await expect.poll(async () => [...new Set(await asked(page))].sort()).toEqual([...onScreen, 's7']);
    const preset = (card: number) => page.evaluate((card) => (window as any).cards[card]._rangePreset, card);
    await expect.poll(() => preset(7)).toBe('last_7d');
    expect(await preset(2)).toBe('last_7d');
    // Off the screen, it follows the others
    await page.evaluate(() => (window as any).cards[2]._selectRangePreset('last_24h'));
    await expect.poll(() => preset(7)).toBe('last_24h');
    await expect
      .poll(() => page.evaluate((HOUR) => {
        const { minX, maxX } = (window as any).cards[7]._apexChart?.getState() ?? {};
        return Math.round((maxX - minX) / HOUR);
      }, HOUR))
      .toBe(24);
  });
});

// What isn't seen isn't updated, until it is
test.describe('a chart away from the screen', () => {
  const LAST = COUNT - 1;
  /** The page with its charts drawn, nothing left to do; the last one is away from the screen */
  const openDrawn = async (page: Page, last: object = {}, first: object = {}) => {
    await openPage(page, { configs: { 0: first, [LAST]: last } });
    await expect.poll(() => drawnLines(page)).toBe(COUNT);
    await quiet(page);
    await page.evaluate(() => ((window as any).loads.length = 0));
  };
  const scrollTo = (page: Page, card: number) => page.evaluate((card) => (window as any).cards[card].scrollIntoView(), card);
  const last = `s${LAST}`;

  test('loads its new states once it is seen, the others at once', async ({ page }) => {
    await openDrawn(page);
    await setStates(page, '7', 'sensor.s0', `sensor.${last}`);
    await expect.poll(() => asked(page)).toEqual(['s0']);
    await setStates(page, '8', `sensor.${last}`);
    await quiet(page);
    expect(await asked(page)).toEqual(['s0']);
    await scrollTo(page, LAST);
    await expect.poll(() => asked(page)).toEqual(['s0', last]);
    await quiet(page);
    // Then as usual
    await setStates(page, '9', `sensor.${last}`);
    await expect.poll(() => asked(page)).toEqual(['s0', last, last]);
  });

  // Scrolled past, it loads nothing either: see near-screen.test.ts, as that depends on the machine's speed here
  test('loads nothing when nothing changed', async ({ page }) => {
    await openDrawn(page);
    await scrollTo(page, LAST);
    await quiet(page);
    await scrollTo(page, 0);
    await quiet(page);
    expect(await asked(page)).toEqual([]);
  });

  test('its update_interval waits too', async ({ page }) => {
    await openDrawn(page, { update_interval: '200ms' });
    await page.waitForTimeout(700);
    expect(await asked(page)).toEqual([]);
    await scrollTo(page, LAST);
    await expect.poll(async () => (await asked(page)).length).toBeGreaterThan(2);
  });

  test('is drawn again with its `EVAL:` code once it is seen, without loading', async ({ page }) => {
    const formatter = "EVAL:(value) => 'at ' + hass.states['sensor.humidity'].state";
    await openDrawn(page, { yaxis: [{ min: 0, max: 30, apex_config: { labels: { formatter } } }] });
    const label = () => page.evaluate((LAST) => (window as any).cards[LAST].shadowRoot.querySelector('.apexcharts-yaxis-label').textContent, LAST);
    const before = await label();
    expect(before).toContain('at 58');
    await setStates(page, '61', 'sensor.humidity');
    await quiet(page);
    expect(await label()).toBe(before);
    await scrollTo(page, LAST);
    await expect.poll(label).toContain('at 61');
    expect(await asked(page)).toEqual([]);
  });

  test('that was hidden, as in a tab, loads its new states once shown', async ({ page }) => {
    await openDrawn(page);
    const show = (display: string) => page.evaluate((display) => ((window as any).cards[0].style.display = display), display);
    await show('none');
    await quiet(page);
    await setStates(page, '7', 'sensor.s0');
    await quiet(page);
    expect(await asked(page)).toEqual([]);
    await show('');
    await expect.poll(() => asked(page)).toEqual(['s0']);
  });

  test.describe('in a sync group', () => {
    const group = { sync: { group: 'away' }, range_selector: { presets: ['last_24h', 'last_7d'], navigation: true } };
    /** The times the first and the last card show, in hours from now */
    const windows = (page: Page) =>
      page.evaluate(
        ([NOW, HOUR, LAST]) =>
          [0, LAST].map((card) => {
            const { minX, maxX } = (window as any).cards[card]._apexChart?.getState() ?? {};
            return [minX, maxX].map((ts) => Math.round((ts - NOW) / HOUR));
          }),
        [NOW, HOUR, LAST],
      );

    test('still follows the presets, the arrows and the zoom of the others', async ({ page }) => {
      await openDrawn(page, group, group);
      // With something to catch up with
      await setStates(page, '7', `sensor.${last}`);
      await quiet(page);
      expect(await asked(page)).toEqual([]);
      await page.evaluate(() => (window as any).cards[0]._moveRange(-1));
      await expect.poll(() => windows(page)).toEqual([[-48, -24], [-48, -24]]);
      await page.evaluate(() => (window as any).cards[0]._selectRangePreset('last_7d'));
      await expect.poll(() => windows(page)).toEqual([[-168, 0], [-168, 0]]);
      await quiet(page);
      expect((await asked(page)).filter((id) => id === last)).toHaveLength(2);
      // Those loads had the new state: nothing to catch up with
      await scrollTo(page, LAST);
      await quiet(page);
      expect((await asked(page)).filter((id) => id === last)).toHaveLength(2);
    });

    test('comes back while the preset of another card loads: it shows it, then updates as usual', async ({ page }) => {
      const columns = { ...group, range_selector: { presets: ['today', 'this_year'] } };
      const serie = (entity: string) => ({ series: [{ entity, type: 'column', group_by: { func: 'avg', duration: '1h' } }] });
      await openPage(page, { configs: { 0: { ...columns, ...serie('sensor.s0') }, [LAST]: { ...columns, ...serie(`sensor.${last}`) } } });
      await expect.poll(() => page.evaluate((LAST) => (window as any).cards[LAST]._dataLoaded, LAST)).toBe(true);
      await quiet(page);
      await setStates(page, '7', `sensor.${last}`);
      await quiet(page);
      await page.evaluate((last) => ((window as any).held = [`sensor.${last}`]), last);
      await page.evaluate(() => (window as any).cards[0]._selectRangePreset('this_year'));
      await quiet(page);
      expect(await page.evaluate((LAST) => !!(window as any).cards[LAST]._swap, LAST)).toBe(true);
      await scrollTo(page, LAST);
      await quiet(page);
      await page.evaluate(() => ((window as any).held = []));
      await expect.poll(async () => (await windows(page))[1][1] - (await windows(page))[1][0]).toBeGreaterThan(300 * 24);
      await quiet(page);
      await page.evaluate(() => ((window as any).loads.length = 0));
      await setStates(page, '8', `sensor.${last}`);
      await expect.poll(() => asked(page)).toEqual([last]);
    });

    test('keeps the zoom of the group when it catches up', async ({ page }) => {
      await openDrawn(page, group, group);
      const plot = (await page.locator('#graph .apexcharts-grid').first().boundingBox())!;
      const y = plot.y + plot.height / 2;
      await page.mouse.move(plot.x + plot.width * 0.4, y);
      await page.mouse.down();
      await page.mouse.move(plot.x + plot.width * 0.7, y, { steps: 8 });
      await page.mouse.up();
      await expect.poll(async () => (await windows(page))[1][1]).toBeLessThan(-3);
      const zoomed = await windows(page);
      expect(zoomed[1]).toEqual(zoomed[0]);
      await setStates(page, '7', `sensor.${last}`);
      await quiet(page);
      expect(await asked(page)).toEqual([]);
      await scrollTo(page, LAST);
      await expect.poll(() => asked(page)).toEqual([last]);
      await quiet(page);
      expect(await windows(page)).toEqual(zoomed);
      // And the first, now away, still follows it
      await page.evaluate((LAST) => (window as any).cards[LAST]._moveRange(-1), LAST);
      await expect.poll(() => windows(page)).toEqual([[-48, -24], [-48, -24]]);
    });
  });
});

// Home Assistant takes its cards out of the page and puts them back in when the number of columns changes: the screen is
// rotated, the sidebar opened. The chart must not go blank, nor load its data again.
test.describe('a card moved in the page', () => {
  const chart = (page: Page) => page.locator('#graph svg.apexcharts-svg');
  /** Moves the cards (all by default) in another cell, `width` wide, with what happens meanwhile */
  const move = (page: Page, { width = 500, away = '' }: { width?: number; away?: string } = {}) =>
    page.evaluate(
      async ({ width, away }) => {
        const cards = [...document.querySelectorAll<any>('apexcharts-card')];
        cards.forEach((card) => card.remove());
        if (away) await new Function('card', `return (async () => { ${away} })()`)(cards[0]);
        cards.forEach((card) => {
          const cell = document.createElement('div');
          cell.style.width = `${width}px`;
          cell.append(card);
          document.getElementById('root')!.append(cell);
        });
      },
      { width, away },
    );
  /** Marks the charts drawn now: one built again has no mark */
  const mark = (page: Page) => chart(page).evaluateAll((charts) => charts.forEach((svg) => ((svg as any).marked = true)));
  const marked = (page: Page) => chart(page).evaluateAll((charts) => charts.map((svg) => !!(svg as any).marked));

  test('keeps its chart and its data, and follows the next states', async ({ page }) => {
    await open(page, { series: [SENSOR] });
    await mark(page);
    const before = await loads(page);
    await move(page);
    expect(await marked(page)).toEqual([true]);
    await quiet(page);
    expect(await marked(page)).toEqual([true]);
    expect(await drawnLines(page)).toBe(1);
    expect(await loads(page)).toBe(before);
    await setState(page, '22');
    await expect.poll(() => loads(page)).toBe(before + 1);
    await quiet(page);
    expect(await drawnLines(page)).toBe(1);
    expect(await loads(page)).toBe(before + 1);
  });

  test('keeps it when it comes back some frames later', async ({ page }) => {
    await open(page, { series: [SENSOR] });
    await mark(page);
    const before = await loads(page);
    await move(page, { away: 'await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))' });
    await quiet(page);
    expect(await marked(page)).toEqual([true]);
    expect(await loads(page)).toBe(before);
  });

  test('takes the width of its new column', async ({ page }) => {
    await open(page, { series: [SENSOR] });
    const width = async () => Math.round((await chart(page).boundingBox())?.width ?? 0);
    const before = await width();
    await move(page, { width: 400 });
    await expect.poll(width).toBe(before - 100);
    expect(await drawnLines(page)).toBe(1);
  });

  test('is drawn when an update ends while it is out of the page', async ({ page }) => {
    await open(page, { series: [SENSOR] });
    // ApexCharts empties a chart that it draws out of the page
    await move(page, { away: 'await card._apexChart.update()' });
    await expect.poll(() => drawnLines(page)).toBe(1);
    await expect(chart(page)).toHaveCount(1);
  });

  test('is drawn when it moves while its data loads', async ({ page }) => {
    // With an offset, it asks for its history at each update
    await open(page, { series: [{ ...SENSOR, offset: '-1d' }] });
    await page.evaluate(() => {
      const w = window as any;
      const callApi = w.testHass.callApi;
      w.testHass.callApi = async (...args: unknown[]) => {
        await new Promise((done) => setTimeout(done, 150));
        return callApi(...args);
      };
    });
    const before = await loads(page);
    await setState(page, '22');
    await page.waitForTimeout(100);
    await move(page);
    await expect.poll(() => loads(page)).toBe(before + 1);
    await expect.poll(() => page.evaluate(() => (document.querySelector('apexcharts-card') as any)._updating)).toBe(false);
    expect(await drawnLines(page)).toBe(1);
  });

  test('keeps the time of its next update_interval', async ({ page }) => {
    await open(page, { update_interval: '600ms', series: [SENSOR] });
    const before = await loads(page);
    // Moved more often than the interval: it would never update if each move started it again
    for (let i = 0; i < 6; i++) {
      await move(page);
      await page.waitForTimeout(200);
    }
    expect(await loads(page)).toBeGreaterThan(before);
    expect(await loads(page)).toBeLessThan(before + 4);
  });

  test('still follows the energy date picker, once', async ({ page }) => {
    await openHarness(page);
    await fakeHistory(page);
    await page.evaluate((NOW) => {
      const w = window as any;
      w.followers = new Set();
      w.energy = (days: number) => ({ start: new Date(NOW - days * 24 * 3600 * 1000), end: new Date(NOW) });
      w.testHass.connection._energy = {
        subscribe: (follower: (state: unknown) => void) => {
          w.followers.add(follower);
          // Not right away, like Home Assistant's collections
          setTimeout(() => follower(w.energy(1)));
          return () => w.followers.delete(follower);
        },
      };
    }, NOW);
    await mountCard(page, { ...FAST, energy_date_selection: true, series: [SENSOR] }, MASONRY);
    await mark(page);
    await move(page);
    await quiet(page);
    expect(await marked(page)).toEqual([true]);
    expect(await page.evaluate(() => (window as any).followers.size)).toBe(1);
    await page.evaluate(() => (window as any).followers.forEach((follower: any) => follower((window as any).energy(3))));
    await expect.poll(async () => (await shownWindow(page))[0]).toBe(-72);
  });

  test.describe('in a sync group', () => {
    const presets = ['last_24h', 'last_7d'];
    /** Two cards of a group, side by side */
    const openGroup = async (page: Page) => {
      await openHarness(page);
      await fakeHistory(page);
      await page.evaluate(
        ({ config, presets }) => {
          const w = window as any;
          w.cards = ['sensor.temperature', 'sensor.humidity'].map((entity) => {
            const card = document.createElement('apexcharts-card') as any;
            card.setConfig({
              type: 'custom:apexcharts-card',
              ...config,
              sync: { group: 'moved' },
              range_selector: { presets, navigation: true },
              apex_config: { chart: { animations: { enabled: false } } },
              series: [{ entity }],
            });
            card.hass = w.testHass;
            const cell = document.createElement('div');
            cell.style.width = '500px';
            cell.append(card);
            document.getElementById('root')!.append(cell);
            return card;
          });
        },
        { config: FAST, presets },
      );
      await expect.poll(() => drawnLines(page)).toBe(2);
      await quiet(page);
    };
    const windows = (page: Page) =>
      page.evaluate(
        ([NOW, HOUR]) =>
          (window as any).cards.map((card: any) => {
            const { minX, maxX } = card._apexChart?.getState() ?? {};
            return [minX, maxX].map((ts) => Math.round((ts - NOW) / HOUR));
          }),
        [NOW, HOUR],
      );

    test('shares the hover, the zoom, the presets and the arrows as before', async ({ page }) => {
      await openGroup(page);
      await mark(page);
      const before = await loads(page);
      await move(page);
      await quiet(page);
      expect(await marked(page)).toEqual([true, true]);
      expect(await loads(page)).toBe(before);

      const plot = (await page.locator('#graph .apexcharts-grid').first().boundingBox())!;
      const y = plot.y + plot.height / 2;
      await page.mouse.move(plot.x + plot.width * 0.3, y);
      await page.mouse.move(plot.x + plot.width * 0.4, y, { steps: 3 });
      await expect(page.locator('.apexcharts-xcrosshairs.apexcharts-active')).toHaveCount(2);

      await page.mouse.down();
      await page.mouse.move(plot.x + plot.width * 0.7, y, { steps: 8 });
      await page.mouse.up();
      await expect.poll(async () => (await windows(page))[1][1]).toBeLessThan(-3);
      const zoomed = await windows(page);
      expect(zoomed[1]).toEqual(zoomed[0]);

      // Moved while zoomed: the zoom stays
      await move(page);
      await quiet(page);
      expect(await windows(page)).toEqual(zoomed);

      await page.evaluate(() => (window as any).cards[0]._moveRange(-1));
      await expect.poll(() => windows(page)).toEqual([[-48, -24], [-48, -24]]);
      await page.evaluate(() => (window as any).cards[1]._selectRangePreset('last_7d'));
      await expect.poll(() => windows(page)).toEqual([[-168, 0], [-168, 0]]);
    });

    test('one that is gone leaves the group, and finds its range when it comes back', async ({ page }) => {
      await openGroup(page);
      await page.evaluate(() => (window as any).cards[1].remove());
      await quiet(page);
      const before = await page.evaluate(() => (window as any).loads.filter((id: string) => id === 'sensor.humidity').length);
      await page.evaluate(() => (window as any).cards[0]._selectRangePreset('last_7d'));
      await quiet(page);
      expect(await page.evaluate(() => (window as any).loads.filter((id: string) => id === 'sensor.humidity').length)).toBe(before);
      await page.evaluate(() => document.getElementById('root')!.lastElementChild!.append((window as any).cards[1]));
      await expect.poll(() => drawnLines(page)).toBe(2);
      await expect.poll(() => windows(page)).toEqual([[-168, 0], [-168, 0]]);
    });
  });

  // Nothing shows them once the card is gone: they would keep it in memory
  test('one that leaves the page for good keeps neither its timer nor its chart', async ({ page }) => {
    await open(page, { update_interval: '300ms', series: [SENSOR] });
    await page.evaluate(() => {
      const w = window as any;
      w.card = document.querySelector('apexcharts-card');
      w.chart = w.card._apexChart;
    });
    const kept = () =>
      page.evaluate(() => {
        const { card, chart } = window as any;
        return [card._intervalTimeout !== undefined, card._apexChart !== undefined, !chart.w.globals.isDestroyed];
      });
    expect(await kept()).toEqual([true, true, true]);
    await page.evaluate(() => (window as any).card.remove());
    await expect.poll(kept).toEqual([false, false, false]);
    const before = await loads(page);
    await quiet(page);
    expect(await loads(page)).toBe(before);
    // Back later, like on another view: drawn again
    await page.evaluate(() => document.getElementById('root')!.append((window as any).card));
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
    const before = await loads(page);
    await setState(page, '22');
    await expect.poll(() => loads(page)).toBe(before + 1);
    await expect.poll(() => drawnLines(page)).toBe(1);
    await setState(page, '23');
    await quiet(page);
    expect(await loads(page)).toBe(before + 1);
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

  // Their hours are counted from the end of the window: the two series need the same one, else each column is 1px wide
  for (const past of [false, true]) {
    test(`columns compared some time after they loaded stay wide${past ? ', also in a past period' : ''}`, async ({ page }) => {
      await open(page, {
        range_selector: { presets: ['last_24h'], navigation: true, compare: true },
        series: [{ ...SENSOR, type: 'column', group_by: { func: 'avg', duration: '1h' } }],
      });
      if (past) await page.getByRole('button', { name: 'Previous period', exact: true }).click();
      await quiet(page);
      await page.clock.setFixedTime(NOW + 9000);
      await page.getByRole('button', { name: 'Compare' }).click();
      await expect.poll(() => drawnBars(page)).toBeGreaterThan(40);
      const widths = await page.locator('.apexcharts-bar-area').evaluateAll((bars) => bars.map((bar) => (bar as SVGGraphicsElement).getBBox().width));
      expect(Math.min(...widths)).toBeGreaterThan(4);
    });
  }

  test("the arrows don't wait for the update of a new state, which still comes afterwards", async ({ page }) => {
    await open(page, { ...NAVIGATION, series: [SENSOR] });
    await page.evaluate(() => ((window as any).steady = true));
    const before = await loads(page);
    await setState(page, '22');
    await page.getByRole('button', { name: 'Previous' }).click();
    await expect.poll(() => shownWindow(page), { timeout: 1000 }).toEqual([-48, -24]);
    await page.waitForTimeout(2500);
    // A past window has nothing new to load
    expect(await loads(page)).toBe(before + 1);
    await page.getByRole('button', { name: 'Next' }).click();
    await expect.poll(() => loads(page)).toBe(before + 2);
    await setState(page, '23');
    await page.getByRole('button', { name: 'Previous' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect.poll(() => shownWindow(page), { timeout: 1000 }).toEqual([-24, 0]);
    // Back at now, the new state is drawn after its time
    const back = await loads(page);
    await expect.poll(() => loads(page)).toBe(back + 1);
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
    const before = await loads(page);
    await setState(page, '22');
    await expect.poll(() => loads(page)).toBe(before + 1);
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
    const before = await loads(page);
    await setState(page, '22');
    await expect.poll(() => loads(page)).toBe(before + 1);
    await quiet(page);
    expect(await shownWindow(page)).toEqual([-6, 0]);
  });

  // The second update took a selection kept by the first one for one the user hadn't moved
  test("the brush's selection stays where the user moved it, on every update", async ({ page }) => {
    await open(page, {
      experimental: { brush: true },
      brush: { selection_span: '6h' },
      series: [{ ...SENSOR, show: { in_brush: true } }],
    });
    await expect.poll(() => shownWindow(page)).toEqual([-6, 0]);
    const selection = (await page.locator('#brush .apexcharts-selection-rect').boundingBox())!;
    const [x, y] = [selection.x + selection.width / 2, selection.y + selection.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - selection.width, y, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await shownWindow(page))[1]).toBeLessThan(-3);
    await quiet(page);
    const moved = await shownWindow(page);
    for (const value of ['22', '23', '24']) {
      const before = await loads(page);
      await setState(page, value);
      await expect.poll(() => loads(page)).toBe(before + 1);
      await quiet(page);
      expect(await shownWindow(page)).toEqual(moved);
    }
  });

  test("the brush's selection resized at the end keeps its width and advances with the brush", async ({ page }) => {
    await open(page, {
      experimental: { brush: true },
      brush: { selection_span: '6h' },
      series: [{ ...SENSOR, show: { in_brush: true } }],
    });
    await expect.poll(() => shownWindow(page)).toEqual([-6, 0]);
    const selection = (await page.locator('#brush .apexcharts-selection-rect').boundingBox())!;
    const [x, y] = [selection.x, selection.y + selection.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    // The left handle to the middle: a 3h selection, still ending at the end of the brush
    await page.mouse.move(selection.x + selection.width / 2, y, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => shownWindow(page)).toEqual([-3, 0]);
    // An hour later, a new state moves the brush: the 3h selection follows its end
    await page.clock.setFixedTime(NOW + HOUR);
    const before = await loads(page);
    await setState(page, '22');
    await expect.poll(() => loads(page)).toBe(before + 1);
    await quiet(page);
    expect(await shownWindow(page)).toEqual([-2, 1]);
    await page.clock.setFixedTime(NOW + 2 * HOUR);
    await setState(page, '23');
    await expect.poll(() => loads(page)).toBe(before + 2);
    await quiet(page);
    expect(await shownWindow(page)).toEqual([-1, 2]);
  });

  test("an update waits while the user moves the brush's selection", async ({ page }) => {
    await open(page, {
      experimental: { brush: true },
      brush: { selection_span: '6h' },
      series: [{ ...SENSOR, show: { in_brush: true } }],
    });
    await expect.poll(() => shownWindow(page)).toEqual([-6, 0]);
    const selection = (await page.locator('#brush .apexcharts-selection-rect').boundingBox())!;
    const [x, y] = [selection.x + selection.width / 2, selection.y + selection.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - selection.width, y, { steps: 8 });
    await expect.poll(async () => (await shownWindow(page))[1]).toBeLessThan(-3);
    const moved = await shownWindow(page);
    // A new state while the button is still down: nothing is loaded nor drawn, the selection stays
    const before = await loads(page);
    await setState(page, '22');
    await quiet(page);
    expect(await loads(page)).toBe(before);
    expect(await shownWindow(page)).toEqual(moved);
    // Once let go, the update runs and keeps the selection
    await page.mouse.up();
    await expect.poll(() => loads(page)).toBe(before + 1);
    await quiet(page);
    expect(await shownWindow(page)).toEqual(moved);
    // Later updates still run
    await setState(page, '23');
    await expect.poll(() => loads(page)).toBe(before + 2);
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

  // #1356
  test.describe('zoomed', () => {
    const [DAY, WEEK, MONTH] = [24, 7 * 24, 30 * 24];
    const moving = { range_selector: { presets, navigation: true } };
    const plain = { ...FAST, series: [{ entity: 'sensor.humidity', type: 'column' }] };
    const zoom = (page: Page) =>
      page.evaluate(([min, max]) => (window as any).cards.find((card: any) => card._apexChart)._apexChart.zoomX(min, max), [NOW - 6 * HOUR, NOW - 3 * HOUR]);
    /** How many hours each chart draws */
    const hours = (page: Page) =>
      page.evaluate(
        (HOUR) =>
          (window as any).cards
            .filter((card: any) => card._config.series.length)
            .map((card: any) => {
              const { minX, maxX } = card._apexChart?.getState() ?? {};
              return Math.round((maxX - minX) / HOUR);
            }),
        HOUR,
      );
    /** Once nothing changes any more */
    const settled = async (page: Page, expected: number[]) => {
      await expect.poll(() => hours(page)).toEqual(expected);
      await quiet(page);
      expect(await hours(page)).toEqual(expected);
    };
    const start = async (page: Page, expected: number[], ...configs: Record<string, unknown>[]) => {
      await openHarness(page);
      await fakeHistory(page);
      await add(page, ...configs);
      await settled(page, expected);
    };

    // The range bar has no chart: its own zoom is never set
    for (const [picker, index] of [['a chart', 1], ['the range bar', 0]] as const) {
      test(`another preset picked on ${picker} resets the zoom of the group`, async ({ page }) => {
        await start(page, [WEEK, WEEK, DAY], bar, chart('sensor.temperature'), chart('sensor.temperature'), plain);
        await zoom(page);
        await settled(page, [3, 3, 3]);
        // The chart shown until the new one is loaded stays as it is
        await page.evaluate(() => {
          const w = window as any;
          const old = w.cards[2]._apexChart;
          const { zoomX } = old;
          w.reset = 0;
          old.zoomX = (...args: unknown[]) => (w.reset++, zoomX.apply(old, args));
        });
        await page.evaluate((index) => (window as any).cards[index]._pickRange('this_month'), index);
        await settled(page, [MONTH, MONTH, DAY]);
        expect(await page.evaluate(() => (window as any).reset)).toBe(0);
        // A chart without presets puts its zoom back after an update, and would send it to the others
        await setState(page, '60', 'sensor.humidity');
        await settled(page, [MONTH, MONTH, DAY]);
      });
    }

    test('the arrows of the range bar reset the zoom, also for a chart that comes later', async ({ page }) => {
      await start(page, [WEEK], moving, chart('sensor.temperature'));
      await zoom(page);
      await settled(page, [3]);
      await page.evaluate(() => (window as any).cards[0]._moveRange(-1));
      await settled(page, [WEEK]);
      await add(page, chart('sensor.humidity'));
      await settled(page, [WEEK, WEEK]);
    });

    test('other dates of the energy date picker reset the zoom of the group', async ({ page }) => {
      await openHarness(page);
      await fakeHistory(page);
      await page.evaluate(
        ([NOW, HOUR]) => {
          const w = window as any;
          const followers: ((state: unknown) => void)[] = [];
          w.energy = (days: number) => ({ start: new Date(NOW - days * 24 * HOUR), end: new Date(NOW - 1) });
          w.pickDates = (days: number) => followers.forEach((follower) => follower(w.energy(days)));
          w.testHass.connection._energy = {
            subscribe: (follower: (state: unknown) => void) => {
              followers.push(follower);
              setTimeout(() => follower(w.energy(1)));
              return () => undefined;
            },
          };
        },
        [NOW, HOUR],
      );
      const energy = (entity: string) => ({ ...FAST, energy_date_selection: true, series: [{ entity, type: 'column' }] });
      await add(page, energy('sensor.temperature'), energy('sensor.humidity'));
      await settled(page, [DAY, DAY]);
      await zoom(page);
      await settled(page, [3, 3]);
      await page.evaluate(() => (window as any).pickDates(3));
      await settled(page, [3 * DAY, 3 * DAY]);
      // The first dates of a card that comes later are not a pick
      await zoom(page);
      await settled(page, [3, 3]);
      await add(page, energy('sensor.temperature'));
      await settled(page, [3, 3, 3]);
    });

    // #1372
    const follower = (entity: string) => ({ ...FAST, sync: { group: 'test', follow: true }, series: [{ entity, type: 'column' }] });

    test('charts that follow a range bar share their zoom', async ({ page }) => {
      await start(page, [WEEK, WEEK], moving, follower('sensor.temperature'), follower('sensor.humidity'));
      await zoom(page);
      await settled(page, [3, 3]);
      await setState(page, '60', 'sensor.humidity');
      await settled(page, [3, 3]);
      // Reset on the other chart, as its button does
      await page.evaluate(() => (window as any).cards[2]._apexChart.toolbar.handleZoomReset());
      await settled(page, [WEEK, WEEK]);
      await zoom(page);
      await settled(page, [3, 3]);
      await page.evaluate(() => (window as any).cards[0]._pickRange('this_month'));
      await settled(page, [MONTH, MONTH]);
      await setStates(page, '61', 'sensor.temperature', 'sensor.humidity');
      await settled(page, [MONTH, MONTH]);
      await zoom(page);
      await settled(page, [3, 3]);
      await page.evaluate(() => (window as any).cards[0]._moveRange(-1));
      // The previous month has 31 days
      await settled(page, [MONTH + DAY, MONTH + DAY]);
    });

    test('a chart that follows another chart keeps its zoom to itself', async ({ page }) => {
      await start(page, [WEEK, WEEK], follower('sensor.temperature'), chart('sensor.humidity'));
      await zoom(page);
      await settled(page, [3, WEEK]);
    });

    test('a comparison keeps the zoom', async ({ page }) => {
      await start(page, [WEEK, WEEK], bar, chart('sensor.temperature'), chart('sensor.humidity'));
      await zoom(page);
      await settled(page, [3, 3]);
      await pick(page, ['-1span']);
      await expect.poll(() => series(page)).toEqual([0, 2, 2]);
      await settled(page, [3, 3]);
    });

    test('a chart that comes later gets the preset of the group and its zoom', async ({ page }) => {
      await start(page, [WEEK], bar, chart('sensor.temperature'));
      await page.evaluate(() => (window as any).cards[0]._pickRange('this_month'));
      await settled(page, [MONTH]);
      await zoom(page);
      await settled(page, [3]);
      await add(page, chart('sensor.humidity'));
      await settled(page, [3, 3]);
    });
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

// Outside a section the card is as high as its chart: without room kept for it, the cards below jump once it is drawn
test.describe('before its chart is drawn, the card is already as high', () => {
  const LINE = { ...SENSOR, data_generator: 'return [[start.getTime(), 1], [end.getTime(), 2]]' };
  const DOOR = { entity: 'binary_sensor.door' };
  const heights = (chart: object) => ({ series: [LINE], apex_config: { chart } });
  for (const [name, config] of Object.entries({
    line: { series: [LINE] },
    'line, classic layout': { layout: 'classic', series: [LINE] },
    'line, minimal layout': { layout: 'minimal', series: [LINE] },
    'height in pixels': heights({ height: 250 }),
    sparkline: heights({ sparkline: { enabled: true } }),
    pie: { chart_type: 'pie', series: [SENSOR, { entity: 'sensor.humidity' }] },
    radialBar: { chart_type: 'radialBar', series: [SENSOR] },
    timeline: { chart_type: 'timeline', series: [DOOR, DOOR] },
    brush: { experimental: { brush: true }, series: [{ ...LINE, show: { in_brush: true } }] },
    'brush, minimal layout': { layout: 'minimal', experimental: { brush: true }, series: [{ ...LINE, show: { in_brush: true } }] },
  }))
    test(name, async ({ page }) => {
      await openHarness(page);
      for (const width of [500, 340]) {
        await mountCard(page, { ...FAST, ...config }, { kind: 'masonry', width });
        const [before, after] = await page.evaluate(async () => {
          const old = document.querySelector<any>('apexcharts-card')!;
          const height = (card: any) => card.shadowRoot.querySelector('ha-card').getBoundingClientRect().height;
          const card = document.createElement('apexcharts-card') as any;
          card.setConfig(old._givenConfig);
          card.hass = (window as any).testHass;
          old.parentElement!.append(card);
          await card.updateComplete;
          return [height(card), height(old)];
        });
        // A round chart sizes itself to its content: a few pixels
        expect(Math.abs(after - before)).toBeLessThanOrEqual(['pie', 'radialBar'].includes(name) ? 3 : 0.5);
      }
    });
});

// #1355: Home Assistant cuts its periods at midnight, on Mondays..., wherever the chart starts and ends
test.describe('the axis of statistics columns', () => {
  /** Statistics by day or week as Home Assistant gives them, `offset` hours ahead of UTC */
  const fakeStatistics = (page: Page, offset = 0) =>
    page.evaluate(
      ([NOW, HOUR, offset]) => {
        (window as any).testHass.callWS = async (msg: any) => {
          if (msg.type !== 'recorder/statistics_during_period') return [];
          const length = { day: 24, week: 7 * 24 }[msg.period as string]! * HOUR;
          // Monday, January 5th 1970, at midnight in Home Assistant's time zone
          const origin = (4 * 24 - offset) * HOUR;
          const rows = [];
          let start = origin + Math.floor((Date.parse(msg.start_time) - origin) / length) * length;
          for (; start <= Date.parse(msg.end_time) && start < NOW; start += length)
            rows.push({ start, end: start + length, mean: 5, min: 0, max: 9, sum: 5, state: 5, change: 5 });
          return { [msg.statistic_ids[0]]: rows };
        };
      },
      [NOW, HOUR, offset],
    );
  const by = (period: string, align?: string, more = {}) => [{ ...SENSOR, type: 'column', statistics: { type: 'change', period, align }, ...more }];
  const WEEK = { graph_span: '7d', cache: false };
  const openStatistics = async (page: Page, config: Record<string, unknown>) => {
    await openHarness(page);
    await fakeStatistics(page);
    await mountCard(page, { ...WEEK, ...config }, MASONRY);
  };

  test.use({ timezoneId: 'UTC' });

  // In hours from now, Monday June 15th at 12:00. Last midnight: -12, the next one: 12
  for (const [name, config, shown] of [
    ['align: start, up to the day in progress', { series: by('day', 'start') }, [-168, -12]],
    ['align: end, from the first midnight to the next one', { series: by('day', 'end') }, [-156, 12]],
    ['align: middle, up to the noon of the last day', { span: { offset: '-6h' }, series: by('day') }, [-174, 0]],
    ['align: start, ending at midnight', { span: { end: 'day' }, series: by('day', 'start') }, [-156, -12]],
    // A day later in the week a year before: its last Monday is a Tuesday in this year
    ['with the weeks of last year', { graph_span: '28d', span: { offset: '+2d' }, series: by('week', 'start', { compare: '-1y' }) }, [-624, 12]],
    ['a line keeps the whole chart', { series: by('day', 'end', { type: 'line' }) }, [-168, 0]],
  ] as const)
    test(name, async ({ page }) => {
      await openStatistics(page, config);
      expect(await shownWindow(page)).toEqual(shown);
    });

  test('a chart shorter than a day still shows it whole', async ({ page }) => {
    await openStatistics(page, { graph_span: '6h', series: by('day', 'start') });
    const chart = (await page.locator('#graph svg.apexcharts-svg').boundingBox())!;
    const bar = (await page.locator('.apexcharts-bar-area').boundingBox())!;
    expect(bar.x).toBeGreaterThan(chart.x);
    expect(bar.x + bar.width).toBeLessThan(chart.x + chart.width);
  });

  test('the brush too', async ({ page }) => {
    await openStatistics(page, { experimental: { brush: true }, brush: { selection_span: '2d' }, series: by('day', 'end', { show: { in_brush: true } }) });
    const brush = await page.evaluate(
      ([NOW, HOUR]) => {
        const { minX, maxX } = (document.querySelector('apexcharts-card') as any)._apexBrush.getState();
        return [(minX - NOW) / HOUR, (maxX - NOW) / HOUR];
      },
      [NOW, HOUR],
    );
    expect(brush).toEqual([-156, 12]);
    // Its selection ends with it
    expect(await shownWindow(page)).toEqual([-36, 12]);
  });

  test.describe('in another time zone', () => {
    test.use({ timezoneId: 'America/New_York' });
    test("up to the day in progress in Home Assistant's", async ({ page }) => {
      await openHarness(page);
      await fakeStatistics(page, 2);
      await page.evaluate(() => {
        const { testHass } = window as any;
        testHass.config.time_zone = 'Europe/Paris';
        testHass.locale.time_zone = 'local';
      });
      await page.clock.setFixedTime(new Date(NOW + 11 * HOUR));
      await mountCard(page, { ...WEEK, span: { end: 'day' }, series: by('day', 'start') }, MASONRY);
      // The chart ends at midnight in New York, 6:00 in Paris: the last day started at 22:00 UTC
      expect(await shownWindow(page)).toEqual([-152, 10]);
    });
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

// The states' box takes back the margin around them: without states, there is none to take back
for (const mode of ['stacked', 'compact', 'table'])
  test(`the title is whole above no state: ${mode}`, async ({ page }) => {
    const series = [{ entity: 'sensor.temperature', show: { in_header: false } }];
    await open(page, { header: { show: true, show_states: true, title: 'Energy', mode }, series });
    const cut = await page.evaluate(() => {
      const root = document.querySelector('apexcharts-card')!.shadowRoot!;
      const bottom = (selector: string) => root.querySelector(selector)!.getBoundingClientRect().bottom;
      return bottom('#header__title') - bottom('#header');
    });
    expect(cut).toBeLessThanOrEqual(0.1);
  });

// The states' box takes back the margin around them, which compact ones don't have above and below
for (const [name, header] of Object.entries({ normal: {}, small: { size: 'small' }, large: { size: 'large' }, 'with a title': { title: 'Power' } }))
  test(`a compact header shows its names whole, down to the tail of a g: ${name}`, async ({ page }) => {
    const series = [{ entity: 'sensor.temperature', name: 'Energy', data_generator: 'return [[Date.now(), 1]];' }];
    await open(page, { header: { show: true, show_states: true, mode: 'compact', ...header }, series });
    const cut = await page.evaluate(() => {
      const root = document.querySelector('apexcharts-card')!.shadowRoot!;
      const box = (selector: string) => root.querySelector(selector)!.getBoundingClientRect();
      return { bottom: box('#state__name').bottom - box('#header').bottom, top: box('#header').top - box('#state__name').top };
    });
    expect(cut.bottom).toBeLessThanOrEqual(0.1);
    expect(cut.top).toBeLessThanOrEqual(0.1);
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

test.describe('category charts', () => {
  const ROOMS = [
    { entity: 'sensor.humidity', name: 'Kitchen' },
    { entity: 'sensor.temperature', name: 'Bedroom' },
    { entity: 'sensor.humidity', name: 'Office', transform: 'return x / 2;' },
  ];
  const levels = { name: 'Levels', entities: ROOMS };
  const tooltip = (page: Page) => page.locator('#graph .apexcharts-tooltip');
  /** The center of a shape on the page */
  const middle = async (page: Page, selector: string, n: number) => {
    const box = (await page.locator(`#graph ${selector}`).nth(n).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const hover = async (page: Page, selector: string, n: number) => {
    const { x, y } = await middle(page, selector, n);
    await page.mouse.move(x, y);
  };

  // What the mouse can be over: a slot of a bar chart, a point of a radar, a slice, a stage, a tile
  const SHAPES = {
    bar: '.apexcharts-bar-area',
    radar: '.apexcharts-marker',
    polarArea: '.apexcharts-pie-area',
    funnel: '.apexcharts-bar-area',
    treemap: '.apexcharts-treemap-rect',
  };
  for (const [chart_type, shape] of Object.entries(SHAPES))
    test(`a ${chart_type}'s tooltip shows the slot under the mouse, its name and its value`, async ({ page }) => {
      await open(page, { chart_type, series: [levels] });
      await hover(page, shape, ROOMS.findIndex((room) => room.name === 'Bedroom'));
      await expect(tooltip(page)).toHaveText(/^Bedroom\s*Levels\s*21\.4 °C$/);
    });

  test("a bar chart's tooltip lists the series that have a value in the slot", async ({ page }) => {
    const target = { name: 'Target', type: 'scatter', entities: [{ entity: 'sensor.temperature', name: 'Bedroom', transform: 'return 20;' }] };
    await open(page, { chart_type: 'bar', series: [levels, target] });
    await hover(page, SHAPES.bar, 1);
    await expect(tooltip(page)).toHaveText(/^Bedroom\s*Levels\s*21\.4 °C\s*Target\s*20 °C$/);
    await hover(page, SHAPES.bar, 0);
    await expect(tooltip(page)).toHaveText(/^Kitchen\s*Levels\s*58 %$/);
  });

  test('a tap on the state of an entry hides its series in a bar chart, its slice in a polar area', async ({ page }) => {
    const header = { show: true, show_states: true };
    await open(page, { chart_type: 'bar', header, series: [{ ...levels, show: { in_header: true } }, { entity: 'sensor.humidity', name: 'Panel' }] });
    const states = page.locator('#states__state');
    await expect(states).toHaveCount(4);
    const columns = () => page.locator(`#graph ${SHAPES.bar}`).evaluateAll((all) => all.filter((p) => p.getBoundingClientRect().height > 1).length);
    await expect.poll(columns).toBe(4);
    await states.first().click();
    await expect(states.first()).toHaveClass(/hidden/);
    // Panel's column only
    await expect.poll(columns).toBe(1);

    // Its slices are in the header by default, with their dots, in place of the legend
    await mountCard(page, { ...FAST, chart_type: 'polarArea', header, series: [levels] }, MASONRY);
    await expect(states).toHaveCount(3);
    await expect(states.nth(1)).toHaveText(/21\.4/);
    await expect(states.nth(1)).not.toHaveText(/Levels/);
    await expect(page.locator('.legend-dot')).toHaveCount(3);
    await expect(page.locator('#graph .apexcharts-legend-series')).toHaveCount(0);
    const slice = page.locator(`#graph ${SHAPES.polarArea}[j="1"]`);
    await expect(slice).toHaveAttribute('data:value', '21.4');
    await states.nth(1).click();
    await expect(slice).toHaveAttribute('data:value', '0');
    // Those a data_generator names too
    const named = { entity: 'sensor.temperature', unit: 'h', data_generator: "return [['TV', 2], ['Computer', 5], ['Oven', 1]];" };
    await mountCard(page, { ...FAST, chart_type: 'polarArea', header, series: [named] }, MASONRY);
    await expect(states).toHaveText([/2\s*h\s*TV/, /5\s*h\s*Computer/, /1\s*h\s*Oven/]);
    // Each in the colour of its slice
    const dots = await page.locator('.legend-dot').evaluateAll((all) => all.map((dot) => getComputedStyle(dot).backgroundColor));
    expect(new Set(dots).size).toBe(3);
    await expect(page.locator('#graph .apexcharts-legend-series')).toHaveCount(0);
    await expect(slice).toHaveAttribute('data:value', '5');
    await states.nth(1).click();
    await expect(slice).toHaveAttribute('data:value', '0');
    await expect(states.nth(1)).toHaveClass(/hidden/);
    await states.nth(1).click();
    await expect(slice).toHaveAttribute('data:value', '5');
    // Hovering one fades the others
    await states.nth(1).hover();
    const faded = () => page.locator('#graph .apexcharts-pie-series').evaluateAll((all) => all.map((s) => s.classList.contains('legend-mouseover-inactive')));
    await expect.poll(faded).toEqual([true, false, true]);
    await page.mouse.move(0, 0);
    await expect.poll(faded).toEqual([false, false, false]);
    // An empty slot of `categories`: its name, no unit
    await mountCard(page, { ...FAST, chart_type: 'polarArea', header, categories: ['TV', 'Fridge'], series: [named] }, MASONRY);
    await expect(states).toHaveText([/2\s*h\s*TV/, /^\s*N\/A\s*Fridge\s*$/, /5\s*h\s*Computer/, /1\s*h\s*Oven/]);
    await mountCard(page, { ...FAST, chart_type: 'polarArea', header, series: [named] }, MASONRY);
    // With the keyboard, as ApexCharts' legend
    await expect(states.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await states.nth(1).focus();
    for (const [key, value, pressed] of [['Enter', '0', 'false'], ['Space', '5', 'true']]) {
      await page.keyboard.press(key);
      await expect(slice).toHaveAttribute('data:value', value);
      await expect(states.nth(1)).toHaveAttribute('aria-pressed', pressed);
    }
  });

  test('the slices stay in the header when the card comes back to the page, and when a picked period loads', async ({ page }) => {
    const data_generator = "if (window.slow) await new Promise((done) => setTimeout(done, 700)); return [['TV', 2], ['Computer', 5], ['Oven', 1]];";
    const header = { show: true, show_states: true, position: 'bottom' };
    const range_selector = { presets: ['last_24h', 'last_7d'], default: 'last_24h' };
    await open(page, { chart_type: 'polarArea', header, range_selector, series: [{ entity: 'sensor.temperature', unit: 'h', data_generator }] });
    await expect(page.locator('#states__state')).toHaveCount(3);
    // What the header lists and where, on every frame until the data is there
    const seen = (action: 'back' | 'pick') =>
      page.evaluate(async (action) => {
        const w = window as any;
        const card = document.querySelector('apexcharts-card') as any;
        const count = () => card.shadowRoot.querySelectorAll('#states__state').length;
        const top = () => card.shadowRoot.querySelector('#states-box').getBoundingClientRect().top;
        const before = top();
        w.slow = true;
        if (action === 'pick') card.shadowRoot.querySelectorAll('.range-preset')[1].click();
        else {
          const cell = card.parentElement;
          card.remove();
          await new Promise((done) => setTimeout(done, 400));
          cell.append(card);
        }
        const counts = new Set<number>();
        let moved = 0;
        const until = performance.now() + 1500;
        while (performance.now() < until) {
          await new Promise(requestAnimationFrame);
          counts.add(count());
          moved = Math.max(moved, Math.abs(top() - before));
        }
        w.slow = false;
        return { counts: [...counts], moved };
      }, action);
    for (const action of ['pick', 'back'] as const) {
      const { counts, moved } = await seen(action);
      expect(counts, action).toEqual([3]);
      // A redraw of the chart may take a pixel for a frame
      expect(moved, action).toBeLessThan(2);
    }
  });

  test("the header names the series of several slots in place of the legend, on a line with the others' values", async ({ page }) => {
    const header = { show: true, show_states: true };
    const target = { name: 'Target', type: 'scatter', entities: [{ entity: 'sensor.temperature', name: 'Bedroom' }] };
    await open(page, { chart_type: 'bar', header, series: [levels, target, { entity: 'sensor.humidity', name: 'Panel' }] });
    const states = page.locator('#states__state');
    await expect(states).toHaveText([/^\s*Levels\s*$/, /^\s*Target\s*$/, /Panel/]);
    await expect(states.nth(2)).toHaveText(/58/);
    await expect(page.locator('#graph .apexcharts-legend-series')).toHaveCount(0);
    const lines = await page.locator('#state__name').evaluateAll((all) => all.map((name) => Math.round(name.getBoundingClientRect().bottom)));
    expect(new Set(lines).size, 'one line').toBe(1);
    // As a tap on the legend: its columns are hidden
    const columns = () => page.locator(`#graph ${SHAPES.bar}`).evaluateAll((all) => all.filter((p) => p.getBoundingClientRect().height > 1).length);
    await expect.poll(columns).toBe(4);
    await states.first().click();
    await expect(states.first()).toHaveClass(/hidden/);
    await expect.poll(columns).toBe(1);
    // Without dots, the names stay
    await mountCard(page, { ...FAST, chart_type: 'bar', header: { ...header, show_dots: false }, series: [levels, target] }, MASONRY);
    await expect(states).toHaveText([/^\s*Levels\s*$/, /^\s*Target\s*$/]);
    await expect(page.locator('.legend-dot')).toHaveCount(0);
    // No legend without a header either, unless apex_config asks for it
    const bare = { ...FAST, chart_type: 'bar', header: { show: false }, series: [levels, target] };
    await mountCard(page, bare, MASONRY);
    await expect.poll(columns).toBe(3);
    await expect(page.locator('#graph .apexcharts-legend-series')).toHaveCount(0);
    await mountCard(page, { ...bare, apex_config: { legend: { show: true } } }, MASONRY);
    await expect(page.locator('#graph .apexcharts-legend-text')).toHaveText(['Levels', 'Target']);
  });

  // Every hour of the last two days, its value the hour it is
  const hourly = 'return Array.from({ length: 48 }, (_, i) => new Date(end.getTime() - i * 3600000)).map((at) => [at.setMinutes(0, 0, 0), at.getHours()]);';
  const day = { entity: 'sensor.temperature', name: 'Hour', cycle: 'day', data_generator: hourly, group_by: { func: 'last' }, unit: 'h' };
  const names = (page: Page) => page.locator('#graph .apexcharts-xaxis-texts-g text tspan').evaluateAll((all) => all.map((t) => t.textContent).filter((name) => name));
  for (const [name, config] of Object.entries({
    columns: { series: [day] },
    'columns and a line': { series: [day, { ...day, name: 'Line', type: 'line' }] },
    'a line': { series: [{ ...day, type: 'line' }] },
    'the classic layout': { layout: 'classic', series: [day] },
    'the classic layout, a line': { layout: 'classic', series: [{ ...day, type: 'line' }] },
  }))
    test(`a cycle names the slots that fit under the axis, and the one under the mouse: ${name}`, async ({ page }) => {
      await open(page, { chart_type: 'bar', graph_span: '2d', hours_12: false, ...config });
      await expect.poll(() => names(page)).toEqual(['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00']);
      // 13:00, which has no name under the axis
      const box = (await page.locator('#graph .apexcharts-grid').first().boundingBox())!;
      const line = name.includes('a line') && name !== 'columns and a line';
      const x = box.x + box.width * (line ? 13 / 23 : 13.5 / 24);
      await page.mouse.move(x - 4, box.y + box.height / 2);
      await page.mouse.move(x, box.y + box.height / 2);
      await expect(tooltip(page)).toHaveText(/^13:00\s*Hour:?\s*13 h/);
    });

  // The cells of a heatmap that show, row by row from the top: their value and their colour
  const cells = (page: Page) =>
    page.locator('#graph .apexcharts-heatmap-rect').evaluateAll((all) => {
      const shown = all.map((cell) => ({ box: cell.getBoundingClientRect(), value: cell.getAttribute('val'), color: cell.getAttribute('fill') })).filter(({ box }) => box.width > 0);
      const rows = [...new Set(shown.map(({ box }) => Math.round(box.top)))].sort((x, y) => x - y);
      return rows.map((top) => shown.filter(({ box }) => Math.round(box.top) === top).map(({ value, color }) => ({ value: Number(value), color })));
    });

  test('a heatmap has its first row at the top, its highest value in the full color, and no cell without a value', async ({ page }) => {
    const data_generator = "return [['Kitchen', 'Door', 0], ['Kitchen', 'Light', 50], ['Hall', 'Light', 100]];";
    await open(page, { chart_type: 'heatmap', series: [{ entity: 'sensor.temperature', name: 'Battery', unit: '%', color: '#ff0000', data_generator }] });
    await expect.poll(async () => (await cells(page)).map((row) => row.map(({ value }) => value))).toEqual([[0, 50], [100]]);
    // From a tint to the color itself, once the cells stop moving
    await expect.poll(async () => (await cells(page)).flat().map(({ color }) => color)).toEqual(['#ffe8e8', '#ff7373', '#ff0000']);
    const texts = (selector: string) => page.locator(`#graph ${selector}`).evaluateAll((all) => all.map((text) => text.textContent).filter((text) => text));
    expect(await texts('.apexcharts-yaxis-label tspan')).toEqual(['Kitchen', 'Hall']);
    expect(await texts('.apexcharts-xaxis-label tspan')).toEqual(['Door', 'Light']);
    expect(await texts('.apexcharts-gradient-legend text')).toEqual(['0 %', '100 %']);
    await page.locator('#graph .apexcharts-heatmap-rect[val="50"]').hover();
    await expect(tooltip(page)).toHaveText(/^Kitchen · Light\s*Battery\s*50 %/);
  });

  test('the tooltip of a heatmap follows the mouse while another period loads', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // Its values: the day of the month
    const data_generator = `if (window.slow) await new Promise((done) => setTimeout(done, 4000));
      const points = []; for (let t = start.getTime(); t < end.getTime(); t += 3600000) points.push([t, new Date(t).getDate()]); return points;`;
    const range_selector = { presets: ['last_7d', 'last_30d'], default: 'last_7d' };
    await open(page, { chart_type: 'heatmap', range_selector, series: [{ entity: 'sensor.temperature', name: 'Day', cycle: 'day', rows: 'day', data_generator }] });
    await expect.poll(async () => (await cells(page)).length).toBe(7);
    await page.evaluate(() => ((window as any).slow = true));
    await page.locator('.range-preset').nth(1).click();
    for (const row of [4, 2]) {
      const cell = page.locator(`#graph .apexcharts-heatmap-rect[i="${row}"][j="5"]`);
      await cell.hover();
      await expect(tooltip(page)).toHaveText(new RegExp(`Day\\s*${await cell.getAttribute('val')} `));
    }
    expect(errors).toEqual([]);
    expect((await cells(page)).length, 'the period before still shows').toBe(7);
  });

  test('an xy chart draws its pairs, their trend line and a curve, and names both values of a point', async ({ page }) => {
    // y = 30 - 2x from 0 to 10
    const pairs = 'return Array.from({ length: 11 }, (_, i) => [i, 30 - 2 * i]);';
    const days = { entity: 'sensor.temperature', name: 'Days', unit: 'kWh', data_generator: pairs, x: { name: 'Outside', unit: '°C' }, trend: true };
    await open(page, { chart_type: 'xy', series: [days, { ...days, name: 'Curve', type: 'line', trend: false }] });
    const points = page.locator('#graph .apexcharts-marker[index="0"]');
    await expect(points).toHaveCount(11);
    const texts = (selector: string) => page.locator(`#graph ${selector}`).evaluateAll((all) => all.map((text) => text.textContent).filter((text) => text));
    expect(await texts('.apexcharts-xaxis-label tspan')).toEqual(['0', '2', '4', '6', '8', '10']);
    expect(await texts('.apexcharts-xaxis-title-text')).toEqual(['Outside (°C)']);
    // The trend line goes through its points, from the first to the last
    const ends = await page.evaluate(() => {
      const root = document.querySelector('apexcharts-card')!.shadowRoot!;
      const lines = [...root.querySelectorAll<SVGPathElement>('#graph .apexcharts-line')];
      const line = lines[lines.length - 1];
      const at = (length: number) => line.getPointAtLength(length).matrixTransform(line.getScreenCTM()!);
      const marks = [...root.querySelectorAll('#graph .apexcharts-marker[index="0"]')].map((mark) => mark.getBoundingClientRect());
      const [first, last] = [marks[0], marks[10]].map((mark) => ({ x: mark.left + mark.width / 2, y: mark.top + mark.height / 2 }));
      const [start, end] = [at(0), at(line.getTotalLength())];
      return [start.x - first.x, start.y - first.y, end.x - last.x, end.y - last.y].map(Math.abs);
    });
    for (const distance of ends) expect(distance).toBeLessThan(2);
    await points.nth(3).hover({ force: true });
    await expect(tooltip(page)).toHaveText(/Days\s*24 kWh\s*Outside\s*3 °C/);
  });

  test('the header of an xy chart is its legend: the names of its own points, which a tap hides', async ({ page }) => {
    const pairs = { entity: 'sensor.temperature', data_generator: 'return [[0, 1], [5, 9], [10, 12]];' };
    const config = { chart_type: 'xy', series: [{ ...pairs, name: 'Days', trend: true }, { ...pairs, name: 'Curve', type: 'line' }] };
    await open(page, config);
    const states = page.locator('#states__state');
    await expect(states).toHaveText([/^\s*Days\s*$/, /^\s*Curve\s*$/]);
    // Without the empty one of the trend line, hidden
    const legend = page.locator('#graph .apexcharts-legend-text').filter({ hasText: /./ });
    await expect(legend).toHaveCount(0);
    await expect.poll(() => drawnLines(page)).toBe(2);
    await states.first().click();
    await expect.poll(() => drawnLines(page)).toBe(1);
    // Nor without a header
    await mountCard(page, { ...FAST, ...config, header: { show: false } }, MASONRY);
    await expect.poll(() => drawnLines(page)).toBe(2);
    await expect(legend).toHaveCount(0);
    await mountCard(page, { ...FAST, ...config, apex_config: { legend: { show: true } } }, MASONRY);
    await expect(legend).toHaveText(['Days', 'Curve']);
  });

  test('an xy chart keeps the trend lines of the series it shows, isolated or shown again', async ({ page }) => {
    const pairs = { entity: 'sensor.temperature', data_generator: 'return [[0, 1], [5, 9], [10, 12]];', trend: true, show: { in_header: true } };
    const isolate = { header_actions: { tap_action: { action: 'isolate-series' } } };
    await open(page, { chart_type: 'xy', series: [{ ...pairs, ...isolate, name: 'A' }, { ...pairs, name: 'B' }] });
    await expect.poll(() => drawnLines(page)).toBe(2);
    await page.locator('#states__state').first().click();
    await expect.poll(() => drawnLines(page)).toBe(1);
    await page.locator('#states__state').last().click();
    await expect.poll(() => drawnLines(page)).toBe(2);
    // Under the mouse in the header, only the other series and its line fade
    await page.locator('#states__state').first().hover();
    await expect(page.locator('#graph .apexcharts-series.legend-mouseover-inactive')).toHaveCount(2);
  });

  test('an xy chart cuts the names of its axes that are longer than its plot, and has none with an empty one', async ({ page }) => {
    const long = { name: 'Weather station in the garden, average temperature', unit: 'kWh' };
    const serie = { entity: 'sensor.temperature', ...long, data_generator: 'return [[0, 1], [5, 9], [10, 12]];', x: { ...long, unit: '°C' } };
    const small = { kind: 'section', rows: 4, columns: 6, width: 242 } as const;
    await openHarness(page);
    await mountCard(page, { ...FAST, chart_type: 'xy', series: [serie] }, small);
    const title = (axis: string) => page.locator(`#graph .apexcharts-${axis}-title-text`);
    await expect(title('xaxis')).toHaveText(/^Weather.*… \(°C\)$/);
    await expect(title('yaxis')).toHaveText(/^Weather.*… \(kWh\)$/);
    const inside = async () => {
      const [card, x, y] = await Promise.all([page.locator('ha-card').boundingBox(), title('xaxis').boundingBox(), title('yaxis').boundingBox()]);
      return x!.x >= card!.x && x!.x + x!.width <= card!.x + card!.width && y!.y >= card!.y && y!.y + y!.height <= card!.y + card!.height;
    };
    expect(await inside()).toBe(true);
    // Wide enough again
    await mountCard(page, { ...FAST, chart_type: 'xy', series: [serie] }, MASONRY);
    await expect(title('xaxis')).toHaveText('Weather station in the garden, average temperature (°C)');
    // Without them, more room for the plot
    const plot = async () => (await page.locator('#graph .apexcharts-grid').first().boundingBox())!;
    const before = await plot();
    const none = { title: { text: '' } };
    await mountCard(page, { ...FAST, chart_type: 'xy', apex_config: { xaxis: none, yaxis: none }, series: [serie] }, MASONRY);
    await expect.poll(async () => (await plot()).width).toBeGreaterThan(before.width + 5);
    await expect.poll(async () => (await plot()).height).toBeGreaterThan(before.height + 5);
  });

  test('an xy chart keeps its tooltip inside a narrow card', async ({ page }) => {
    const names = { name: 'Living Room Sensor Temperature', unit: '°C' };
    const serie = { entity: 'sensor.temperature', ...names, data_generator: 'return Array.from({ length: 9 }, (_, i) => [i, i * 3]);', x: { ...names, name: 'Outdoor Sensor Temperature' } };
    await openHarness(page);
    await mountCard(page, { ...FAST, chart_type: 'xy', series: [serie] }, { kind: 'masonry', width: 300 });
    const points = page.locator('#graph .apexcharts-marker[index="0"]');
    await expect(points).toHaveCount(9);
    const card = (await page.locator('ha-card').boundingBox())!;
    for (const point of [0, 4, 8]) {
      await points.nth(point).hover({ force: true });
      await expect(tooltip(page)).toHaveText(new RegExp(`Outdoor Sensor Temperature\\s*${point} °C`));
      await expect
        .poll(async () => {
          const box = (await tooltip(page).boundingBox())!;
          return box.x >= card.x - 1 && box.x + box.width <= card.x + card.width + 1;
        })
        .toBe(true);
    }
  });

  test('an xy chart does not send the value under the mouse to its sync group as a time', async ({ page }) => {
    const pairs = 'return Array.from({ length: 11 }, (_, i) => [i, 30 - 2 * i]);';
    await open(page, { chart_type: 'xy', sync: { group: 'xy' }, series: [{ entity: 'sensor.temperature', data_generator: pairs }] });
    await page.evaluate(() => {
      const card = document.querySelector('apexcharts-card') as any;
      (window as any).sent = [];
      card._syncSend = (kind: string, value: unknown) => (window as any).sent.push([kind, value]);
    });
    await page.locator('#graph .apexcharts-marker[index="0"]').nth(3).hover({ force: true });
    await expect(tooltip(page)).toHaveText(/24/);
    await page.waitForTimeout(200);
    // Nor its zoom, turned on in apex_config
    await page.evaluate(() => {
      const chart = (document.querySelector('apexcharts-card') as any)._apexChart;
      chart.w.config.chart.events.zoomed(chart, { xaxis: { min: 2, max: 5 } });
    });
    expect(await page.evaluate(() => (window as any).sent.filter(([, value]: [string, unknown]) => value !== undefined))).toEqual([]);
  });

  test('a time chart in place of a bar chart has the tooltip of its own series', async ({ page }) => {
    await open(page, { chart_type: 'bar', series: [{ name: 'Rooms', entities: ROOMS.slice(0, 2) }] });
    await expect(page.locator(`#graph ${SHAPES.bar}`)).toHaveCount(2);
    await page.evaluate(() => {
      const card = document.querySelector('apexcharts-card') as any;
      const data_generator = 'return [[start.getTime(), 3], [end.getTime(), 3]];';
      card.setConfig({ ...card._givenConfig, chart_type: 'line', series: [{ entity: 'sensor.humidity', name: 'Own', data_generator }, { entity: 'sensor.temperature', name: 'Other', data_generator }] });
    });
    await expect(page.locator('#graph .apexcharts-line')).toHaveCount(2);
    const box = (await page.locator('#graph .apexcharts-grid').first().boundingBox())!;
    await page.mouse.move(box.x + box.width / 2 - 4, box.y + box.height / 2);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(tooltip(page)).toHaveText(/Own\s*3 %\s*Other\s*3 °C/);
  });

  test('a heatmap of the days, hour by hour, names the hours that fit', async ({ page }) => {
    const serie = { ...day, rows: 'day' };
    await open(page, { chart_type: 'heatmap', graph_span: '2d', hours_12: false, series: [serie] });
    await expect.poll(() => names(page)).toEqual(['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00']);
    // The cells grow in one after the other
    await expect.poll(async () => (await cells(page))[0]?.map(({ value }) => value)).toEqual(Array.from({ length: 24 }, (_, hour) => hour));
    await page.locator('#graph .apexcharts-heatmap-rect[val="13"]').first().hover();
    await expect(tooltip(page)).toHaveText(/· 13:00\s*Hour\s*13 h/);
  });

  // The build patch scripts/slot-lanes.mjs: ApexCharts keeps a place for every series in every slot
  test('the columns of a slot close up in its middle', async ({ page }) => {
    await open(page, { chart_type: 'bar', series: [{ name: 'A', entities: ROOMS.slice(0, 2) }, { name: 'B', entities: [ROOMS[0]] }] });
    const centers = await page.evaluate(() => {
      const root = document.querySelector('apexcharts-card')!.shadowRoot!;
      const center = (e: Element) => {
        const box = e.getBoundingClientRect();
        return box.left + box.width / 2;
      };
      const column = (i: number, j: number) => center(root.querySelector(`#graph .apexcharts-bar-area[index="${i}"][j="${j}"]`)!);
      const labels = [...root.querySelectorAll('#graph .apexcharts-xaxis-texts-g text')].map(center);
      return { kitchen: (column(0, 0) + column(1, 0)) / 2, kitchenLabel: labels[0], bedroom: column(0, 1), bedroomLabel: labels[1] };
    });
    expect(Math.abs(centers.kitchen - centers.kitchenLabel), 'both columns of Kitchen around its label').toBeLessThan(2);
    expect(Math.abs(centers.bedroom - centers.bedroomLabel), "Bedroom's only column on its label").toBeLessThan(2);
  });

  // The build patch scripts/radar-fit.mjs: ApexCharts draws a circle's room, a triangle used little more than half of it
  test('a radar fills the height of its chart', async ({ page }) => {
    await open(page, { chart_type: 'radar', series: [levels] });
    const { shape, chart } = await page.evaluate(() => {
      const root = document.querySelector('apexcharts-card')!.shadowRoot!;
      const height = (selector: string) => root.querySelector(selector)!.getBoundingClientRect().height;
      return { shape: height('#graph .apexcharts-radar-series'), chart: height('#graph svg.apexcharts-svg') };
    });
    expect(shape / chart).toBeGreaterThan(0.8);
  });

  // ApexCharts animates a radar from its size without data to its size, in a transform of the group of its series
  test('a radar with a z_index keeps its size: its series in order, not in a copy of their moving group', async ({ page }) => {
    const limit = { name: 'Limit', entity: 'sensor.temperature', transform: 'return 100;', z_index: -1, entities: ROOMS.map(({ name }) => ({ name })) };
    const animated = { chart: { animations: { enabled: true } } };
    await open(page, { chart_type: 'radar', header: { show: true, show_states: true }, apex_config: animated, series: [levels, limit] });
    const drawn = () =>
      page.evaluate(() => {
        const groups = [...document.querySelector('apexcharts-card')!.shadowRoot!.querySelectorAll('#graph .apexcharts-radar-series')];
        return groups.map((g) => ({
          scaled: /scale/.test(g.getAttribute('transform') ?? ''),
          series: [...g.querySelectorAll(':scope > .apexcharts-series')].map((serie) => serie.getAttribute('data:realIndex')),
        }));
      });
    await page.waitForTimeout(2000);
    expect(await drawn()).toEqual([{ scaled: false, series: ['1', '0'] }]);
  });
});

test('a series left out of the header keeps the dots of the others (#1423)', async ({ page }) => {
  await openHarness(page);
  await fakeHistory(page);
  const series = [SENSOR, { ...SENSOR, name: 'Hidden', show: { in_header: false } }];
  await mountCard(page, { ...FAST, series }, MASONRY);
  await expect(page.locator('#state__name')).toHaveCount(1);
  await expect(page.locator('#state__name .legend-dot')).toBeVisible();
  await mountCard(page, { ...FAST, series, header: { show_dots: false } }, MASONRY);
  await expect(page.locator('#state__name')).toHaveCount(1);
  await expect(page.locator('.legend-dot')).toHaveCount(0);
});

test('show_dots: true shows the dots with the other layouts too', async ({ page }) => {
  await openHarness(page);
  await fakeHistory(page);
  const config = { ...FAST, layout: 'classic', series: [SENSOR] };
  await mountCard(page, config, MASONRY);
  await expect(page.locator('#state__name')).toHaveCount(1);
  await expect(page.locator('.legend-dot')).toHaveCount(0);
  await mountCard(page, { ...config, header: { show_dots: true } }, MASONRY);
  await expect(page.locator('#state__name .legend-dot')).toBeVisible();
});

test('highlight_on_hover: true fades the other series with the other layouts too', async ({ page }) => {
  await openHarness(page);
  await fakeHistory(page);
  const card = (show = {}) => ({ ...FAST, layout: 'classic', series: [{ ...SENSOR, show }, { ...SENSOR, name: 'Other' }] });
  const faded = page.locator('.apexcharts-series.legend-mouseover-inactive');
  await mountCard(page, card(), MASONRY);
  await expect(page.locator('.apexcharts-series')).toHaveCount(2);
  await page.locator('#states__state').first().hover();
  await page.waitForTimeout(200);
  await expect(faded).toHaveCount(0);
  await page.mouse.move(0, 0);
  await mountCard(page, card({ highlight_on_hover: true }), MASONRY);
  await expect(page.locator('.apexcharts-series')).toHaveCount(2);
  await page.locator('#states__state').first().hover();
  await expect(faded).toHaveCount(1);
  await page.mouse.move(0, 0);
  await expect(faded).toHaveCount(0);
});
