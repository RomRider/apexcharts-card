import { describe, expect, it } from 'vitest';
import { ChartCardSeriesConfig, HistoryPoint } from '../types/types';
import { extremaAnnotations, nowAnnotation } from './annotations';

const serie = (extremas: unknown, options: Record<string, unknown> = {}) =>
  ({ index: 0, type: 'line', show: { extremas }, ...options }) as unknown as ChartCardSeriesConfig;
const annotations = (
  config: ChartCardSeriesConfig,
  { min = [100, 2], max = [200, 9] }: { min?: HistoryPoint; max?: HistoryPoint } = {},
  drawnAt: (ts: number) => number | undefined = (ts) => ts + 1,
) =>
  extremaAnnotations(
    config,
    { min, max },
    {
      seriesIndex: 1,
      yAxisIndex: 2,
      color: '#112233',
      cardBackground: '#ffffff',
      drawnAt,
      formatValue: (value) => `${value} W`,
      formatTime: (ts) => `t${ts}`,
    },
  );
const texts = (...args: Parameters<typeof annotations>) => annotations(...args).map((point) => point.label?.text);

describe('extremaAnnotations', () => {
  it('shows what show.extremas asks for', () => {
    expect(texts(serie(true))).toEqual(['2 W', '9 W']);
    expect(texts(serie('time'))).toEqual(['2 W', 't100', '9 W', 't200']);
    expect(texts(serie('min'))).toEqual(['2 W']);
    expect(texts(serie('max'))).toEqual(['9 W']);
    expect(texts(serie('min+time'))).toEqual(['2 W', 't100']);
    expect(texts(serie('max+time'))).toEqual(['9 W', 't200']);
    expect(texts(serie(false))).toEqual([]);
  });

  it('follows ha_label_contrast, on the value and on the time', () => {
    const colors = (haContrast?: boolean) =>
      extremaAnnotations(
        serie('max+time'),
        { min: [100, 2], max: [200, 9] },
        {
          seriesIndex: 1,
          yAxisIndex: 2,
          color: '#9e9e9e',
          // The time is written on a darker shade of it, #a8a8a8
          cardBackground: '#dbdbdb',
          haContrast,
          drawnAt: (ts) => ts,
          formatValue: String,
          formatTime: String,
        },
      ).map((point) => point.label?.style?.color);
    expect(colors()).toEqual(['#000', '#000']);
    expect(colors(false)).toEqual(['#000', '#000']);
    expect(colors(true)).toEqual(['#fff', '#fff']);
  });

  it('shows one label when both are the same point', () => {
    const point: { min: HistoryPoint; max: HistoryPoint } = { min: [100, 5], max: [100, 5] };
    expect(texts(serie(true), point)).toEqual(['5 W']);
    expect(texts(serie('time'), point)).toEqual(['5 W', 't100']);
    expect(texts(serie('min'), point)).toEqual(['5 W']);
  });

  // ApexCharts rounds the ends of an axis to 7 digits, and doesn't draw a point past them (#1427)
  describe('at the ends of the drawn axis', () => {
    const drawn = (min: number, max: number, plot: { min: number; max: number }, options = {}) =>
      extremaAnnotations(
        serie(true, options),
        { min: [100, min], max: [200, max] },
        {
          seriesIndex: 0,
          yAxisIndex: 0,
          color: '#112233',
          cardBackground: '#ffffff',
          plot: { ...plot, height: 200 },
          drawnAt: (ts) => ts,
          formatValue: String,
          formatTime: String,
        },
      );

    it('moves a point the rounding left out just inside, with its own value', () => {
      const plot = { min: -1035.36, max: 1611.785 };
      const [min, max] = drawn(-1035.3604813271018, 1611.7850962149842, plot);
      expect(min.y).toBeGreaterThan(plot.min);
      expect(min.y).toBeCloseTo(plot.min, 3);
      expect(max.y).toBeLessThan(plot.max);
      expect(max.y).toBeCloseTo(plot.max, 3);
      expect([min, max].map((point) => point.label?.text)).toEqual(['-1035.3604813271018', '1611.7850962149842']);
    });

    it('does it for an inverted series too', () => {
      const plot = { min: -1611.785, max: 1035.36 };
      const [min, max] = drawn(-1035.3604813271018, 1611.7850962149842, plot, { invert: true });
      expect(min.y).toBeLessThan(plot.max);
      expect(max.y).toBeGreaterThan(plot.min);
    });

    it('leaves the other points where they are, also those a fixed axis cuts off', () => {
      expect(drawn(-5, 5, { min: -10, max: 10 }).map((point) => point.y)).toEqual([-5, 5]);
      expect(drawn(-10.1, 10.1, { min: -10, max: 10 }).map((point) => point.y)).toEqual([-10.1, 10.1]);
    });
  });

  it('is on the point as drawn, on the axis of its series', () => {
    expect(annotations(serie('max'))[0]).toMatchObject({
      x: 201,
      y: 9,
      seriesIndex: 1,
      yAxisIndex: 2,
      marker: { strokeColor: '#112233' },
      label: { style: { background: '#112233', color: '#fff' } },
    });
    expect(annotations(serie('max', { invert: true }))[0].y).toBe(-9);
    expect(texts(serie('max', { invert: true }))).toEqual(['9 W']);
  });

  it('leaves out a point without a time, or without a date in the chart', () => {
    expect(texts(serie(true), { min: [0, null] })).toEqual(['9 W']);
    expect(texts(serie('time'), {}, (ts) => (ts === 100 ? undefined : ts))).toEqual(['9 W', 't200']);
  });

  it('puts the time on a shade of the card', () => {
    expect(annotations(serie('min+time'))[1].label?.style).toMatchObject({ background: '#cccccc', color: '#000' });
  });
});

describe('nowAnnotation', () => {
  it('is a labelled line at now', () => {
    expect(nowAnnotation(1000, 'Now', '#ffffff')).toMatchObject({
      x: 1000,
      borderColor: '#ffffff',
      label: { text: 'Now', style: { background: '#ffffff', color: '#000' } },
    });
  });

  it('follows ha_label_contrast', () => {
    expect(nowAnnotation(1000, 'Now', '#9e9e9e')).toMatchObject({ label: { style: { color: '#000' } } });
    expect(nowAnnotation(1000, 'Now', '#9e9e9e', true)).toMatchObject({ label: { style: { color: '#fff' } } });
  });
});
