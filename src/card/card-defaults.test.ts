import { describe, expect, it } from 'vitest';
import { ChartCardSeriesConfig } from '../types/types';
import { ChartCardExternalConfig } from '../types/types-config';
import { applyAllSeriesConfig, configError, fillSeries, withCardDefaults } from './card-defaults';

describe('withCardDefaults', () => {
  it('shows the modern layout and a header with the colored states', () => {
    expect(withCardDefaults({ series: [] })).toMatchObject({
      layout: 'modern',
      header: { show: true, show_states: true, colorize_states: true },
      graph_span: '24h',
      cache: true,
      show: { loading: true },
    });
  });

  it("keeps the card's own options", () => {
    const config = withCardDefaults({ layout: 'classic', header: { show: false, title: 'T' }, series: [] });
    expect(config.layout).toBe('classic');
    expect(config.header).toEqual({ show: false, title: 'T', show_states: true, colorize_states: true });
  });
});

const card = (config: Record<string, unknown>) => ({ type: 'custom:apexcharts-card', series: [], ...config }) as unknown as ChartCardExternalConfig;

describe('applyAllSeriesConfig', () => {
  it('gives its options to every series, which keep their own', () => {
    const config = card({
      all_series_config: { type: 'area', group_by: { func: 'avg', duration: '1h' } },
      series: [{ entity: 'sensor.a' }, { entity: 'sensor.b', type: 'line', group_by: { func: 'max' } }],
    });
    applyAllSeriesConfig(config);
    expect(config.series).toEqual([
      { entity: 'sensor.a', type: 'area', group_by: { func: 'avg', duration: '1h' } },
      { entity: 'sensor.b', type: 'line', group_by: { func: 'max', duration: '1h' } },
    ]);
    // Copies: a series filled in later doesn't change the others
    expect(config.series[0].group_by).not.toBe(config.all_series_config?.group_by);
  });

  it('leaves the series alone without it', () => {
    const series = [{ entity: 'sensor.a' }];
    const config = card({ series });
    applyAllSeriesConfig(config);
    expect(config.series).toBe(series);
  });
});

describe('configError', () => {
  it('gives the first mistake, or nothing', () => {
    expect(configError(card({ series: [{ entity: 'sensor.a' }] }))).toBeUndefined();
    expect(configError(card({ zoom: true, series: [{ entity: 'sensor.a', show: { in_brush: true } }] }))).toMatch(/^zoom:/);
    expect(configError(card({ chart_type: 'timeline', series: [{ entity: 'sensor.a', show: { in_brush: true } }] }))).toMatch(/timeline/);
    expect(configError(card({ chart_type: 'bar', now: { show: true }, series: [{ entity: 'sensor.a' }] }))).toBe(
      'now is not supported with chart_type: bar',
    );
  });

  it('needs no entity on a series with entities: its entries have theirs', () => {
    const series = [{ name: 'T', entities: [{ entity: 'sensor.a' }] }];
    expect(configError(card({ chart_type: 'bar', series }))).toBeUndefined();
  });

  it('refuses two series with the same id, not the compared periods that copy it', () => {
    const series = [{ entity: 'sensor.a', id: 'a' }, { entity: 'sensor.b', id: 'b' }, { entity: 'sensor.c', id: 'a' }];
    expect(configError(card({ series }))).toMatch(/series\[2\].id: 'a' is already the id of series\[0\]/);
    const copy = { entity: 'sensor.a', id: 'a', compare_of: 0 };
    expect(configError(card({ series: [series[0], series[1], copy] }))).toBeUndefined();
  });
});

