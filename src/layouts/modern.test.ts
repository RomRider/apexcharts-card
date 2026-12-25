import { describe, expect, it } from 'vitest';
import { ChartCardConfig } from '../types/types';
import { headerShowsDots } from './modern';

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
