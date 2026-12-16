import { Page } from '@playwright/test';
import fs from 'fs';
import path from 'node:path';

const FONTS = path.join(__dirname, '..', 'node_modules', '@fontsource', 'roboto', 'files');
// The card, built (`npm run build`), as Home Assistant loads it
const BUNDLE = process.env.BUNDLE ?? path.join(__dirname, '..', 'dist', 'apexcharts-card.js');

// Home Assistant's sections grid: rows of 56px, 8px apart (HA 2026.12)
export const ROW_HEIGHT = 56;
export const ROW_GAP = 8;
export const cellHeight = (rows: number) => rows * ROW_HEIGHT + (rows - 1) * ROW_GAP;

/** Where the card is: a cell of a sections view, of `rows` rows or as high as the card (`auto`), or a masonry column */
export type Container =
  | { kind: 'section'; rows: number | 'auto'; columns: number; width: number }
  | { kind: 'masonry'; width: number };

// Just enough Home Assistant for the card: the theme variables it reads, an `ha-card` with the styles and the title
// (`header` attribute) of HA's own (copied from HA 2026.12.1), and a `hass` with the entities of the tests.
const PAGE = `<!DOCTYPE html>
<html><head><style>
  html {
    --ha-font-family-body: Roboto, Noto, sans-serif;
    --primary-text-color: #141414;
    --secondary-text-color: #727272;
    --card-background-color: #fff;
    --divider-color: rgba(0, 0, 0, 0.12);
    --primary-color: #03a9f4;
    --accent-color: #ff9800;
    --ha-border-radius-lg: 12px;
    --ha-font-size-2xl: 24px;
    --ha-line-height-condensed: 1.2;
    --ha-font-weight-normal: 400;
    --ha-space-2: 8px;
    --ha-space-4: 16px;
    --ha-space-5: 20px;
    --ha-space-6: 24px;
  }
  /* As in HA 2026.12.1: 14px from the body, line-height 1.6 from hui-root */
  body { margin: 0; padding: 16px; font-family: var(--ha-font-family-body); font-size: 14px; -webkit-font-smoothing: antialiased; background: #fafafa; }
  #root { line-height: 1.6; }
  .cell { display: block; }
</style></head><body><div id="root"></div></body></html>`;

