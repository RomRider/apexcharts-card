import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';

// `[[[ ]]]` code runs again when the card shows another window (#1317). Same browser stubs as card-hass.test.ts
let Card: any;
const g = globalThis as any;
beforeAll(async () => {
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  // The chart is never drawn here
  g.requestAnimationFrame ??= () => 0;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  await import('../apexcharts-card');
  Card = g.customElements.get('apexcharts-card');
});

const hass = {
  states: { 'sensor.a': { entity_id: 'sensor.a', state: '1', attributes: {}, last_updated: '', last_changed: '' } },
  language: 'en',
  locale: {},
  config: { time_zone: 'UTC' },
  connection: {},
} as unknown as HomeAssistant;

// The code counts its runs and gives the period the test asks for
const codePeriod = "[[[ globalThis.codeRuns++; return globalThis.codePeriod; ]]]";
beforeEach(() => {
  g.codeRuns = 0;
  g.codePeriod = 'hour';
});

const cardWith = (config: Record<string, unknown>) => {
  const c = new Card();
  c.setConfig({ type: 'custom:apexcharts-card', ...config });
  c.hass = hass;
  return c;
};

const DAY = 86400000;

describe('energy_date_selection', () => {
  const config = {
    energy_date_selection: true,
    series: [{ entity: 'sensor.a', statistics: { type: 'mean', period: codePeriod } }],
  };

  it('runs the code again for new dates, and uses what it gives', () => {
    const c = cardWith(config);
    const runs = g.codeRuns;
    g.codePeriod = 'day';
    c._energyChanged({ start: new Date(0), end: new Date(30 * DAY - 1) });
    expect(g.codeRuns).toBeGreaterThan(runs);
    expect(c._config.series[0].statistics.period).toBe('day');
    expect(c._config.graph_span).toBe('30d');
  });

  it("doesn't run it again for the same dates", () => {
    const c = cardWith(config);
    c._energyChanged({ start: new Date(0), end: new Date(DAY - 1) });
    const runs = g.codeRuns;
    c._energyChanged({ start: new Date(0), end: new Date(DAY - 1) });
    expect(g.codeRuns).toBe(runs);
  });
});

describe('range_selector', () => {
  const config = {
    range_selector: { presets: ['last_24h', 'last_7d'], navigation: {} },
    series: [{ entity: 'sensor.a', statistics: { type: 'mean', period: codePeriod } }],
  };

  it('runs the code again when a preset is picked, and shows that preset', () => {
    const c = cardWith(config);
    const runs = g.codeRuns;
    c._pickRange('last_7d');
    expect(g.codeRuns).toBeGreaterThan(runs);
    expect(c._rangePreset).toBe('last_7d');
    expect(c._config.graph_span).toBe('7d');
  });

  it('runs the code again when the arrows move, and stays where they moved it', () => {
    const c = cardWith(config);
    const runs = g.codeRuns;
    c._moveRange(-2);
    expect(g.codeRuns).toBeGreaterThan(runs);
    expect(c._rangeShift).toBe(-2);
    expect(c._rangePreset).toBe('last_24h');
  });

  it("doesn't go through setConfig again without code", () => {
    const c = cardWith({ ...config, series: [{ entity: 'sensor.a', statistics: { type: 'mean' } }] });
    const setConfig = vi.spyOn(c, 'setConfig');
    c._pickRange('last_7d');
    c._moveRange(-1);
    expect(setConfig).not.toHaveBeenCalled();
    expect(c._rangePreset).toBe('last_7d');
  });
});
