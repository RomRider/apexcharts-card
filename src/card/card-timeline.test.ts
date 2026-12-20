import { beforeAll, describe, expect, it, vi } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';

// The rows and the header of a timeline whose data_generator goes into the future. Same browser stubs as card-hass.test.ts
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

const HOUR = 3600000;
const NOW = new Date('2026-12-15T12:00:00Z').getTime();
const hass = {
  states: { 'sensor.a': { entity_id: 'sensor.a', state: 'ok', attributes: {}, last_updated: '', last_changed: '' } },
  language: 'en',
  locale: {},
  config: { time_zone: 'UTC' },
  formatEntityState: (_: unknown, state: string) => state.toUpperCase(),
} as unknown as HomeAssistant;

// cheap from 10:00, expensive from 14:00, cheap again from 18:00
const drawn = async (serie: Record<string, unknown>) => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  try {
    const c = new Card();
    c._initialLoad = vi.fn();
    const data_generator = `const now = ${NOW}; const h = ${HOUR};
      return [[now - 2 * h, 'cheap'], [now + 2 * h, 'expensive'], [now + 6 * h, 'cheap']];`;
    c.setConfig({
      type: 'custom:apexcharts-card',
      chart_type: 'timeline',
      graph_span: '1d',
      span: { start: 'day' },
      series: [{ entity: 'sensor.a', data_generator, ...serie }],
    });
    c.hass = hass;
    const { start, end } = c._getSpanDates();
    await c._graphs[0]._updateHistory(start, end);
    const [row] = c._timelineSeries(start, end, new Date(NOW), ['A']);
    return {
      bars: row.data.map(({ y, label }: any) => [(y[0] - NOW) / HOUR, Math.round((y[1] - NOW) / HOUR), label]),
      header: c._headerText[0]?.label,
    };
  } finally {
    vi.useRealTimers();
  }
};

describe('a timeline with a data_generator', () => {
  const ended = [
    [-2, 2, 'CHEAP'],
    [2, 6, 'EXPENSIVE'],
  ];

  it('draws the future states, the last one only with extend_to: end', async () => {
    expect((await drawn({})).bars).toEqual(ended);
    expect((await drawn({ extend_to: false })).bars).toEqual(ended);
    expect((await drawn({ extend_to: 'end' })).bars).toEqual([...ended, [6, 12, 'CHEAP']]);
  });

  it.each([
    [true, 'CHEAP'],
    ['before_now', 'CHEAP'],
    ['after_now', 'EXPENSIVE'],
    ['raw', 'OK'],
  ])('shows the state in_header: %s asks for', async (in_header, label) => {
    expect((await drawn({ show: { in_header } })).header).toBe(label);
  });

  it("reads before_now at the series' own time, before its offset", async () => {
    expect((await drawn({ offset: '+3h', show: { in_header: 'before_now' } })).header).toBe('EXPENSIVE');
  });

  it("shows Home Assistant's text of the raw state, whatever the transform", async () => {
    expect((await drawn({ transform: 'return x;', show: { in_header: 'raw' } })).header).toBe('OK');
  });
});