const HA_CARD = () => {
  class HaCard extends HTMLElement {
    static observedAttributes = ['header'];
    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      const style = new CSSStyleSheet();
      style.replaceSync(`
        :host { background: var(--ha-card-background, var(--card-background-color, white)); box-sizing: border-box;
          border-radius: var(--ha-card-border-radius, var(--ha-border-radius-lg)); border-width: var(--ha-card-border-width, 1px);
          border-style: solid; border-color: var(--ha-card-border-color, var(--divider-color, #e0e0e0));
          color: var(--primary-text-color); display: block; position: relative; }
        .card-header { color: var(--ha-card-header-color, var(--primary-text-color)); font-family: var(--ha-card-header-font-family, inherit);
          font-size: var(--ha-card-header-font-size, var(--ha-font-size-2xl)); letter-spacing: -0.012em;
          line-height: var(--ha-line-height-condensed); padding: var(--ha-space-5) var(--ha-space-4) var(--ha-space-6);
          font-weight: var(--ha-font-weight-normal); margin-block: 0px; display: block; }`);
      root.adoptedStyleSheets = [style];
      this.render();
    }
    attributeChangedCallback() {
      this.render();
    }
    get header() {
      return this.getAttribute('header');
    }
    set header(value: string | null) {
      if (value === null || value === undefined) this.removeAttribute('header');
      else this.setAttribute('header', value);
    }
    render() {
      const root = this.shadowRoot!;
      root.replaceChildren();
      const title = this.getAttribute('header');
      if (title) {
        const h1 = document.createElement('h1');
        h1.className = 'card-header';
        h1.textContent = title;
        root.append(h1);
      }
      root.append(document.createElement('slot'));
    }
  }
  customElements.define('ha-card', HaCard);

  // The page's errors: a test fails on the first one, without waiting for the chart
  const errors: string[] = ((window as any).testErrors = []);
  window.addEventListener('error', (e) => errors.push(String(e.error ?? e.message)));
  window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  const consoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(' '));
    consoleError(...args);
  };

  const state = (entity_id: string, value: string, attributes: Record<string, unknown> = {}) => ({
    entity_id,
    state: value,
    attributes,
    last_changed: new Date().toISOString(),
    last_updated: new Date().toISOString(),
  });
  (window as any).testHass = {
    states: {
      'sensor.temperature': state('sensor.temperature', '21.4', { unit_of_measurement: '°C', friendly_name: 'Temperature', device_class: 'temperature', state_class: 'measurement' }),
      'sensor.humidity': state('sensor.humidity', '58', { unit_of_measurement: '%', friendly_name: 'Humidity', device_class: 'humidity', state_class: 'measurement' }),
      'binary_sensor.door': state('binary_sensor.door', 'off', { friendly_name: 'Door', device_class: 'door' }),
    },
    entities: {},
    devices: {},
    areas: {},
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24', date_format: 'language', time_zone: 'server' },
    config: { time_zone: 'UTC', unit_system: { temperature: '°C' }, version: '2026.12.1' },
    themes: { darkMode: false },
    user: { id: 'test', name: 'Test', is_admin: true },
    callWS: async () => [],
    // HA's history: a timeline can't use data_generator. The door opens and closes every 3 hours.
    callApi: async (_method: string, url: string) => {
      const m = url.match(/^history\/period\/([^?]+)\?filter_entity_id=([^&]+).*?end_time=([^&]+)/);
      if (!m) return [];
      const [start, entity, end] = [new Date(decodeURIComponent(m[1])).getTime(), m[2], new Date(decodeURIComponent(m[3])).getTime()];
      const step = 3 * 3600 * 1000;
      const rows = [];
      for (let t = start, i = 0; t <= end; t += step, i++) {
        const at = new Date(t).toISOString();
        rows.push({ entity_id: entity, state: i % 2 ? 'on' : 'off', last_changed: at, last_updated: at });
      }
      return [rows];
    },
    // `events`: what the cards do when Home Assistant fires each one. `feeds`: the live histories they follow, with the
    // states of `callApi` first
    connection: {
      events: {} as Record<string, () => void>,
      feeds: new Set<{ entity: string; send: (message: unknown) => void }>(),
      subscribeMessage: async (send: (message: unknown) => void, message: any) => {
        if (message.type !== 'history/stream') return () => undefined;
        const hass = (window as any).testHass;
        const entity = message.entity_ids[0];
        const now = new Date().toISOString();
        const [rows = []] = await hass.callApi('GET', `history/period/${message.start_time}?filter_entity_id=${entity}&end_time=${now}`);
        const states = rows.map((row: any) => ({ s: row.state, a: row.attributes ?? {}, lu: Date.parse(row.last_updated) / 1000 }));
        const feed = { entity, send };
        hass.connection.feeds.add(feed);
        setTimeout(() => {
          send({ states: { [entity]: states }, start_time: 1 });
          send({ states: {}, start_time: 1 });
        });
        return () => hass.connection.feeds.delete(feed);
      },
      subscribeEvents: async (callback: () => void, event: string) => {
        (window as any).testHass.connection.events[event] = callback;
        return () => undefined;
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    },
  };
};

/** Opens the page with the card loaded, once per worker */
export async function openHarness(page: Page): Promise<void> {
  // Fixed time: the same dates, so the same axis labels, every run
  await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
  await page.setContent(PAGE);
  await page.evaluate(HA_CARD);
  // Home Assistant's font: the card's spacing follows its metrics, and no system has it in the same version
  const font = (weight: number) => {
    const file = path.join(FONTS, `roboto-latin-${weight}-normal.woff2`);
    return `@font-face { font-family: Roboto; font-weight: ${weight}; src: url(data:font/woff2;base64,${fs.readFileSync(file).toString('base64')}) format('woff2'); }`;
  };
  await page.addStyleTag({ content: font(400) + font(500) });
  await page.evaluate(() => Promise.all([document.fonts.load('400 16px Roboto'), document.fonts.load('500 16px Roboto')]));
  await page.addScriptTag({ path: BUNDLE, type: 'module' });
  await page.waitForFunction(() => !!customElements.get('apexcharts-card'));
}

