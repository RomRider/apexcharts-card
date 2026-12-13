import { beforeAll, describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';

// Just enough browser for the card to load in Node: the test only uses its setConfig and hass setter
let Card: any;
beforeAll(async () => {
  const g = globalThis as any;
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  await import('../apexcharts-card');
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
