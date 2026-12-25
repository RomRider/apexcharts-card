import { describe, expect, it } from 'vitest';
import { ChartCardConfig, ChartCardSeriesConfig } from '../types/types';
import { headerHighlights, headerShowsDots } from './modern';

describe('headerShowsDots', () => {
  const config = (extra = {}, header = {}) =>
    ({
      layout: 'modern',
      header: { show: true, show_states: true, ...header },
      series_in_graph: [{ index: 0, entity: 'sensor.a', show: { in_header: true } }],
      ...extra,
    }) as unknown as ChartCardConfig;

  it('is on with the modern layout', () => {
    expect(headerShowsDots(config())).toBe(true);
    expect(headerShowsDots(config({}, { show_dots: true }))).toBe(true);
  });

  it('stays on when a series of the chart is not in the header (#1423)', () => {
    const series_in_graph = [
      { index: 0, entity: 'sensor.a', show: { in_header: true } },
      { index: 1, entity: 'sensor.b', type: 'rangeArea', show: { in_header: false } },
    ];
    expect(headerShowsDots(config({ series_in_graph }))).toBe(true);
  });

  it('is on with compared copies, which stay out of the header', () => {
    const series_in_graph = [
      { index: 0, entity: 'sensor.a', show: { in_header: true } },
      { index: 1, entity: 'sensor.a', compare_of: 0, show: { in_header: false } },
    ];
    expect(headerShowsDots(config({ series_in_graph }))).toBe(true);
  });

  it('is on for the category charts too, whatever their series', () => {
    const rooms = { index: 0, entities: [{}], show: { in_header: true } };
    const week = { index: 0, entity: 'sensor.a', cycle: 'week', show: { in_header: true } };
    const hidden = { index: 0, entity: 'sensor.a', show: { in_header: false } };
    const entry = (in_header: boolean) => ({ index: 1, entry_of: 0, show: { in_chart: false, in_header } });
    for (const chart_type of ['bar', 'radar', 'polarArea', 'funnel', 'treemap']) {
      for (const serie of [rooms, week, hidden]) {
        const card = { chart_type, series_in_graph: [serie], series: [serie, entry(true), entry(false)] };
        expect(headerShowsDots(config(card))).toBe(true);
        expect(headerShowsDots(config(card, { show_dots: false }))).toBe(false);
      }
    }
  });

  it('is off with show_dots: false', () => {
    expect(headerShowsDots(config({}, { show_dots: false }))).toBe(false);
  });

  it('is off with the other layouts, unless show_dots is true', () => {
    for (const layout of ['classic', 'minimal']) {
      expect(headerShowsDots(config({ layout }))).toBe(false);
      expect(headerShowsDots(config({ layout }, { show_dots: true }))).toBe(true);
    }
  });
});

describe('headerHighlights', () => {
  const highlights = (layout: string, highlight_on_hover?: boolean) =>
    headerHighlights({ layout } as ChartCardConfig, { show: { highlight_on_hover } } as ChartCardSeriesConfig);

  it('is on by default with the modern layout only', () => {
    expect([highlights('modern'), highlights('classic'), highlights('minimal')]).toEqual([true, false, false]);
  });

  it('follows highlight_on_hover with every layout', () => {
    for (const layout of ['modern', 'classic', 'minimal']) {
      expect([highlights(layout, true), highlights(layout, false)]).toEqual([true, false]);
    }
  });
});