/**
 * Puts a new card with `config` in `container`, as Home Assistant does (setConfig, hass, then in a section the
 * `grid` layout, then attached), and waits for its chart to be drawn
 */
export async function mountCard(page: Page, config: Record<string, unknown>, container: Container): Promise<void> {
  await page.evaluate(
    ({ config, container }) => {
      const root = document.getElementById('root')!;
      root.replaceChildren();
      (window as any).testErrors.length = 0;
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.style.width = `${container.width}px`;
      const card = document.createElement('apexcharts-card') as any;
      // No animation: with the clock stopped, ApexCharts would never finish drawing the lines
      const apex = (config.apex_config ?? {}) as any;
      const apex_config = { ...apex, chart: { ...apex.chart, animations: { enabled: false } } };
      const columns = container.kind === 'section' ? { columns: container.columns } : {};
      card.setConfig({ type: 'custom:apexcharts-card', ...config, apex_config, grid_options: columns });
      if (container.kind === 'section') {
        // Not fewer rows than the card asks for: Home Assistant's layout editor doesn't allow them
        const rows = container.rows === 'auto' ? 'auto' : Math.max(container.rows, card.getGridOptions().min_rows ?? 1);
        if (rows !== 'auto') cell.style.height = `${rows * 56 + (rows - 1) * 8}px`;
        card.setConfig({ type: 'custom:apexcharts-card', ...config, apex_config, grid_options: { ...columns, rows } });
      }
      card.hass = (window as any).testHass;
      if (container.kind === 'section') card.layout = 'grid';
      cell.append(card);
      root.append(cell);
    },
    { config, container },
  );
  const ready = await page.waitForFunction(
    () => {
    if ((window as any).testErrors.length) return { errors: (window as any).testErrors };
    const card = document.querySelector('apexcharts-card') as any;
    const root = card?.shadowRoot;
    if (!root) return false;
    // A card in error shows a warning, not a chart: that is a failure, reported by the test
    if (root.querySelector('hui-warning, .warning')) return true;
    const rangeBar = root.querySelector('ha-card.range-bar');
    if (rangeBar) return !!root.querySelector('.range');
    const svg = root.querySelector('#graph svg.apexcharts-svg');
    return !!svg && !card._updating && card._apexChart?.w?.globals?.dom?.Paper;
    },
    undefined,
    { timeout: 10000 },
  );
  const result = await ready.jsonValue();
  if (result && typeof result === 'object' && 'errors' in result)
    throw new Error(`the page has errors:\n${(result as { errors: string[] }).errors.join('\n')}`);
  // Settled: ApexCharts redraws after the card's size changes, later under load. Wait until the positions of the
  // card's parts stay the same for 5 frames in a row and the charts fit their boxes (at most 300 frames: the clock is stopped).
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const root = (document.querySelector('apexcharts-card') as any).shadowRoot as ShadowRoot;
        const signature = () =>
          [...root.querySelectorAll('ha-card, .wrapper > *, svg.apexcharts-svg, .apexcharts-inner, text')]
            .map((e) => {
              const r = e.getBoundingClientRect();
              return `${r.left.toFixed(1)},${r.top.toFixed(1)},${r.width.toFixed(1)},${r.height.toFixed(1)}`;
            })
            .join(';');
        let last = '';
        let same = 0;
        let frames = 0;
        const tick = () => {
          const now = signature();
          same = now === last ? same + 1 : 0;
          last = now;
          // ApexCharts follows its container's size 150ms after it changes: frames alone can miss it
          // In a section, the chart is also as high as its box (#graph grows with the chart: not that one)
          const graphBox = root.querySelector('ha-card.section #graph-box');
          const fitted =
            [...root.querySelectorAll('.apexcharts-canvas')].every(
              (c) => Math.abs(c.getBoundingClientRect().width - c.parentElement!.getBoundingClientRect().width) < 0.5,
            ) &&
            (!graphBox ||
              Math.abs(
                (root.querySelector('#graph .apexcharts-canvas')?.getBoundingClientRect().height ?? 0) -
                  graphBox.getBoundingClientRect().height,
              ) < 0.5);
          if ((same >= 5 && fitted) || ++frames > 300) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}
