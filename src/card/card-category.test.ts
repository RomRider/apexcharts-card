import { beforeAll, describe, expect, it, vi } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';

// The slots of a bar chart drawn by the card, from the current states (no history). Same browser stubs as card-hass.test.ts
let Card: any;
beforeAll(async () => {
  const g = globalThis as any;
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  g.getComputedStyle ??= () => ({ getPropertyValue: () => '' });
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  await import('../apexcharts-card');
  Card = g.customElements.get('apexcharts-card');
});

const state = (entity_id: string, value: string, friendly_name: string) => ({
  entity_id,
  state: value,
  attributes: { friendly_name },
  last_updated: '2026-12-23T10:00:00Z',
  last_changed: '2026-12-23T10:00:00Z',
});
const hass = {
  states: {
    'sensor.kitchen': state('sensor.kitchen', '21', 'Kitchen'),
    'sensor.bedroom': state('sensor.bedroom', '19', 'Bedroom'),
    'sensor.panel': state('sensor.panel', '7', 'Panel'),
  },
  language: 'en',
  locale: {},
  config: { time_zone: 'UTC' },
} as unknown as HomeAssistant;

const drawn = async (card: Record<string, unknown>) => {
  const c = new Card();
  c._initialLoad = vi.fn();
  c.setConfig({ type: 'custom:apexcharts-card', chart_type: 'bar', ...card });
  c.hass = hass;
  const { start, end } = c._getSpanDates();
  await Promise.all(c._graphs.map((graph: any) => graph?._updateHistory(start, end)));
  return { card: c, ...c._categoryData() };
};

describe('a bar chart', () => {
  it('draws a series with entities and a series of its own in their slots', async () => {
    const { slots, card } = await drawn({
      series: [
        { name: 'Temperature', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom', name: 'Room' }] },
        { entity: 'sensor.panel' },
      ],
    });
    expect(slots).toEqual({
      labels: ['Kitchen', 'Room', 'Panel'],
      data: [
        [21, 19, null],
        [null, null, 7],
      ],
      sources: [
        [2, 3, undefined],
        [undefined, undefined, 1],
      ],
    });
    // The unit and the states of a value are those of its entry
    expect(card._slotSerie(0, 1)).toBe(card._config.series[3]);
    expect(card._slotSerie(1, 2)).toBe(card._config.series[1]);
    expect(card._slotSerie(1, 0)).toBeUndefined();
    // The series with entities loads nothing of its own
    expect(card._graphs.map((graph: unknown) => !!graph)).toEqual([false, true, true, true]);
  });

  it("warns of no missing entity for a series with entities, which takes its first entry's", async () => {
    const { card } = await drawn({ series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }] }] });
    expect(card._warning).toBe(false);
    expect(card._entities[0]).toBe(hass.states['sensor.kitchen']);
    const missing = await drawn({ series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.none' }] }] });
    expect(missing.card._warning).toBe(true);
  });

  it('starts with the categories', async () => {
    const { slots } = await drawn({ categories: ['Garage', 'Room'], series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom', name: 'Room' }] }] });
    expect(slots).toEqual({ labels: ['Garage', 'Room', 'Kitchen'], data: [[null, 19, 21]], sources: [[undefined, 2, 1]] });
  });
});
