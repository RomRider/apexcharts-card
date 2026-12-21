import { beforeAll, describe, expect, it, vi } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';

// Just enough browser for the card to load in Node (see card-hass.test.ts)
let Card: any;
beforeAll(async () => {
  const g = globalThis as any;
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  g.window.getComputedStyle ??= () => ({ getPropertyValue: () => '#dbdbdb' });
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  await import('../apexcharts-card');
  Card = g.customElements.get('apexcharts-card');
});

const hass = {
  states: { 'sensor.a': { entity_id: 'sensor.a', state: 'off', attributes: {}, last_updated: '', last_changed: '' } },
  language: 'en',
  locale: {},
  config: { time_zone: 'UTC' },
} as unknown as HomeAssistant;

// A grey where both rules differ, on each kind of label
const GREY = '#9e9e9e';
const cardWith = (config: Record<string, unknown>) => {
  const c = new Card();
  c._initialLoad = vi.fn();
  c.setConfig({ type: 'custom:apexcharts-card', ...config });
  c.hass = hass;
  return c;
};
const start = new Date(0);
const end = new Date(3600e3);

const labels: Record<string, (config: Record<string, unknown>) => string[]> = {
  now: (config) => {
    const c = cardWith({ now: { show: true, label: 'Now', color: GREY }, series: [{ entity: 'sensor.a' }], ...config });
    return c._computeNowAnnotation(start).xaxis.map((line: any) => line.label.style.color);
  },
  'show.extremas': (config) => {
    const c = cardWith({ series: [{ entity: 'sensor.a', color: GREY, show: { extremas: 'max' } }], ...config });
    c._graphs = [{ minMaxWithTimestamp: () => ({ min: [1, 2], max: [2, 9] }) }];
    return c._computeMinMaxPointsAnnotations(start, end).points.map((point: any) => point.label.style.color);
  },
  'show.chart_stats': (config) => {
    const c = cardWith({ series: [{ entity: 'sensor.a', color: GREY, show: { chart_stats: ['avg'] } }], ...config });
    c._seriesStats = () => [5];
    return c._computeStatLines(start, end, []).yaxis.map((line: any) => line.label.style.color);
  },
  'a timeline bar': (config) => {
    const c = cardWith({ chart_type: 'timeline', series: [{ entity: 'sensor.a', state_map: { off: { color: GREY } } }], ...config });
    c._graphs = [{ states: [[0, 'off']] }];
    return c._timelineSeries(start, end, end, ['A'])[0].data.map((bar: any) => bar.textColor);
  },
};

describe('ha_label_contrast', () => {
  it.each(Object.keys(labels))('picks the text color of %s', (kind) => {
    expect(labels[kind]({})).toEqual(['#000']);
    expect(labels[kind]({ ha_label_contrast: false })).toEqual(['#000']);
    expect(labels[kind]({ ha_label_contrast: true })).toEqual(['#fff']);
  });

  it('refuses another value', () => {
    expect(() => cardWith({ ha_label_contrast: 'white', series: [{ entity: 'sensor.a' }] })).toThrow(/ha_label_contrast/);
  });
});