describe('fillSeries', () => {
  const filled = (serie: Record<string, unknown>, chartType?: string, graphSpan = '24h') => {
    const copy = { entity: 'sensor.a', ...serie } as unknown as ChartCardSeriesConfig;
    fillSeries(copy, 2, chartType as Parameters<typeof fillSeries>[2], graphSpan);
    return copy;
  };

  it('fills in what a series leaves out', () => {
    expect(filled({})).toMatchObject({
      index: 2,
      type: 'line',
      extend_to: 'end',
      fill_raw: 'null',
      timeline: false,
      ignore_history: false,
      group_by: { duration: '1h', func: 'raw', fill: 'last' },
      show: { in_chart: true, in_header: true },
    });
  });

  it('keeps what it sets', () => {
    expect(filled({ type: 'column', extend_to: false, fill_raw: 'zero', group_by: { func: 'avg' } })).toMatchObject({
      type: 'column',
      extend_to: false,
      fill_raw: 'zero',
      group_by: { duration: '1h', func: 'avg', fill: 'last' },
    });
  });

  it('closes the candles on the last value of their bucket', () => {
    expect(filled({ type: 'candlestick', group_by: { duration: '1h' } }).group_by.func).toBe('last');
    expect(filled({ type: 'candlestick' }).group_by.func).toBe('raw');
  });

  it('shows a timeline until now, without a series type', () => {
    expect(filled({}, 'timeline')).toMatchObject({ timeline: true, extend_to: 'now', type: undefined });
  });

  it('needs no history for the current state in a pie', () => {
    expect(filled({}, 'donut').ignore_history).toBe(true);
    expect(filled({ group_by: { func: 'raw' } }, 'pie').ignore_history).toBe(true);
    for (const own of [{ group_by: { func: 'avg' } }, { offset: '-1d' }, { statistics: { type: 'mean' } }, { data_generator: 'return [];' }]) {
      expect(filled(own, 'pie').ignore_history).toBe(false);
    }
  });

  it('draws columns by default in a bar chart, and only its own shapes in the other category charts', () => {
    expect(filled({}, 'bar').type).toBe('column');
    expect(filled({ type: 'line' }, 'bar').type).toBe('line');
    for (const chartType of ['radar', 'polarArea', 'treemap', 'funnel']) expect(filled({}, chartType).type).toBeUndefined();
  });

  it('groups the whole span in one bucket by default in a category chart: buckets count back from its end', () => {
    expect(filled({ group_by: { func: 'max' } }, 'bar', '7d').group_by.duration).toBe('7d');
    expect(filled({ group_by: { func: 'max', duration: '1d' } }, 'radar', '7d').group_by.duration).toBe('1d');
    expect(filled({ group_by: { func: 'max' } }, undefined, '7d').group_by.duration).toBe('1h');
  });

  it('groups a series with a cycle in its slots, from its history or its statistics', () => {
    expect(filled({ cycle: 'week' }, 'bar', '30d')).toMatchObject({ ignore_history: false, group_by: { duration: '1d', func: 'time_avg', fill: 'last' } });
    expect(filled({ cycle: 'day', statistics: { type: 'max' } }, 'bar', '30d')).toMatchObject({
      group_by: { duration: '1h', func: 'max', fill: 'null' },
      statistics: { period: 'hour' },
    });
  });

  it('needs no history for the current state in a category chart', () => {
    for (const chartType of ['bar', 'radar', 'polarArea', 'treemap', 'funnel']) {
      expect(filled({}, chartType).ignore_history).toBe(true);
      expect(filled({ group_by: { func: 'max' } }, chartType).ignore_history).toBe(false);
    }
  });

  it("takes the low edge's entity for a band without a value, out of the header unless asked for", () => {
    const band = { entity: undefined, type: 'rangeArea', range: { low: { entity: 'sensor.low' } } };
    expect(filled(band)).toMatchObject({ entity: 'sensor.low', band_only: true, show: { in_header: false, legend_value: false } });
    expect(filled({ ...band, show: { in_header: true } }).show.in_header).toBe(true);
  });

  it('refuses a duration it can not read', () => {
    expect(() => filled({ group_by: { func: 'avg', duration: 'soon' } })).toThrow('series[2].group_by.duration');
  });
});
