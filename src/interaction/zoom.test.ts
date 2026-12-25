import { describe, expect, it } from 'vitest';
import { zoomConfigError, zoomOn } from './zoom';
import { ChartCardConfig } from '../types/types';
import { ChartCardExternalConfig } from '../types/types-config';

function config(extra: Partial<ChartCardConfig>, brush = false): ChartCardConfig {
  return { series_in_brush: brush ? [{}] : [], ...extra } as unknown as ChartCardConfig;
}

describe('zoomOn', () => {
  it('is on by default with the modern layout', () => {
    expect(zoomOn(config({ layout: 'modern' }))).toBe(true);
  });
  it('is off by default with the other layouts', () => {
    expect(zoomOn(config({ layout: 'classic' }))).toBe(false);
    expect(zoomOn(config({ layout: 'minimal' }))).toBe(false);
  });
  it('is off by default with a brush, which already zooms the chart', () => {
    expect(zoomOn(config({ layout: 'modern' }, true))).toBe(false);
  });
  it('is off by default on category charts, whose slots are no window of time', () => {
    expect(zoomOn(config({ layout: 'modern', chart_type: 'bar' }))).toBe(false);
  });
  it('follows zoom when it is set', () => {
    expect(zoomOn(config({ layout: 'modern', zoom: false }))).toBe(false);
    expect(zoomOn(config({ layout: 'classic', zoom: true }))).toBe(true);
  });
});

describe('zoomConfigError', () => {
  const series = (inBrush: boolean) => [{ entity: 'sensor.a', show: { in_brush: inBrush } }];
  it('refuses zoom: true with a brush', () => {
    expect(zoomConfigError({ zoom: true, series: series(true) } as ChartCardExternalConfig)).toMatch(/zoom/);
  });
  it('accepts zoom without a brush, and a brush without zoom: true', () => {
    expect(zoomConfigError({ zoom: true, series: series(false) } as ChartCardExternalConfig)).toBeUndefined();
    expect(zoomConfigError({ series: series(true) } as ChartCardExternalConfig)).toBeUndefined();
    expect(zoomConfigError({ zoom: false, series: series(true) } as ChartCardExternalConfig)).toBeUndefined();
  });
});
