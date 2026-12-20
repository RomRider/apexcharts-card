import { beforeAll, describe, expect, it, vi } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';

// Just enough browser for the card to load in Node: the test only uses its setConfig and hass setter
let Card: any;
// How many times the card wrote to the console while its file was loading, then once it was loaded
const logged = { loading: -1, loaded: -1 };
beforeAll(async () => {
  const g = globalThis as any;
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  await import('../apexcharts-card');
  logged.loading = info.mock.calls.length;
  vi.advanceTimersByTime(0);
  logged.loaded = info.mock.calls.length;
  vi.useRealTimers();
  info.mockRestore();
  Card = g.customElements.get('apexcharts-card');
});

const hassWith = (state: string) =>
  ({
    states: { 'sensor.a': { entity_id: 'sensor.a', state, attributes: {}, last_updated: '', last_changed: '' } },
    language: 'en',
    locale: {},
    config: { time_zone: 'UTC' },
  }) as unknown as HomeAssistant;

const card = () => {
  const c = new Card();
  c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a' }] });
  return c;
};

// A console call while the file loads makes Chromium parse all of it a second time
describe('the version in the console', () => {
  it('is written once the card is loaded, not while it loads', () => {
    expect(logged).toEqual({ loading: 0, loaded: 1 });
  });
});

describe('a statistic without an entity whose look-up fails', () => {
  it('is looked up again, at most once a minute', async () => {
    vi.useFakeTimers();
    try {
      const callWS = vi.fn().mockRejectedValue(new Error('Connection lost'));
      const c = new Card();
      // No browser to draw the chart in
      c._initialLoad = vi.fn();
      c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'gazpar:gas', statistics: { type: 'change' } }] });
      const update = async () => {
        c.hass = { ...hassWith('1'), callWS };
        await vi.advanceTimersByTimeAsync(0);
      };
      await update();
      await update();
      expect(callWS).toHaveBeenCalledTimes(1);
      expect(c._warning).toBe(true);
      await vi.advanceTimersByTimeAsync(60000);
      await update();
      await update();
      expect(callWS).toHaveBeenCalledTimes(2);
      callWS.mockResolvedValue([{ statistic_id: 'gazpar:gas', name: 'Gas' }]);
      await vi.advanceTimersByTimeAsync(60000);
      await update();
      expect(c._warning).toBe(false);
      await vi.advanceTimersByTimeAsync(60000);
      await update();
      expect(callWS).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });
});

// Some containers, like Tabbed Card, set hass to undefined while they build their cards
describe('hass set to undefined', () => {
  it('is ignored before the first hass', () => {
    const c = card();
    expect(() => (c.hass = undefined)).not.toThrow();
    c.hass = hassWith('1');
    expect(c._hass.states['sensor.a'].state).toBe('1');
  });

  it('keeps the last hass', () => {
    const c = card();
    c.hass = hassWith('1');
    expect(() => (c.hass = undefined)).not.toThrow();
    expect(c._hass.states['sensor.a'].state).toBe('1');
    c.hass = hassWith('2');
    expect(c._hass.states['sensor.a'].state).toBe('2');
  });
});

describe('the first day of the week', () => {
  const start = (first_weekday: string, extra: object) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
    try {
      const c = new Card();
      c._initialLoad = vi.fn();
      c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a' }], ...extra });
      const hass = hassWith('1') as any;
      c.hass = { ...hass, locale: { language: 'en', first_weekday, time_zone: 'server' } };
      return [c._getSpanDates().start.toISOString().slice(0, 10), c._rangeLabel().replace(/\s/g, ' ')];
    } finally {
      vi.useRealTimers();
    }
  };

  it("is the Home Assistant profile's, for span and for the built-in week", () => {
    const span = { graph_span: '1w', span: { start: 'week' } };
    const preset = { range_selector: { presets: ['this_week'], navigation: true } };
    const monday = { range_selector: { presets: [{ name: 'this_week', config: { span: { start: 'isoWeek' } } }] } };
    expect(start('sunday', monday)[0]).toBe('2026-12-14');
    for (const config of [span, preset]) {
      expect(start('sunday', config)).toEqual(['2026-12-13', 'Dec 13 – 19']);
      expect(start('monday', config)).toEqual(['2026-12-14', 'Dec 14 – 20']);
    }
  });
});

describe('chart_type: line', () => {
  const series = (chart_type?: string) => {
    const c = new Card();
    c.setConfig({
      type: 'custom:apexcharts-card',
      graph_span: '1d',
      ...(chart_type ? { chart_type } : {}),
      series: [
        { entity: 'sensor.a', type: 'area', compare: true },
        { entity: 'sensor.a', type: 'column' },
      ],
    });
    return c._config.series.map((serie: any) => [serie.type, serie.offset]);
  };

  it('is the same as leaving chart_type out (#1378)', () => {
    expect(series('line')).toEqual(series());
    expect(series().map(([type]: string[]) => type)).toEqual(['area', 'column', 'area']);
  });
});

// Numbers are numbers and words are states, whatever the state of the entity
describe('the header of an entity that is on', () => {
  const header = async (serie: object, in_header: boolean | string = true) => {
    const c = new Card();
    c._initialLoad = vi.fn();
    c.setConfig({
      type: 'custom:apexcharts-card',
      cache: false,
      series: [{ entity: 'sensor.a', unit: 'h', ...serie, show: { in_header } }],
    });
    const callApi = async () => [[{ state: 'on', last_updated: new Date(0), last_changed: new Date(0) }]];
    c.hass = { ...hassWith('on'), callApi, formatEntityState: (_: unknown, state: string) => `«${state}»` };
    await c._graphs[0]._updateHistory(new Date(0), new Date(1000));
    if (in_header !== 'raw') c._headerState = [c._graphs[0].lastState];
    const text = (part: any): string =>
      part?.values ? part.values.map(text).join('') : typeof part === 'string' || typeof part === 'number' ? String(part) : '';
    return text(c._renderStateValue(c._config.series[0]));
  };
  const transform = { transform: "return x === 'on' ? 1 : 0;" };

  it('shows the numbers of a data_generator and a transform with their unit', async () => {
    expect(await header({ data_generator: 'return [[start, 1]];' })).toContain('1h');
    expect(await header(transform)).toContain('1h');
  });

  it('shows the words of a data_generator, and the states without a transform, as states', async () => {
    expect(await header({ data_generator: "return [[start, 'on']];" })).toContain('«on»');
    expect(await header({})).toContain('«on»');
  });

  it("shows the entity's state with in_header: raw", async () => {
    expect(await header({ data_generator: 'return [[start, 5]];' }, 'raw')).toContain('«on»');
    expect(await header(transform, 'raw')).toContain('«on»');
  });

  it('shows the names the state_map gives to numbers, without the unit', async () => {
    const state_map = { 0: { label: 'Closed' }, 1: { label: 'Open' } };
    const shown = await header({ ...transform, state_map });
    expect(shown).toContain('Open');
    expect(shown).not.toContain('Openh');
    expect(await header({ transform: 'return 2;', state_map })).toContain('2h');
  });

  it('names the stats that are values of the series', () => {
    const c = new Card();
    c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a', state_map: { 2: { label: 'Boost' } } }] });
    c.hass = hassWith('2');
    const stat = (name: string) => c._statText(c._config.series[0], name, 2);
    expect([stat('max'), stat('avg')]).toEqual(['Boost', '2']);
  });
});
